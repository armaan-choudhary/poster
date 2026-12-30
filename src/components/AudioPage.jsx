import React, { useRef, useState } from "react";

export default function AudioPage({
  track,
  onSelectPreset,
  onSelectLocalAudio,
  sfx,
  onToggleSfx,
}) {
  const inputRef = useRef(null);
  const [error, setError] = useState("");
  const presets = ["Off", "Rain", "Lo-fi", "Chiptune"];

  return (
    <main className="owner-page">
      <div className="owner-page-inner">
        <header className="owner-page-head">
          <div>
            <h1 tabIndex={-1}>Audio</h1>
            <p>Global soundtrack for Replay and sound effects across Poster.</p>
          </div>
        </header>

        <section className="page-card">
          <h2>Replay soundtrack</h2>
          <div className="settings">
            {presets.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={track.name === name}
                onClick={() => {
                  setError("");
                  onSelectPreset(name);
                }}
              >
                {name}
              </button>
            ))}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > 15000000) {
                setError("Use an audio clip under 15 MB.");
                return;
              }
              setError("");
              onSelectLocalAudio(file);
            }}
          />

          <div className="page-actions-row">
            <button type="button" onClick={() => inputRef.current?.click()}>
              Choose local audio (≤ 15 MB)
            </button>
            {track.src && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  onSelectPreset("Off");
                }}
              >
                Clear track
              </button>
            )}
          </div>

          {track.src && (
            <>
              <small>Current track: {track.name}</small>
              <audio
                key={track.src}
                src={track.src}
                controls
                loop
                onError={() =>
                  setError(
                    "This audio cannot play in your browser. Try a different track.",
                  )
                }
              />
            </>
          )}

          <small>
            Preset loops are remembered across refreshes. Local audio plays in
            Replay and Replay video exports until you refresh. Studio carousel
            video exports support built-in presets (Off, Rain, Lo-fi, Chiptune)
            only.
          </small>
          {error && <small role="alert">{error}</small>}
        </section>

        <section className="page-card">
          <h2>Interface sound effects</h2>
          <div className="page-actions-row" style={{ justifyContent: "space-between" }}>
            <p>Play a subtle click sound when pressing buttons.</p>
            <button
              type="button"
              aria-pressed={sfx}
              className={sfx ? "hot" : ""}
              onClick={onToggleSfx}
            >
              Button sounds: {sfx ? "On" : "Off"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
