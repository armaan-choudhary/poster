import QRCode from "qrcode";

const cache = new Map();

export async function getQrCanvas(
  url,
  { size = 320, fg = "#101421", bg = "#ffe9cb", margin = 2, ecLevel = "M" } = {},
) {
  const safeEc = ["L", "M", "Q", "H"].includes(ecLevel) ? ecLevel : "M";
  const key = `${url}|${size}|${fg}|${bg}|${margin}|${safeEc}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement("canvas");
  await QRCode.toCanvas(canvas, url, {
    width: size,
    margin,
    errorCorrectionLevel: safeEc,
    color: { dark: fg, light: bg },
  });
  if (cache.size > 20) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}

export async function getQrDataUrl(url, opts) {
  const c = await getQrCanvas(url, opts);
  return c.toDataURL("image/png");
}
