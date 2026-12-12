from xml.sax.saxutils import escape
import json
import re
import ssl
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta
from urllib.parse import urljoin

import requests
import urllib3
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

IST = timezone(timedelta(hours=5, minutes=30))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
    )
}

SSC_API_URL = "https://ssc.gov.in/api/general-website/notice-boards/get-notice-board?page=1&limit=20"
SSC_ATTACHMENT_BASE = "https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/"


class LegacySSLAdapter(HTTPAdapter):
    def init_poolmanager(self, *args, **kwargs):
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        if hasattr(ssl, "OP_LEGACY_SERVER_CONNECT"):
            ctx.options |= ssl.OP_LEGACY_SERVER_CONNECT
        kwargs["ssl_context"] = ctx
        return super().init_poolmanager(*args, **kwargs)


def make_session():
    s = requests.Session()
    s.headers.update(HEADERS)
    s.mount("https://", LegacySSLAdapter())
    return s


def fetch_with_retry(session, url, timeout=15, retries=2, extra_headers=None):
    last_err = None
    for attempt in range(retries):
        try:
            r = session.get(url, timeout=timeout, verify=False, headers=extra_headers or {})
            r.raise_for_status()
            return r
        except Exception as e:
            last_err = e
            if attempt < retries - 1:
                time.sleep(1.2)
    raise last_err


# --- Bilingual (EN + HI) Extractors ---

ADVT_PATTERNS = [
    r"(?:Advt\.?\s*No\.?|Advertisement\s*No\.?|Examination\s*Notice\s*No\.?|Notice\s*No\.?|CEN\s*No\.?|Corrigendum\s*No\.?)\s*[:\-/]?\s*([A-Z0-9/\-\.]{3,25})",
    r"विज्ञापन\s*संख्या\s*[:\-–]?\s*([0-9A-Za-z\u0900-\u097F/\-]{3,25})",
    r"\b(CRPD/[A-Z0-9/\-]{4,25})\b",
    r"\b(CEN\s*\d{1,2}/202\d)\b",
    r"(?<![\d/\-])(\d{1,3}/202\d(?:-\d{2}|-[A-Z0-9]+)?)\b",
]


def extract_advt_no(text: str, href: str = ""):
    for pat in ADVT_PATTERNS:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            val = m.group(1).strip(" .,:;-()/")
            if val.upper() != "NA":
                return val
    m_url = re.search(r"(crpd-[a-z0-9\-]+)", href, re.IGNORECASE)
    if m_url:
        return m_url.group(1).upper().replace("-", "/")
    return None


def parse_date_str(raw: str):
    raw = raw.strip().replace(".", "/").replace("-", "/")
    for fmt in ("%d/%m/%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(raw, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def extract_dates(text: str):
    published, last_date = None, None
    m_pub = re.match(r"^\s*(\d{2}[./-]\d{2}[./-]202\d)\b", text)
    if m_pub:
        published = parse_date_str(m_pub.group(1))
    else:
        m_dated = re.search(r"(?:dated|दिनांक)\s*[:\-]?\s*(\d{2}[./-]\d{2}[./-]202\d)", text, re.I)
        if m_dated:
            published = parse_date_str(m_dated.group(1))

    m_last = re.search(
        r"(?:last\s*date[^0-9]{0,35}|till\s+|to\s+)(\d{1,2}\s+[A-Za-z]{3,9}\s+202\d|\d{2}[./-]\d{2}[./-]202\d)",
        text,
        re.IGNORECASE,
    )
    if m_last:
        last_date = parse_date_str(m_last.group(1))
    return published, last_date


def clean_title(src_id: str, text: str) -> str:
    text = re.sub(r"^\s*\d{2}[./-]\d{2}[./-]202\d\s*", "", text)
    if src_id == "upsc":
        text = re.sub(r"^View Exam Details\s+", "", text, flags=re.I)
        text = re.split(r"\s+Examination Notice No\.", text, flags=re.I)[0]
    return text.strip(" :-–—")


def classify_link(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ["corrigendum", "addendum", "errata", "amendment", "modification", "शुद्धिपत्र", "संशोधन"]):
        return "corrigendums"
    if any(k in t for k in ["admit card", "call letter", "hall ticket", "e-admit", "interview letter", "प्रवेश पत्र", "साक्षात्कार"]):
        return "admit_card"
    if any(k in t for k in [
        "result", "merit list", "final selection", "cut off", "cutoff", "marks",
        "answer key", "provisionally selected", "परिणाम", "उत्तर कुंजी", "अंतिम चयन", "कटऑफ"
    ]):
        return "result"
    if any(k in t for k in ["apply online", "online application", "registration", "otr", "ऑनलाइन आवेदन"]):
        return "apply"
    return "notification"


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60]
    return s or f"item-{abs(hash(text)) % 100000}"


