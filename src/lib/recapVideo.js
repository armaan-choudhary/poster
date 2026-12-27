import { paint } from "./art.js";
import { reduceMotion } from "./motion.mjs";

export function totals(posts) {
  const counts = ["Note", "Photo", "Voice", "Doodle"].map((type) => [
    type,
    posts.filter((p) => p.type === type).length,
  ]);
  const words = posts.reduce(
    (n, p) => n + (p.text.match(/\S+/g)?.length || 0),
    0,
  );
  const seconds = Math.round(
    posts.reduce((n, p) => n + (Number(p.seconds) || 0), 0),
  );
  return { counts, words, seconds };
}
export function estimateDuration(posts) {
  const body = posts.reduce(
    (sum, p) =>
      sum +
      Math.max(
        3.6,
        (p.text || "").length * 0.055,
        p.type === "Voice" ? (Number(p.seconds) || 0) + 0.8 : 0,
      ),
    0,
  );
  return Math.round(2.8 + body + 3);
}

const orange = "#ff8146",
  cream = "#ffe9cb";
function render(g, handle, frames, stats, i, elapsed, progress, motion) {
  const { post, card, duration } = frames[i];
  g.fillStyle = "#10121d";
  g.fillRect(0, 0, 720, 1280);
  g.fillStyle = "#272938";
  for (let x = 10; x < 720; x += 32)
    for (let y = 10; y < 1280; y += 32) g.fillRect(x, y, 3, 3);
  function label(text, y, size, color = cream) {
    g.fillStyle = color;
    g.font = "bold " + size + 'px "Pixelify Sans", monospace';
    g.textAlign = "center";
    g.fillText(text, 360, y, 630);
  }
  label("@" + handle, 105, 42);
  g.fillStyle = "#464452";
  g.fillRect(54, 150, 612, 8);
  g.fillStyle = orange;
  g.fillRect(54, 150, 612 * progress, 8);
  g.save();
  if (motion) {
    const a = Math.min(1, elapsed / 0.32, (duration - elapsed) / 0.23);
    g.globalAlpha = a;
    g.translate(0, 60 * (1 - a) ** 2);
  }
  if (card) {
    label(
      post.type.toUpperCase() + "   /   " + i + " OF " + (frames.length - 2),
      232,
      30,
      orange,
    );
    const scale = Math.min(590 / card.width, 790 / card.height);
    g.save();
    g.translate(360, 640);
    g.rotate((i % 2 ? 1 : -1) * 0.045);
    g.scale(scale, scale);
    g.drawImage(card, -card.width / 2, -card.height / 2);
    g.restore();
  } else {
    label(i ? "That's a wrap." : "Your wall in rewind", 395, 62);
    label(frames.length - 2, 660, 235, orange);
    label(frames.length === 3 ? "memory" : "memories", 745, 62);
    if (i) {
      label(stats.words + " written words", 855, 38);
      label(stats.seconds + " seconds of voice", 915, 38);
    } else {
      stats.counts.forEach(([type, n], j) =>
        label(type + " × " + n, 825 + j * 52, 36),
      );
    }
  }
  g.restore();
  for (let j = 0; j < 37; j++) {
    const h =
      12 + Math.abs(Math.cos(j * 3.7 + (motion ? elapsed * 4 : 0))) * 48;
    g.fillStyle = j % 3 ? orange : cream;
    g.fillRect(68 + j * 16, 1110 - h / 2, 9, h);
  }
  label("POSTER   /   REPLAY", 1210, 28);
}

