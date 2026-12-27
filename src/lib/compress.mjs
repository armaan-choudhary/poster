// Pure client-side image & voice compression helpers (zero external deps).

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function dataUrlBytes(dataUrl) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return 0;
  const b64 = dataUrl.slice(comma + 1);
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - pad);
}

// Mix channels to mono and linearly resample to targetRate (16 kHz default for clear small voice).
export function downsampleMono(channels, sourceRate, targetRate = 16000) {
  const length = channels[0]?.length || 0;
  if (!length || !sourceRate) return new Float32Array(0);
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(length / ratio));
  const out = new Float32Array(outLength);
  const count = channels.length;
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
    let sum = 0;
    for (let j = start; j < end; j++) {
      let sample = 0;
      for (let c = 0; c < count; c++) sample += channels[c][j];
      sum += sample / count;
    }
    out[i] = Math.max(-1, Math.min(1, sum / (end - start)));
  }
  return out;
}

export function encodeWavPcm16(samples, sampleRate = 16000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(Error("Could not read compressed file."));
    r.readAsDataURL(blob);
  });
}

async function decodeImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close?.(),
      };
    } catch {}
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      dispose: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

export async function compressImage(
  file,
  { maxDim = 1000, maxChars = 1350000, startQuality = 0.84, minQuality = 0.42 } = {},
) {
  if (!file || !file.type?.startsWith("image/"))
    throw Error("Choose a valid image file.");
  const decoded = await decodeImageSource(file);
  try {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    let scale = Math.min(1, maxDim / Math.max(decoded.width, decoded.height));
    let dataUrl = "";
    for (let pass = 0; pass < 4; pass++) {
      const w = Math.max(1, Math.round(decoded.width * scale));
      const h = Math.max(1, Math.round(decoded.height * scale));
      canvas.width = w;
      canvas.height = h;
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      g.drawImage(decoded.source, 0, 0, w, h);
      for (let q = startQuality; q >= minQuality - 0.001; q -= 0.12) {
        dataUrl = canvas.toDataURL("image/jpeg", Math.max(minQuality, Number(q.toFixed(2))));
        if (dataUrl.length <= maxChars) {
          return {
            src: dataUrl,
            originalBytes: file.size || 0,
            bytes: dataUrlBytes(dataUrl),
          };
        }
      }
      scale *= 0.78;
    }
    if (dataUrl.length > maxChars)
      throw Error("Image is still too large after compression. Try a smaller photo.");
    return {
      src: dataUrl,
      originalBytes: file.size || 0,
      bytes: dataUrlBytes(dataUrl),
    };
  } finally {
    decoded.dispose();
  }
}

export function preferredAudioMime() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported)
    return "";
  return (
    [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ].find((t) => MediaRecorder.isTypeSupported(t)) || ""
  );
}

export async function compressAudio(
  fileOrBlob,
  { maxSeconds = 12, maxChars = 1400000, targetRate = 16000 } = {},
) {
  const originalBytes = fileOrBlob.size || 0;
  // Decode with AudioContext to validate duration and compress to compact mono 16 kHz WAV (or lower rate if needed)
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctx) {
    if (originalBytes > 1000000)
      throw Error("Audio clip is too large for this browser to compress.");
    const src = await blobToDataUrl(fileOrBlob);
    if (src.length > maxChars) throw Error("Choose a smaller audio clip.");
    return { src, seconds: 1, originalBytes, bytes: dataUrlBytes(src) };
  }
  const ctx = new Ctx();
  try {
    const raw = await fileOrBlob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    const duration = decoded.duration;
    if (!Number.isFinite(duration) || duration <= 0)
      throw Error("Could not read audio duration.");
    if (duration > maxSeconds + 0.05)
      throw Error(`Audio clip must be ${maxSeconds} seconds or shorter.`);
    const seconds = Math.max(0.1, Math.min(maxSeconds, duration));
    // If already tiny (< 320 KB) and a supported MIME, keep original directly
    if (
      originalBytes > 0 &&
      originalBytes <= 320000 &&
      /^audio\/(webm|mp4|ogg|mpeg|wav|x-m4a|aac)/.test(fileOrBlob.type || "")
    ) {
      const src = await blobToDataUrl(fileOrBlob);
      if (src.length <= maxChars)
        return { src, seconds, originalBytes, bytes: originalBytes };
    }
    const channels = [];
    for (let c = 0; c < decoded.numberOfChannels; c++)
      channels.push(decoded.getChannelData(c));
    for (const rate of [targetRate, 12000, 8000]) {
      const mono = downsampleMono(channels, decoded.sampleRate, rate);
      const wav = encodeWavPcm16(mono, rate);
      const blob = new Blob([wav], { type: "audio/wav" });
      const src = await blobToDataUrl(blob);
      if (src.length <= maxChars)
        return { src, seconds, originalBytes, bytes: blob.size };
    }
    throw Error("Audio clip is still too large after compression.");
  } finally {
    ctx.close?.().catch?.(() => {});
  }
}
