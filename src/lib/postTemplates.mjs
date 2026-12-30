const themes = {
  Pixel: {
    font: "Pixelify Sans",
    titles: ["SAVE POINT", "SIDE QUEST", "HIGH SCORE"],
    colors: [
      ["#272049", "#fff5b7", "#95fcdc"],
      ["#c8ebff", "#332269", "#9f3161"],
      ["#162e2d", "#dbff69", "#ffb8be"],
    ],
    badges: ["Gamepad", "Mushroom", "Star"],
    frames: ["White", "None", "Film"],
  },
  Scrapbook: {
    font: "cursive",
    titles: ["Little things", "Days like these", "Wish you were here"],
    colors: [
      ["#eedfc3", "#583827", "#97482b"],
      ["#f7d5d7", "#622f41", "#835035"],
      ["#cedbd0", "#203c31", "#7b4128"],
    ],
    badges: ["Flower", "Cherries", "Paper plane"],
    frames: ["Polaroid", "White", "None"],
  },
  Editorial: {
    font: "Georgia",
    titles: ["The Weekend", "STILLS", "After Hours"],
    colors: [
      ["#faf7ef", "#171614", "#b9331b"],
      ["#b52817", "#fff8e6", "#fff8e6"],
      ["#171717", "#edece8", "#aaa7ff"],
    ],
    frames: ["None", "None", "None"],
  },
  Y2K: {
    font: "Arial",
    titles: ["Star power", "HOT PINK", "Replay"],
    colors: [
      ["#cbc0ff", "#42219c", "#8a1358"],
      ["#ff9ccc", "#42143b", "#3d2993"],
      ["#b9faff", "#222a74", "#7431ad"],
    ],
    badges: ["Planet", "Heart", "Headphones"],
    frames: ["White", "Film", "None"],
  },
};

export const packs = Object.keys(themes);

export const gradientPresets = [
  { name: "Sunset", value: "linear-gradient(160deg, #ff9966, #ff5e62)" },
  { name: "Dusk", value: "linear-gradient(160deg, #2b1d42, #7a3e65, #f4a261)" },
  { name: "Mint", value: "linear-gradient(160deg, #b8f2e6, #aed9e0, #faf3dd)" },
  { name: "Matcha", value: "linear-gradient(160deg, #d8e2dc, #a3b18a)" },
  { name: "Sky", value: "linear-gradient(180deg, #89c2ff, #e6f0ff)" },
  { name: "Berry", value: "linear-gradient(155deg, #4a1942, #c8553d)" },
];

export const textPresets = [
  {
    name: "Title",
    sample: "BIG MOMENT",
    font: "Pixelify Sans",
    w: 840,
    h: 155,
    bold: true,
    shadow: true,
    box: "none",
  },
  {
    name: "Editorial",
    sample: "The Weekend",
    font: "Georgia",
    w: 820,
    h: 135,
    italic: true,
    shadow: false,
    box: "none",
  },
  {
    name: "Pill tag",
    sample: "CHAPTER 01",
    font: "monospace",
    w: 560,
    h: 88,
    bold: true,
    box: "dark",
    shadow: false,
  },
  {
    name: "Caption",
    sample: "Shot on disposable · 2026",
    font: "monospace",
    w: 760,
    h: 64,
    letterSpacing: 3,
    shadow: false,
    box: "none",
  },
  {
    name: "Quote",
    sample: "“Days like these\nstay with you.”",
    font: "Georgia",
    w: 780,
    h: 210,
    italic: true,
    lineHeight: 1.2,
    shadow: false,
    box: "none",
  },
];

// Centers and sizes as fractions of the photo area.
function slots(n, style, aspect) {
  if (n === 1) return [[0.5, 0.5, 1, 1]];
  if (n === 2)
    return [
      [
        [0.28, 0.45, 0.56, 0.9],
        [0.79, 0.6, 0.42, 0.8],
      ],
      [
        [0.5, 0.27, 1, 0.54],
        [0.5, 0.78, 1, 0.44],
      ],
      [
        [0.24, 0.5, 0.48, 1],
        [0.75, 0.5, 0.5, 1],
      ],
    ][style];
  if (n === 3)
    return [
      [
        [0.28, 0.5, 0.56, 1],
        [0.79, 0.24, 0.42, 0.48],
        [0.79, 0.75, 0.42, 0.5],
      ],
      [
        [0.5, 0.28, 1, 0.56],
        [0.24, 0.79, 0.48, 0.42],
        [0.75, 0.79, 0.5, 0.42],
      ],
      [
        [0.21, 0.24, 0.42, 0.48],
        [0.21, 0.75, 0.42, 0.5],
        [0.73, 0.5, 0.54, 1],
      ],
    ][style];

  // Balance short rows to keep the final photo from sitting alone in a corner.
  const rows = Math.max(1, Math.round(Math.sqrt(n / aspect)));
  const result = [];
  for (let row = 0; row < rows; row++) {
    const cols = Math.ceil((n - result.length) / (rows - row));
    for (let col = 0; col < cols; col++)
      result.push([
        (col + 0.5) / cols,
        (row + 0.5) / rows,
        0.96 / cols,
        0.96 / rows,
      ]);
  }
  return result;
}

