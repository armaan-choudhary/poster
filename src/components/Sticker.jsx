import React from "react";
import "../styles/stickers.css";
import { stickers, sheet, cell } from "../lib/stickers";

const backgroundImage = `url("${sheet}")`;

export function Sticker({ symbol, className = "" }) {
  const pos = cell(symbol);
  if (!pos) return null;
  return (
    <span
      className={`poster-sticker ${className}`}
      role="img"
      aria-label={symbol}
      style={{
        backgroundImage,
        backgroundPosition: `${(pos[0] * 100) / 3}% ${(pos[1] * 100) / 3}%`,
      }}
    />
  );
}

export function StickerPicker({ className, onPick, disabled = false }) {
  return (
    <div className={className} role="group" aria-label="Choose a sticker">
      {stickers.map((symbol) => (
        <button
          key={symbol}
          type="button"
          disabled={disabled}
          aria-label={symbol}
          title={symbol}
          onClick={() => onPick(symbol)}
        >
          <Sticker symbol={symbol} />
        </button>
      ))}
    </div>
  );
}
