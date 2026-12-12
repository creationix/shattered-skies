import assert from "node:assert/strict";
import { controls, aimOrder, stepper } from "./sticks.mjs";
const idle = controls([]);
assert.deepEqual(controls([0.1, 0.08, -0.1, 0.11, 0.03, 0.01]), idle);
const full = controls([1, 1, -1, 0, 0, 1]);
assert.ok(Math.abs(Math.hypot(full.x, full.y) - 1) < 1e-6);
assert.equal(full.u, -1);
assert.equal(full.v, 0);
assert.ok(full.zoom > controls([0, 0, 0, 0, 0, 0.5]).zoom);
assert.equal(controls([0, 0, 0, 0, 1, 0]).zoom, -full.zoom);
const routes = [{ to: 1 }, { to: 2 }, { to: 3 }, { to: 2 }, {}];
const positions = { 1: [10, 10], 2: [5, -5], 3: [4, 0] };
const pick = (x, y, current) =>
	aimOrder(routes, (id) => positions[id], x, y, current);
assert.equal(pick(1, 1), 0);
assert.equal(pick(1, -1), 1);
assert.equal(pick(1, -1, 3), 1);
assert.equal(pick(1, 0), 2);
assert.equal(pick(-1, 0), -1);
const s = stepper();
assert.deepEqual(s.step(0, 1, -1, true), [1, -1]);
assert.equal(s.step(100, 1, -1, true), undefined);
assert.deepEqual(s.step(400, 1, -1, true), [1, -1]);
s.block();
assert.equal(s.step(800, 1, 0), undefined);
s.step(810, 0, 0);
assert.deepEqual(s.step(820, 0, -1), [0, -1]);
console.log(
	"Axis dead zones, speed, direction selection, duplicate routes, and release latching passed",
);
