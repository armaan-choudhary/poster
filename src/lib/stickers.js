import sheet from "../../assets/stickers.webp";

// Row-major order in the atlas. Names are persisted on existing walls.
export const stickers = [
  "Camera",
  "Cassette",
  "Coffee",
  "Vinyl",
  "Heart",
  "Star",
  "Moon",
  "Cloud",
  "Flower",
  "Paper plane",
  "Ticket",
  "Bolt",
  "Cone",
  "Disk",
  "Skateboard",
  "Instant photo",
  "Cat", "Dog", "Penguin", "Frog",
  "Rabbit", "Fox", "Bear", "Goldfish",
  "Mushroom", "Cherries", "Cactus", "Sunflower",
  "Headphones", "Gamepad", "Sneaker", "Planet",
];
export { sheet };
const side = 4;

export function cell(symbol) {
  const index = stickers.indexOf(symbol);
  if (index < 0) return null;
  return [index % side, Math.floor(index / side)];
}

let pending;
export function loadStickers() {
  if (!pending) {
    const img = new Image();
    img.src = sheet;
    pending = img
      .decode()
      .then(() => img)
      .catch((error) => {
        pending = undefined;
        throw error;
      });
  }
  return pending;
}

export function drawSticker(g, atlas, symbol, size) {
  const pos = cell(symbol);
  if (!pos) return;
  const tile = atlas.naturalWidth / side;
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(
    atlas,
    pos[0] * tile,
    pos[1] * tile,
    tile,
    tile,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  g.restore();
}
