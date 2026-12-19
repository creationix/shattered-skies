import assert from "node:assert/strict";
import {
	maxActions,
	rounds,
	newMatch,
	versus,
	cpu,
	owned,
	points,
	winners,
	teamPoints,
	allied,
	neutral,
	issue,
	preview,
	choices,
} from "./routes.mjs";
import { captains, decide } from "./captain.mjs";
import { init, world } from "./balance/match.mjs";
// A rival without ore to recruit can bring three more troops than the garrison
// with its capital's income. One tower forces a tie.
{
	const game = newMatch(724, 4);
	game.round = 4;
	game.ore[0] = 1;
	game.ore[1] = 0;
	const home = owned(game)[0];
	const rival = owned(game, 1)[0];
	game.edges = [{ a: home.id, b: rival.id, kind: "bridge" }];
	home.lots = ["0,0"];
	rival.units = home.units + 3;
	for (const style of Object.keys(captains))
		assert.equal(decide(game, style).order.plan?.kind, "Watchtower", style);
}
// A final Keep wins outright. The Foundry would win too, but only on a
// successful roll. Changing the hidden dice stream cannot change the choice.
{
	const game = newMatch(724, 2);
	delete game.banked; // Judge the final position alone.
	game.player = 1;
	game.round = game.roundLimit;
	game.orders = 1;
	game.chance = true;
	const home = owned(game)[0],
		enemy = owned(game, 0)[0];
	home.lots = ["0,0", "0,1", "1,0", "1,1"];
	home.units = 9;
	enemy.units = 5;
	enemy.kind = "Foundry";
	game.edges = [{ a: home.id, b: enemy.id, kind: "bridge" }];
	for (const seed of [0, 6, 991]) {
		game.rollState = seed;
		const choice = decide(game);
		assert.equal(choice.order.plan?.kind, "Keep");
		assert.equal(game.rollState, seed);
	}
	const action = decide(game);
	issue(game, action.id, action.order);
	assert.deepEqual(winners(game), [1]);
}
// A lone link through neutral terrain reaches a Foundry this turn.
// A blocked or reversed waterfall must never earn that bonus.
{
	const game = newMatch(725, 2);
	game.round = 4;
	game.ore[0] = 0;
	const home = owned(game)[0],
		enemy = owned(game, 1)[0];
	const [near, via] = game.nodes.filter((n) => n.owner === neutral);
	for (const n of [near, via]) {
		n.units = 1;
		n.kind = "Farm";
	}
	enemy.units = 2;
	enemy.kind = "Foundry";
	const path = { a: via.id, b: enemy.id, kind: "falls" };
	game.edges = [
		{ a: home.id, b: near.id, kind: "bridge" },
		{ a: home.id, b: via.id, kind: "bridge" },
		path,
	];
	const plan = decide(game);
	assert.equal(plan.order.to, via.id);
	assert.equal(plan.stance, "Chain captures");
	[path.a, path.b] = [path.b, path.a];
	assert.equal(decide(game).order.to, near.id);
}
const maps = Array.from({ length: 30 }, (_, i) => world(720 + i));
const count = {};
for (const preset of Object.keys(versus)) {
	const outcomes = [0, 0, 0];
	for (const map of maps) {
		const g = init(map, preset, true);
		let step = 0;
		while (!g.done) {
			const { id, order, count: qty } = decide(g);
			assert.equal(g.nodes[id].owner, g.player);
			const result = issue(g, id, order, qty);
			assert.ok(!result.error);
			count[order.type] = (count[order.type] || 0) + 1;
			assert.ok(++step <= g.players * rounds * maxActions);
		}
		const winning = winners(g);
		outcomes[winning.length === g.players ? 2 : +cpu(g, winning[0])]++;
		assert.ok(winning.length);
	}
	console.log(preset, outcomes);
}
console.log(count);
const g = newMatch(722, 4, "alliance");
const a = owned(g)[0];
const move = choices(g, a.id).find((o) => o.type === "move");
const b = g.nodes[move.to];
b.owner = 1;
const initial = b.units;
assert.equal(teamPoints(g, 0), points(g, 0) + points(g, 1));
assert.equal(allied(g, 0, neutral), false);
assert.equal(preview(g, a.id, move, 4).friendly, true);
assert.ok(issue(g, a.id, move, 4).friendly);
assert.equal(b.units, initial + 4);
assert.equal(b.owner, 1);
assert.equal(g.player, 0);
for (const n of g.nodes) if (cpu(g, n.owner)) n.owner = neutral;
issue(g, a.id, { type: "end" });
assert.ok(g.done);
assert.deepEqual(winners(g), [0, 1]);
import { dissolve, fixed } from "./routes.mjs";
const m = newMatch(729, 4, "alliance");
const before = structuredClone(m);
assert.ok(dissolve(m));
assert.deepEqual({ ...m, preset: before.preset }, before);
assert.ok(!fixed(m));
assert.equal(cpu(m, 2), true);
assert.equal(allied(m, 0, 1), false);
assert.equal(allied(m, 2, 3), false);
const start = owned(m)[0];
const route = choices(m, start.id).find((o) => o.type === "move");
const recipient = m.nodes[route.to];
const aid = { ...route, aid: true };
assert.ok(issue(m, start.id, aid, 1).error);
recipient.owner = 1;
const defending = recipient.units;
assert.equal(issue(m, start.id, aid, 1).friendly, true);
assert.equal(recipient.owner, 1);
assert.equal(recipient.units, defending + 1);
assert.equal(m.orders, 2);
m.orders = 1; // The last order ends the turn.
assert.equal(issue(m, start.id, route, 6).wins, true);
assert.equal(recipient.owner, 0);
assert.equal(m.player, 1);
console.log(
	"Mid-match team split, aid, immediate reversal and independent CPUs passed",
);

import { roster, rosterKey, lobby, settings } from "./lobby.mjs";
for (const preset of Object.keys(versus)) {
	const match = newMatch(729, 4, preset);
	const prev = structuredClone(match);
	const controls = roster(match);
	for (let i = 0; i < match.players; i++) {
		rosterKey(controls, "right");
		rosterKey(controls, "down");
	}
	assert.deepEqual(match, prev);
	match.computers = controls.computers;
	for (let i = 0; i < match.players; i++) {
		assert.equal(cpu(match, i), !cpu(prev, i));
		assert.equal(teamPoints(match, i), teamPoints(prev, i));
		assert.equal(roster(match).computers[i], cpu(match, i));
		assert.equal(!!settings(lobby(match)).captains[i], i > 0);
		for (let j = 0; j < match.players; j++)
			assert.equal(allied(match, i, j), allied(prev, i, j));
	}
	assert.deepEqual(winners(match), winners(prev));
}
console.log("Changing any preset seat preserves alliances and scores");