export async function exportVideo({ posts, handle, musicSrc, signal, report }) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  if (!canvas.captureStream || !window.MediaRecorder || !window.AudioContext)
    throw Error(
      "Video export needs a browser with screen recording support. Try Chrome or Safari.",
    );
  const hasAudio = !!musicSrc || posts.some((p) => p.type === "Voice");
  const mimeType = [
    "video/mp4;codecs=avc1.42E01F" + (hasAudio ? ",mp4a.40.2" : ""),
    "video/webm;codecs=vp8" + (hasAudio ? ",opus" : ""),
    "video/webm",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw Error("This browser cannot encode MP4 or WebM.");
  const context = new AudioContext();
  let stream, recorder, raf, wakeLock;
  const check = () => signal.throwIfAborted();
  let onVisibility;
  async function decode(url) {
    const res = await fetch(url, { signal });
    if (!res.ok) throw Error("An audio clip could not be loaded.");
    return context.decodeAudioData(await res.arrayBuffer());
  }
  try {
    try {
      wakeLock = await navigator.wakeLock?.request?.("screen");
    } catch {}
    await context.resume();
    await document.fonts.ready;
    check();
    const frames = [{ duration: 2.8 }];
    const music = musicSrc ? await decode(musicSrc) : null;
    for (const post of posts) {
      check();
      report("Preparing " + frames.length + " / " + posts.length);
      const card = document.createElement("canvas");
      await paint(card, post);
      const voice = post.type === "Voice" ? await decode(post.src) : null;
      frames.push({
        post,
        card,
        voice,
        duration: Math.max(
          3.6,
          post.text.length * 0.055,
          (voice?.duration || 0) + 0.8,
        ),
      });
    }
    check();
    frames.push({ duration: 3 });
    let length = 0;
    for (const frame of frames) {
      frame.start = length;
      length += frame.duration;
    }
    const g = canvas.getContext("2d", { alpha: false }),
      stats = totals(posts),
      motion = !reduceMotion();
    stream = canvas.captureStream(24);
    const mix = context.createMediaStreamDestination();
    if (hasAudio) stream.addTrack(mix.stream.getAudioTracks()[0]);
    recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 3200000,
    });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    await new Promise((resolve, reject) => {
      onVisibility = () => {
        if (document.hidden)
          reject(
            Error("Recording stopped. Keep this tab visible while exporting."),
          );
      };
      document.addEventListener("visibilitychange", onVisibility);
      const abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      recorder.onerror = (e) => reject(e.error || Error("Recording failed."));
      recorder.onstop = () => {
        signal.removeEventListener("abort", abort);
        resolve();
      };
      recorder.start(1000);
      const start = context.currentTime;
      function play(buffer, time, output, loop = false) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        source.connect(output);
        source.start(start + time);
      }
      const gain = context.createGain();
      gain.connect(mix);
      gain.gain.value = 0.29;
      if (music) play(music, 0, gain, true);
      for (const frame of frames)
        if (frame.voice) {
          const t = start + frame.start;
          gain.gain.setValueAtTime(0.29, t);
          gain.gain.linearRampToValueAtTime(0.07, t + 0.28);
          play(frame.voice, frame.start + 0.35, mix);
          gain.gain.setValueAtTime(0.07, t + 0.35 + frame.voice.duration);
          gain.gain.linearRampToValueAtTime(0.29, t + frame.duration);
        }
      gain.gain.setValueAtTime(0.29, start + length - 1);
      gain.gain.linearRampToValueAtTime(0, start + length);
      let i = 0;
      function draw() {
        try {
          const time = context.currentTime - start;
          if (time >= length) return recorder.stop();
          while (time >= frames[i].start + frames[i].duration) i++;
          render(
            g,
            handle,
            frames,
            stats,
            i,
            time - frames[i].start,
            time / length,
            motion,
          );
          report(
            "Recording " +
              Math.floor((time / length) * 100) +
              "% · " +
              Math.ceil(length - time) +
              "s left",
          );
          raf = requestAnimationFrame(draw);
        } catch (error) {
          reject(error);
        }
      }
      draw();
    });
    check();
    if (!chunks.length)
      throw Error("The recording was empty. Try another browser.");
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(chunks, { type: "video/" + ext });
    return { url: URL.createObjectURL(blob), name: handle + "-replay." + ext };
  } finally {
    if (onVisibility)
      document.removeEventListener("visibilitychange", onVisibility);
    cancelAnimationFrame(raf);
    if (recorder?.state === "recording") recorder.stop();
    stream?.getTracks().forEach((t) => t.stop());
    wakeLock?.release?.().catch(() => {});
    context.close();
  }
}
