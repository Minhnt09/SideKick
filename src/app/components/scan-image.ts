import type { Worker as TextWorker, createWorker } from 'tesseract.js';

const root = location.origin + '/ocr-v6/';
let library: Promise<void> | undefined;
function load() {
  return (library ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = root + 'tesseract.min.js';
    script.onload = () => resolve();
    script.onerror = () => {
      library = undefined;
      script.remove();
      reject(Error('Không tải được OCR. Hãy kết nối mạng lần đầu.'));
    };
    document.head.append(script);
  }));
}
async function photo(file: File) {
  if (!/^image\/(png|jpe?g|webp|heic|heif)$/i.test(file.type) || file.size > 12 * 1024 * 1024)
    throw Error('Chọn ảnh được trình duyệt hỗ trợ, tối đa 12 MB.');
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const ratio = Math.min(2, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.round(img.naturalWidth * ratio);
    canvas.height = Math.round(img.naturalHeight * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error();
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let light = 0;
    for (let j = 0; j < image.data.length; j += 64) light += image.data[j + 1];
    const dark = (light * 64) / image.data.length < 115;
    for (let j = 0; j < image.data.length; j += 4) {
      const v = (image.data[j] + image.data[j + 1] * 2 + image.data[j + 2]) / 4;
      image.data[j] =
        image.data[j + 1] =
        image.data[j + 2] =
          ((dark ? 255 - v : v) - 128) * 1.35 + 128;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
    img.src = '';
  }
}
export class Scanner {
  private worker?: TextWorker;
  private cancelled = false;
  stop() {
    this.cancelled = true;
    void this.worker?.terminate();
    this.worker = undefined;
  }
  async read(file: File) {
    const canvas = await photo(file);
    try {
      if (!this.worker) {
        await load();
        if (this.cancelled) throw Error();
        const lib = (window as unknown as { Tesseract: { createWorker: typeof createWorker } })
          .Tesseract;
        this.worker = await lib.createWorker('vie+eng', 1, {
          workerPath: root + 'worker.min.js',
          corePath: root + 'tesseract-core-lstm.wasm.js',
          langPath: root.slice(0, -1),
          workerBlobURL: false,
          cacheMethod: 'none',
          errorHandler: () => {},
        });
      }
      if (this.cancelled) {
        this.stop();
        throw Error();
      }
      return (await this.worker.recognize(canvas)).data.text;
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
}
