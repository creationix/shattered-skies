import assert from "node:assert/strict";
import { V, Batch } from "../mesh.js";
import { span, spanShape } from "./town.js";
import { banks } from "../crossing.js";
import { terrain } from "../world.js";
import { newMatch } from "../routes.mjs";
let count = 0,
	faces = 0,
	budget = 0;
function check(p, q) {
	const s = spanShape(p, q),
		b = new Batch();
	const old =
		12 *
		(Math.ceil(p.distanceTo(q) * 3) + 3 + 4 * Math.ceil(p.distanceTo(q) / 1.3));
	span(b, p, q);
	assert.ok(b.positions.length / 9 <= old);
	faces += b.positions.length / 9;
	budget += old;
	// The first two vertices of each board are opposite ends of a lateral seam.
	const forward = q.clone().sub(p);
	forward.y = 0;
	forward.normalize();
	for (let i = 0; i < s.boards; i++) {
		const a = V().fromArray(b.positions, 90 * i),
			z = V().fromArray(b.positions, 90 * i + 3);
		assert.equal(a.y, z.y);
		assert.ok(
			a
				.clone()
				.lerp(z, 0.5)
				.distanceTo(s.point(i / s.boards)) < 0.00001,
		);
		assert.ok(Math.abs(z.sub(a).dot(forward)) < 0.00001);
	}
	const broken = new Batch();
	span(broken, p, q, true);
	assert.ok(broken.positions.length / 9 <= 120);
	for (let i = 0; i < broken.positions.length; i += 3) {
		const d = V().fromArray(broken.positions, i).sub(p).dot(forward);
		assert.ok(d < 0.45 || d > s.length - 0.45);
	}
	count++;
}
for (let i = 0; i < 360; i++) {
	const a = (Math.PI * i) / 180;
	check(V(), V(6 * Math.cos(a), 0.7 * Math.sin(3 * a), 6 * Math.sin(a)));
}
for (let seed = 724; seed < 744; seed++) {
	const g = newMatch(seed, seed % 2 ? 4 : 10);
	const world = g.nodes.map((n) =>
		terrain(g.seed, [n.id, n.x, n.y, n.z, n.rx, n.rz, n.river], true, true),
	);
	for (const e of g.edges)
		if (e.kind === "bridge") {
			const [p, q] = banks(g.nodes[e.a], g.nodes[e.b], world);
			check(p, q);
		}
}
console.log(count, "crossings", faces, "triangles of", budget);
