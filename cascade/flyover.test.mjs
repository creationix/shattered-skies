import assert from "node:assert/strict";
import { newMatch } from "./routes.mjs";
import { endpoints } from "./crossing.js";
import { flyover } from "./flyover.js";
import { terrain } from "./world.js";
let legs = 0,
	peakPan = 0;
const kinds = new Set();
for (const players of [2, 4, 6, 10]) {
	const g = newMatch(730 + players, players);
	const passes = g.edges.filter((e) => e.kind === "pass");
	for (const [i, e] of passes.entries()) e[i % 2 ? "updraft" : "lift"] = true;
	const world = g.nodes.map((n) =>
		terrain(g.seed, [n.id, n.x, n.y, n.z, n.rx, n.rz, n.river], true, true),
	);
	const snapshot = JSON.stringify(g);
	const seen = new Set();
	// Vary clearance across the path independently of its nominal altitude.
	const floor = (x, z) => Math.sin(x * 0.7) + Math.cos(z * 0.35);
	const route = flyover(g, world, endpoints, floor, players * 18003);
	let shot = route.frame(0, 1),
		before = shot.position.clone(),
		yaw = shot.yaw,
		leg = shot.leg;
	for (let i = 0; i < 70000; i++) {
		shot = route.frame((i + 1) * 80, 1);
		const { position: p } = shot;
		assert.ok(p.distanceTo(before) < 0.16);
		assert.ok(p.y > floor(p.x, p.z) + 0.5);
		assert.ok(Math.abs(shot.yaw - yaw) < 0.05);
		peakPan = Math.max(
			peakPan,
			((Math.abs(shot.yaw - yaw) / 0.08) * 180) / Math.PI,
		);
		assert.ok(shot.pitch > 0 && shot.pitch < 1);
		if (leg !== shot.leg) {
			assert.equal(leg.b, shot.leg.a);
			seen.add(leg.a.id);
			legs++;
			kinds.add(leg.e.lift ? "lift" : leg.e.updraft ? "updraft" : leg.e.kind);
			leg = shot.leg;
		}
		before.copy(p);
		yaw = shot.yaw;
	}
	assert.ok(
		seen.size >= g.nodes.length * 0.85,
		[players, seen.size, g.nodes.length].join("/"),
	);
	assert.equal(JSON.stringify(g), snapshot);
}
assert.deepEqual(kinds, new Set(["bridge", "falls", "lift", "updraft"]));
console.log(
	legs,
	"continuous crossings, peak pan",
	peakPan.toFixed(1),
	"degrees/sec",
);
