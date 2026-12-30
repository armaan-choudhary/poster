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

import { backdropStack } from "../src/lib/postProject.mjs";
test("backdrop stacks preserve old drafts, opacity and paint order", () => {
  const old = {backdrop:"Wall:Brick", backdropOpacity:0};
  assert.deepEqual(backdropStack(old), [{id:"Wall:Brick",opacity:0}]);
  assert.deepEqual(backdropStack({...old,backdrops:[]}), []);
  const backdrops = [{id:"Wall:Brick",opacity:100},{id:"Film",opacity:50}];
  const a = {...project,backdrops};
  assert.deepEqual(backdropStack(a),backdrops);
  assert.equal(samePreview({project:a},{project:{...a,backdrops:[...backdrops].reverse()}}),false);
});
