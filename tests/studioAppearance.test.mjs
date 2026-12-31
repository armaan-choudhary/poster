import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_BLEND_MODES,
  BORDER_STYLES,
  SCHEMA_VERSION,
  colorAlpha,
  colorToHex,
  colorToRgbaString,
  estimatePaintLuminance,
  gradientToCss,
  isGradientPaint,
  migrateProject,
  normalizeBorder,
  normalizeColor,
  normalizeCornerRadii,
  normalizeOverlays,
  normalizeTextureConfig,
  parseColor,
  parseGradient,
  resolveShadow,
  sanitizeStroke,
} from "../src/lib/studioAppearance.mjs";
import { isDarkColor, samePreview } from "../src/lib/postProject.mjs";
import { contrastFor } from "../src/lib/postTexture.mjs";
import { parseProject, serializeProject } from "../src/lib/postStudioExtras.mjs";

test("parseColor supports 3/4/6/8-digit hex, rgb/rgba, hsl/hsla, and transparent", () => {
  assert.deepEqual(parseColor("#fff"), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseColor("#f008")?.r, 255);
  assert.ok(parseColor("#f008").a > 0.5 && parseColor("#f008").a < 0.6);
  assert.deepEqual(parseColor("#112233"), { r: 17, g: 34, b: 51, a: 1 });
  assert.equal(parseColor("#11223380").a, 0.502);
  assert.deepEqual(parseColor("rgba(255, 128, 0, 0.25)"), { r: 255, g: 128, b: 0, a: 0.25 });
  assert.equal(parseColor("hsl(0, 100%, 50%)").r, 255);
  assert.equal(parseColor("transparent").a, 0);
  assert.equal(parseColor("not-a-color"), null);
});

test("color normalization preserves alpha cleanly and opts out when requested", () => {
  assert.equal(normalizeColor("#112233ff"), "#112233");
  assert.equal(normalizeColor("rgba(17, 34, 51, 0.5)"), "#11223380");
  assert.equal(normalizeColor("rgba(17, 34, 51, 0.5)", "#000000", false), "#112233");
  assert.equal(colorToHex("#11223380", true), "#11223380");
  assert.equal(colorToHex("#11223380", false), "#112233");
  assert.equal(colorToRgbaString("#11223380"), "rgba(17, 34, 51, 0.502)");
  assert.equal(colorAlpha("#11223380"), 0.502);
});