# --- Final v1 High-Volume Sources ---

SOURCES = [
    {
        "id": "upsc",
        "org": "Union Public Service Commission (UPSC)",
        "category": "UPSC",
        "url": "https://www.upsc.gov.in/active-examinations/",
        "official_site": "https://upsc.gov.in/",
        "apply_default": "https://upsconline.nic.in/",
        "preset": "upsc_cse",
        "href_must_contain": "/active-examinations/",
        "limit": 15,
    },
    {
        "id": "nta",
        "org": "National Testing Agency (NTA)",
        "category": "NTA / Univ",
        "url": "https://nta.gov.in/exams/",
        "official_site": "https://nta.gov.in/",
        "apply_default": None,
        "preset": "nta_exam",
        "limit": 20,
    },
    {
        "id": "ctet",
        "org": "Central Board of Secondary Education (CTET)",
        "category": "NTA / Univ",
        "url": "https://ctet.nic.in/",
        "official_site": "https://ctet.nic.in/",
        "apply_default": None,
        "preset": None,
        "limit": 15,
    },
    {
        "id": "ibps",
        "org": "Institute of Banking Personnel Selection (IBPS)",
        "category": "Banking",
        "url": "https://www.ibps.in/",
        "official_site": "https://www.ibps.in/",
        "apply_default": None,
        "preset": "ibps_sbi",
        "limit": 20,
    },
    {
        "id": "rrb-mum",
        "org": "Railway Recruitment Board (RRB Mumbai)",
        "category": "Railways",
        "url": "https://www.rrbmumbai.gov.in/",
        "official_site": "https://www.rrbmumbai.gov.in/",
        "apply_default": "https://www.rrbapply.gov.in/",
        "preset": "rrb",
        "limit": 20,
    },
    {
        "id": "rrb-kol",
        "org": "Railway Recruitment Board (RRB Kolkata)",
        "category": "Railways",
        "url": "https://www.rrbkolkata.gov.in/",
        "official_site": "https://www.rrbkolkata.gov.in/",
        "apply_default": "https://www.rrbapply.gov.in/",
        "preset": "rrb",
        "limit": 20,
    },
    {
        "id": "uppsc",
        "org": "Uttar Pradesh Public Service Commission (UPPSC)",
        "category": "State PSC",
        "url": "https://uppsc.up.nic.in/",
        "official_site": "https://uppsc.up.nic.in/",
        "apply_default": "https://uppsc.up.nic.in/",
        "preset": "state_psc",
        "limit": 20,
    },
    {
        "id": "bpsc",
        "org": "Bihar Public Service Commission (BPSC)",
        "category": "State PSC",
        "url": "https://bpsc.bihar.gov.in/",
        "official_site": "https://bpsc.bihar.gov.in/",
        "apply_default": "https://onlinebpsc.bihar.gov.in/",
        "preset": "state_psc",
        "limit": 20,
    },
    {
        "id": "rpsc",
        "org": "Rajasthan Public Service Commission (RPSC)",
        "category": "State PSC",
        "url": "https://rpsc.rajasthan.gov.in/",
        "official_site": "https://rpsc.rajasthan.gov.in/",
        "apply_default": "https://sso.rajasthan.gov.in/",
        "preset": "state_psc",
        "limit": 20,
    },
    {
        "id": "mppsc",
        "org": "Madhya Pradesh Public Service Commission (MPPSC)",
        "category": "State PSC",
        "url": "https://mppsc.mp.gov.in/",
        "official_site": "https://mppsc.mp.gov.in/",
        "apply_default": None,
        "preset": "state_psc",
        "limit": 20,
    },
    {
        "id": "dsssb",
        "org": "Delhi Subordinate Services Selection Board (DSSSB)",
        "category": "State PSC",
        "url": "https://dsssb.delhi.gov.in/",
        "official_site": "https://dsssb.delhi.gov.in/",
        "apply_default": "https://dsssbonline.nic.in/",
        "preset": None,
        "limit": 20,
    },
]

NOISE_EXACT = {
    "examination calendar", "active examinations", "previous exam details",
    "recruitment results", "recruitment results & archive", "recruitment advertisements",
    "proposed examination dates", "tentative exam calendar", "tentative interview dates",
    "interview schedules", "otr/apply online (recruitment portal)", "vacancy advertised",
    "view all open exams",
}


