import React, { useEffect, useState } from "react";
import Colors from "./Colors";
import { accents } from "../lib/colors.mjs";
import { toggleThread } from "../lib/studioThreads.mjs";

export function useThreads(state, edit, enabled) {
  const [start, pick] = useState(null);
  const [color, ink] = useState(accents[0]);
  const layers = state.layers.filter(l => !l.qr);
  const first = layers.find(l => l.id === start);
  const threads = state.threads || [];
  useEffect(() => { if (!enabled) pick(null); }, [enabled]);
  function tap(l) {
    if (!l || l.qr || first === l) return pick(null);
    if (!first) return pick(l.id);
    if (first.page !== l.page) return;
    edit({ threads: toggleThread(threads, first.id, l.id, color) });
    pick(null);
  }
  return { layers, first, tap, color, ink, threads, edit };
}

export default function StudioThreads({ model }) {
  const { layers, first, tap, color, ink, threads, edit } = model;
  return (
    <div className="studio-threads">
      <Colors label="Thread" colors={accents} value={color} onChange={ink} />
      <small aria-live="polite">
        {layers.length < 2 ? "Add at least two layers to connect them."
          : first ? "Layer " + (layers.indexOf(first) + 1) + " selected. Pick another" + (first.page == null ? "." : " on this slide.")
          : "Tap two layers to connect them. Repeat to detach."}
      </small>
      <div className="thread-targets">
        {layers.map((l, i) => (
          <button key={l.id} aria-pressed={l === first}
            disabled={!!first && first.page !== l.page} onClick={() => tap(l)}>
            {i+1} · {l.text || l.symbol || l.sticker || l.post?.author || l.scrap || l.type || "Photo"}
          </button>
        ))}
      </div>
      {threads.length > 0 && <button onClick={() => { tap(null); edit({threads: []}); }}>
        Clear threads ({threads.length})
      </button>}
    </div>
  );
}
