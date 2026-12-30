import { MAX_SLIDES, clamp } from "./postProject.mjs";

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTH_SHORT = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

const SEASONAL_NOTES = [
  ["fresh start", "slow mornings", "winter light"],
  ["short days", "little notes", "cold air, warm tea"],
  ["turning green", "new chapters", "first warmth"],
  ["rainy windows", "soft bloom", "spring breeze"],
  ["longer light", "open windows", "almost summer"],
  ["golden hour", "bright afternoons", "summer starts"],
  ["mid-summer", "late sunsets", "out all day"],
  ["warm nights", "salt & sun", "endless days"],
  ["back to routine", "crisp mornings", "amber light"],
  ["turning leaves", "sweater weather", "autumn frames"],
  ["early dusk", "quiet evenings", "cozy corners"],
  ["last pages", "year in rewind", "winter sparkle"],
];

const TAPE_COLORS = ["#f8e9ad", "#f7c8c8", "#c4e3d4", "#d8ccf6", "#f4d3b8", "#cfe4f7"];
const TAPE_PATTERNS = ["stripes", "dots", "grid", "gingham", "hearts"];
const STICKER_BADGES = [
  "Star", "Flower", "Heart", "Cherries", "Paper plane",
  "Sparkles", "Cloud", "Camera", "Headphones", "Coffee",
];

const yearlyStyles = {
  Scrapbook: {
    bg: "#f4e7d3",
    monthBgs: [
      "#edf1f4", "#f7e3e4", "#e7efe5", "#f3ece0", "#edf3ea", "#f8eed7",
      "#f6e5c8", "#f7e0d0", "#eee5d4", "#eed9c4", "#e3ddd7", "#e8eaf2",
    ],
    ink: "#3a261c",
    muted: "#7c5e4b",
    accent: "#c95833",
    accents: ["#c95833", "#b84a62", "#3b6e5c", "#a36a2c", "#5d5296"],
    line: "#c7b096",
    font: "Georgia",
    headingFonts: ["cursive", "Georgia", "Pixelify Sans"],
    frames: ["Polaroid", "White", "None"],
    masks: ["None", "None", "Torn", "Oval", "Arch"],
    texture: "Crumple",
    strength: 38,
    overlays: { leak: false, dust: true, halftone: false },
    tape: true,
    tilt: true,
  },
  Editorial: {
    bg: "#faf7ef",
    monthBgs: [
      "#f4f5f6", "#f9f3f2", "#f5f7f3", "#faf7ef", "#f4f6f5", "#fbf7ee",
      "#f8f4ea", "#faf2eb", "#f3f1ed", "#f5eee6", "#efece8", "#f0f1f5",
    ],
    ink: "#161514",
    muted: "#6b655e",
    accent: "#b52817",
    accents: ["#b52817", "#1f4e5f", "#7a3e28", "#2d2a3e"],
    line: "#d4ccc0",
    font: "Georgia",
    headingFonts: ["Georgia", "Impact", "monospace"],
    frames: ["None", "White", "None"],
    masks: ["None", "None", "None", "Arch", "Pill"],
    texture: "Plain",
    strength: 0,
    overlays: { leak: false, dust: false, halftone: false },
    tape: false,
    tilt: false,
  },
  Film: {
    bg: "#15141c",
    monthBgs: [
      "#141824", "#1b141c", "#141d1c", "#18151f", "#171c19", "#1d1815",
      "#1e1714", "#1b1318", "#18161a", "#1d1613", "#151419", "#121521",
    ],
    ink: "#faf3df",
    muted: "#a9a3b8",
    accent: "#ff8c42",
    accents: ["#ff8c42", "#ff7094", "#9edbc5", "#f6cb69"],
    line: "#403c52",
    font: "monospace",
    headingFonts: ["Pixelify Sans", "Georgia", "monospace"],
    frames: ["Film", "Polaroid", "None"],
    masks: ["None", "None", "Torn", "Oval"],
    texture: "Dots",
    strength: 28,
    overlays: { leak: true, dust: true, halftone: false },
    tape: false,
    tilt: true,
  },
  Pixel: {
    bg: "#231d44",
    monthBgs: [
      "#1e254a", "#311d42", "#173332", "#261f4d", "#1e3242", "#2e2445",
      "#213140", "#352142", "#1d2c36", "#2f2136", "#20223d", "#192040",
    ],
    ink: "#fff5b7",
    muted: "#b8aedd",
    accent: "#95fcdc",
    accents: ["#95fcdc", "#ffb8be", "#dbff69", "#89c2ff"],
    line: "#4c437a",
    font: "Pixelify Sans",
    headingFonts: ["Pixelify Sans", "monospace"],
    frames: ["White", "Film", "None"],
    masks: ["None", "None", "Pill", "Blob", "Star"],
    texture: "Grid",
    strength: 30,
    overlays: { leak: false, dust: false, halftone: true },
    tape: false,
    tilt: false,
  },
};

