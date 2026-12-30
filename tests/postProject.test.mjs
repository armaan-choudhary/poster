import test from "node:test";
import assert from "node:assert/strict";
import {resizePost,changeMode,removeSlide,hit,ratios,samePreview} from "../src/lib/postProject.mjs";
const project={height:1080,count:3,layers:[540,1080,2600].map(x=>({x,y:540,w:400,h:200}))};
test("all ratios keep a centered layer and round trip without shrinking",()=>{
 for(const h of Object.values(ratios)){
 const next=resizePost(project,h);
 assert.equal(next.layers[0].y,h/2);
 assert.deepEqual(resizePost(next,1080),project);
 }
});
test("independent mode clips shared objects and removes only the selected page",()=>{
 const separate=changeMode(project,true);
 assert.deepEqual(separate.layers.map(l=>l.page),[0,1,2]);
 const two=removeSlide(separate,1);
 assert.equal(two.count,2);
 assert.deepEqual(two.layers.map(l=>[l.x,l.page]),[[540,0],[1520,1]]);
 assert.ok(changeMode(two,false).layers.every(l=>l.page==null));
});
test("hit testing follows rotated photos on either side of a seam",()=>{
 const photo=project.layers[1];
 assert.ok(hit(photo,910,540)&&hit(photo,1250,540));
 assert.equal(hit({...photo,angle:90},910,540),false);
});

test("a layer drag invalidates only its old and new slides, including seams", () => {
  const changed = (layer) => {
    const next = { ...project, layers: [project.layers[0], layer, project.layers[2]] };
    return [0, 1, 2].filter(index => !samePreview({project,index}, {project:next,index}));
  };
  const seam = project.layers[1];
  assert.deepEqual(changed(seam), []);
  assert.deepEqual(changed({...seam, y: 120}), [0, 1]);
  assert.deepEqual(changed({...seam, x: 2600}), [0, 1, 2]);
});

test("independent slides respect clipping and refresh for global paper edits", () => {
  const a = { ...project, layers: [{ ...project.layers[1], page: 0 }] };
  const b = { ...a, layers: [{ ...a.layers[0], y: 20 }] };
  const preview = project => ({project, index: 1, width: 90});
  assert.ok(samePreview(preview(a), preview(b)));
  for (const patch of [{bg:"#ffeedd"}, {texture:"Grid"}, {strength:80}, {height:810}])
    assert.ok(!samePreview(preview(a), preview({...a,...patch})));
  assert.ok(!samePreview(preview(a), {...preview(a), width: 1080}));
});

test("changing wall tiles, scene opacity or carousel mode refreshes all previews", () => {
  const before = { ...project, backdrop:"Wall:Brick" };
  for (const patch of [{backdrop:"Scene:Orbit"}, {backdrop:null}, {backdropOpacity:50}, {independent:true}]) {
    const after = {...before, ...patch};
    assert.equal(samePreview({project:before,index:1}, {project:after,index:1}), false);
  }
});

import {
  backdropStack,
  moveSlide,
  insertSlide,
  duplicateSlide,
  toSingleMode,
  alignLayer,
  safeInsets,
  slugName,
  contrastInk,
  isDarkColor,
  snapAngle,
} from "../src/lib/postProject.mjs";

test("backdrop stacks preserve old drafts, opacity and paint order", () => {
  const old = {backdrop:"Wall:Brick", backdropOpacity:0};
  assert.deepEqual(backdropStack(old), [{id:"Wall:Brick",opacity:0}]);
  assert.deepEqual(backdropStack({...old,backdrops:[]}), []);
  const backdrops = [{id:"Wall:Brick",opacity:100},{id:"Film",opacity:50}];
  const a = {...project,backdrops};
  assert.deepEqual(backdropStack(a),backdrops);
  assert.equal(samePreview({project:a},{project:{...a,backdrops:[...backdrops].reverse()}}),false);
});

