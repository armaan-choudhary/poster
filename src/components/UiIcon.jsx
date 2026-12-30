import React from "react";
import sheet from "../../assets/ui-icons.webp";
import "../styles/uiIcons.css";

const ICON_NAMES = [
  "design", "photos", "text", "stickers",
  "draw", "threads", "layers", "wall",
  "memories", "replay", "share", "appearance",
  "audio", "settings", "fullscreen", "collapse",
];

const backgroundImage = `url("${sheet}")`;

export default function UiIcon({ name, size = 18, className = "" }) {
  const index = ICON_NAMES.indexOf(name);
  if (index < 0) return null;
  const col = index % 4;
  const row = Math.floor(index / 4);
  return (
    <span
      className={`ui-icon ${className}`.trim()}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage,
        backgroundPosition: `${(col * 100) / 3}% ${(row * 100) / 3}%`,
      }}
    />
  );
}