export const YEARLY_STYLES = Object.keys(yearlyStyles);

function makeRng(seed) {
  let s = (Math.floor(seed) || 1337) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

export function bucketByMonth(posts = [], year = new Date().getFullYear()) {
  const buckets = Array.from({ length: 12 }, () => []);
  for (const p of posts) {
    if (!p?.created) continue;
    const d = new Date(p.created);
    if (Number.isNaN(d.getTime()) || d.getFullYear() !== Number(year)) continue;
    buckets[d.getMonth()].push(p);
  }
  return buckets;
}

// Diverse layout recipes keyed by photo count so no two months feel identical.
function layoutOptions(n, topY, bottomY) {
  const h = bottomY - topY;
  const cy = topY + h / 2;
  if (n <= 1) {
    return [
      [[540, cy, 800, Math.min(820, h * 0.92)]],
      [[540, cy - h * 0.03, 880, Math.min(620, h * 0.72)]],
      [[540, cy, 640, Math.min(800, h * 0.9)]],
      [[480, cy + h * 0.02, 720, Math.min(760, h * 0.86)]],
    ];
  }
  if (n === 2) {
    return [
      // Asymmetric diagonal
      [
        [330, cy - h * 0.12, 480, h * 0.66],
        [750, cy + h * 0.12, 460, h * 0.64],
      ],
      // Top-bottom stacked
      [
        [520, topY + h * 0.27, 840, h * 0.45],
        [560, topY + h * 0.74, 800, h * 0.43],
      ],
      // Side by side split
      [
        [305, cy, 445, h * 0.82],
        [775, cy, 445, h * 0.82],
      ],
      // Hero + overlapping inset
      [
        [450, cy - h * 0.04, 680, h * 0.82],
        [800, topY + h * 0.72, 360, h * 0.44],
      ],
    ];
  }
  if (n === 3) {
    return [
      // Left hero + right stack
      [
        [330, cy, 480, h * 0.86],
        [785, topY + h * 0.27, 390, h * 0.44],
        [785, topY + h * 0.74, 390, h * 0.44],
      ],
      // Right hero + left stack
      [
        [295, topY + h * 0.27, 390, h * 0.44],
        [295, topY + h * 0.74, 390, h * 0.44],
        [750, cy, 480, h * 0.86],
      ],
      // Top banner + bottom pair
      [
        [540, topY + h * 0.27, 860, h * 0.46],
        [315, topY + h * 0.75, 420, h * 0.42],
        [765, topY + h * 0.75, 420, h * 0.42],
      ],
      // Vertical triptych strip
      [
        [220, cy, 285, h * 0.8],
        [540, cy - h * 0.03, 295, h * 0.84],
        [860, cy + h * 0.02, 285, h * 0.8],
      ],
    ];
  }
  // 4 photos
  return [
    // Classic 2x2
    [
      [305, topY + h * 0.26, 430, h * 0.44],
      [775, topY + h * 0.26, 430, h * 0.44],
      [305, topY + h * 0.74, 430, h * 0.44],
      [775, topY + h * 0.74, 430, h * 0.44],
    ],
    // Big top-left + mosaic
    [
      [365, topY + h * 0.34, 530, h * 0.6],
      [810, topY + h * 0.23, 330, h * 0.38],
      [810, topY + h * 0.65, 330, h * 0.42],
      [365, topY + h * 0.81, 530, h * 0.28],
    ],
    // Staggered film strip
    [
      [285, topY + h * 0.22, 390, h * 0.38],
      [760, topY + h * 0.3, 410, h * 0.4],
      [320, topY + h * 0.72, 400, h * 0.4],
      [795, topY + h * 0.78, 390, h * 0.38],
    ],
  ];
}

export function buildYearlyDump({
  year = new Date().getFullYear(),
  handle = "",
  posts = [],
  style = "Scrapbook",
  includeCoverOutro = true,
  includeEmpty = true,
  useWallMemories = true,
  inviteUrl = "",
  height = 1350,
  seed = Date.now(),
  minPhotosBySlide = null,
  makeId = () => crypto.randomUUID(),
} = {}) {
  const rng = makeRng(seed);
  const theme = yearlyStyles[style] || yearlyStyles.Scrapbook;
  const buckets = useWallMemories ? bucketByMonth(posts, year) : Array.from({ length: 12 }, () => []);
  const activeMonths = Array.from({ length: 12 }, (_, m) => m).filter(
    (m) => includeEmpty || buckets[m].length > 0,
  );
  const months = activeMonths.length ? activeMonths : Array.from({ length: 12 }, (_, m) => m);
  const maxMonths = includeCoverOutro ? MAX_SLIDES - 2 : MAX_SLIDES;
  const shownMonths = months.slice(0, maxMonths);
  const totalSlides = clamp(shownMonths.length + (includeCoverOutro ? 2 : 0), 1, MAX_SLIDES);

  const layers = [];
  const slideBg = {};
  const add = (page, obj) =>
    layers.push({
      id: makeId(),
      angle: 0,
      opacity: 100,
      shadow: false,
      x: page * 1080 + 540,
      y: height / 2,
      ...obj,
    });

  // Continuous horizontal timeline track bar spanning all month slides.
  const timelineY = Math.round(height * 0.905);
  const firstMonthSlide = includeCoverOutro ? 1 : 0;
  const lastMonthSlide = firstMonthSlide + shownMonths.length - 1;
  if (shownMonths.length > 1) {
    for (let s = firstMonthSlide; s <= lastMonthSlide; s++) {
      add(s, {
        type: "scrap",
        scrap: "Paper",
        color: theme.line,
        w: 1080,
        h: 6,
        y: timelineY,
        opacity: 75,
        locked: false,
      });
    }
  }

  // Slide 0: Cover slide
  if (includeCoverOutro) {
    const coverAccent = pick(theme.accents, rng);
    add(0, {
      type: "text",
      text: handle ? `@${handle}` : "PHOTO DUMP",
      font: "monospace",
      color: coverAccent,
      w: 700,
      h: 58,
      y: height * 0.22,
      letterSpacing: 6,
    });
    add(0, {
      type: "text",
      text: String(year),
      font: theme.headingFonts[0],
      color: theme.ink,
      bold: true,
      w: 900,
      h: height * 0.26,
      y: height * 0.42,
      shadow: style === "Pixel" || style === "Film",
    });
    add(0, {
      type: "text",
      text: pick(["twelve months\nin frames", "a year\nin snapshots", "all the little\nthings of " + year], rng),
      font: theme.font,
      italic: style === "Editorial" || style === "Scrapbook",
      color: theme.muted,
      w: 760,
      h: 120,
      y: height * 0.62,
      lineHeight: 1.25,
    });
    const yearCount = buckets.reduce((sum, b) => sum + b.length, 0);
    if (yearCount > 0) {
      add(0, {
        type: "text",
        text: `${yearCount} ${yearCount === 1 ? "memory" : "memories"} · ${months.length} ${months.length === 1 ? "month" : "months"}`,
        font: "monospace",
        color: coverAccent,
        box: style === "Film" || style === "Pixel" ? "dark" : "none",
        w: 640,
        h: 56,
        y: height * 0.76,
      });
    }
    add(0, {
      type: "scrap",
      scrap: "Arrow",
      color: coverAccent,
      w: 170,
      h: 76,
      x: 840,
      y: height * 0.87,
    });
  }

  let prevLayoutIdx = -1;
  let prevCount = -1;

  // Monthly timeline slides — varied compositions, frames, headers, palettes & accents!
  shownMonths.forEach((monthIdx, i) => {
    const page = firstMonthSlide + i;
    const monthName = MONTHS[monthIdx];
    const shortName = MONTH_SHORT[monthIdx];
    const items = buckets[monthIdx];
    const numLabel = `${String(monthIdx + 1).padStart(2, "0")} / 12`;
    const monthAccent = theme.accents[(monthIdx + Math.floor(rng() * 2)) % theme.accents.length];
    slideBg[page] = theme.monthBgs[monthIdx % theme.monthBgs.length];

    // Varied header alignment (never rigid)
    const align = pick(["center", "left", "right"], rng);
    const titleX = align === "left" ? 450 : align === "right" ? 630 : 540;
    const titleFont = pick(theme.headingFonts, rng);
    const titleTilt = theme.tilt ? Math.round((rng() - 0.5) * 6) : 0;

    add(page, {
      type: "text",
      text: `${numLabel}  ·  ${year}`,
      font: "monospace",
      color: monthAccent,
      align,
      x: page * 1080 + titleX,
      w: 760,
      h: 46,
      y: height * 0.066,
      letterSpacing: 4,
    });
    add(page, {
      type: "text",
      text: style === "Editorial" && rng() > 0.5 ? monthName.toUpperCase() : monthName,
      font: titleFont,
      color: theme.ink,
      align,
      x: page * 1080 + titleX,
      bold: titleFont !== "cursive",
      w: 840,
      h: height * 0.095,
      y: height * 0.132,
      angle: titleTilt,
    });

    // Pick a varied photo count (1–4) for blank months, honoring already-dropped photos.
    const topY = height * 0.21;
    const bottomY = height * 0.82;
    const minNeeded = minPhotosBySlide?.get?.(page) || 0;
    let mediaCount = items.length
      ? Math.min(4, Math.max(items.length, minNeeded))
      : minNeeded > 0
        ? Math.min(4, Math.max(minNeeded, pick([minNeeded, Math.min(4, minNeeded + 1)], rng)))
        : pick([1, 2, 2, 3, 3, 4], rng);
    if (!items.length && !minNeeded && mediaCount === prevCount) {
      mediaCount = (mediaCount % 4) + 1;
    }
    const candidates = layoutOptions(mediaCount, topY, bottomY);
    let layoutIdx = Math.floor(rng() * candidates.length);
    if (candidates.length > 1 && layoutIdx === prevLayoutIdx) {
      layoutIdx = (layoutIdx + 1) % candidates.length;
    }
    prevLayoutIdx = layoutIdx;
    prevCount = mediaCount;
    const slotRects = candidates[layoutIdx];
    const monthFrame = pick(theme.frames, rng);

    slotRects.forEach(([sx, sy, sw, sh], slotIdx) => {
      const mem = items[slotIdx];
      const jitterX = theme.tilt ? Math.round((rng() - 0.5) * 28) : 0;
      const jitterY = theme.tilt ? Math.round((rng() - 0.5) * 22) : 0;
      const tilt = theme.tilt ? Math.round((rng() - 0.5) * 10) : 0;
      const frame = rng() > 0.7 ? pick(theme.frames, rng) : monthFrame;
      const mask = slotIdx === 0 && rng() > 0.45 ? pick(theme.masks, rng) : "None";
      const cx = page * 1080 + clamp(sx + jitterX, sw / 2 + 24, 1080 - sw / 2 - 24);
      const cy = clamp(sy + jitterY, topY + sh / 2 - 12, bottomY - sh / 2 + 12);

      if (!mem) {
        add(page, {
          type: "photo",
          src: null,
          x: cx,
          y: cy,
          w: sw,
          h: sh,
          angle: tilt,
          frame,
          mask,
          shadow: frame !== "None" || mask !== "None",
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else if (mem.type === "Voice") {
        add(page, {
          type: "cassette",
          x: cx,
          y: cy,
          w: Math.min(sw, 620),
          h: Math.min(sh, 310),
          angle: tilt,
          shadow: true,
          title: (mem.text || "Voice memo").slice(0, 38),
          author: mem.author || "Anonymous",
          seconds: Number(mem.seconds) || 0,
          accent: monthAccent,
        });
      } else if (["Photo", "Doodle"].includes(mem.type) && mem.src) {
        add(page, {
          type: "photo",
          src: mem.src,
          x: cx,
          y: cy,
          w: sw,
          h: sh,
          angle: tilt,
          frame,
          mask,
          shadow: frame !== "None" || mask !== "None",
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else {
        add(page, {
          type: "scrap",
          scrap: "Paper",
          color: mem.style?.paper || "#fffdf3",
          x: cx,
          y: cy,
          w: sw,
          h: Math.min(sh, 360),
          angle: tilt,
          shadow: true,
        });
        add(page, {
          type: "text",
          text: (mem.text || mem.type).slice(0, 120),
          font: theme.font,
          color: mem.style?.ink || "#252033",
          x: cx,
          y: cy,
          w: sw - 56,
          h: Math.min(sh, 260),
          angle: tilt,
        });
      }

      if (theme.tape && rng() > 0.35) {
        add(page, {
          type: "scrap",
          scrap: "Tape",
          pattern: pick(TAPE_PATTERNS, rng),
          color: pick(TAPE_COLORS, rng),
          x: cx + Math.round((rng() - 0.5) * 40),
          y: cy - sh / 2 + 4,
          w: Math.min(190, sw * (0.38 + rng() * 0.16)),
          h: 40 + Math.round(rng() * 12),
          angle: Math.round((rng() - 0.5) * 26),
          opacity: 84,
        });
      }
    });

    // Occasional charming corner stamp, ticket, or sticker accent
    const decorRoll = rng();
    const cornerLeft = rng() > 0.5;
    if (decorRoll > 0.38) {
      const dx = page * 1080 + (cornerLeft ? 128 : 952);
      const dy = rng() > 0.5 ? height * 0.145 : height * 0.815;
      if (decorRoll > 0.72) {
        add(page, {
          type: "scrap",
          scrap: "Stamp",
          stampText: shortName,
          color: monthAccent,
          x: dx,
          y: dy,
          w: 112,
          h: 132,
          angle: Math.round((rng() - 0.5) * 26),
          opacity: 92,
        });
      } else if (decorRoll > 0.54) {
        add(page, {
          type: "scrap",
          scrap: "Ticket",
          ticketText: `${shortName} ${String(year).slice(-2)}`,
          color: pick(TAPE_COLORS, rng),
          x: page * 1080 + (cornerLeft ? 165 : 915),
          y: height * 0.81,
          w: 195,
          h: 88,
          angle: Math.round((rng() - 0.5) * 18),
          opacity: 94,
        });
      } else {
        add(page, {
          type: "sticker",
          symbol: pick(STICKER_BADGES, rng),
          x: dx,
          y: dy,
          w: 96 + Math.round(rng() * 34),
          h: 96 + Math.round(rng() * 34),
          angle: Math.round((rng() - 0.5) * 28),
        });
      }
    }

    // Seasonal caption line above the timeline
    const seasonal = pick(SEASONAL_NOTES[monthIdx], rng);
    const caption = items.length
      ? `${items.length} ${items.length === 1 ? "moment" : "moments"} · ${seasonal}`
      : seasonal;
    add(page, {
      type: "text",
      text: caption,
      font: theme.font,
      italic: true,
      color: theme.muted,
      w: 820,
      h: 48,
      y: height * 0.855,
    });

    // Active timeline dot & mini month strip
    add(page, {
      type: "scrap",
      scrap: "Star",
      color: monthAccent,
      x: page * 1080 + 540,
      y: timelineY,
      w: 44,
      h: 44,
      angle: Math.round(rng() * 36),
    });
    const prevLbl = i > 0 ? `← ${MONTH_SHORT[shownMonths[i - 1]]}` : "";
    const nextLbl = i < shownMonths.length - 1 ? `${MONTH_SHORT[shownMonths[i + 1]]} →` : "";
    add(page, {
      type: "text",
      text: `${prevLbl ? prevLbl + "    ·    " : ""}${shortName}${nextLbl ? "    ·    " + nextLbl : ""}`,
      font: "monospace",
      bold: true,
      color: theme.ink,
      w: 840,
      h: 42,
      y: height * 0.955,
      letterSpacing: 3,
    });
  });

  // Final slide: Outro
  if (includeCoverOutro) {
    const last = totalSlides - 1;
    const outroAccent = pick(theme.accents, rng);
    add(last, {
      type: "text",
      text: `That was\n${year}.`,
      font: theme.headingFonts[0],
      bold: true,
      color: theme.ink,
      w: 860,
      h: height * 0.24,
      y: inviteUrl ? height * 0.24 : height * 0.42,
      lineHeight: 1.08,
    });
    if (inviteUrl) {
      add(last, {
        type: "qr",
        url: inviteUrl,
        w: 420,
        h: 420,
        y: height * 0.56,
        bg: "#ffe9cb",
        fg: "#101421",
        shadow: true,
      });
      add(last, {
        type: "text",
        text: `Here’s to ${Number(year) + 1} · leave a memory`,
        font: "monospace",
        color: outroAccent,
        w: 820,
        h: 54,
        y: height * 0.84,
      });
    } else {
      add(last, {
        type: "text",
        text: `See you in ${Number(year) + 1}.`,
        font: theme.font,
        italic: true,
        color: theme.muted,
        w: 760,
        h: 82,
        y: height * 0.62,
      });
    }
  }

  return {
    name: `${year} dump`,
    bg: theme.bg,
    slideBg,
    height,
    count: totalSlides,
    independent: false,
    texture: theme.texture,
    strength: theme.strength,
    overlays: { ...theme.overlays },
    layers,
    threads: [],
    demo: false,
    yearlyDump: { year, style, includeCoverOutro, includeEmpty, useWallMemories },
  };
}

/**
 * Re-rolls a Yearly Dump carousel with a fresh seed while preserving
 * any photos the user has already dropped into each month slide.
 */
export function randomizeYearlyDump(
  project,
  { posts = [], inviteUrl = "", seed = Date.now() ^ Math.floor(Math.random() * 1e9), makeId = () => crypto.randomUUID() } = {},
) {
  const meta = project.yearlyDump;
  if (!meta) return project;
  const firstMonth = meta.includeCoverOutro ? 1 : 0;
  const monthCount = project.count - (meta.includeCoverOutro ? 2 : 0);

  // Capture user-placed photos per month slide so re-rolling never loses them.
  const photosBySlide = new Map();
  for (const l of project.layers) {
    if (l.type !== "photo" || !l.src) continue;
    const p = Math.floor(l.x / 1080);
    if (p < firstMonth || p >= firstMonth + monthCount) continue;
    if (!photosBySlide.has(p)) photosBySlide.set(p, []);
    photosBySlide.get(p).push(l.src);
  }

  const minPhotosBySlide = new Map();
  for (const [p, arr] of photosBySlide) minPhotosBySlide.set(p, arr.length);

  const next = buildYearlyDump({
    ...meta,
    posts,
    inviteUrl,
    height: project.height,
    seed,
    minPhotosBySlide,
    makeId,
  });

  // Restore saved photos into the new randomized slots for each month.
  const used = new Map();
  const layers = next.layers.map((l) => {
    if (l.type !== "photo") return l;
    const p = Math.floor(l.x / 1080);
    const saved = photosBySlide.get(p);
    if (!saved?.length) return l;
    const idx = used.get(p) || 0;
    if (idx >= saved.length) return l;
    used.set(p, idx + 1);
    return { ...l, src: saved[idx] };
  });

  return { ...next, layers, name: project.name || next.name };
}
