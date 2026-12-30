import React from "react";

const PATHS = {
  wall: (
    <>
      <rect x="3" y="3" width="8" height="8" />
      <rect x="13" y="3" width="8" height="6" />
      <rect x="3" y="13" width="8" height="8" />
      <rect x="13" y="11" width="8" height="10" />
    </>
  ),
  memories: (
    <>
      <rect x="3" y="4" width="4" height="4" />
      <path d="M10 6h11" />
      <rect x="3" y="10" width="4" height="4" />
      <path d="M10 12h11" />
      <rect x="3" y="16" width="4" height="4" />
      <path d="M10 18h11" />
    </>
  ),
  studio: (
    <>
      <path d="M4 20h4l11-11-4-4L4 16v4Z" />
      <path d="m13 7 4 4" />
    </>
  ),
  replay: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="m10 8.5 6 3.5-6 3.5v-7Z" fill="currentColor" stroke="none" />
    </>
  ),
  share: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 10 14" />
      <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </>
  ),
  appearance: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 0 0 17V3.5Z" fill="currentColor" stroke="none" />
    </>
  ),
  audio: (
    <>
      <path d="M9 17.5V6l11-2v11.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="17.5" cy="15.5" r="2.5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
    </>
  ),
  fullscreen: (
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  ),
  exitFullscreen: (
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  ),
  collapse: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16" />
      <path d="m15 9-3 3 3 3" />
    </>
  ),
  expand: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16" />
      <path d="m13 9 3 3-3 3" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  design: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <path d="M10 3v18M10 12h11" />
    </>
  ),
  photos: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <circle cx="8.5" cy="9" r="1.5" fill="currentColor" stroke="none" />
      <path d="m4 17 5-5 4 4 3-3 4 4" />
    </>
  ),
  text: (
    <>
      <path d="M4 19 8.5 6h1L14 19" />
      <path d="M5.7 15h6.6" />
      <path d="M16 12c.8-.9 2-1.2 3-.8 1 .4 1.5 1.3 1.5 2.5V19" />
      <path d="M20.5 15.5c-1.8-.4-4.5-.2-4.5 1.8 0 1.2 1 1.9 2.2 1.9 1.2 0 2-.7 2.3-1.4" />
    </>
  ),
  stickers: (
    <path d="m12 3 2.3 6.2L20.5 11.5l-6.2 2.3L12 20l-2.3-6.2L3.5 11.5l6.2-2.3L12 3Z" />
  ),
  draw: (
    <>
      <path d="M4 20h4l11-11-4-4L4 16v4Z" />
      <path d="m13 7 4 4" />
    </>
  ),
  threads: (
    <>
      <circle cx="5.5" cy="6.5" r="2" />
      <circle cx="18.5" cy="17.5" r="2" />
      <path d="M7.5 6.5c4.5 0 1 11 9 11" />
    </>
  ),
  layers: (
    <>
      <path d="m12 4 9 4.5-9 4.5-9-4.5L12 4Z" />
      <path d="m3 12.5 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="1" />
      <path d="M9.33 4v16M14.66 4v16M4 9.33h16M4 14.66h16" />
    </>
  ),
  undo: (
    <>
      <path d="M9 7 4 12l5 5" />
      <path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -2) scale(1 .85)" />
    </>
  ),
  redo: (
    <>
      <path d="m15 7 5 5-5 5" />
      <path d="M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -2) scale(1 .85)" />
    </>
  ),
  minus: <path d="M6 12h12" />,
  plus: <path d="M12 6v12M6 12h12" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  shuffle: (
    <>
      <path d="M16 4h4v4M4 20l16-16" />
      <path d="M20 16v4h-4M14.5 14.5 20 20M4 4l5.5 5.5" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="1.5" />
      <path d="M6.5 9.5h1M10.5 9.5h1M14.5 9.5h1M17.5 9.5h0M6.5 13h1M10.5 13h1M14.5 13h3M8.5 15.8h7" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.7A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a18.2 18.2 0 0 1-3.1 4" />
      <path d="M6.6 6.6A18.2 18.2 0 0 0 2 12s3.8 6.5 10 6.5a10 10 0 0 0 4.4-1" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="1" />
      <path d="M8 11V8a4 4 0 0 1 7.6-1.7" />
    </>
  ),
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  grip: (
    <>
      <circle cx="9" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  star: (
    <path d="m12 3.5 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.5Z" />
  ),
  starFilled: (
    <path
      d="m12 3.5 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.5Z"
      fill="currentColor"
    />
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="1" />
      <path d="M15.5 8.5V4.5a1 1 0 0 0-1-1H4.5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />
    </>
  ),
  crop: (
    <>
      <path d="M6.5 2.5v15h15" />
      <path d="M2.5 6.5h15v15" />
    </>
  ),
};

export default function Icon({ name, size = 18, className = "" }) {
  const content = PATHS[name];
  if (!content) return null;
  return (
    <svg
      className={`ui-svg-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
    >
      {content}
    </svg>
  );
}
