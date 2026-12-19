import assert from "node:assert/strict";
import { enginePoints, engineNote, hasEngine, running, speedup } from "./engine.mjs";
import { issue, migrate, neutral, newMatch, owned, points, projected, roundLimit, routes, value } from "./routes.mjs";

// Every world has one, in the basin, guarded and about as far from each capital.
for (const players of [2, 3, 4, 6, 10])
	for (let seed = 1; seed < 30; seed++) {
		const g = newMatch(seed, players);
		const [n, ...more] = g.nodes.filter(hasEngine);
		assert.ok(n && !more.length);
		assert.equal(n.tier, 2);
		assert.equal(n.owner, neutral);
		assert.equal(n.units, 3);
		assert.ok(!n.ruin);
	}

// It pays 1, gains 1 each time its holder banks, and stops at 4.
const g = newMatch(12, 2);
const n = g.nodes.find(hasEngine),
	home = owned(g, 0)[0];
const plain = value(n) - enginePoints(n);
n.owner = 0;
assert.match(engineNote(n), /\+1 a turn/);
const forecast = projected(g, 0);
assert.equal(
	forecast,
	points(g, 0) * roundLimit(g) + speedup(n, roundLimit(g)),
);
for (const pays of [1, 2, 3, 4, 4]) {
	assert.equal(value(n), plain + pays);
	const before = g.banked[0],
		held = points(g, 0);
	issue(g, home.id, { type: "end" });
	assert.equal(g.banked[0] - before, held);
	issue(g, owned(g, 1)[0].id, { type: "end" });
	assert.equal(g.player, 0);
}
assert.ok(running(n));
assert.match(engineNote(n), /full speed/);
// With no land changing hands, the forecast made on turn one was right.
assert.equal(projected(g, 0), forecast);
while (!g.done) issue(g, owned(g)[0].id, { type: "end" });
assert.equal(g.banked[0], forecast);

// A capture slows it down again.
const c = newMatch(12, 2);
c.chance = false;
const prize = c.nodes.find(hasEngine),
	way = routes(c, prize.id).find((r) => r.kind === "bridge"),
	from = c.nodes[way.to];
Object.assign(prize, { owner: 1, engine: 6, units: 1 });
Object.assign(from, { owner: 0, units: 30 });
const r = issue(c, from.id, { type: "move", to: prize.id, edge: way.edge }, 25);
assert.ok(r.wins, r.error);
assert.equal(prize.engine, 0);
assert.equal(enginePoints(prize), 1);

// Saves from before the Engine gain one. Finished games are left alone.
const old = newMatch(5, 4);
for (const m of old.nodes) delete m.engine;
assert.equal(migrate(structuredClone(old)).nodes.filter(hasEngine).length, 1);
assert.equal(migrate({ ...structuredClone(old), done: true }).nodes.filter(hasEngine).length, 0);
console.log("The Great Engine's place, pay, forecast and capture passed");
