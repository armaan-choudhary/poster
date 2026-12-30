import skylineUrl from "../../assets/backdrops/skyline.webp";
import moonriseUrl from "../../assets/backdrops/moonrise.webp";
import sunsetUrl from "../../assets/backdrops/sunset.webp";
import hillsUrl from "../../assets/backdrops/hills.webp";
import cloudsUrl from "../../assets/backdrops/clouds.webp";
import sakuraUrl from "../../assets/backdrops/sakura.webp";
import trainUrl from "../../assets/backdrops/train.webp";
import campfireUrl from "../../assets/backdrops/campfire.webp";
import auroraUrl from "../../assets/backdrops/aurora.webp";
import desertUrl from "../../assets/backdrops/desert.webp";
import reefUrl from "../../assets/backdrops/reef.webp";
import orbitUrl from "../../assets/backdrops/orbit.webp";
import rainUrl from "../../assets/backdrops/rain.webp";
import beaconUrl from "../../assets/backdrops/beacon.webp";

export const sceneUrls = {
  Aurora: auroraUrl,
  Rain: rainUrl,
  Orbit: orbitUrl,
  Reef: reefUrl,
  Desert: desertUrl,
  Beacon: beaconUrl,
  Skyline: skylineUrl,
  Moonrise: moonriseUrl,
  Sunset: sunsetUrl,
  Hills: hillsUrl,
  Clouds: cloudsUrl,
  Sakura: sakuraUrl,
  Train: trainUrl,
  Campfire: campfireUrl,
};

const decoded = new Map();
const pending = new Map();

export function loadBackdrop(style) {
  const url = sceneUrls[style];
  if (!url) return Promise.resolve(null);
  if (decoded.has(style)) return Promise.resolve(decoded.get(style));
  if (pending.has(style)) return pending.get(style);
  const job = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      decoded.set(style, img);
      pending.delete(style);
      resolve(img);
    };
    img.onerror = (err) => {
      pending.delete(style);
      reject(err);
    };
    img.src = url;
  });
  pending.set(style, job);
  return job;
}

// Keep square 8x8 pixel blocks on every 1080px-wide export format by cropping from the sky down.
function drawPixelScene(g, height, img) {
  const srcW = 135;
  const srcH = Math.min(240, Math.round((height / 1080) * srcW));
  const srcY = Math.max(0, 240 - srcH);
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, srcY, srcW, srcH, 0, 0, 1080, height);
}

// All decoration lives on the output canvas so downloads match the editor.
export function backdrop(g, height, style, edge = "both") {
  g.save();
  const img = decoded.get(style);
  if (img) {
    drawPixelScene(g, height, img);
  }
  if (style === "Film") {
    const glow = g.createRadialGradient(
      50,
      height * 0.86,
      0,
      50,
      height * 0.86,
      840,
    );
    glow.addColorStop(0, "#ff763754");
    glow.addColorStop(1, "#ac456200");
    g.fillStyle = glow;
    g.fillRect(0, 0, 1080, height);
    const sides =
      edge === "left" ? [0] : edge === "right" ? [1014] : edge === "none" ? [] : [0, 1014];
    for (const side of sides) {
      g.fillStyle = "#090a12";
      g.fillRect(side, 0, 66, height);
      g.fillStyle = "#ffe4bb";
      for (let y = 16; y < height; y += 64) g.fillRect(side + 15, y, 36, 28);
    }
    g.fillStyle = "#f99e59";
    g.font = "bold 21px monospace";
    if (edge === "both" || edge === "left") g.fillText("POSTER  400    ▸   01", 88, 42);
    if (edge === "both" || edge === "right") g.fillText("36 EXP.    +", 812, height - 24);
    g.strokeStyle = "#ffd7ba40";
    g.lineWidth = 3;
    const x0 = edge === "both" || edge === "left" ? 83 : 0;
    const x1 = edge === "both" || edge === "right" ? 997 : 1080;
    g.strokeRect(x0, 64, x1 - x0, height - 128);
  }
  if (style === "Scrapbook") {
    g.fillStyle = "#9484af33";
    for (let x = 0; x < 1080; x += 48) g.fillRect(x, 0, 2, height);
    for (let y = 0; y < height; y += 48) g.fillRect(0, y, 1080, 2);
    for (const [x, y, r, color] of [
      [44, 66, -0.56, "#ffb772"],
      [1008, height - 52, -0.52, "#92cfc3"],
      [1012, 55, 0.63, "#baace8"],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(r);
      g.fillStyle = color;
      g.fillRect(-152, -36, 304, 72);
      g.fillStyle = "#13132655";
      for (let i = -135; i < 152; i += 28) g.fillRect(i, -35, 10, 70);
      g.restore();
    }
    g.font = "66px monospace";
    g.fillStyle = "#ffad5d";
    g.fillText("✦", 72, height - 92);
    g.fillText("✶", 939, 232);
  }
  g.restore();
}
