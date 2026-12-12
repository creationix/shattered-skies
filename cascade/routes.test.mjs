import assert from "node:assert/strict";
import {
	generateMap,
	choices,
	issue,
	preview,
	routes,
	owned,
	winners,
	points,
	rounds,
} from "./routes.mjs";
function connected(g, id) {
	const visited = new Set([id]);
	for (const a of visited)
		for (const r of routes(g, a)) if (r.kind !== "blocked") visited.add(r.to);
	return visited;
}
for (let seed = 700; seed < 800; seed++) {
	const g = generateMap(seed, 2 + (seed % 3));
	assert.equal(g.nodes.length, 33);
	const sizes = g.nodes.map((n) => n.rx * n.rz);
	assert.ok(Math.max(...sizes) > 4 * Math.min(...sizes));
	assert.equal(g.edges.filter((e) => e.kind === "falls").length, 8);
	for (let p = 0; p < g.players; p++) {
		const a = owned(g, p)[0];
		assert.equal(connected(g, a.id).size, 33);
		assert.equal(points(g, p), 2);
		assert.ok(routes(g, a.id).some((r) => r.kind === "bridge"));
		assert.ok(routes(g, a.id).some((r) => r.kind === "falls"));
	}
	for (const e of g.edges) {
		const a = g.nodes[e.a],
			b = g.nodes[e.b];
		assert.equal(a.tier === b.tier, e.kind === "bridge");
		if (e.kind === "falls") {
			assert.equal(a.tier + 1, b.tier);
			assert.ok(
				Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - a.rx - 0.73 - 0.49 * b.rx) <
					1e-5,
			);
			assert.ok(!connected(g, b.id).has(a.id));
		}
	}
	for (const e of g.edges) e.lift = e.kind !== "bridge";
	assert.equal(connected(g, 2).size, 33);
}
const g = generateMap(724);
assert.deepEqual(g, generateMap(724));
const order = (i, type, to) =>
	choices(g, i).find((o) => o.type === type && o.to === to);
const drop = order(3, "move", 4);
assert.ok(issue(g, 3, drop, 8).error);
assert.ok(issue(g, 3, drop, 6).wins);
assert.equal(g.nodes[4].units, 4);
assert.equal(g.nodes[3].units, 2);
assert.equal(g.ore[0], 3);
assert.equal(order(4, "move", 3), undefined);
assert.ok(!issue(g, 4, order(4, "lift", 3)).error);
assert.equal(g.ore[0], 0);
assert.equal(g.player, 1);
g.nodes[4].owner = 1;
for (g.round = 1; g.round <= 2; g.round++) {
	assert.match(issue(g, 4, order(4, "move", 3), 3).error, /protected/);
	assert.equal(g.orders, 2);
}

assert.ok(issue(g, 4, order(4, "move", 3), 3).wins);
assert.equal(g.nodes[3].owner, 1);
assert.equal(g.nodes[3].units, 1);
assert.ok(issue(g, 3, drop, 1).error);
assert.equal(
	preview(g, 4, order(4, "move", 3)).error,
	"Leave one troop behind",
);
for (const p of [2, 3, 4]) {
	const m = generateMap(728, p);
	for (let i = 0; i < p * rounds; i++) {
		assert.equal(m.player, i % p);
		issue(m, owned(m)[0].id, { type: "end" });
	}
	assert.ok(m.done);
	assert.equal(winners(m).length, p);
	assert.equal(choices(m, 0).length, 0);
}
console.log(
	"100 seeded maps, waterfall commitment, lift reversal, elimination and scoring passed",
);

import { plans, cells, fit, key, conflict } from "./plots.mjs";
const garden = generateMap(724);
const site = garden.nodes[3];
site.lots = Array.from({ length: 49 }, (_, i) =>
	key((i % 7) - 3, Math.floor(i / 7) - 3),
);
site.built = [];
site.reserved = ["0,0"];
const build = (plan) => ({ type: "build", plan });
for (const [kind, spec] of Object.entries(plans)) {
	const p = fit(site, kind);
	assert.equal(conflict(site, p), "");
	let prev = spec.tiles;
	for (let turn = 0; turn < 4; turn++) {
		const shape = cells({ kind, x: 0, z: 0, turn });
		assert.equal(new Set(shape.map((c) => key(...c))).size, spec.tiles.length);
		if (turn)
			assert.deepEqual(
				shape,
				prev.map(([x, z]) => [0 - z, x]),
			);
		prev = shape;
	}
}
const structure = { kind: "Factory", x: 0, z: 0, turn: 0 };
for (const bad of [
	structure,
	{ ...structure, x: 20 },
	{ ...structure, x: 1, turn: -1 },
	{ ...structure, kind: "Bogus" },
]) {
	const before = structuredClone(garden);
	assert.ok(issue(garden, 3, build(bad)).error);
	assert.deepEqual(garden, before);
}
const farm = fit(site, "Farm");
assert.equal(issue(garden, 3, build(farm)).cost, 2);
assert.equal(garden.orders, 1);
assert.equal(garden.ore[0], 1);
assert.equal(issue(garden, 3, build(farm)).error, "Site occupied");
assert.equal(
	issue(garden, 3, build(fit(site, "Factory"))).error,
	"Need 2 more ore",
);
assert.equal(garden.orders, 1);
garden.ore[0] = 3;
assert.equal(issue(garden, 3, build(fit(site, "Factory"))).cost, 3);
while (garden.player !== 0) issue(garden, owned(garden)[0].id, { type: "end" });
assert.equal(garden.ore[0], 2);
assert.equal(site.units, 10);
const defended = garden.nodes[4];
defended.built = [{ kind: "Armory" }, { kind: "Keep" }, { kind: "Depot" }];
const attack = choices(garden, 3).find((o) => o.type === "move" && o.to === 4);
assert.equal(preview(garden, 3, attack, 4).wins, false);
assert.equal(issue(garden, 3, attack, 5).after, 1);
assert.equal(defended.owner, 0);
assert.equal(points(garden, 0), 6);
console.log(
	"Rotation, collisions, construction costs, income, defenses and captured buildings passed",
);
