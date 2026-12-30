import test from "node:test";
import assert from "node:assert/strict";
import { applyThemeStyle, compose, packs } from "../src/lib/postTemplates.mjs";
import { stickers } from "../src/lib/stickerNames.mjs";

for (const pack of packs) {
  test(pack + " uses every photo in order, capped at 40", () => {
    for (const height of [810, 1080, 1350, 1440]) {
      for (const variant of [0, 1, 2]) {
        for (const count of [1, 3, 10]) {
          for (const length of [0, 1, 2, 5, 17, 40, 41]) {
            const photos = Array.from(
              { length },
              (_, i) => "data:image/png;base64," + i,
            );
            const { layers } = compose(
              pack,
              photos,
              height,
              count,
              true,
              variant,
            );
            assert.equal(new Set(layers.map((l) => l.id)).size, layers.length);
            const slots = layers.filter((l) => l.type === "photo");
            assert.deepEqual(
              slots.map((l) => l.src).filter(Boolean),
              photos.slice(0, 40),
            );
            assert.equal(new Set(slots.map((l) => l.page)).size, count);
            if (!length) assert.ok(slots.every((l) => l.src === null));
            for (const layer of layers) {
              if (layer.type === "sticker")
                assert.ok(stickers.includes(layer.symbol));
              const x = layer.x - layer.page * 1080;
              const radians = (layer.angle * Math.PI) / 180;
              const c = Math.abs(Math.cos(radians));
              const s = Math.abs(Math.sin(radians));
              assert.ok(layer.w > 0 && layer.h > 0);
              assert.ok(
                (layer.w * c + layer.h * s) / 2 <= Math.min(x, 1080 - x),
              );
              assert.ok(
                (layer.h * c + layer.w * s) / 2 <=
                  Math.min(layer.y, height - layer.y),
              );
            }
          }
        }
      }
    }
  });

  test(pack + " bridges carousel seams and offers distinct variants", () => {
    const variants = [0, 1, 2].map((v) => compose(pack, [], 1350, 3, false, v));
    assert.equal(new Set(variants.map((v) => v.bg)).size, 3);
    for (const { layers } of variants) {
      assert.ok(layers.every((l) => !("page" in l)));
      for (const seam of [1080, 2160]) {
        assert.ok(
          layers.some((l) => l.x - l.w / 2 < seam && l.x + l.w / 2 > seam),
        );
      }
    }
  });
}

test("applyThemeStyle preserves layer count, ids, text content and positions", () => {
  const original = {
    bg: "#ffffff",
    layers: [
      { id: "t1", type: "text", x: 300, y: 200, w: 400, h: 80, text: "Keep me" },
      { id: "p1", type: "photo", x: 540, y: 540, w: 600, h: 600, src: "x" },
      { id: "s1", type: "sticker", x: 100, y: 100, w: 120, h: 120, symbol: "Star" },
    ],
  };
  const styled = applyThemeStyle(original, "Pixel", 1);
  assert.equal(styled.layers.length, 3);
  assert.deepEqual(styled.layers.map((l) => l.id), ["t1", "p1", "s1"]);
  assert.equal(styled.layers[0].text, "Keep me");
  assert.equal(styled.layers[0].x, 300);
  assert.equal(styled.layers[0].font, "Pixelify Sans");
  assert.notEqual(styled.bg, original.bg);
});
