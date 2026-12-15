// Test the chosen sightlines against actual triangles, independently of
// the cheap bounds used to choose a camera on the TV.
import assert from "node:assert/strict";
import { Raycaster } from "./vendor/three.module.js";
import { newMatch } from "./routes.mjs";
import { V, Batch } from "./mesh.js";
import { terrain } from "./world.js";
import { develop } from "./town.js";
import { surveyIsland } from "./crossing.js";
import { frameAction } from "./framing.mjs";

let tested = 0, before = 0, after = 0, low = 0, hiddenLow = 0;
let choices = 0, hiddenChoices = 0, hiddenSources = 0;
for (const [seed, seats] of [[724, 4], [733, 10], [705, 6], [720, 2]]) {
	const g = newMatch(seed, seats);
	const meshes = g.nodes.flatMap(n => {
		const w = terrain(seed, [n.id, n.x, n.y, n.z, n.rx, n.rz, n.river], true);
		surveyIsland(g, n, w);
		const b = new Batch();
		develop(b, w, n);
		for (const f of w.fringe) b.append(f.out);
		const objects = [w.mesh, b.mesh()];
		for (const m of objects) {
			m.rotation.y = -n.angle;
			const p = V(n.x, n.y, n.z);
			m.position.copy(p).sub(p.applyAxisAngle(V(0, 1, 0), -n.angle));
			m.updateMatrixWorld();
			m.userData.node = n;
		}
		return objects;
	});
	function blocked(n, pan, slant) {
		const ray = new Raycaster(V(n.x, n.y + 0.85, n.z),
			V(Math.sin(pan) * Math.cos(slant), Math.sin(slant), Math.cos(pan) * Math.cos(slant)));
		return ray.intersectObjects(meshes.filter(m => m.userData.node !== n), false).length > 0;
	}
	let bearing = 0.81;
	// The aiming view stays still as you cycle through nearby routes.
	// Test the busiest case with every adjacent destination available.
	for (const a of g.nodes) {
		const neighbors = g.edges
			.filter(e => e.a === a.id || e.b === a.id)
			.map(e => g.nodes[e.a === a.id ? e.b : e.a]);
		const { pan, slant } = frameAction(g.nodes, a, neighbors, bearing);
		hiddenSources += blocked(a, pan, slant);
		for (const n of neighbors) {
			choices++;
			hiddenChoices += blocked(n, pan, slant);
		}
	}
	for (const edge of g.edges) {
		const a = g.nodes[edge.a], b = g.nodes[edge.b];
		for (const targets of [[], [b]]) {
			const { pan, slant } = frameAction(g.nodes, a, targets, bearing);
			assert.ok(Number.isFinite(pan) && slant >= 0.6 && slant < 1.4);
			bearing = pan;
			for (const n of [a, ...targets]) {
				tested++;
				before += blocked(n, 0.81 - (a.river ? a.angle * 0.73 : 0), 0.68);
				const hit = blocked(n, pan, slant);
				after += hit;
				if (n.y < Math.max(a.y, b.y) && targets.length) {
					low++;
					hiddenLow += hit;
				}
			}
		}
	}
}
console.log({tested, before, after, low, hiddenLow});
console.log({choices, hiddenChoices, hiddenSources});
assert.ok(hiddenChoices < choices * 0.05);
assert.equal(hiddenSources, 0);
assert.ok(after < before / 4);
assert.ok(hiddenLow < low * 0.05);
