import React, { useState } from "react";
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
        backgroundPosition: `${(pos[0] * 100) / 3}% ${(pos[1] * 100) / 7}%`,
      }}
    />
  );
}

export function StickerPicker({ className, onPick, disabled = false }) {
  const [page, setPage] = useState(0);
  return (
    <div className={className} role="group" aria-label="Choose a sticker">
      <div className="sticker-pages">
        {["Originals", "Animals & more"].map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={page === i}
            onClick={() => setPage(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {stickers.slice(page * 16, page * 16 + 16).map((symbol) => (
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
