import { MAX_SLIDES, clamp } from "./postProject.mjs";

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTH_SHORT = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

const yearlyStyles = {
  Scrapbook: {
    bg: "#f4e7d3",
    ink: "#3a261c",
    muted: "#7c5e4b",
    accent: "#c95833",
    line: "#c7b096",
    font: "Georgia",
    headingFont: "cursive",
    frame: "Polaroid",
    texture: "Crumple",
    strength: 38,
    overlays: { leak: false, dust: true, halftone: false },
    tape: true,
    tilt: true,
  },
  Editorial: {
    bg: "#faf7ef",
    ink: "#161514",
    muted: "#6b655e",
    accent: "#b52817",
    line: "#d4ccc0",
    font: "Georgia",
    headingFont: "Georgia",
    frame: "None",
    texture: "Plain",
    strength: 0,
    overlays: { leak: false, dust: false, halftone: false },
    tape: false,
    tilt: false,
  },
  Film: {
    bg: "#15141c",
    ink: "#faf3df",
    muted: "#a9a3b8",
    accent: "#ff8c42",
    line: "#403c52",
    font: "monospace",
    headingFont: "Pixelify Sans",
    frame: "Film",
    texture: "Dots",
    strength: 28,
    overlays: { leak: true, dust: true, halftone: false },
    tape: false,
    tilt: true,
  },
  Pixel: {
    bg: "#231d44",
    ink: "#fff5b7",
    muted: "#b8aedd",
    accent: "#95fcdc",
    line: "#4c437a",
    font: "Pixelify Sans",
    headingFont: "Pixelify Sans",
    frame: "White",
    texture: "Grid",
    strength: 30,
    overlays: { leak: false, dust: false, halftone: true },
    tape: false,
    tilt: false,
  },
};

export const YEARLY_STYLES = Object.keys(yearlyStyles);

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

