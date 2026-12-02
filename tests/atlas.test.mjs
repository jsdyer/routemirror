import test from "node:test";
import assert from "node:assert/strict";
import {atlasView, atlasLimit, atlasAxes, lead, pointStyle} from "../web/atlas-model.mjs";

const data = {entries:{
  "2025|Fall|MF":{
    "2":{WEST:[83,46],EAST:[33,97]},
    "3":{WEST:[20,50],EAST:[20,48]},
    "4":{WEST:[20,null],EAST:[30,60]},
    "8":{NORTH:[100,20],SOUTH:[10,23]},
    "12":{WEST:[0,2],EAST:[1,3]},
    "20":{EAST:[21,60]}
  }
}};

test("the atlas uses signed differences and counts incomplete pairs only on the chosen axis", () => {
  const {points,missing} = atlasView(data,2025,"Fall","MF","ew");
  assert.equal(missing,2);
  assert.deepEqual(points.map(p=>p.route), ["2","3","12"]);
  assert.deepEqual(points[0], {route:"2",am:-50,pm:51,values:[83,33,46,97],pattern:"Reversal"});
  assert.equal(points[1].pattern,"Tied peak");
  assert.equal(points[2].pattern,"Same direction");
  assert.equal(lead(points[0].am,atlasAxes.ew),"Westbound by 50.0 pts");
  assert.equal(lead(0,atlasAxes.ew),"Tied");
  assert.equal(atlasLimit(data),100);
  assert.equal(pointStyle(points[0],100),"left:25%;top:24.5%");
  assert.deepEqual(atlasView(data,2026,"Fall","MF","ew"),{points:[],missing:0});
});