def is_relevant_notice(text: str, href: str, src: dict) -> bool:
    if "{{" in text or "}}" in text:
        return False
    if len(text) < 16 or href.endswith("#") or href.startswith(("#", "javascript:", "mailto:", "tel:")):
        return False
    clean_href = href.rstrip("/")
    if clean_href in (src["url"].rstrip("/"), src["official_site"].rstrip("/")):
        return False
    low = text.lower().strip()
    if low in NOISE_EXACT or "open_in_new" in low or "pre-litigation committee" in low:
        return False
    must = src.get("href_must_contain")
    if must and must not in href:
        return False
    keywords = [
        "exam", "recruit", "advt", "notice", "notification", "vacancy",
        "result", "admit", "corrigendum", "interview", "post", "selection",
        "combined", "officer", "assistant", "teacher", "clerk", "apply",
        "ctet", "cen ", "crp ", "neet", "jee", "cuet", "ugc-net", "net ",
        "विज्ञापन", "परीक्षा", "सूचना", "परिणाम", "प्रवेश पत्र", "उत्तर कुंजी", "चयन", "भर्ती"
    ]
    return ".pdf" in href.lower() or any(k in low for k in keywords)


def deduplicate_by_url(items: list) -> list:
    by_url = {}
    unique = []
    for item in items:
        n_url = item["links"].get("notification")
        if not n_url:
            unique.append(item)
            continue
        if n_url not in by_url:
            by_url[n_url] = item
            unique.append(item)
        else:
            existing = by_url[n_url]
            if (item["advt_no"] and not existing["advt_no"]) or (item["last_date"] and not existing["last_date"]):
                unique[unique.index(existing)] = item
                by_url[n_url] = item
    return unique


def scrape_ssc() -> tuple:
    """Dedicated JSON API scraper for SSC Notice Board."""
    t0 = time.time()
    session = make_session()
    try:
        r = fetch_with_retry(
            session,
            SSC_API_URL,
            timeout=12,
            retries=1,
            extra_headers={"Referer": "https://ssc.gov.in/home/notice-board", "Accept": "application/json"},
        )
        payload = r.json()
    except Exception as e:
        return "ssc", [], f"API ERR ({type(e).__name__})", time.time() - t0

    rows = payload.get("data") or payload.get("results") or (payload if isinstance(payload, list) else [])
    items = []
    for row in rows[:20]:
        title = (row.get("headline") or row.get("title") or row.get("noticeTitle") or "").strip()
        if not title:
            continue
        file_ref = row.get("fileName") or row.get("attachment") or row.get("url") or ""
        pdf_url = file_ref if file_ref.startswith("http") else (SSC_ATTACHMENT_BASE + file_ref.lstrip("/") if file_ref else None)
        pub_raw = str(row.get("createdAt") or row.get("publishDate") or row.get("date") or "")[:10]
        pub_date = parse_date_str(pub_raw) if pub_raw else None
        link_type = classify_link(title)
        links = {
            "official_site": "https://ssc.gov.in/home/notice-board",
            "notification": None,
            "apply": "https://ssc.gov.in/",
            "admit_card": None,
            "result": None,
            "corrigendums": [],
        }
        if pdf_url:
            if link_type == "corrigendums":
                links["corrigendums"].append({"title": title, "date": pub_date, "url": pdf_url})
            else:
                links[link_type] = pdf_url

        items.append({
            "id": f"ssc-{slugify(title)}",
            "advt_no": extract_advt_no(title),
            "title": title,
            "org": "Staff Selection Commission (SSC)",
            "category": "SSC",
            "published_date": pub_date,
            "last_date": None,
            "meta": {},
            "form_kit_preset": "ssc_cgl",
            "links": links,
        })
    return "ssc", items, "OK (API)" if items else "EMPTY (check SSC_API_URL)", time.time() - t0