function monthSlots(n, height, topY, bottomY) {
  const areaH = bottomY - topY;
  const cy = topY + areaH / 2;
  if (n <= 1) {
    return [[540, cy, 780, Math.min(820, areaH * 0.92)]];
  }
  if (n === 2) {
    return [
      [340, cy - areaH * 0.08, 490, Math.min(620, areaH * 0.72)],
      [750, cy + areaH * 0.1, 460, Math.min(580, areaH * 0.68)],
    ];
  }
  if (n === 3) {
    return [
      [330, cy, 480, Math.min(720, areaH * 0.86)],
      [785, topY + areaH * 0.27, 390, areaH * 0.44],
      [785, topY + areaH * 0.74, 390, areaH * 0.44],
    ];
  }
  // 4 slots (2x2)
  const cw = 430;
  const ch = areaH * 0.44;
  return [
    [305, topY + areaH * 0.26, cw, ch],
    [775, topY + areaH * 0.26, cw, ch],
    [305, topY + areaH * 0.74, cw, ch],
    [775, topY + areaH * 0.74, cw, ch],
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
  makeId = () => crypto.randomUUID(),
} = {}) {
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

  // Continuous horizontal timeline track bar spanning all month slides (world coords).
  const timelineY = Math.round(height * 0.905);
  const firstMonthSlide = includeCoverOutro ? 1 : 0;
  const lastMonthSlide = firstMonthSlide + shownMonths.length - 1;
  if (shownMonths.length > 1) {
    // Draw a connecting thin scrap tape bar per slide segment so preview culling keeps every slice visible.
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
    add(0, {
      type: "text",
      text: handle ? `@${handle}` : "PHOTO DUMP",
      font: "monospace",
      color: theme.accent,
      w: 700,
      h: 58,
      y: height * 0.22,
      letterSpacing: 6,
    });
    add(0, {
      type: "text",
      text: String(year),
      font: theme.headingFont,
      color: theme.ink,
      bold: true,
      w: 900,
      h: height * 0.26,
      y: height * 0.42,
      shadow: style === "Pixel" || style === "Film",
    });
    add(0, {
      type: "text",
      text: "twelve months\nin frames",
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
        color: theme.accent,
        box: style === "Film" || style === "Pixel" ? "dark" : "none",
        w: 640,
        h: 56,
        y: height * 0.76,
      });
    }
    add(0, {
      type: "scrap",
      scrap: "Arrow",
      color: theme.accent,
      w: 170,
      h: 76,
      x: 840,
      y: height * 0.87,
    });
  }

  // Monthly timeline slides
  shownMonths.forEach((monthIdx, i) => {
    const page = firstMonthSlide + i;
    const monthName = MONTHS[monthIdx];
    const shortName = MONTH_SHORT[monthIdx];
    const items = buckets[monthIdx];
    const numLabel = `${String(monthIdx + 1).padStart(2, "0")} / 12`;

    // Header: Month number + year + Month name
    add(page, {
      type: "text",
      text: `${numLabel}  ·  ${year}`,
      font: "monospace",
      color: theme.accent,
      w: 600,
      h: 48,
      y: height * 0.068,
      letterSpacing: 4,
    });
    add(page, {
      type: "text",
      text: monthName,
      font: theme.headingFont,
      color: theme.ink,
      bold: style !== "Scrapbook",
      w: 880,
      h: height * 0.095,
      y: height * 0.132,
    });

    // Main photo / memory slots
    const topY = height * 0.21;
    const bottomY = height * 0.82;
    const mediaCount = items.length ? Math.min(4, items.length) : 2;
    const slotRects = monthSlots(mediaCount, height, topY, bottomY);

    slotRects.forEach(([sx, sy, sw, sh], slotIdx) => {
      const mem = items[slotIdx];
      const tilt = theme.tilt ? (slotIdx % 2 ? 3 : -3) : 0;

      if (!mem) {
        // Ready-to-fill photo slot (user double-taps or drops a photo right in)
        add(page, {
          type: "photo",
          src: null,
          x: page * 1080 + sx,
          y: sy,
          w: sw,
          h: sh,
          angle: tilt,
          frame: theme.frame,
          shadow: theme.frame !== "None",
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else if (mem.type === "Voice") {
        add(page, {
          type: "cassette",
          x: page * 1080 + sx,
          y: sy,
          w: Math.min(sw, 620),
          h: Math.min(sh, 310),
          angle: tilt,
          shadow: true,
          title: (mem.text || "Voice memo").slice(0, 38),
          author: mem.author || "Anonymous",
          seconds: Number(mem.seconds) || 0,
          accent: theme.accent,
        });
      } else if (["Photo", "Doodle"].includes(mem.type) && mem.src) {
        add(page, {
          type: "photo",
          src: mem.src,
          x: page * 1080 + sx,
          y: sy,
          w: sw,
          h: sh,
          angle: tilt,
          frame: theme.frame,
          shadow: theme.frame !== "None",
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
      } else {
        add(page, {
          type: "scrap",
          scrap: "Paper",
          color: mem.style?.paper || "#fffdf3",
          x: page * 1080 + sx,
          y: sy,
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
          x: page * 1080 + sx,
          y: sy,
          w: sw - 56,
          h: Math.min(sh, 260),
          angle: tilt,
        });
      }

      if (theme.tape && (slotIdx === 0 || mediaCount <= 2)) {
        add(page, {
          type: "scrap",
          scrap: "Tape",
          pattern: slotIdx % 2 ? "dots" : "stripes",
          color: "#f8e9ad",
          x: page * 1080 + sx,
          y: sy - sh / 2 + 4,
          w: Math.min(180, sw * 0.45),
          h: 42,
          angle: slotIdx % 2 ? 7 : -8,
          opacity: 84,
        });
      }
    });

    // Editable monthly caption line above the timeline
    const caption = items.length
      ? `${items.length} ${items.length === 1 ? "moment" : "moments"} in ${monthName}`
      : `Add a caption for ${monthName}…`;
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
      color: theme.accent,
      x: page * 1080 + 540,
      y: timelineY,
      w: 44,
      h: 44,
      angle: 0,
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
    add(last, {
      type: "text",
      text: `That was\n${year}.`,
      font: theme.headingFont,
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
        color: theme.accent,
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
    slideBg: undefined,
    height,
    count: totalSlides,
    independent: false,
    texture: theme.texture,
    strength: theme.strength,
    overlays: { ...theme.overlays },
    layers,
    threads: [],
    demo: false,
  };
}