test("slide move, insert, duplicate, and single conversion preserve pages and slideBg", () => {
  const ind = { ...changeMode(project, true), slideBg: { 0: "#111111", 2: "#222222" } };
  const moved = moveSlide(ind, 0, 2);
  assert.deepEqual(moved.layers.map((l) => l.page), [2, 0, 1]);
  assert.equal(moved.slideBg[2], "#111111");
  assert.equal(moved.slideBg[1], "#222222");

  const inserted = insertSlide(ind, 1);
  assert.equal(inserted.count, 4);
  assert.deepEqual(inserted.layers.map((l) => l.page), [0, 2, 3]);
  assert.equal(inserted.slideBg[3], "#222222");

  let seq = 0;
  const duped = duplicateSlide(ind, 0, () => "copy-" + ++seq);
  assert.equal(duped.count, 4);
  assert.ok(duped.layers.some((l) => l.id === "copy-1" && l.page === 1 && l.x === 1620));
  assert.equal(duped.slideBg[1], "#111111");

  const single = toSingleMode(ind, 2);
  assert.equal(single.count, 1);
  assert.equal(single.independent, false);
  assert.equal(single.bg, "#222222");
  assert.equal(single.layers.length, 1);
  assert.equal(single.layers[0].x, 2600 - 2160);
  assert.equal(single.layers[0].page, undefined);
});

test("alignLayer, slugName, contrastInk, and snapAngle behave accurately", () => {
  const layer = { x: 540, y: 540, w: 200, h: 100, angle: 0 };
  assert.equal(alignLayer(layer, "left", 1080, 1, 40).x, 140);
  assert.equal(alignLayer(layer, "right", 1080, 1, 40).x, 940);
  assert.equal(alignLayer(layer, "top", 1080, 1, 40).y, 90);
  assert.equal(alignLayer(layer, "bottom", 1080, 1, 40).y, 990);
  assert.equal(alignLayer(layer, "centerX", 1080, 1).x, 540);
  assert.equal(alignLayer(layer, "centerY", 1080, 1).y, 540);

  // Corner alignments & safe-zone insets on 9:16 Story
  const storyInsets = safeInsets(1920, true);
  assert.equal(storyInsets.top, 220);
  assert.equal(storyInsets.bottom, 300);
  const tl = alignLayer(layer, "topLeft", 1920, 1, storyInsets);
  assert.equal(tl.x, 56 + 100);
  assert.equal(tl.y, 220 + 50);
  const br = alignLayer(layer, "bottomRight", 1920, 1, storyInsets);
  assert.equal(br.x, 1080 - 56 - 100);
  assert.equal(br.y, 1920 - 300 - 50);
  const c = alignLayer(layer, "center", 1920, 1, storyInsets);
  assert.equal(c.x, 540);
  assert.equal(c.y, (220 + (1920 - 300)) / 2);

  assert.equal(slugName("Summer Trip! 2026"), "summer-trip-2026");
  assert.equal(slugName("!!!"), "poster");

  assert.equal(isDarkColor("#171928"), true);
  assert.equal(isDarkColor("#fff8ed"), false);
  assert.equal(contrastInk("#171928"), "#faf3df");
  assert.equal(contrastInk("#fff8ed"), "#1c1824");

  assert.deepEqual(snapAngle(44), { angle: 45, snapped: true });
  assert.deepEqual(snapAngle(17), { angle: 17, snapped: false });
});

test("samePreview tracks hidden layers, threadsFront, and per-slide bg", () => {
  const base = { ...project, layers: [{ id: "a", x: 540, y: 540, w: 100, h: 100 }] };
  const hidden = { ...base, layers: [{ ...base.layers[0], hidden: true }] };
  assert.equal(samePreview({ project: base, index: 0 }, { project: hidden, index: 0 }), false);
  assert.equal(samePreview({ project: base, index: 0 }, { project: { ...base, threadsFront: true }, index: 0 }), false);
  assert.equal(samePreview({ project: base, index: 0 }, { project: { ...base, slideBg: { 0: "#000000" } }, index: 0 }), false);
  assert.equal(samePreview({ project: base, index: 1 }, { project: { ...base, slideBg: { 0: "#000000" } }, index: 1 }), true);
});
