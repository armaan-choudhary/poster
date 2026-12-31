import { MAX_SLIDES, clamp, isDarkColor, pageOf, ratios } from "./postProject.mjs";
import { MAX_CANVAS_HEIGHT, MIN_CANVAS_HEIGHT, SCHEMA_VERSION, migrateProject } from "./studioAppearance.mjs";

function rgbToHex(r, g, b) {
  const h = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

function colorDistSq(a, b) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

/**
 * Pure k-means palette extractor on an RGBA pixel array.
 * Returns up to `count` distinct hex colors ordered from most dominant to least.
 */
export function extractPaletteFromPixels(rgba, count = 5) {
  const samples = [];
  const stride = Math.max(4, Math.floor(rgba.length / 4 / 800) * 4);
  for (let i = 0; i < rgba.length; i += stride) {
    if (rgba[i + 3] < 180) continue;
    samples.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
  }
  if (!samples.length) return ["#f6ead6", "#1c1824", "#f68449", "#9edbc5", "#b9a3ed"].slice(0, count);

  const k = Math.min(count, samples.length);
  // Spread initial centroids evenly across the sample list for deterministic output.
  const centroids = Array.from({ length: k }, (_, idx) => {
    const pick = samples[Math.floor((idx * samples.length) / k)];
    return [pick[0], pick[1], pick[2]];
  });

  for (let iter = 0; iter < 6; iter++) {
    const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (const px of samples) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = colorDistSq(px, centroids[c]);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      sums[best][0] += px[0];
      sums[best][1] += px[1];
      sums[best][2] += px[2];
      sums[best][3] += 1;
    }
    for (let c = 0; c < k; c++) {
      if (!sums[c][3]) continue;
      centroids[c] = [
        sums[c][0] / sums[c][3],
        sums[c][1] / sums[c][3],
        sums[c][2] / sums[c][3],
      ];
    }
  }

  // Rank clusters by population, deduplicating very close shades.
  const pops = Array(k).fill(0);
  for (const px of samples) {
    let best = 0, bestD = Infinity;
    for (let c = 0; c < k; c++) {
      const d = colorDistSq(px, centroids[c]);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    pops[best]++;
  }
  const ranked = centroids
    .map((rgb, i) => ({ rgb, pop: pops[i] }))
    .sort((a, b) => b.pop - a.pop);

  const unique = [];
  for (const entry of ranked) {
    if (unique.every((u) => colorDistSq(u, entry.rgb) > 480)) {
      unique.push(entry.rgb);
    }
  }
  return unique.map(([r, g, b]) => rgbToHex(r, g, b));
}

export function buildCaption(project, posts = [], handle = "") {
  const title = (project.name || "").trim();
  const lines = [];
  if (title && title !== "Untitled post") lines.push(title);

  const authors = [
    ...new Set(
      posts
        .map((p) => (p.author || "").trim())
        .filter((a) => a && a.toLowerCase() !== "anonymous"),
    ),
  ];
  const photoCount = project.layers.filter((l) => l.type === "photo" && !l.hidden && !l.example).length;
  const textSnippets = project.layers
    .filter((l) => l.type === "text" && !l.hidden && (l.text || "").trim())
    .map((l) => l.text.trim().replace(/\s+/g, " "))
    .slice(0, 3);

  if (textSnippets.length && !lines.length) {
    lines.push(textSnippets[0]);
  }
  if (authors.length) {
    lines.push(`Memories from ${authors.slice(0, 6).join(", ")}${authors.length > 6 ? ` & ${authors.length - 6} more` : ""}.`);
  }
  if (handle) {
    lines.push(`Made with Poster · @${handle}`);
  } else {
    lines.push("Made with Poster");
  }

  const altParts = [
    `${project.count}-slide ${project.count === 1 ? "collage" : "carousel"}`,
  ];
  if (photoCount) altParts.push(`${photoCount} photo${photoCount === 1 ? "" : "s"}`);
  if (textSnippets.length) altParts.push(`reading "${textSnippets.join(" · ")}"`);
  if (handle) altParts.push(`from @${handle}'s memory wall`);

  return {
    caption: lines.join("\n\n"),
    altText: altParts.join(", ") + ".",
  };
}

export function autoSeamAccents(project, accentColor = "#f68449", makeId = () => crypto.randomUUID()) {
  if (project.count < 2 || project.independent) return project;
  const kinds = [
    { scrap: "Tape", w: 210, h: 52, color: "#f8e9ad", pattern: "stripes", angle: -11 },
    { scrap: "Star", w: 138, h: 138, color: accentColor, angle: 14 },
    { scrap: "Stamp", w: 150, h: 175, color: "#f4d3b8", angle: 9 },
    { scrap: "Arrow", w: 185, h: 86, color: accentColor, angle: -4 },
  ];
  const existing = project.layers.filter((l) => !l.autoSeam);
  const added = [];
  for (let i = 1; i < project.count; i++) {
    const pick = kinds[(i - 1) % kinds.length];
    const yFrac = i % 2 === 1 ? 0.82 : 0.18;
    added.push({
      id: makeId(),
      type: "scrap",
      autoSeam: true,
      x: i * 1080,
      y: Math.round(project.height * yFrac),
      w: pick.w,
      h: pick.h,
      angle: pick.angle,
      opacity: pick.scrap === "Tape" ? 88 : 96,
      shadow: pick.scrap !== "Arrow",
      scrap: pick.scrap,
      color: pick.color,
      pattern: pick.pattern,
    });
  }
  return { ...project, layers: [...existing, ...added] };
}

export function buildRecapCarousel(
  posts = [],
  handle = "poster",
  inviteUrl = "",
  height = 1350,
  makeId = () => crypto.randomUUID(),
) {
  const safePosts = posts.slice(0, 12);
  const perSlide = 2;
  const bodySlides = Math.ceil(safePosts.length / perSlide);
  const totalSlides = clamp(1 + bodySlides + (inviteUrl ? 1 : 0), 2, MAX_SLIDES);
  const bg = "#171928";
  const layers = [];
  const push = (page, obj) =>
    layers.push({
      id: makeId(),
      angle: 0,
      opacity: 100,
      shadow: false,
      x: page * 1080 + 540,
      y: height / 2,
      page,
      ...obj,
    });

  // Slide 0: Cover slide
  push(0, {
    type: "text",
    text: "@" + handle,
    font: "monospace",
    color: "#f68449",
    w: 760,
    h: 72,
    y: height * 0.24,
    letterSpacing: 4,
  });
  push(0, {
    type: "text",
    text: "Wall\nin rewind",
    font: "Pixelify Sans",
    color: "#faf3df",
    w: 880,
    h: height * 0.28,
    y: height * 0.44,
    bold: true,
    shadow: true,
    lineHeight: 1.05,
  });
  push(0, {
    type: "text",
    text: `${posts.length} ${posts.length === 1 ? "memory" : "memories"} saved`,
    font: "Georgia",
    italic: true,
    color: "#9edbc5",
    w: 720,
    h: 82,
    y: height * 0.67,
  });
  push(0, {
    type: "scrap",
    scrap: "Arrow",
    color: "#f68449",
    w: 190,
    h: 88,
    x: 840,
    y: height * 0.84,
  });

  // Memory slides
  for (let s = 0; s < bodySlides; s++) {
    const page = 1 + s;
    const chunk = safePosts.slice(s * perSlide, s * perSlide + perSlide);
    push(page, {
      type: "text",
      text: `CHAPTER ${String(page).padStart(2, "0")}`,
      font: "monospace",
      color: "#f68449",
      w: 520,
      h: 58,
      y: height * 0.1,
      letterSpacing: 4,
    });
    chunk.forEach((p, idx) => {
      const y = chunk.length === 1 ? height * 0.52 : height * (idx === 0 ? 0.34 : 0.72);
      const angle = idx % 2 ? 3 : -3;
      if (p.type === "Voice") {
        push(page, {
          type: "cassette",
          w: 780,
          h: 390,
          y,
          angle,
          shadow: true,
          title: (p.text || "Voice memo").slice(0, 42),
          author: p.author || "Anonymous",
          seconds: Number(p.seconds) || 0,
          accent: idx % 2 ? "#9edbc5" : "#f68449",
        });
      } else if (["Photo", "Doodle"].includes(p.type) && p.src) {
        push(page, {
          type: "photo",
          src: p.src,
          w: chunk.length === 1 ? 780 : 620,
          h: chunk.length === 1 ? Math.min(780, height * 0.62) : Math.min(470, height * 0.36),
          y,
          angle,
          frame: "Polaroid",
          shadow: true,
          zoom: 1,
          brightness: 100,
          contrast: 100,
        });
        if (p.text) {
          push(page, {
            type: "text",
            text: p.text.slice(0, 90),
            font: "Georgia",
            italic: true,
            color: "#faf3df",
            w: 720,
            h: 68,
            y: Math.min(height - 70, y + (chunk.length === 1 ? 430 : 250)),
          });
        }
      } else {
        push(page, {
          type: "scrap",
          scrap: "Paper",
          color: p.style?.paper || "#f6ead6",
          w: 780,
          h: 340,
          y,
          angle,
          shadow: true,
        });
        push(page, {
          type: "text",
          text: (p.text || p.type).slice(0, 140),
          font: "Georgia",
          color: p.style?.ink || "#252033",
          w: 670,
          h: 220,
          y: y - 16,
          angle,
        });
        push(page, {
          type: "text",
          text: "— " + (p.author || "Anonymous"),
          font: "monospace",
          color: p.style?.ink || "#58483c",
          w: 500,
          h: 46,
          y: y + 110,
          angle,
        });
      }
    });
  }

  // Closing invite QR slide
  if (inviteUrl) {
    const last = totalSlides - 1;
    push(last, {
      type: "text",
      text: "Leave me a\nmemory",
      font: "Pixelify Sans",
      color: "#faf3df",
      bold: true,
      w: 840,
      h: 220,
      y: height * 0.22,
      shadow: true,
    });
    push(last, {
      type: "qr",
      url: inviteUrl,
      w: 480,
      h: 480,
      y: height * 0.56,
      shadow: true,
      bg: "#ffe9cb",
      fg: "#101421",
    });
    push(last, {
      type: "text",
      text: inviteUrl.replace(/^https?:\/\//, "").replace(/\?guest=1$/, ""),
      font: "monospace",
      color: "#faf3df",
      box: "dark",
      w: 760,
      h: 64,
      y: height * 0.86,
    });
  }

  return {
    name: `${handle} recap`,
    bg,
    height,
    count: totalSlides,
    independent: true,
    texture: "Dots",
    strength: 45,
    overlays: { leak: true, dust: true, halftone: false },
    layers,
    threads: [],
    slideBg: undefined,
    demo: false,
  };
}

export function serializeProject(project) {
  return JSON.stringify(
    {
      format: "poster-post-studio",
      version: project?.schemaVersion || SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2,
  );
}

export function parseProject(text) {
  const parsed = JSON.parse(text);
  const raw = parsed?.format === "poster-post-studio" ? parsed.project : parsed;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.layers)) {
    throw new Error("That file is not a valid Poster Studio draft.");
  }
  const rawH = Number(raw.height);
  const height = Number.isFinite(rawH) && rawH >= MIN_CANVAS_HEIGHT && rawH <= MAX_CANVAS_HEIGHT
    ? Math.round(rawH)
    : Object.values(ratios).includes(raw.height)
      ? raw.height
      : 1080;
  const count = clamp(Number(raw.count) || 1, 1, MAX_SLIDES);
  const migrated = migrateProject({
    ...raw,
    id: crypto.randomUUID(),
    name: String(raw.name || "Imported post").slice(0, 60),
    bg: typeof raw.bg === "string" ? raw.bg : "#f6ead6",
    height,
    count,
    independent: Boolean(raw.independent),
    custom: Array.isArray(raw.custom) ? raw.custom.slice(0, 24) : [],
    layers: raw.layers.filter((l) => l && typeof l === "object" && l.type),
    demo: false,
  });
  return migrated;
}

function halfExtents(layer) {
  const rad = ((layer.angle || 0) * Math.PI) / 180;
  const w = layer.w || 0;
  const h = layer.h || 0;
  return {
    hw: (Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h) / 2,
    hh: (Math.abs(Math.sin(rad)) * w + Math.abs(Math.cos(rad)) * h) / 2,
  };
}

/**
 * Find center AND edge alignment guides relative to slide bounds, safe zone,
 * and sibling layers on the same slide.
 * Returns { snapX, guideX, snapY, guideY } where snap* is the adjusted center
 * and guide* is the exact world line position to draw the guide.
 */
export function findSpacingGuides(
  active,
  peers,
  count = 1,
  threshold = 10,
  height = null,
  insets = null,
) {
  const page = active.page ?? pageOf(active.x, count);
  const slideLeft = page * 1080;
  const { hw, hh } = halfExtents(active);

  const xTargets = [slideLeft + 540, slideLeft, slideLeft + 1080];
  if (insets && (insets.left || insets.right)) {
    xTargets.push(slideLeft + insets.left, slideLeft + 1080 - insets.right);
  }
  const yTargets = height != null ? [height / 2, 0, height] : [];
  if (height != null && insets && (insets.top || insets.bottom)) {
    yTargets.push(insets.top, height - insets.bottom);
  }

  for (const peer of peers) {
    if (peer.id === active.id || peer.hidden) continue;
    const pPage = peer.page ?? pageOf(peer.x, count);
    if (pPage !== page) continue;
    const pe = halfExtents(peer);
    xTargets.push(peer.x, peer.x - pe.hw, peer.x + pe.hw);
    yTargets.push(peer.y, peer.y - pe.hh, peer.y + pe.hh);
  }

  const xAnchors = [0, -hw, hw];
  const yAnchors = [0, -hh, hh];

  let snapX = null;
  let guideX = null;
  let bestDx = threshold;
  for (const target of xTargets) {
    for (const off of xAnchors) {
      const dist = Math.abs(active.x + off - target);
      if (dist < bestDx) {
        bestDx = dist;
        snapX = target - off;
        guideX = target;
      }
    }
  }

  let snapY = null;
  let guideY = null;
  let bestDy = threshold;
  for (const target of yTargets) {
    for (const off of yAnchors) {
      const dist = Math.abs(active.y + off - target);
      if (dist < bestDy) {
        bestDy = dist;
        snapY = target - off;
        guideY = target;
      }
    }
  }

  return { snapX, guideX, snapY, guideY };
}

export function captureSnapshot(project, name = "") {
  const safeClone = (val) => (val === undefined ? undefined : JSON.parse(JSON.stringify(val)));
  return {
    id: crypto.randomUUID(),
    name: String(name || `Snapshot ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`).slice(0, 48),
    at: Date.now(),
    schemaVersion: project?.schemaVersion || SCHEMA_VERSION,
    bg: project.bg,
    slideBg: safeClone(project.slideBg),
    texture: project.texture,
    strength: project.strength,
    textureConfig: safeClone(project.textureConfig),
    overlays: safeClone(project.overlays),
    backdrops: safeClone(project.backdrops),
    backdrop: project.backdrop,
    backdropOpacity: project.backdropOpacity,
    customFonts: safeClone(project.customFonts),
    custom: safeClone(project.custom),
    count: project.count,
    height: project.height,
    independent: project.independent,
    threads: safeClone(project.threads),
    threadsFront: project.threadsFront,
    layers: safeClone(project.layers || []),
  };
}

export function restoreSnapshot(project, snapshot) {
  if (!snapshot) return project;
  return {
    ...project,
    bg: snapshot.bg ?? project.bg,
    slideBg: snapshot.slideBg,
    texture: snapshot.texture ?? project.texture,
    strength: snapshot.strength ?? project.strength,
    textureConfig: snapshot.textureConfig,
    overlays: snapshot.overlays,
    backdrops: snapshot.backdrops,
    backdrop: snapshot.backdrop,
    backdropOpacity: snapshot.backdropOpacity,
    customFonts: snapshot.customFonts,
    custom: snapshot.custom ?? project.custom,
    count: snapshot.count ?? project.count,
    height: snapshot.height ?? project.height,
    independent: snapshot.independent ?? project.independent,
    threads: snapshot.threads,
    threadsFront: snapshot.threadsFront,
    layers: Array.isArray(snapshot.layers) ? snapshot.layers : project.layers,
  };
}

export function createVibePreset(project, name) {
  const firstText = project.layers.find((l) => l.type === "text");
  const firstScrap = project.layers.find((l) => l.type === "scrap" && l.scrap !== "Tape");
  const firstPhoto = project.layers.find((l) => l.type === "photo");
  return {
    id: crypto.randomUUID(),
    version: SCHEMA_VERSION,
    name: String(name || "My vibe").trim().slice(0, 32) || "My vibe",
    bg: project.bg || "#f6ead6",
    texture: project.texture || "Plain",
    strength: project.strength ?? 55,
    textureConfig: project.textureConfig ? { ...project.textureConfig } : undefined,
    overlays: project.overlays ? JSON.parse(JSON.stringify(project.overlays)) : {},
    backdrops: Array.isArray(project.backdrops) ? JSON.parse(JSON.stringify(project.backdrops)) : undefined,
    font: firstText?.font || "Pixelify Sans",
    ink: firstText?.color || (isDarkColor(project.bg) ? "#faf3df" : "#1c1824"),
    accent: firstScrap?.color || "#f68449",
    photoFrame: firstPhoto?.frame,
    photoFrameColor: firstPhoto?.frameColor,
    photoFrameWidth: firstPhoto?.frameWidth,
    photoFrameStyle: firstPhoto?.frameStyle,
    photoFilter: firstPhoto?.filter,
  };
}

export function applyVibePreset(project, preset) {
  if (!preset) return project;
  return {
    ...project,
    bg: preset.bg,
    slideBg: undefined,
    texture: preset.texture,
    strength: preset.strength,
    ...(preset.textureConfig ? { textureConfig: { ...preset.textureConfig } } : {}),
    overlays: preset.overlays ? JSON.parse(JSON.stringify(preset.overlays)) : {},
    ...(Array.isArray(preset.backdrops) ? { backdrops: JSON.parse(JSON.stringify(preset.backdrops)) } : {}),
    layers: project.layers.map((l) => {
      if (l.locked) return l;
      if (l.type === "text") {
        return { ...l, font: preset.font || l.font, color: preset.ink || l.color };
      }
      if (l.type === "scrap" && l.scrap !== "Tape") {
        return { ...l, color: preset.accent || l.color };
      }
      if (l.type === "photo" && preset.photoFrame) {
        return {
          ...l,
          frame: preset.photoFrame,
          ...(preset.photoFrameColor !== undefined ? { frameColor: preset.photoFrameColor } : {}),
          ...(preset.photoFrameWidth !== undefined ? { frameWidth: preset.photoFrameWidth } : {}),
          ...(preset.photoFrameStyle !== undefined ? { frameStyle: preset.photoFrameStyle } : {}),
          ...(preset.photoFilter ? { filter: preset.photoFilter } : {}),
        };
      }
      return l;
    }),
  };
}
