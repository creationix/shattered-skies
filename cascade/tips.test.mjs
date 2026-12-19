import assert from "node:assert/strict";
import { lessons, nextTip } from "./tips.mjs";
const c = { move: "Move", act: "Press A", end: "press Y" };
const order = [], learned = [];
for (let tip; (tip = nextTip(learned, { ore: 3 }, c)); learned.push(tip.id)) {
	order.push(tip.id);
	assert.ok(tip.text.split(/\s+/).length <= 18, tip.text);
}
assert.deepEqual(order, lessons);
// A tip that needs ore waits for it. Doing things early skips their tips.
assert.equal(nextTip(["look", "attack"], { ore: 0 }, c).id, "end");
assert.equal(nextTip(["look", "attack", "end"], { ore: 0 }, c), undefined);
assert.equal(nextTip(["attack"], { ore: 3 }, c).id, "look");
assert.equal(nextTip(["look", "recruit"], { ore: 3 }, c).id, "attack");
console.log("First-match tips come in order, wait for ore and never repeat");
