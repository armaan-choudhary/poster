import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle } from "react";
import "../styles/cassette.css";

function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const Cassette = forwardRef(function Cassette(
  { src, tape = "#f17b45", seconds = 0, muted = false, compact = false, onPlay, onPause, onEnded, onError },
  forwardedRef,
) {
  const audioRef = useRef();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(seconds || 0);

  useImperativeHandle(forwardedRef, () => ({
    play: () => audioRef.current?.play(),
    pause: () => audioRef.current?.pause(),
    get muted() {
      return audioRef.current?.muted ?? false;
    },
    set muted(v) {
      if (audioRef.current) audioRef.current.muted = v;
    },
  }));

  useEffect(() => {
    setPlaying(false);
    setTime(0);
    setDuration(seconds || 0);
  }, [src, seconds]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  const progress = duration > 0 ? Math.min(1, time / duration) : 0;

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().catch((err) => onError?.(err));
    else a.pause();
  }

  function scrub(e) {
    const a = audioRef.current;
    if (!a || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    a.currentTime = ratio * duration;
    setTime(a.currentTime);
  }

  return (
    <div
      className={
        "cas" + (playing ? " is-playing" : "") + (compact ? " is-compact" : "")
      }
      style={{ "--cas-tape": tape }}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        muted={muted}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.target.duration) && e.target.duration > 0)
            setDuration(e.target.duration);
        }}
        onTimeUpdate={(e) => setTime(e.target.currentTime)}
        onPlay={() => {
          setPlaying(true);
          onPlay?.();
        }}
        onPause={(e) => {
          setPlaying(false);
          onPause?.(e);
        }}
        onEnded={() => {
          setPlaying(false);
          setTime(0);
          onEnded?.();
        }}
        onError={(e) => {
          setPlaying(false);
          onError?.(e);
        }}
      />
      <div className="cas-label">
        <button
          type="button"
          className="cas-btn"
          aria-label={playing ? "Pause voice note" : "Play voice note"}
          onClick={toggle}
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <span className="cas-side">SIDE A</span>
        <span className="cas-time">
          {fmt(time)} / {fmt(duration)}
        </span>
      </div>
      <div className="cas-window">
        <span className="cas-reel" aria-hidden="true" />
        <div
          className="cas-track"
          role="slider"
          aria-label="Voice progress"
          aria-valuemin={0}
          aria-valuemax={Math.ceil(duration || 1)}
          aria-valuenow={Math.floor(time)}
          tabIndex={0}
          onClick={scrub}
        >
          <i style={{ width: progress * 100 + "%" }} />
        </div>
        <span className="cas-reel" aria-hidden="true" />
      </div>
    </div>
  );
});

export default Cassette;
