import assert from "node:assert/strict";
import { field } from "./terrain.js";
import { newMatch } from "../routes.mjs";
import { terrain } from "../world.js";
import { Batch, V, C, tvMaterial, standardMaterial } from "../mesh.js";

// TV and desktop should agree on the flight surface and flat-face lighting.
{
	const b = new Batch();
	b.tri(V(1, 2, 3), V(2, 7, -2), V(5, -3, 0), C(0x3267ab));
	const ref = b.mesh(standardMaterial).geometry.attributes;
	const tv = b.mesh(tvMaterial).geometry.attributes;
	assert.deepEqual(tv.position.array, ref.position.array);
	assert.equal(tv.normal.array.BYTES_PER_ELEMENT, 1);
	assert.equal(tv.color.array.BYTES_PER_ELEMENT, 2);
	for (const key of ["normal", "color"]) {
		const tolerance = key === "normal" ? 0.5 / 127 : 0.5 / 65535;
		for (const get of ["getX", "getY", "getZ"])
			assert.ok(Math.abs(tv[key][get](0) - ref[key][get](0)) <= tolerance);
	}
	b.colors[0] = 1.2;
	assert.ok(b.mesh(tvMaterial).geometry.attributes.color.getX(0) > 1);
}

// Include the tile-local woods and the deferred bridge fringe too, before
// towns prune them. Both budgets were measured before the Encantis port.
for (const [count, budget] of [
	[4, 245008],
	[10, 680640],
]) {
	const g = newMatch(733, count);
	let faces = 0;
	const sample = [];
	for (const n of g.nodes) {
		const spec = [n.id, n.x, n.y, n.z, n.rx, n.rz, n.river];
		const w = terrain(g.seed, spec, true);
		const mesh = w.mesh.geometry.attributes;
		faces += mesh.position.count / 3;
		for (const batch of [
			...w.tiles.map((t) => t.woods),
			...w.fringe.map((f) => f.out),
		]) {
			if (batch)
				faces +=
					(batch.positions.length + (batch.detail?.positions.length ?? 0)) / 9;
		}
		for (const { array } of Object.values(mesh))
			assert.ok(array.every(Number.isFinite));
		if (n.river) assert.equal(w.width(w.start), 0);
		const survey = terrain(g.seed, spec, true, true);
		assert.deepEqual([...w.maps.keys()], [...survey.maps.keys()]);
		sample.push([w, w.h(0, 0), w.stream(0), mesh.position.array.slice(0, 12)]);
	}
	// The scratch arena was overwritten many times. Old islands must stay intact.
	for (const [w, y, z, data] of sample) {
		assert.equal(w.h(0, 0), y);
		assert.equal(w.stream(0), z);
		assert.deepEqual(
			w.mesh.geometry.attributes.position.array.slice(0, 12),
			data,
		);
	}
	assert.ok(faces <= budget);
	console.log(count, "players, World 733:", faces, "triangles of", budget);
}
for (const [n, layers] of [
	[64, 15],
	[36, 7],
	[84, 19],
	[48, 10],
]) {
	for (let id = 0; id < 84; id++) {
		const w = field(733, [id, 0, 0, 0, 5, 3, n === 64 || n === 84], -2.45);
		const a = w.generate(n, layers).positions[0];
		if (id === 0) {
			const first = a.slice();
			assert.deepEqual(w.generate(n, layers).positions[0], first);
		}
		// The final four triangles per edge are the two upper cliff bands.
		for (let i = 0; i < a.length - 4 * n * 9; i += 9) {
			const area =
				(a[i + 5] - a[i + 2]) * (a[i + 6] - a[i]) -
				(a[i + 3] - a[i]) * (a[i + 8] - a[i + 2]);
			assert.ok(area > 0, "Folded terrain triangle");
		}
	}
}
