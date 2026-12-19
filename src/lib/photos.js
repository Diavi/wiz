// Shrink a photo before upload so it loads fast on Ethiopian mobile data.
// Returns a JPEG no wider or taller than `max` pixels.
export function shrink(file, max = 1280) {
  return new Promise((resolve, reject) => {
    const img = new Image(),
      url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => (b ? resolve(b) : reject(new Error("Could not read photo"))), "image/jpeg", 0.82);
    };
    img.onerror = () => reject(new Error("Could not read photo"));
    img.src = url;
  });
}
