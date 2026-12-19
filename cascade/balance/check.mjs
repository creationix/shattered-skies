import assert from "node:assert/strict";
import {
	odds,
	percent,
	generateMap,
	choices,
	preview,
	issue,
	newMatch,
	protectedKeep,
	owned,
} from "../routes.mjs";
import { simulate, world, init, modes } from "./match.mjs";
import { tales, upset } from "../tales.mjs";
import { decide } from "../captain.mjs";
const map = world(724);
for (const mode of Object.keys(modes)) {
	// Three players get a ring of their own.
	const land = generateMap(map.seed, modes[mode].players);
	const a = init(land, mode, true, "v5"),
		b = newMatch(map.seed, a.players, mode.startsWith("local") ? null : mode);
	assert.deepEqual(a.edges, b.edges);
	assert.deepEqual(a.ore, b.ore);
	assert.deepEqual(
		a.nodes.map((n) => n.owner),
		b.nodes.map((n) => n.owner),
	);
}
const original = structuredClone(map);
const roster = ["raider", "patient", "builder", "adaptive"];
for (const combat of ["chance", "fixed"]) {
	const r = simulate(map, "rivals", roster, null, { combat });
	assert.deepEqual(r, simulate(map, "rivals", roster, null, { combat }));
	assert.deepEqual(map, original);
	assert.equal(r.seats[1].earlyAttacks, 0);
	assert.ok(r.seats.every((s) => s.moves > 0));
	assert.ok(r.seats.every((s) => !s.out || s.out > 2));
}
assert.equal(percent(odds(3, 1)), "84%");
assert.equal(percent(odds(1, 3)), "16%");
assert.equal(odds(2, 2), 0.5);
for (let a = 1; a <= 100; a++) {
	assert.ok(odds(a, 2) > 0 && odds(a, 2) < 1);
	assert.ok(odds(a + 1, 2) > odds(a, 2));
	assert.ok(Math.abs(odds(a, 2) + odds(2, a) - 1) < 1e-10);
}
const g = generateMap(724);
// The first capital and the island below its waterfall.
const top = owned(g, 0)[0].id,
	low = top + 1;
const o = choices(g, top).find((o) => o.to === low && o.type === "move");
g.chance = true;
g.nodes[low].owner = 1;
g.nodes[low].home = true;
assert.ok(protectedKeep(g, g.nodes[low]));
assert.ok(issue(g, top, o, 3).error);
g.round = 3;
const backup = structuredClone(g);
assert.equal(preview(g, top, o, 6).chance, odds(6, 2));
assert.equal(preview(g, top, o, 1).chance, odds(1, 2));
decide(g);
assert.deepEqual(g, backup);
const aid = structuredClone(g);
assert.ok(issue(aid, top, { ...o, aid: true }, 2).friendly);
assert.equal(aid.rollState, undefined);
assert.equal(aid.nodes[low].units, 4);
const saved = JSON.parse(JSON.stringify(g));
assert.deepEqual(issue(backup, top, o, 6), issue(saved, top, o, 6));
for (const [att, def] of [
	[3, 1],
	[1, 3],
	[2, 2],
]) {
	let count = 0;
	for (let i = 0; i < 10000; i++) {
		const f = {
			...g,
			nodes: g.nodes.slice(),
			ore: g.ore.slice(),
			rollState: i,
		};
		f.nodes[top] = { ...g.nodes[top] };
		f.nodes[low] = { ...g.nodes[low], units: def };
		const result = issue(f, top, o, att);
		count += Number(result.wins);
		assert.ok(result.after > 0 && result.after <= (result.wins ? att : def));
	}
	console.log(att, "vs", def, count, "wins in 10000");
	assert.ok(Math.abs(count / 10000 - odds(att, def)) < 0.02);
}
const seen = new Set();
for (const tale of tales)
	seen.add(upset(g, { chance: 0.84, wins: false }, "A", "B", "C").title);
assert.equal(seen.size, tales.length);
assert.ok(seen.size >= 20);
assert.equal(upset(g, { chance: 0.84, wins: true }, "A", "B", "C"), null);
assert.equal(upset(g, { chance: 0.16, wins: true }, "A", "B", "C").winner, "A");
assert.equal(upset(g, { chance: 0.5, wins: true }, "A", "B", "C"), null);
console.log(
	"Opening protection, simulation parity, chance, saves, aid and upset stories passed",
);
