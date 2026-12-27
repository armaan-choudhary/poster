// Short interface sounds, activated by an explicit preference.
let context;
export function tick() {
  if (!window.AudioContext || localStorage.getItem("poster:sfx") !== "on")
    return;
  context ??= new AudioContext();
  if (context.state === "suspended") context.resume();
  const osc = context.createOscillator(),
    gain = context.createGain(),
    start = context.currentTime;
  osc.type = "square";
  osc.frequency.setValueAtTime(680, start);
  osc.frequency.exponentialRampToValueAtTime(310, start + 0.05);
  gain.gain.setValueAtTime(0.033, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.05);
  osc.connect(gain).connect(context.destination);
  osc.start();
  osc.stop(start + 0.055);
}
