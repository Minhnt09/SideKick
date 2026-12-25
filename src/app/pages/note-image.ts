// Re-encode locally to strip metadata and fit the existing synced note field.
export async function compressImage(file: File, budget: number): Promise<string> {
  if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/i.test(file.type))
    throw Error('Định dạng ảnh không hỗ trợ. Hãy thử PNG hoặc JPEG.');
  if (file.size > 20 * 1024 * 1024) throw Error('Chọn ảnh nhỏ hơn 20 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw Error('Không đọc được ảnh. Hãy thử PNG hoặc JPEG.');
    });
    const edge = Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !edge) throw Error('Không xử lý được ảnh.');
    for (
      let size = Math.min(1600, edge);
      size >= Math.min(256, edge);
      size = Math.floor(size * 0.78)
    ) {
      canvas.width = Math.max(1, Math.round((image.naturalWidth * size) / edge));
      canvas.height = Math.max(1, Math.round((image.naturalHeight * size) / edge));
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      if (png.length <= budget && png.startsWith('data:image/')) return png;
      const webp = canvas.toDataURL('image/webp', 0.76);
      if (webp.startsWith('data:image/webp')) {
        if (webp.length <= budget) return webp;
      } else {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const jpeg = canvas.toDataURL('image/jpeg', 0.76);
        if (jpeg.startsWith('data:image/jpeg') && jpeg.length <= budget) return jpeg;
      }
    }
    throw Error('Không đủ chỗ cho ảnh này. Hãy thử ảnh nhỏ hơn hoặc tạo ghi chú mới.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