export function applyThemeStyle(project, pack, variant = 0) {
  const theme = themes[pack];
  if (!theme) return project;
  const v = ((variant % 3) + 3) % 3;
  const [bg, ink, accent] = theme.colors[v];
  const journal = pack === "Scrapbook";
  const editorial = pack === "Editorial";
  const pop = pack === "Y2K";
  return {
    ...project,
    bg,
    slideBg: undefined,
    layers: project.layers.map((l) => {
      if (l.type === "photo") {
        return {
          ...l,
          frame: theme.frames[v],
          shadow: journal || pop,
          filter: journal ? "Warm" : editorial && v === 2 ? "Mono" : "Original",
          grain: journal ? 12 : 0,
        };
      }
      if (l.type === "text") {
        return {
          ...l,
          font: theme.font,
          color: ink,
          outline: pop ? "#ffffff" : null,
          curve: pop ? 12 : 0,
        };
      }
      if (l.type === "scrap" && l.scrap !== "Tape") {
        return { ...l, color: accent };
      }
      return l;
    }),
  };
}

export function compose(pack, photos, height, count, independent, variant = 0) {
  const theme = themes[pack];
  const v = variant % 3;
  const [bg, ink, accent] = theme.colors[v];
  const layers = [];
  const editorial = pack === "Editorial";
  const journal = pack === "Scrapbook";
  const pop = pack === "Y2K";
  const sources = photos.slice(0, 40);
  let cursor = 0;
  for (let page = 0; page < count; page++) {
    const style = (page + v) % 3;
    const number = String(page + 1).padStart(2, "0");
    function add(type, x, y, w, h, props) {
      layers.push({
        id: "template-" + layers.length,
        type,
        x: 1080 * page + x,
        y,
        w,
        h,
        angle: 0,
        opacity: 100,
        shadow: false,
        ...(independent ? { page } : {}),
        ...props,
      });
    }
    const n =
      Math.ceil((sources.length - cursor) / (count - page)) || [3, 2, 1][style];
    const width = journal || pop ? 906 : 970;
    const area = height * 0.7;
    const tilt = n <= 6 && (journal || pop);
    slots(n, style, width / area).forEach(([cx, cy, sx, sy], i) => {
      const x = 540 + (cx - 0.5) * width;
      const y = height * 0.55 + (cy - 0.5) * area;
      const angle = tilt ? (i % 2 ? 4 : -3) : 0;
      const mask =
        n > 6
          ? "None"
          : journal && v === 2
            ? "Torn"
            : pop && i === 0
              ? "Oval"
              : editorial && v === 1 && i === 0
                ? "Arch"
                : "None";
      add("photo", x, y, sx * width, sy * area, {
        src: cursor < sources.length ? sources[cursor++] : null,
        angle,
        mask,
        shadow: journal || pop,
        frame: n > 9 ? "None" : theme.frames[v],
        zoom: 1,
        flip: false,
        filter: journal ? "Warm" : editorial && v === 2 ? "Mono" : "Original",
        brightness: 100,
        contrast: 100,
        grain: journal ? 12 : 0,
      });
      if (journal && n <= 6 && i % 2 === 0)
        add(
          "scrap",
          x,
          y - (sy * area) / 2,
          Math.min(205, sx * width * 0.65),
          46,
          { scrap: "Tape", color: "#f8e9ad", angle: -9, opacity: 85 },
        );
    });

    add(
      "text",
      editorial ? 490 : 540,
      height * 0.1,
      editorial ? 870 : 800,
      height * 0.133,
      {
        text: theme.titles[v],
        font: theme.font,
        color: ink,
        outline: pop ? "#ffffff" : null,
        curve: pop ? 12 : 0,
        angle: journal ? -3 : 0,
      },
    );
    add("text", 540, height * 0.955, 490, height * 0.041, {
      text:
        ["LEVEL ", "page ", "PLATE ", "TRACK "][packs.indexOf(pack)] + number,
      font: "monospace",
      color: accent,
      outline: null,
      curve: 0,
    });
    if (editorial) {
      add("scrap", 973, height * 0.1, 100, 60, {
        scrap: "Arrow",
        color: accent,
      });
    } else {
      add("sticker", 98, height * 0.155, 147, 147, {
        symbol: theme.badges[style],
        angle: -12,
      });
    }
    // A shared accent bridges the cut between two carousel slides.
    const seam = !independent && page < count - 1;
    if (seam || !editorial) {
      const size = seam ? 148 : 110;
      add("scrap", seam ? 1080 : 993, height * 0.86, size, size, {
        scrap: journal ? "Stamp" : "Star",
        color: accent,
        angle: 12,
      });
    }
  }
  return { bg, layers };
}
