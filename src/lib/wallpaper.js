import rooftops from "../../assets/wallpapers/rooftops.webp";
import garden from "../../assets/wallpapers/garden.webp";
import cafe from "../../assets/wallpapers/cafe.webp";
import studio from "../../assets/wallpapers/studio.webp";

const tiles = {
  Rooftops: rooftops,
  Garden: garden,
  Cafe: cafe,
  Studio: studio,
};

export function tile(name) {
  return tiles[name] || rooftops;
}
