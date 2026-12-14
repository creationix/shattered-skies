import assert from "node:assert/strict";
import { Batch } from "../mesh.js";
import { cells, key, plans } from "../plots.mjs";
import { develop } from "../town.js";

// Include the foundation in each pre-port triangle budget. A landmark can
// use a smaller plot on a crowded island, but retains its own silhouette.
const cases = [
	["Farm", 182],
	["Factory", 490],
	["Armory", 240],
	["Keep", 708],
	["Watchtower", 228],
	["Depot", 84],
	["Keep", 708, "Keep"],
	["Palace", 708, "Keep"],
	["Clock", 708],
	["Farm", 182, "Farm"],
	["Factory", 456, "Foundry"],
	["Depot", 348, "Foundry"],
	...["Farm", "Keep", "Mine", "Harbor"].map((kind) => ["Depot", 84, kind]),
	...["Farm", "Keep", "Foundry", "Mine", "Harbor"].map((kind) => [
		null,
		kind === "Foundry" ? 280 : kind === "Keep" ? 676 : 172,
		kind,
	]),
];
for (const [kind, limit, base] of cases) {
	for (let turn = 0; turn < 4; turn++) {
		const p = { kind, x: 0, z: 0, turn };
		const footprint = kind ? cells(p) : [[0, 0]];
		const maps = new Map(
			footprint.map(([x, z]) => [key(x, z), { x, y: 0, z }]),
		);
		const n = base
			? {
					kind: base,
					built: [],
					...(kind ? { base: p } : { outpost: key(0, 0) }),
				}
			: { built: [p] };
		function render(owner, preview = false) {
			const b = new Batch();
			develop(
				b,
				{ owner, maps },
				preview ? { built: [] } : n,
				preview ? p : null,
			);
			return b;
		}
		const b = render(0);
		const faces = b.positions.length / 9;
		const label =
			(base || plans[kind].name) +
			" on " +
			footprint.length +
			(footprint.length === 1 ? " lot" : " lots");
		assert.ok(
			Number.isInteger(faces) && faces > 0 && faces <= limit,
			label + " has " + faces + " faces",
		);
		assert.equal(b.colors.length, b.positions.length);
		assert.ok(b.colors.every(Number.isFinite));
		for (let i = 0; i < b.positions.length; i += 3) {
			const [x, y, z] = b.positions.slice(i, i + 3);
			assert.ok(
				Number.isFinite(y) &&
					footprint.some(
						([a, d]) => Math.abs(a - x) <= 0.501 && Math.abs(d - z) <= 0.501,
					),
				label + " outside footprint at " + [x, y, z],
			);
		}
		const captured = render(1);
		assert.deepEqual(b.positions, captured.positions);
		assert.notDeepEqual(b.colors, captured.colors);
		if (!base) assert.deepEqual(b, render(0, true));
		if (!turn) console.log(label, faces, "/", limit);
	}
}
