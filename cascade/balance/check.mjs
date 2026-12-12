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
} from "../routes.mjs";
import { simulate, world, init, modes } from "./match.mjs";
import { tales, upset } from "../tales.mjs";
import { decide } from "../captain.mjs";
const map = world(724);
for (const mode of Object.keys(modes)) {
	const a = init(map, mode, true),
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
const o = choices(g, 3).find((o) => o.to === 4 && o.type === "move");
g.chance = true;
g.nodes[4].owner = 1;
g.nodes[4].home = true;
assert.ok(protectedKeep(g, g.nodes[4]));
assert.ok(issue(g, 3, o, 3).error);
g.round = 3;
const backup = structuredClone(g);
assert.equal(preview(g, 3, o, 6).chance, odds(6, 2));
assert.equal(preview(g, 3, o, 1).chance, odds(1, 2));
decide(g);
assert.deepEqual(g, backup);
const aid = structuredClone(g);
assert.ok(issue(aid, 3, { ...o, aid: true }, 2).friendly);
assert.equal(aid.rollState, undefined);
assert.equal(aid.nodes[4].units, 4);
const saved = JSON.parse(JSON.stringify(g));
assert.deepEqual(issue(backup, 3, o, 6), issue(saved, 3, o, 6));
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
		f.nodes[3] = { ...g.nodes[3] };
		f.nodes[4] = { ...g.nodes[4], units: def };
		const result = issue(f, 3, o, att);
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
