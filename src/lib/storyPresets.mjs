export const STORY_PRESETS = ["Poster", "Collage", "Reply", "Invite", "Recap", "Blank"];

function prettyUrl(raw = "") {
  return raw.replace(/^https?:\/\//, "").replace(/\?guest=1$/, "");
}

export function buildStoryPreset(
  mode,
  { posts = [], initialPost = null, handle = "poster", inviteUrl = "", makeId = () => crypto.randomUUID() } = {},
) {
  const height = 1920;
  const layers = [];
  const add = (obj) =>
    layers.push({
      id: makeId(),
      x: 540,
      y: height / 2,
      w: 760,
      h: 120,
      angle: 0,
      opacity: 100,
      shadow: false,
      ...obj,
    });

  const bg = "#171928";
  const featured = initialPost || posts[0] || null;

  const pushMemory = (post, x, y, w, h, angle = -3) => {
    if (!post) return;
    if (post.type === "Voice") {
      add({
        type: "cassette",
        x,
        y,
        w: Math.min(w, 780),
        h: Math.min(h, 390),
        angle,
        shadow: true,
        title: (post.text || "Voice memo").slice(0, 40),
        author: post.author || "Anonymous",
        seconds: Number(post.seconds) || 0,
        accent: "#f68449",
      });
    } else if (["Photo", "Doodle"].includes(post.type) && post.src) {
      add({
        type: "photo",
        src: post.src,
        x,
        y,
        w,
        h,
        angle,
        frame: "Polaroid",
        shadow: true,
        zoom: 1,
        brightness: 100,
        contrast: 100,
      });
    } else {
      add({
        type: "scrap",
        scrap: "Paper",
        color: post.style?.paper || "#ffe594",
        x,
        y,
        w,
        h: Math.min(h, 460),
        angle,
        shadow: true,
      });
      add({
        type: "text",
        text: (post.text || post.type).slice(0, 140),
        font: "Georgia",
        color: post.style?.ink || "#252033",
        x,
        y: y - 24,
        w: w - 80,
        h: Math.min(h, 300),
        angle,
      });
      add({
        type: "text",
        text: "— " + (post.author || "Anonymous"),
        font: "monospace",
        color: post.style?.ink || "#58483c",
        x,
        y: y + Math.min(h, 460) * 0.34,
        w: w - 120,
        h: 48,
        angle,
      });
    }
  };

  if (mode === "Blank") {
    return {
      name: "Untitled story",
      bg,
      height,
      count: 1,
      independent: false,
      texture: "Plain",
      strength: 45,
      layers: [],
      threads: [],
      demo: false,
    };
  }

  // Common @handle badge for non-blank presets
  const addHandle = (y = 260) =>
    add({
      type: "text",
      text: "@" + handle,
      font: "Pixelify Sans",
      color: "#ffe9cb",
      w: 620,
      h: 72,
      y,
      letterSpacing: 2,
    });

  if (mode === "Recap") {
    addHandle(250);
    add({
      type: "text",
      text: "In rewind",
      font: "Pixelify Sans",
      color: "#f68449",
      bold: true,
      w: 760,
      h: 118,
      y: 430,
      angle: -4,
      shadow: true,
    });
    add({
      type: "text",
      text: String(posts.length),
      font: "Pixelify Sans",
      color: "#ffe9cb",
      bold: true,
      w: 720,
      h: 290,
      y: 780,
      shadow: true,
    });
    add({
      type: "text",
      text: posts.length === 1 ? "memory" : "memories",
      font: "Georgia",
      italic: true,
      color: "#b9a3ed",
      w: 620,
      h: 82,
      y: 990,
    });
    ["Note", "Photo", "Voice", "Doodle"].forEach((t, i) =>
      add({
        type: "text",
        text: `${t.toUpperCase()}  ×  ${posts.filter((p) => p.type === t).length}`,
        font: "monospace",
        color: "#9edbc5",
        w: 620,
        h: 64,
        y: 1180 + i * 110,
        letterSpacing: 3,
      }),
    );
  } else if (mode === "Invite") {
    add({
      type: "text",
      text: "Leave me a\nmemory",
      font: "Pixelify Sans",
      bold: true,
      color: "#ffe9cb",
      w: 840,
      h: 240,
      y: 350,
      angle: -3,
      shadow: true,
      lineHeight: 1.05,
    });
    add({
      type: "text",
      text: "@" + handle,
      font: "monospace",
      color: "#f68449",
      w: 620,
      h: 68,
      y: 560,
      letterSpacing: 4,
    });
    if (inviteUrl) {
      add({
        type: "qr",
        url: inviteUrl,
        w: 480,
        h: 480,
        y: 990,
        bg: "#ffe9cb",
        fg: "#101421",
        shadow: true,
      });
      add({
        type: "text",
        text: prettyUrl(inviteUrl),
        font: "monospace",
        color: "#ffe9cb",
        box: "dark",
        w: 820,
        h: 68,
        y: 1580,
      });
    }
  } else if (mode === "Reply") {
    addHandle(260);
    pushMemory(featured, 540, 860, 780, 680, -3);
    add({
      type: "text",
      text: "Made my day",
      font: "Pixelify Sans",
      color: "#f6cb69",
      bold: true,
      w: 760,
      h: 110,
      y: 1460,
      angle: 3,
      shadow: true,
    });
  } else if (mode === "Poster") {
    addHandle(260);
    pushMemory(featured, 540, 880, 800, 740, -3);
    add({
      type: "text",
      text: "After class",
      font: "Pixelify Sans",
      color: "#f68449",
      bold: true,
      w: 760,
      h: 120,
      y: 1510,
      angle: -3,
      shadow: true,
    });
  } else {
    // Collage
    addHandle(240);
    const items = posts.slice(0, 6);
    const cols = items.length <= 2 ? 1 : 2;
    const rows = Math.max(1, Math.ceil(items.length / cols));
    items.forEach((p, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = cols === 1 ? 540 : col === 0 ? 310 : 770;
      const cellH = Math.min(480, 1260 / rows);
      const y = 390 + (row + 0.5) * (1260 / rows);
      pushMemory(p, x, y, cols === 1 ? 740 : 410, cellH - 36, i % 2 ? 4 : -4);
    });
  }

  return {
    name: `${handle} ${mode.toLowerCase()}`,
    bg,
    height,
    count: 1,
    independent: false,
    texture: "Dots",
    strength: 38,
    backdrops: mode === "Invite" ? [{ id: "Scene:Skyline", opacity: 65, blur: 0, brightness: 90 }] : [],
    overlays: { leak: mode === "Poster" || mode === "Reply", dust: true, halftone: false },
    layers,
    threads: [],
    demo: false,
  };
}
