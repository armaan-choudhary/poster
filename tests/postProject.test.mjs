import test from "node:test";
import assert from "node:assert/strict";
import {resizePost,changeMode,removeSlide,hit,ratios} from "../src/lib/postProject.mjs";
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
