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

const SEASON_ARCS = [
  "WINTER ARC", "WINTER ARC", "SPRING EDIT", "SPRING EDIT",
  "SPRING EDIT", "SUMMER LORE", "SUMMER LORE", "SUMMER LORE",
  "AUTUMN EDIT", "AUTUMN EDIT", "AUTUMN EDIT", "END OF ROLL",
];

const TAPE_COLORS = ["#f8e9ad", "#f7c8c8", "#c4e3d4", "#d8ccf6", "#f4d3b8", "#cfe4f7"];
const TAPE_PATTERNS = ["stripes", "dots", "grid", "gingham", "hearts"];
const STICKER_BADGES = [
  "Star", "Flower", "Heart", "Cherries", "Paper plane",
  "Sparkles", "Cloud", "Camera", "Headphones", "Coffee",
];

const yearlyStyles = {
  Scrapbook: {
    bg: "linear-gradient(155deg, #f5e6d0, #ead4bc)",
    monthBgs: [
      "linear-gradient(160deg, #e7eef5, #f5efe6)",
      "linear-gradient(160deg, #f7dce0, #f5eee4)",
      "linear-gradient(160deg, #ddece0, #f3eedf)",
      "linear-gradient(160deg, #eee4f2, #f5ead8)",
      "linear-gradient(160deg, #dfefe4, #f6f0dc)",
      "linear-gradient(160deg, #fae8c8, #f2d9b8)",
      "linear-gradient(160deg, #f7d9b5, #f2e8cf)",
      "linear-gradient(160deg, #f8d2bc, #efe1cb)",
      "linear-gradient(160deg, #eadbc4, #f4ece0)",
      "linear-gradient(160deg, #eccab0, #f2e0c8)",
      "linear-gradient(160deg, #ded4cc, #ebe2d9)",
      "linear-gradient(160deg, #dfe4f0, #f1ebf0)",
    ],
    ink: "#2e1d15",
    watermark: "#c8b39b",
    muted: "#725544",
    accent: "#c95833",
    accents: ["#c95833", "#b84a62", "#2f6b53", "#a86424", "#5b4f96"],
    line: "#bfa68b",
    threadColors: ["#c95833", "#2f6b53", "#b84a62", "#a86424"],
    font: "Georgia",
    headingFonts: ["cursive", "Georgia", "Pixelify Sans"],
    frames: ["Polaroid", "Polaroid", "White", "None"],
    masks: ["None", "None", "Torn", "Oval", "Arch"],
    filters: ["Warm", "Vintage", "Fade", "Original"],
    texture: "Crumple",
    strength: 38,
    grain: 14,
    overlays: { leak: false, dust: true, halftone: false },
    tape: true,
    tilt: true,
    threads: true,
  },
  Editorial: {
    bg: "linear-gradient(180deg, #faf7ef, #ece6da)",
    monthBgs: [
      "linear-gradient(180deg, #f4f5f7, #e6e9ee)",
      "linear-gradient(180deg, #faf3f2, #ede2e0)",
      "linear-gradient(180deg, #f4f7f3, #e4ebe3)",
      "linear-gradient(180deg, #faf7ef, #ede6d9)",
      "linear-gradient(180deg, #f3f6f6, #e2e9e9)",
      "linear-gradient(180deg, #fbf6ec, #f0e4ce)",
      "linear-gradient(180deg, #f8f2e6, #ebd9bd)",
      "linear-gradient(180deg, #faf0e8, #edd9c8)",
      "linear-gradient(180deg, #f2efe9, #e5dfd5)",
      "linear-gradient(180deg, #f5ece2, #e6d4c0)",
      "linear-gradient(180deg, #eeebe6, #dfd9d1)",
      "linear-gradient(180deg, #eff0f6, #dfe2ec)",
    ],
    ink: "#141312",
    watermark: "#d7cfc2",
    muted: "#5f5850",
    accent: "#b52817",
    accents: ["#b52817", "#1b4d5c", "#7a3b24", "#27233a"],
    line: "#c7beb0",
    threadColors: ["#b52817", "#141312"],
    font: "Georgia",
    headingFonts: ["Georgia", "Impact", "monospace"],
    frames: ["None", "White", "None"],
    masks: ["None", "None", "None", "Arch", "Pill"],
    filters: ["Original", "Mono", "B&W High", "Original"],
    texture: "Plain",
    strength: 0,
    grain: 8,
    overlays: { leak: false, dust: false, halftone: false },
    tape: false,
    tilt: false,
    threads: false,
  },
  Film: {
    bg: "linear-gradient(160deg, #101018, #221721)",
    monthBgs: [
      "linear-gradient(160deg, #0f1626, #1d2233)",
      "linear-gradient(160deg, #1f1320, #2c1922)",
      "linear-gradient(160deg, #102120, #192926)",
      "linear-gradient(160deg, #1b1526, #281c2b)",
      "linear-gradient(160deg, #14221d, #24211b)",
      "linear-gradient(160deg, #291b14, #1c1622)",
      "linear-gradient(160deg, #2e1d14, #1e141a)",
      "linear-gradient(160deg, #29161d, #191526)",
      "linear-gradient(160deg, #211c19, #181924)",
      "linear-gradient(160deg, #2b1912, #1b141a)",
      "linear-gradient(160deg, #161520, #211b24)",
      "linear-gradient(160deg, #0e1324, #1e1930)",
    ],
    ink: "#faf3df",
    watermark: "#2d283d",
    muted: "#b4adc4",
    accent: "#ff8c42",
    accents: ["#ff8c42", "#ff7094", "#8de5bd", "#f6cb69"],
    line: "#49435f",
    threadColors: ["#ff8c42", "#f6cb69", "#ff7094"],
    font: "monospace",
    headingFonts: ["Pixelify Sans", "Georgia", "monospace"],
    frames: ["Film", "Film", "Polaroid", "None"],
    masks: ["None", "None", "Torn", "Oval"],
    filters: ["Disposable", "Golden", "B&W High", "Fade"],
    texture: "Dots",
    strength: 26,
    grain: 22,
    overlays: { leak: true, dust: true, halftone: false },
    tape: false,
    tilt: true,
    threads: true,
  },
  Pixel: {
    bg: "linear-gradient(155deg, #1f1740, #34215c)",
    monthBgs: [
      "linear-gradient(160deg, #1a244f, #271e4c)",
      "linear-gradient(160deg, #3b1c48, #1e1b44)",
      "linear-gradient(160deg, #123836, #1d244d)",
      "linear-gradient(160deg, #2a1d54, #1d2f52)",
      "linear-gradient(160deg, #193647, #2b1e4a)",
      "linear-gradient(160deg, #3a234c, #241e4d)",
      "linear-gradient(160deg, #1f334a, #321d4d)",
      "linear-gradient(160deg, #421f45, #241c4d)",
      "linear-gradient(160deg, #1c2e3d, #2c1e4a)",
      "linear-gradient(160deg, #3d2138, #1f1a42)",
      "linear-gradient(160deg, #1f2247, #321c47)",
      "linear-gradient(160deg, #131c42, #2a1b4f)",
    ],
    ink: "#fff5b7",
    watermark: "#382e66",
    muted: "#c3b8e8",
    accent: "#95fcdc",
    accents: ["#95fcdc", "#ff9ec4", "#dbff69", "#89c2ff"],
    line: "#5c4f94",
    threadColors: ["#95fcdc", "#ff9ec4", "#dbff69"],
    font: "Pixelify Sans",
    headingFonts: ["Pixelify Sans", "monospace"],
    frames: ["White", "Film", "None"],
    masks: ["None", "None", "Pill", "Blob", "Star"],
    filters: ["Original", "Cool", "Warm", "Disposable"],
    texture: "Grid",
    strength: 30,
    grain: 6,
    overlays: { leak: false, dust: false, halftone: true },
    tape: false,
    tilt: false,
    threads: false,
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

// Full-bleed edge-to-edge layout recipes (0..1080 x 0..height) with zero dead whitespace.
function layoutOptions(n, height) {
  const w = 1080;
  const h = height;
  const gap = 8;
  if (n <= 1) {
    return [[[w / 2, h / 2, w, h]]];
  }
  if (n === 2) {
    const hw = (w - gap) / 2;
    const hh = (h - gap) / 2;
    const w60 = Math.round(w * 0.58);
    const w40 = w - gap - w60;
    const h58 = Math.round(h * 0.58);
    const h42 = h - gap - h58;
    return [
      [
        [hw / 2, h / 2, hw, h],
        [hw + gap + hw / 2, h / 2, hw, h],
      ],
      [
        [w / 2, hh / 2, w, hh],
        [w / 2, hh + gap + hh / 2, w, hh],
      ],
      [
        [w60 / 2, h / 2, w60, h],
        [w60 + gap + w40 / 2, h / 2, w40, h],
      ],
      [
        [w / 2, h58 / 2, w, h58],
        [w / 2, h58 + gap + h42 / 2, w, h42],
      ],
    ];
  }
  if (n === 3) {
    const wL = Math.round(w * 0.56);
    const wR = w - gap - wL;
    const hh = (h - gap) / 2;
    const hw = (w - gap) / 2;
    const hTop = Math.round(h * 0.52);
    const hBot = h - gap - hTop;
    const tW = (w - gap * 2) / 3;
    return [
      [
        [wL / 2, h / 2, wL, h],
        [wL + gap + wR / 2, hh / 2, wR, hh],
        [wL + gap + wR / 2, hh + gap + hh / 2, wR, hh],
      ],
      [
        [wR / 2, hh / 2, wR, hh],
        [wR / 2, hh + gap + hh / 2, wR, hh],
        [wR + gap + wL / 2, h / 2, wL, h],
      ],
      [
        [w / 2, hTop / 2, w, hTop],
        [hw / 2, hTop + gap + hBot / 2, hw, hBot],
        [hw + gap + hw / 2, hTop + gap + hBot / 2, hw, hBot],
      ],
      [
        [tW / 2, h / 2, tW, h],
        [tW + gap + tW / 2, h / 2, tW, h],
        [(tW + gap) * 2 + tW / 2, h / 2, tW, h],
      ],
    ];
  }
  const hw = (w - gap) / 2;
  const hh = (h - gap) / 2;
  const wA = Math.round(w * 0.62);
  const wB = w - gap - wA;
  const hA = Math.round(h * 0.62);
  const hB = h - gap - hA;
  const hT = (h - gap * 2) / 3;
  const hTopBand = Math.round(hA * 0.72);
  const hBotBand = h - hTopBand - gap;
  const bW = (w - gap * 2) / 3;
  return [
    [
      [hw / 2, hh / 2, hw, hh],
      [hw + gap + hw / 2, hh / 2, hw, hh],
      [hw / 2, hh + gap + hh / 2, hw, hh],
      [hw + gap + hw / 2, hh + gap + hh / 2, hw, hh],
    ],
    [
      [wA / 2, hA / 2, wA, hA],
      [wA + gap + wB / 2, hT / 2, wB, hT],
      [wA + gap + wB / 2, hT + gap + (hA - hT - gap) / 2, wB, hA - hT - gap],
      [w / 2, hA + gap + hB / 2, w, hB],
    ],
    [
      [w / 2, hTopBand / 2, w, hTopBand],
      [bW / 2, hTopBand + gap + hBotBand / 2, bW, hBotBand],
      [bW + gap + bW / 2, hTopBand + gap + hBotBand / 2, bW, hBotBand],
      [(bW + gap) * 2 + bW / 2, hTopBand + gap + hBotBand / 2, bW, hBotBand],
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
  const threads = [];
  const slideBg = {};
  const add = (page, obj) => {
    const item = {
      id: makeId(),
      angle: 0,
      opacity: 100,
      shadow: false,
      x: page * 1080 + 540,
      y: height / 2,
      ...obj,
    };
    layers.push(item);
    return item;
  };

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

  // Slide 0: Dramatic zine cover
  if (includeCoverOutro) {
    const coverAccent = pick(theme.accents, rng);
    add(0, {
      type: "text",
      text: String(year).slice(-2),
      font: "Impact",
      color: theme.watermark,
      w: 1020,
      h: height * 0.62,
      y: height * 0.48,
      opacity: 22,
    });
    add(0, {
      type: "text",
      text: `ARCHIVE · VOL. ${String(year).slice(-2)}`,
      font: "monospace",
      bold: true,
      color: style === "Film" || style === "Pixel" ? "#15141c" : "#faf3df",
      box: "solid",
      w: 440,
      h: 52,
      y: height * 0.16,
      letterSpacing: 4,
    });
    add(0, {
      type: "text",
      text: String(year),
      font: theme.headingFonts[0],
      color: coverAccent,
      bold: true,
      w: 920,
      h: height * 0.28,
      x: 552,
      y: height * 0.39 + 12,
      opacity: 38,
    });
    add(0, {
      type: "text",
      text: String(year),
      font: theme.headingFonts[0],
      color: theme.ink,
      bold: true,
      w: 920,
      h: height * 0.28,
      y: height * 0.39,
      outline: style === "Pixel" ? coverAccent : null,
      outlineWidth: 4,
      shadow: style === "Pixel" || style === "Film",
    });
    add(0, {
      type: "text",
      text: pick(["twelve months in frames", "a year in snapshots", "the highlight reel"], rng),
      font: theme.font,
      italic: style === "Editorial" || style === "Scrapbook",
      color: theme.muted,
      w: 760,
      h: 74,
      y: height * 0.57,
    });
    if (handle) {
      add(0, {
        type: "text",
        text: `@${handle}`,
        font: "monospace",
        color: coverAccent,
        w: 500,
        h: 48,
        y: height * 0.66,
        letterSpacing: 4,
      });
    }
    // Cool 12-month mini timeline index bar on cover
    add(0, {
      type: "text",
      text: "J · F · M · A · M · J · J · A · S · O · N · D",
      font: "monospace",
      bold: true,
      color: theme.muted,
      w: 880,
      h: 42,
      y: height * 0.78,
      letterSpacing: 2,
    });
    add(0, {
      type: "scrap",
      scrap: "Ticket",
      ticketText: `${year} DUMP`,
      color: coverAccent,
      w: 290,
      h: 120,
      x: 245,
      y: height * 0.87,
      angle: -8,
      shadow: true,
    });
    add(0, {
      type: "scrap",
      scrap: "Arrow",
      color: coverAccent,
      w: 170,
      h: 76,
      x: 840,
      y: height * 0.87,
    });
    // Seam-bridging star into slide 1
    add(0, {
      type: "scrap",
      scrap: "Star",
      color: coverAccent,
      x: 1080,
      y: height * 0.16,
      w: 108,
      h: 108,
      angle: 14,
    });
  }

  let prevLayoutIdx = -1;
  let prevCount = -1;

  // Monthly timeline slides
  shownMonths.forEach((monthIdx, i) => {
    const page = firstMonthSlide + i;
    const monthName = MONTHS[monthIdx];
    const shortName = MONTH_SHORT[monthIdx];
    const items = buckets[monthIdx];
    const monthAccent = theme.accents[(monthIdx + Math.floor(rng() * 2)) % theme.accents.length];
    slideBg[page] = theme.monthBgs[monthIdx % theme.monthBgs.length];

    // Giant editorial watermark number behind the photos (01..12)
    add(page, {
      type: "text",
      text: String(monthIdx + 1).padStart(2, "0"),
      font: "Impact",
      color: theme.watermark,
      w: 940,
      h: height * 0.56,
      x: page * 1080 + (i % 2 ? 730 : 350),
      y: height * 0.46,
      opacity: style === "Editorial" ? 28 : 22,
    });

    // Subtle growing progress highlight along the bottom timeline bar
    const progressW = Math.max(80, Math.round(((i + 1) / shownMonths.length) * 1080));
    add(page, {
      type: "scrap",
      scrap: "Paper",
      color: monthAccent,
      x: page * 1080 + progressW / 2,
      y: timelineY,
      w: progressW,
      h: 8,
      opacity: 92,
    });

    // Varied header alignment + pill badge + curved seasonal arc
    const align = pick(["center", "left", "right"], rng);
    const titleX = align === "left" ? 450 : align === "right" ? 630 : 540;
    const titleFont = pick(theme.headingFonts, rng);
    const titleTilt = theme.tilt ? Math.round((rng() - 0.5) * 6) : 0;

    add(page, {
      type: "text",
      text: `CH. ${String(monthIdx + 1).padStart(2, "0")}  ·  ${shortName} '${String(year).slice(-2)}`,
      font: "monospace",
      bold: true,
      color: monthAccent,
      box: "dark",
      align,
      x: page * 1080 + titleX,
      w: 440,
      h: 48,
      y: height * 0.068,
      letterSpacing: 3,
      shadow: true,
    });
    add(page, {
      type: "text",
      text: style === "Editorial" && rng() > 0.4 ? monthName.toUpperCase() : monthName,
      font: titleFont,
      color: "#faf3df",
      outline: "#10121d",
      outlineWidth: 7,
      align,
      x: page * 1080 + titleX,
      bold: titleFont !== "cursive",
      w: 920,
      h: height * 0.11,
      y: height * 0.142,
      angle: titleTilt,
      shadow: true,
    });

    // Occasional cool curved seasonal arc label
    if (rng() > 0.5) {
      add(page, {
        type: "text",
        text: SEASON_ARCS[monthIdx],
        font: "monospace",
        bold: true,
        color: monthAccent,
        x: page * 1080 + (align === "left" ? 865 : 215),
        y: height * 0.125,
        w: 290,
        h: 64,
        curve: align === "left" ? 24 : -24,
        opacity: 82,
      });
    }

    // Pick a full-bleed photo count (1–4), honoring any already-dropped photos.
    const minNeeded = minPhotosBySlide?.get?.(page) || 0;
    let mediaCount = items.length
      ? Math.min(4, Math.max(items.length, minNeeded))
      : minNeeded > 0
        ? Math.min(4, Math.max(minNeeded, pick([minNeeded, Math.min(4, minNeeded + 1)], rng)))
        : pick([1, 2, 2, 3, 3, 4], rng);
    if (!items.length && !minNeeded && mediaCount === prevCount) {
      mediaCount = (mediaCount % 4) + 1;
    }
    const candidates = layoutOptions(mediaCount, height);
    let layoutIdx = Math.floor(rng() * candidates.length);
    if (candidates.length > 1 && layoutIdx === prevLayoutIdx) {
      layoutIdx = (layoutIdx + 1) % candidates.length;
    }
    prevLayoutIdx = layoutIdx;
    prevCount = mediaCount;
    const slotRects = candidates[layoutIdx];
    const monthFilter = pick(theme.filters, rng);
    const placedMediaIds = [];

    // Full-bleed edge-to-edge photos placed FIRST (under header, pills & timeline)
    const beforePhotoCount = layers.length;
    slotRects.forEach(([sx, sy, sw, sh], slotIdx) => {
      const mem = items[slotIdx];
      const cx = page * 1080 + sx;
      const cy = sy;

      let mediaItem;
      if (!mem) {
        mediaItem = add(page, {
          type: "photo",
          src: null,
          x: cx,
          y: cy,
          w: sw,
          h: sh,
          angle: 0,
          frame: "None",
          mask: "None",
          filter: monthFilter,
          grain: theme.grain,
          vignette: style === "Film" ? 28 : 14,
          shadow: false,
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else if (mem.type === "Voice") {
        mediaItem = add(page, {
          type: "cassette",
          x: cx,
          y: cy,
          w: Math.min(sw - 36, 700),
          h: Math.min(sh - 36, 350),
          angle: theme.tilt ? Math.round((rng() - 0.5) * 6) : 0,
          shadow: true,
          title: (mem.text || "Voice memo").slice(0, 38),
          author: mem.author || "Anonymous",
          seconds: Number(mem.seconds) || 0,
          accent: monthAccent,
        });
      } else if (["Photo", "Doodle"].includes(mem.type) && mem.src) {
        mediaItem = add(page, {
          type: "photo",
          src: mem.src,
          x: cx,
          y: cy,
          w: sw,
          h: sh,
          angle: 0,
          frame: "None",
          mask: "None",
          filter: monthFilter,
          grain: theme.grain,
          vignette: style === "Film" ? 28 : 14,
          shadow: false,
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else {
        mediaItem = add(page, {
          type: "scrap",
          scrap: "Paper",
          color: mem.style?.paper || "#fffdf3",
          x: cx,
          y: cy,
          w: sw,
          h: sh,
          angle: 0,
          shadow: false,
        });
        add(page, {
          type: "text",
          text: (mem.text || mem.type).slice(0, 140),
          font: theme.font,
          color: mem.style?.ink || "#252033",
          x: cx,
          y: cy,
          w: sw - 72,
          h: Math.min(sh - 80, 320),
        });
      }
      if (mediaItem) placedMediaIds.push(mediaItem.id);
    });
    // Move the full-bleed photo layers behind the month heading, pill & progress bar on this slide!
    const newlyAddedPhotos = layers.splice(beforePhotoCount);
    const insertAt = layers.findIndex((l) => l.type === "text" && l.y === height * 0.068 && Math.floor(l.x / 1080) === page);
    if (insertAt >= 0) layers.splice(insertAt, 0, ...newlyAddedPhotos);
    else layers.push(...newlyAddedPhotos);

    // Connect two photos on select scrapbook/film slides with a cool thread!
    if (theme.threads && placedMediaIds.length >= 2 && rng() > 0.55) {
      threads.push({
        a: placedMediaIds[0],
        b: placedMediaIds[1],
        color: pick(theme.threadColors, rng),
        style: rng() > 0.5 ? "dashed" : "solid",
        width: 7,
      });
    }

    // Retro 35mm date code in Film style
    if (style === "Film") {
      add(page, {
        type: "text",
        text: `'${String(year).slice(-2)} ${String(monthIdx + 1).padStart(2, "0")}`,
        font: "monospace",
        bold: true,
        color: "#ff8c42",
        x: page * 1080 + 915,
        y: height * 0.84,
        w: 190,
        h: 42,
        letterSpacing: 3,
      });
    }

    // Cool corner artifact (Stamp, Ticket, or Sticker)
    const decorRoll = rng();
    const cornerLeft = rng() > 0.5;
    if (decorRoll > 0.28) {
      const dx = page * 1080 + (cornerLeft ? 128 : 952);
      const dy = rng() > 0.5 ? height * 0.155 : height * 0.8;
      if (decorRoll > 0.68) {
        add(page, {
          type: "scrap",
          scrap: "Stamp",
          stampText: shortName,
          color: monthAccent,
          x: dx,
          y: dy,
          w: 118,
          h: 138,
          angle: Math.round((rng() - 0.5) * 26),
          opacity: 94,
          shadow: true,
        });
      } else if (decorRoll > 0.48) {
        add(page, {
          type: "scrap",
          scrap: "Ticket",
          ticketText: `${shortName} ${String(year).slice(-2)}`,
          color: pick(TAPE_COLORS, rng),
          x: page * 1080 + (cornerLeft ? 170 : 910),
          y: height * 0.8,
          w: 205,
          h: 92,
          angle: Math.round((rng() - 0.5) * 18),
          opacity: 96,
          shadow: true,
        });
      } else {
        add(page, {
          type: "sticker",
          symbol: pick(STICKER_BADGES, rng),
          x: dx,
          y: dy,
          w: 106 + Math.round(rng() * 34),
          h: 106 + Math.round(rng() * 34),
          angle: Math.round((rng() - 0.5) * 28),
          shadow: true,
        });
      }
    }

    // Seam-bridging accent pulling you into the next month!
    if (i < shownMonths.length - 1) {
      const seamX = (page + 1) * 1080;
      const seamRoll = rng();
      if (seamRoll > 0.62) {
        add(page, {
          type: "scrap",
          scrap: "Tape",
          pattern: pick(TAPE_PATTERNS, rng),
          color: pick(TAPE_COLORS, rng),
          x: seamX,
          y: Math.round(height * (0.28 + rng() * 0.38)),
          w: 165,
          h: 46,
          angle: Math.round((rng() - 0.5) * 24),
          opacity: 88,
        });
      } else if (seamRoll > 0.3) {
        add(page, {
          type: "scrap",
          scrap: "Star",
          color: monthAccent,
          x: seamX,
          y: Math.round(height * 0.84),
          w: 94,
          h: 94,
          angle: Math.round(rng() * 40),
        });
      } else {
        add(page, {
          type: "scrap",
          scrap: "Arrow",
          color: monthAccent,
          x: seamX,
          y: Math.round(height * 0.16),
          w: 140,
          h: 62,
          angle: -4,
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
      color: "#faf3df",
      box: "dark",
      w: 620,
      h: 46,
      y: height * 0.85,
    });

    // Active timeline dot & mini month strip
    add(page, {
      type: "scrap",
      scrap: "Star",
      color: monthAccent,
      x: page * 1080 + 540,
      y: timelineY,
      w: 48,
      h: 48,
      angle: Math.round(rng() * 36),
    });
    const prevLbl = i > 0 ? `← ${MONTH_SHORT[shownMonths[i - 1]]}` : "";
    const nextLbl = i < shownMonths.length - 1 ? `${MONTH_SHORT[shownMonths[i + 1]]} →` : "";
    add(page, {
      type: "text",
      text: `${prevLbl ? prevLbl + "    ·    " : ""}${shortName}${nextLbl ? "    ·    " + nextLbl : ""}`,
      font: "monospace",
      bold: true,
      color: "#faf3df",
      box: "dark",
      w: 680,
      h: 44,
      y: height * 0.955,
      letterSpacing: 3,
    });
  });

  // Final slide: Cinematic Outro
  if (includeCoverOutro) {
    const last = totalSlides - 1;
    const outroAccent = pick(theme.accents, rng);
    add(last, {
      type: "text",
      text: "END",
      font: "Impact",
      color: theme.watermark,
      w: 980,
      h: height * 0.56,
      y: height * 0.48,
      opacity: 20,
    });
    add(last, {
      type: "text",
      text: "WRAP.",
      font: "monospace",
      bold: true,
      color: outroAccent,
      box: "dark",
      w: 280,
      h: 50,
      y: height * 0.14,
      letterSpacing: 5,
    });
    add(last, {
      type: "text",
      text: `That was\n${year}.`,
      font: theme.headingFonts[0],
      bold: true,
      color: theme.ink,
      w: 860,
      h: height * 0.24,
      y: inviteUrl ? height * 0.3 : height * 0.44,
      lineHeight: 1.08,
      shadow: style === "Pixel" || style === "Film",
    });
    if (inviteUrl) {
      add(last, {
        type: "qr",
        url: inviteUrl,
        w: 400,
        h: 400,
        y: height * 0.6,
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
        y: height * 0.85,
      });
    } else {
      add(last, {
        type: "scrap",
        scrap: "Ticket",
        ticketText: `SEE U ${Number(year) + 1}`,
        color: outroAccent,
        w: 360,
        h: 150,
        y: height * 0.68,
        angle: -5,
        shadow: true,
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
    threads,
    demo: false,
    yearlyDump: { year, style, includeCoverOutro, includeEmpty, useWallMemories },
  };
}

export function buildYearGridDump({
  year = new Date().getFullYear(),
  handle = "",
  posts = [],
  style = "Scrapbook",
  useWallMemories = true,
  height = 1350,
  seed = Date.now(),
  makeId = () => crypto.randomUUID(),
} = {}) {
  const rng = makeRng(seed);
  const theme = yearlyStyles[style] || yearlyStyles.Scrapbook;
  const buckets = useWallMemories ? bucketByMonth(posts, year) : Array.from({ length: 12 }, () => []);
  const accent = pick(theme.accents, rng);
  const titleFont = pick(theme.headingFonts, rng);
  const frame = pick(theme.frames, rng);
  const isStory = height >= 1800;
  const isWide = height <= 900;
  const cols = isWide ? 4 : 3;
  const rows = isWide ? 3 : 4;

  const layers = [];
  const add = (obj) => {
    const item = {
      id: makeId(),
      angle: 0,
      opacity: 100,
      shadow: false,
      x: 540,
      y: height / 2,
      ...obj,
    };
    layers.push(item);
    return item;
  };

  // Subtle giant year watermark behind the grid
  add({
    type: "text",
    text: String(year).slice(-2),
    font: "Impact",
    color: theme.watermark,
    w: 980,
    h: height * 0.65,
    y: height * 0.52,
    opacity: 16,
  });

  // Header
  const topHeaderY = isStory ? 260 : isWide ? 72 : 98;
  const titleY = isStory ? 355 : isWide ? 132 : 178;
  add({
    type: "text",
    text: `${year} DUMP  ·  12 MONTHS`,
    font: "monospace",
    bold: true,
    color: style === "Film" || style === "Pixel" ? "#15141c" : "#faf3df",
    box: "solid",
    w: 470,
    h: isWide ? 40 : 48,
    y: topHeaderY,
    letterSpacing: 3,
  });
  add({
    type: "text",
    text: `${year} IN FRAMES`,
    font: titleFont,
    bold: titleFont !== "cursive",
    color: theme.ink,
    w: 880,
    h: isWide ? 72 : isStory ? 110 : 88,
    y: titleY,
    shadow: style === "Pixel" || style === "Film",
  });

  // 12-month grid bounds
  const gridTop = isStory ? 440 : isWide ? 190 : 250;
  const gridBottom = isStory ? 1560 : isWide ? 720 : height - 110;
  const sidePad = isWide ? 52 : 60;
  const gapX = isWide ? 24 : 26;
  const gapY = isWide ? 44 : isStory ? 54 : 46;
  const availW = 1080 - sidePad * 2 - gapX * (cols - 1);
  const availH = gridBottom - gridTop - gapY * (rows - 1);
  const cellW = availW / cols;
  const cellH = Math.min(availH / rows, isWide ? 150 : isStory ? 225 : 220);
  const totalGridH = cellH * rows + gapY * (rows - 1);
  const startY = gridTop + (availH - totalGridH) / 2;

  for (let m = 0; m < 12; m++) {
    const col = m % cols;
    const row = Math.floor(m / cols);
    const cx = sidePad + col * (cellW + gapX) + cellW / 2;
    const cy = startY + row * (cellH + gapY) + cellH / 2;
    const tilt = theme.tilt ? Math.round((rng() - 0.5) * 6) : 0;
    const cellAccent = theme.accents[m % theme.accents.length];
    const items = buckets[m];
    const photoItem = items.find((p) => ["Photo", "Doodle"].includes(p.type) && p.src);

    add({
      type: "photo",
      src: photoItem?.src || null,
      x: cx,
      y: cy,
      w: cellW,
      h: cellH,
      angle: tilt,
      frame,
      filter: pick(theme.filters, rng),
      grain: theme.grain,
      shadow: frame !== "None",
      zoom: 1,
      brightness: 100,
      contrast: 100,
    });

    // Optional mini tape on alternating cells in Scrapbook mode
    if (theme.tape && (m % 2 === 0 || rng() > 0.6)) {
      add({
        type: "scrap",
        scrap: "Tape",
        pattern: pick(TAPE_PATTERNS, rng),
        color: pick(TAPE_COLORS, rng),
        x: cx,
        y: cy - cellH / 2 + 2,
        w: Math.min(92, cellW * 0.42),
        h: 22,
        angle: Math.round((rng() - 0.5) * 20),
        opacity: 84,
      });
    }

    // Month name label right under each frame
    add({
      type: "text",
      text: `${String(m + 1).padStart(2, "0")} · ${MONTH_SHORT[m]}`,
      font: "monospace",
      bold: true,
      color: m % 3 === 0 ? cellAccent : theme.ink,
      x: cx,
      y: cy + cellH / 2 + (isWide ? 22 : 24),
      w: cellW,
      h: 28,
      letterSpacing: 2,
    });
  }

  // Footer
  const footerY = isStory ? 1615 : isWide ? 768 : height - 54;
  add({
    type: "text",
    text: handle
      ? `@${handle}  ·  ${pick(["every chapter counted.", "see you in " + (Number(year) + 1) + ".", "what a year."], rng)}`
      : pick(["every chapter counted.", "twelve months, one slide.", "see you in " + (Number(year) + 1) + "."], rng),
    font: theme.font,
    italic: true,
    color: theme.muted,
    w: 840,
    h: 44,
    y: footerY,
  });

  // Subtle corner star/stamp accent
  add({
    type: "scrap",
    scrap: rng() > 0.5 ? "Stamp" : "Star",
    stampText: String(year).slice(-2),
    color: accent,
    x: 965,
    y: titleY - 12,
    w: isWide ? 72 : 96,
    h: isWide ? 82 : 108,
    angle: 12,
    opacity: 90,
  });

  return {
    name: `${year} full dump`,
    bg: theme.bg,
    slideBg: undefined,
    height,
    count: 1,
    independent: false,
    texture: theme.texture,
    strength: theme.strength,
    overlays: { ...theme.overlays },
    layers,
    threads: [],
    demo: false,
    yearlyDump: { format: "grid", year, style, useWallMemories },
  };
}

/**
 * Re-rolls a Yearly Dump carousel or single-slide grid with a fresh seed while preserving
 * any photos the user has already dropped into each month slide/frame.
 */
export function randomizeYearlyDump(
  project,
  { posts = [], inviteUrl = "", seed = Date.now() ^ Math.floor(Math.random() * 1e9), makeId = () => crypto.randomUUID() } = {},
) {
  const meta = project.yearlyDump;
  if (!meta) return project;

  if (meta.format === "grid") {
    const savedByIndex = project.layers
      .filter((l) => l.type === "photo")
      .map((l) => l.src || null);
    const next = buildYearGridDump({
      ...meta,
      posts,
      height: project.height,
      seed,
      makeId,
    });
    let idx = 0;
    const layers = next.layers.map((l) => {
      if (l.type !== "photo") return l;
      const src = savedByIndex[idx++];
      return src ? { ...l, src } : l;
    });
    return { ...next, layers, name: project.name || next.name };
  }

  const firstMonth = meta.includeCoverOutro ? 1 : 0;
  const monthCount = project.count - (meta.includeCoverOutro ? 2 : 0);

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
