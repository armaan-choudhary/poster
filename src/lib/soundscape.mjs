// Browser-local loop. Wall content determines the voicing and rhythm, without uploading memories.
export function soundtrack(name, posts) {
  if (name === "Off") return { name, src: "" };
  const seed = 1 + posts.reduce((n, p) => n + p.type.length * 7 + p.text.length, 0);
  return { name, src: "", seed };
}

export function renderScore(mode, seed) {
  const rate = 22050,
    beat = mode === "Chiptune" ? 0.5 : 0.8;
  const count = Math.round(32 * rate * beat),
    samples = new Float32Array(count);
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5;
  const tau = Math.PI * 2;
  const chip = mode === "Chiptune";
  function note(at, key, duration, level, voice) {
    const hz = 440 * 2 ** ((key - 69) / 12);
    const start = Math.round(at * beat * rate);
    for (let j = 0; j < rate * duration; j++) {
      const t = j / rate;
      const phase = hz * t;
      const env =
        Math.min(1, t * 95, (duration - t) * 8) *
        Math.exp((-2.4 * t) / duration);
      const wave =
        voice === "pulse"
          ? (phase % 1 < 0.32 ? 1 : 0) - 0.32
          : voice === "triangle"
            ? 4 * Math.abs((phase % 1) - 0.5) - 1
            : Math.sin(
                tau * phase +
                  0.35 * Math.sin(2 * tau * phase) * Math.exp(-4 * t),
              );
      samples[(j + start) % count] += wave * env * level;
    }
  }
  let low = 0;
  for (let i = 0; i < count; i++) {
    low = 0.93 * low + 0.07 * random();
    samples[i] = mode === "Rain" ? low * 1.75 + random() * 0.09 : low * 0.031;
  }
  if (mode === "Rain") {
    for (let i = 0; i < 320; i++)
      note(
        32 * (random() + 0.5),
        76 + Math.round(35 * random()),
        0.035 + 0.035 * (random() + 0.5),
        0.023,
        "sine",
      );
  } else {
    const chords = [
      [50, 57, 60, 65, 69],
      [46, 53, 57, 62, 65],
      [53, 60, 64, 67, 72],
      [48, 55, 62, 64, 67],
    ];
    for (let bar = 0; bar < 8; bar++) {
      const chord = chords[bar % 4],
        start = bar * 4;
      note(start, chord[0] - 12, beat * 3.8, 0.21, "triangle");
      if (!chip)
        for (let k = 1; k < 5; k++)
          note(start + 0.035 * k, chord[k], beat * 4.3, 0.105, "sine");
      const steps = chip ? 8 : 3;
      for (let i = 0; i < steps; i++) {
        const k = 1 + Math.floor((random() + 0.5) * 4);
        note(
          start + (chip ? i * 0.5 : [0.5, 1.75, 3][i]),
          chord[k] + (chip ? 0 : 12),
          beat * (chip ? 0.5 : 1.6),
          chip ? 0.19 : 0.085,
          chip ? "pulse" : "sine",
        );
      }
      for (let i = 0; i < 8; i++) {
        const offset = Math.round((start + i / 2) * beat * rate);
        for (let j = 0; j < rate * 0.14; j++) {
          const t = j / rate;
          samples[offset + j] +=
            (i % 4 === 0
              ? 0.26 * Math.sin(tau * (51 * t + 1.7 * (1 - Math.exp(-44 * t))))
              : random() * (i % 4 === 2 ? 0.17 : 0.06)) *
            Math.exp(-(i % 2 ? 85 : 28) * t);
        }
      }
    }
  }
  const buffer = new ArrayBuffer(44 + 2 * count),
    v = new DataView(buffer);
  const tag = (pos, s) =>
    [...s].forEach((c, i) => v.setUint8(pos + i, c.charCodeAt(0)));
  tag(0, "RIFF");
  tag(8, "WAVEfmt ");
  tag(36, "data");
  for (const [i, n] of [
    [4, buffer.byteLength - 8],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, 2 * count],
  ])
    v.setUint32(i, n, true);
  for (const [i, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(i, n, true);
  samples.forEach((n, i) =>
    v.setInt16(44 + 2 * i, Math.tanh(n * 1.7) * 32767, true),
  );
  return new Blob([buffer], { type: "audio/wav" });
}

export function score(mode, posts) {
  return renderScore(mode, soundtrack(mode, posts).seed);
}
