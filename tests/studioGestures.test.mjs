import test from "node:test";
import assert from "node:assert/strict";
import {pair, transformLayer} from "../src/lib/studioGestures.mjs";
import {paintThreads, pruneThreads, toggleThread} from "../src/lib/studioThreads.mjs";
import {samePreview} from "../src/lib/postProject.mjs";

const a = {id:"a",x:100,y:200,w:160,h:80,angle:0};
const b = {...a,id:"b",x:2600};
const threads = toggleThread([], "a", "b", "#ff5768");
const project = {layers:[a,b],threads,height:1080};

test("pinch combines translation, rotation and proportional scaling", () => {
  const start = pair([{x:0,y:0},{x:100,y:0}]);
  const end = pair([{x:100,y:0},{x:100,y:200}]);
  assert.deepEqual(transformLayer(a,start,end,1,1080),
    {...a,x:150,y:300,w:320,h:160,angle:90});
  const moved = transformLayer({...a,page:1},start,end,3,250);
  assert.equal(moved.x,1081);
  assert.equal(moved.y,250);
});

test("threads toggle in either order and disappear with removed or separated layers", () => {
  assert.deepEqual(toggleThread(threads,"b","a","#fff"),[]);
  assert.deepEqual(pruneThreads({...project,layers:[a]}).threads,[]);
  assert.deepEqual(pruneThreads({...project,layers:[{...a,page:0},{...b,page:2}]}).threads,[]);
  assert.equal(pruneThreads({...project,layers:[b,a]}).threads,threads);
});

test("seamless threads repaint intermediate slides and export in world coordinates", () => {
  const next = {...project,layers:[{...a,y:350},b]};
  assert.equal(samePreview({project,index:1},{project:next,index:1}),false);
  const calls = [];
  const g = new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args])});
  paintThreads(g,project,1,.5);
  assert.deepEqual(calls.find(c=>c[0]==="translate"),["translate",-1080,0]);
  assert.equal(calls.filter(c=>c[0]==="stroke").length,2);
  calls.length = 0;
  paintThreads(g,project,0,1,.5);
  assert.deepEqual(calls.find(c=>c[0]==="moveTo"),["moveTo",100,100]);
});
