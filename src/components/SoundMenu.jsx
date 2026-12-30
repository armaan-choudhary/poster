import React, { useRef, useState } from "react";
import { soundtrack } from "../lib/soundscape.mjs";
export function SoundMenu({ track, setTrack, sfx, sound, posts }) {
  const input = useRef();
  const [error, warn] = useState("");
  function select(name, blob) {
    warn("");
    setTrack({ name, src: blob ? URL.createObjectURL(blob) : "" });
  }
  return (
    <>
      <section className="menu-group">
        <h3>Replay soundtrack</h3>
        <div className="settings">
          {["Off", "Rain", "Lo-fi", "Chiptune"].map((name) => (
            <button
              key={name}
              aria-pressed={track.name === name}
              onClick={() => {
                try {
                  localStorage.setItem("poster:track", name);
                } catch {}
                warn("");
                setTrack(soundtrack(name, posts));
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <input
          ref={input}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > 15000000)
              return warn("Use an audio clip under 15 MB.");
            try {
              localStorage.setItem("poster:track", "Off");
            } catch {}
            select(file.name, file);
          }}
        />
        <button onClick={() => input.current.click()}>
          Choose local audio
        </button>
        {track.src && (
          <>
            <small>{track.name}</small>
            <audio
              key={track.src}
              src={track.src}
              controls
              loop
              onError={() =>
                warn(
                  "This audio cannot play in your browser. Try a different track.",
                )
              }
            />
          </>
        )}
        <small>
          Music plays in Replay and is included in video exports. Preset loops
          are remembered; local audio lasts until you refresh.
        </small>
        {error && <small role="alert">{error}</small>}
      </section>
      <section className="menu-group">
        <button
          className="menu-option"
          aria-pressed={sfx}
          onClick={() => {
            localStorage.setItem("poster:sfx", sfx ? "off" : "on");
            sound(!sfx);
          }}
        >
          Button sounds <b>{sfx ? "On" : "Off"}</b>
        </button>
      </section>
    </>
  );
}