test("parseGradient handles linear, radial, conic, positioned stops, and alpha colours", () => {
  const lin = parseGradient("linear-gradient(135deg, #ffffff 0%, rgba(0, 0, 0, 0.5) 100%)");
  assert.equal(lin.type, "linear");
  assert.equal(lin.angle, 135);
  assert.equal(lin.stops.length, 2);
  assert.equal(lin.stops[0].pos, 0);
  assert.equal(lin.stops[1].pos, 1);
  assert.ok(isGradientPaint(lin));
  assert.match(gradientToCss(lin), /^linear-gradient\(135deg,/);

  const rad = parseGradient("radial-gradient(circle at 20% 80%, #ff0000 10%, #0000ff 90%)");
  assert.equal(rad.type, "radial");
  assert.equal(rad.cx, 0.2);
  assert.equal(rad.cy, 0.8);
  assert.match(gradientToCss(rad), /^radial-gradient\(circle at 20% 80%/);

  const conic = parseGradient("conic-gradient(from 45deg at 50% 50%, #ff0000, #00ff00, #0000ff)");
  assert.equal(conic.type, "conic");
  assert.equal(conic.angle, 45);
  assert.equal(conic.stops.length, 3);
  assert.match(gradientToCss(conic), /^conic-gradient\(from 45deg at 50% 50%/);
});

test("luminance and texture contrast handle light/dark gradients and alpha", () => {
  assert.ok(estimatePaintLuminance("#ffffff") > 240);
  assert.ok(estimatePaintLuminance("#000000") < 10);
  assert.equal(isDarkColor("linear-gradient(180deg, #fffdf6, #f4ead2)"), false);
  assert.equal(isDarkColor("linear-gradient(180deg, #10121d, #241838)"), true);
  assert.equal(contrastFor("linear-gradient(180deg, #fffdf6, #f4ead2)"), "#25334e");
  assert.equal(contrastFor("linear-gradient(180deg, #10121d, #241838)"), "#fff2d6");
});

test("resolveShadow maps legacy boolean shadow and extended fields", () => {
  assert.equal(resolveShadow({}).enabled, false);
  const legacy = resolveShadow({ shadow: true });
  assert.equal(legacy.enabled, true);
  assert.equal(legacy.blur, 21);
  assert.equal(legacy.x, 5);
  assert.equal(legacy.y, 12);

  const custom = resolveShadow({
    shadow: true,
    shadowEnabled: false,
    shadowColor: "#ff000080",
    shadowBlur: 40,
    shadowX: -10,
    shadowY: 8,
  });
  assert.equal(custom.enabled, false);
  assert.equal(custom.color, "#ff000080");
  assert.equal(custom.blur, 40);
  assert.equal(custom.x, -10);
  assert.equal(custom.y, 8);
});

test("normalizeBorder, normalizeCornerRadii, and sanitizeStroke validate bounds", () => {
  assert.ok(BORDER_STYLES.includes("sketch"));
  assert.ok(ALL_BLEND_MODES.includes("luminosity"));
  const b = normalizeBorder({ enabled: true, style: "double", width: 12, color: "#f68449" });
  assert.equal(b.enabled, true);
  assert.equal(b.style, "double");
  assert.equal(b.width, 12);

  const radii = normalizeCornerRadii({ tl: 80, tr: 10, br: 20, bl: 0 }, 100, 100);
  assert.deepEqual(radii, { tl: 50, tr: 10, br: 20, bl: 0 });

  const stroke = sanitizeStroke({ tool: "pen", color: "#fff", width: 0.05, points: [[0, 0], [1, 1]] });
  assert.equal(stroke.tool, "pen");
  assert.equal(stroke.points.length, 2);
});

test("normalizeOverlays and normalizeTextureConfig preserve legacy booleans & strings", () => {
  const ov = normalizeOverlays({ leak: true, dust: false, halftone: true });
  assert.equal(ov.leak.enabled, true);
  assert.equal(ov.dust.enabled, false);
  assert.equal(ov.halftone.enabled, true);

  const tc = normalizeTextureConfig({ texture: "Grid", strength: 40 });
  assert.equal(tc.kind, "Grid");
  assert.equal(tc.strength, 40);
  assert.equal(tc.spacing, 54);
});

test("migrateProject and parseProject/serializeProject preserve unknown and new fields", () => {
  const legacy = {
    name: "Old draft",
    bg: "#f6ead6",
    height: 1350,
    count: 1,
    texture: "Dots",
    strength: 50,
    unknownFutureField: { hello: "world" },
    layers: [{ id: "l1", type: "photo", x: 540, y: 675, w: 600, h: 600, shadow: true, customTag: 42 }],
  };
  const roundTripped = parseProject(serializeProject(legacy));
  assert.equal(roundTripped.schemaVersion, SCHEMA_VERSION);
  assert.deepEqual(roundTripped.unknownFutureField, { hello: "world" });
  assert.equal(roundTripped.layers[0].customTag, 42);
  assert.equal(roundTripped.layers[0].shadow, true);
  assert.equal(roundTripped.layers[0].opacity, 100);
  assert.equal(roundTripped.layers[0].blend, "source-over");

  const customHeight = parseProject(JSON.stringify({ name: "Tall", height: 1600, count: 1, layers: [] }));
  assert.equal(customHeight.height, 1600);
  assert.equal(migrateProject({ layers: [] }).schemaVersion, SCHEMA_VERSION);
});

test("samePreview invalidates when new project-level style fields change", () => {
  const base = {
    bg: "#fff",
    height: 1080,
    count: 1,
    layers: [],
    texture: "Plain",
    strength: 55,
  };
  assert.equal(samePreview({ project: base, index: 0, width: 100 }, { project: base, index: 0, width: 100 }), true);
  assert.equal(
    samePreview(
      { project: base, index: 0, width: 100 },
      { project: { ...base, textureConfig: { kind: "Grid", color: "#ff0000" } }, index: 0, width: 100 },
    ),
    false,
  );
  assert.equal(
    samePreview(
      { project: base, index: 0, width: 100 },
      { project: { ...base, customFonts: [{ name: "Foo", url: "https://example.com/foo.woff2" }] }, index: 0, width: 100 },
    ),
    false,
  );
  assert.equal(
    samePreview(
      { project: base, index: 0, width: 100 },
      { project: { ...base, paletteLock: true }, index: 0, width: 100 },
    ),
    false,
  );
  assert.equal(
    samePreview(
      { project: base, index: 0, width: 100 },
      { project: { ...base, transparentBg: true }, index: 0, width: 100 },
    ),
    false,
  );
});
