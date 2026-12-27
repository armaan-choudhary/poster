import React, { useState } from "react";
import skylineUrl from "../../assets/backdrops/skyline.webp";
import "../styles/hero.css";

import { Sticker } from "./Sticker";

function PixelCat() {
  const art = [
    "  b        b  ",
    " bpb      bpb ",
    " bppb    bppb ",
    " bbbbbbbbbbbb ",
    " bwwwwwwwwwwb ",
    " bwwbwwwwbwwb ",
    " bwwwwwwwwwwb ",
    "bbwwwbppbwwwbb",
    " bwwwwbbwwwwb ",
    "bbwwwwwwwwwwbb",
    "  bwwwwwwwwb  ",
    "   bbbbbbbb   ",
  ];
  const palette = {
    b: "#382938",
    w: "#fffdf3",
    p: "#f48aa4",
  };
  return (
    <svg
      className="hw-cat"
      viewBox={`0 0 ${art[0].length} ${art.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {art.map((row, y) =>
        [...row].map(
          (ch, x) =>
            palette[ch] && (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width="1"
                height="1"
                fill={palette[ch]}
              />
            ),
        ),
      )}
    </svg>
  );
}

export default function HeroWall() {
  const [playing, setPlaying] = useState(true);

  return (
    <div
      className="hero-wall"
      role="img"
      aria-label="A pixel-art memory wall with a rooftop sunset photo, a handwritten note, a cat doodle, and a spinning voice cassette"
    >
      <svg
        className="hw-threads"
        viewBox="0 0 100 94"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M27 22 Q50 10 73 20"
          fill="none"
          stroke="#f17b45"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d="M72 34 Q82 50 74 66"
          fill="none"
          stroke="#8de5bd"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d="M26 36 Q16 54 27 68"
          fill="none"
          stroke="#e786b7"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <rect x="25.5" y="20.5" width="2.4" height="2.4" fill="#ffe9cb" />
        <rect x="71.5" y="18.5" width="2.4" height="2.4" fill="#ffe9cb" />
        <rect x="72.5" y="64.5" width="2.4" height="2.4" fill="#ffe9cb" />
        <rect x="25.5" y="66.5" width="2.4" height="2.4" fill="#ffe9cb" />
      </svg>

      <article className="hw-card hw-note">
        <span className="hw-tape" style={{ background: "#f17b45" }} />
        <p className="hw-body">
          missed the last train, ate Maggi at 2am on the stairs
        </p>
        <span className="hw-author">— Maya</span>
      </article>

      <article className="hw-card hw-photo">
        <span className="hw-tape" style={{ background: "#7ca6c9" }} />
        <div className="hw-frame">
          <img src={skylineUrl} alt="" draggable="false" />
        </div>
        <p className="hw-body">best 10 mins of oct.</p>
        <span className="hw-author">— Arjun</span>
      </article>

      <article className={"hw-card hw-voice" + (playing ? " is-playing" : "")}>
        <span className="hw-tape" style={{ background: "#f17b45" }} />
        <button
          type="button"
          className="hw-cassette"
          aria-pressed={playing}
          aria-label={playing ? "Pause demo cassette" : "Play demo cassette"}
          onClick={() => setPlaying((v) => !v)}
        >
          <span className="hw-cas-top">
            <span>{playing ? "▶" : "❚❚"} SIDE A</span>
            <span>0:18</span>
          </span>
          <span className="hw-cas-win" aria-hidden="true">
            <span className="hw-reel" />
            <span className="hw-cas-bar">
              <i />
            </span>
            <span className="hw-reel" />
          </span>
        </button>
        <p className="hw-body">hostel anthem hum</p>
        <span className="hw-author">— Zoya</span>
      </article>

      <article className="hw-card hw-doodle">
        <span className="hw-tape" style={{ background: "#7ca87c" }} />
        <div className="hw-sketch">
          <PixelCat />
          <Sticker className="hw-mini-heart" symbol="Heart" />
        </div>
        <p className="hw-body">9am lecture sketch</p>
        <span className="hw-author">— Brijesh</span>
      </article>

      <span className="hw-sticker hw-st-star" aria-hidden="true">
        <Sticker symbol="Star" />
      </span>
      <span className="hw-sticker hw-st-cam" aria-hidden="true">
        <Sticker symbol="Camera" />
      </span>
      <span className="hw-sticker hw-st-heart" aria-hidden="true">
        <Sticker symbol="Heart" />
      </span>
      <span className="hw-sticker hw-st-ticket" aria-hidden="true">
        <Sticker symbol="Ticket" />
      </span>
    </div>
  );
}
