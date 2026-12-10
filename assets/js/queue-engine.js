/**
 * Sequential batch processor to prevent mobile browser RAM spikes.
 * @param {Array} items - Array of task payloads
 * @param {Function} workerFn - Async function(item, index) => result
 * @param {Function} onProgress - Callback({ completed, total, currentLabel })
 */
export async function runSequentialQueue(items, workerFn, onProgress = () => {}) {
  const results = [];
  const total = items.length;

  for (let i = 0; i < total; i++) {
    const item = items[i];
    onProgress({
      completed: i,
      total,
      currentLabel: item.outputName || `File ${i + 1}`
    });

    try {
      const output = await workerFn(item, i);
      results.push({ ok: true, ...output });
    } catch (err) {
      results.push({
        ok: false,
        outputName: item.outputName || `file_${i + 1}`,
        error: err.message || 'Processing failed'
      });
    }

    // Yield briefly to keep UI responsive and allow GC
    await new Promise(r => setTimeout(r, 15));
  }

  onProgress({ completed: total, total, currentLabel: 'Done' });
  return results;
}