def scrape_source(src: dict) -> tuple:
    t0 = time.time()
    session = make_session()
    try:
        r = fetch_with_retry(session, src["url"], timeout=15, retries=2)
    except Exception as e:
        return src["id"], [], f"ERR ({type(e).__name__})", time.time() - t0

    soup = BeautifulSoup(r.text, "html.parser")
    for tag in soup.select("header, nav, footer, aside"):
        tag.decompose()

    grouped = {}
    order = []

    for a in soup.find_all("a", href=True):
        raw_title = " ".join(a.get_text(" ", strip=True).split())
        href = urljoin(src["url"], a["href"].strip())

        if not is_relevant_notice(raw_title, href, src):
            continue

        advt_no = extract_advt_no(raw_title, href)
        published_date, last_date = extract_dates(raw_title)
        title = clean_title(src["id"], raw_title)
        link_type = classify_link(raw_title)

        group_key = f"{src['id']}::{advt_no}" if advt_no else f"{src['id']}::{slugify(title)}"

        if group_key not in grouped:
            if len(order) >= src["limit"]:
                continue
            order.append(group_key)
            grouped[group_key] = {
                "id": f"{src['id']}-{slugify(advt_no or title)}",
                "advt_no": advt_no,
                "title": title,
                "org": src["org"],
                "category": src["category"],
                "published_date": published_date,
                "last_date": last_date,
                "meta": {},
                "form_kit_preset": src["preset"],
                "links": {
                    "official_site": src["official_site"],
                    "notification": None,
                    "apply": src["apply_default"],
                    "admit_card": None,
                    "result": None,
                    "corrigendums": [],
                },
            }

        item = grouped[group_key]
        if last_date and not item["last_date"]:
            item["last_date"] = last_date
        if published_date and not item["published_date"]:
            item["published_date"] = published_date

        if link_type == "corrigendums":
            item["links"]["corrigendums"].append({
                "title": title,
                "date": published_date,
                "url": href,
            })
        elif item["links"][link_type] is None:
            item["links"][link_type] = href

    results = deduplicate_by_url([grouped[k] for k in order])
    return src["id"], results, "OK", time.time() - t0


def main():
    t_start = time.time()
    all_exams = []
    stats = {}

    with ThreadPoolExecutor(max_workers=6) as pool:
        futures = {pool.submit(scrape_source, src): src["id"] for src in SOURCES}
        futures[pool.submit(scrape_ssc)] = "ssc"
        for fut in as_completed(futures):
            src_id, items, status, elapsed = fut.result()
            stats[src_id] = (status, len(items), elapsed)
            all_exams.extend(items)

    today = datetime.now(IST).strftime("%Y-%m-%d")

    def sort_key(item):
        ld = item.get("last_date")
        pd = item.get("published_date") or "0000-00-00"
        if ld and ld >= today:
            return (0, ld, 0)                          # 1. Active deadlines, soonest first
        if not ld:
            return (1, "", -int(pd.replace("-", "")))  # 2. Fresh undated/published, newest first
        return (2, "", -int(ld.replace("-", "")))      # 3. Closed, most recently closed first

    all_exams.sort(key=sort_key)

    order_ids = ["upsc", "ssc"] + [s["id"] for s in SOURCES if s["id"] != "upsc"]
    print(f"{'PORTAL':<12} | {'STATUS':<26} | {'ITEMS':<5} | {'TIME'}")
    print("-" * 60)
    for sid in order_ids:
        st, cnt, el = stats[sid]
        print(f"{sid:<12} | {st:<26} | {cnt:<5} | {el:.1f}s")

    output = {
        "generated_at": datetime.now(IST).isoformat(timespec="seconds"),
        "count": len(all_exams),
        "exams": all_exams,
    }


    with open("data/exams.json", "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    # Generate static rss.xml for Telegram / IFTTT / Make.com auto-posting
    rss_items = []
    for ex in all_exams[:30]:
        title_xml = escape(f"[{ex['category']}] {ex['title']}")
        link_xml = escape(ex["links"].get("notification") or ex["links"].get("official_site") or "https://atrangilabs.com/vacancies/")
        desc_parts = [ex["org"]]
        if ex.get("advt_no"): desc_parts.append(f"Advt: {ex['advt_no']}")
        if ex.get("last_date"): desc_parts.append(f"Last Date: {ex['last_date']}")
        desc_xml = escape(" | ".join(desc_parts))
        rss_items.append(f"    <item><title>{title_xml}</title><link>{link_xml}</link><guid isPermaLink=\"false\">{escape(ex['id'])}</guid><description>{desc_xml}</description></item>")

    rss_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0"><channel>\n'
        '  <title>AtrangiLabs Exam Watch</title>\n'
        '  <link>https://atrangilabs.com/vacancies/</link>\n'
        '  <description>Latest UPSC, SSC, RRB, IBPS, NTA &amp; State PSC notifications</description>\n'
        + "\n".join(rss_items) + "\n</channel></rss>\n"
    )
    with open("rss.xml", "w", encoding="utf-8") as f:
        f.write(rss_xml)

if __name__ == "__main__":
    main()