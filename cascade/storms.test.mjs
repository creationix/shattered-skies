import assert from "node:assert/strict";
import { init, world } from "./balance/match.mjs";
import {
	maxActions,
	routes,
	finishOrder,
	rounds,
	choices,
	issue,
	owned,
	neutral,
	points,
} from "./routes.mjs";
import {
	stormChoices,
	resolveStorm,
	commitWeather,
	weather,
} from "./storms.mjs";
import { decide } from "./captain.mjs";
const map = world(724);
function play(mode = "local4") {
	const g = init(map, mode);
	g.secondChances = true;
	g.round = 4;
	return g;
}
{
	const g = play(),
		a = owned(g, 1)[0];
	a.owner = neutral;
	const order = { type: "revive", recipient: 1 };
	assert.ok(issue(g, owned(g)[0].id, order).error);
	a.owner = 0;
	g.orders = 1;
	const score = points(g, 0),
		ore = g.ore[1];
	assert.ok(!issue(g, a.id, order).error);
	assert.equal(g.player, 1);
	assert.equal(g.ore[1], ore + 1);
	assert.equal(g.orders, 2);
	assert.equal(points(g, 0) + points(g, 1), score);
	a.owner = 0;
	g.player = 0;
	assert.ok(issue(g, a.id, order).error);
}
{
	const g = play("rivals");
	for (const p of [1, 2]) owned(g, p)[0].owner = neutral;
	const ore = g.ore.slice();
	issue(g, owned(g)[0].id, { type: "end" });
	for (const p of [1, 2]) {
		assert.equal(g.player, p);
		assert.equal(g.orders, 0);
		assert.equal(g.ore[p], ore[p]);
		const event = stormChoices(g)[0];
		assert.ok(event);
		resolveStorm(g, event);
	}
	assert.equal(g.player, 3);
	assert.equal(g.orders, 2);
}
{
	const g = play();
	const a = owned(g)[0];
	a.units = 1;
	g.ore[0] = 0;
	g.nodes.find((n) => n.owner === neutral).owner = 1;
	const event = stormChoices(g).find((o) => o.kind === "rain");
	resolveStorm(g, event);
	const restored = JSON.parse(JSON.stringify(g));
	assert.equal(restored.orders, 2);
	assert.equal(owned(restored)[0].units, 5);
	assert.deepEqual(stormChoices(restored), []);
	assert.throws(() => resolveStorm(restored, event));
}
let storms = 0,
	revivals = 0,
	games = 0;
for (let seed = 100; seed < 140; seed++) {
	const m = world(seed);
	for (const mode of [
		"local4",
		"rivals",
		"triangle",
		"trio",
		"solo",
		"alliance",
		"duel",
	])
		for (const chance of [true, false]) {
			const g = init(m, mode);
			g.secondChances = true;
			g.chance = chance;
			let steps = 0;
			while (!g.done) {
				assert.ok(++steps <= g.players * rounds * (maxActions + 1));
				const weather = stormChoices(g);
				if (weather.length) {
					assert.ok(!["alliance", "duel"].includes(mode));
					resolveStorm(g, weather[0]);
					storms++;
					continue;
				}
				const a = owned(g)[0];
				assert.ok(a);
				const give = choices(g, a.id).find((o) => o.type === "revive");
				const { id, order, count } = give
					? { id: a.id, order: give }
					: decide(g, "adaptive");
				const result = issue(g, id, order, count);
				assert.ok(!result.error);
				if (give) revivals++;
			}
			games++;
		}
}
assert.ok(storms && revivals);
console.log({ games, storms, revivals });

{
	const g = play();
	owned(g)[0].owner = 1;
	g.orders = 0;
	const choices = stormChoices(g),
		quake = choices.find(
			(c) => c.kind === "quake" && g.nodes[c.id].owner !== 1,
		);
	// The next player collects income, so aim at someone else's island.
	const fire = choices.find(
			(c) => c.kind === "squall" && g.nodes[c.id].owner !== 1,
		),
		skip = choices.find((c) => c.kind === "skip");
	const copy = structuredClone(g);
	resolveStorm(copy, fire);
	assert.equal(copy.nodes[fire.id].units, g.nodes[fire.id].units - 4);
	commitWeather(g, "quake");
	const restored = JSON.parse(JSON.stringify(g));
	assert.ok(stormChoices(restored).every((c) => c.kind === "quake"));
	assert.throws(() => commitWeather(restored, "squall"));
	assert.throws(() => resolveStorm(restored, fire));
	assert.throws(() => resolveStorm(restored, skip));
	restored.computers = [true];
	assert.ok(stormChoices(restored).every((c) => c.kind === "quake"));
	resolveStorm(restored, quake);
	assert.equal(restored.nodes[quake.id].units, g.nodes[quake.id].units - 2);
	assert.equal(restored.edges[quake.edge].broken, true);
	assert.equal(restored.weatherLock, undefined);
}

// Nature acts between rounds, never during a player's result screen.
{
	const g = play();
	g.player = 3;
	g.orders = 1;
	g.rollState = 849;
	const n = owned(g)[0];
	issue(g, n.id, { type: "recruit" }, null, { pauseAfterOrder: true });
	assert.ok(g.lastOrder);
	assert.equal(g.wildWeather, undefined);
	const restored = JSON.parse(JSON.stringify(g));
	for (const state of [g, restored]) {
		assert.ok(finishOrder(state));
		assert.equal(state.round, 5);
		assert.equal(state.wildWeather.round, 4);
		assert.equal(state.rollState, 849);
		assert.equal(state.orders, 2);
		assert.equal(state.player, 0);
		assert.equal(finishOrder(state), false);
	}
	assert.deepEqual(g.wildWeather, restored.wildWeather);
	assert.deepEqual(g.nodes, restored.nodes);
	assert.deepEqual(g.edges, restored.edges);
	issue(g, owned(g)[0].id, { type: "end" });
	assert.equal(g.wildWeather, undefined);
}
for (const skip of [true, false]) {
	const g = play();
	const a = owned(g)[0];
	a.units = 1;
	g.ore[0] = 0;
	g.nodes.find((n) => n.owner === neutral).owner = 1;
	resolveStorm(
		g,
		stormChoices(g).find((o) => o.kind === (skip ? "skip" : "rain")),
	);
	for (let i = 0; i < 4; i++) issue(g, owned(g)[0].id, { type: "end" });
	assert.equal(g.round, 5);
	assert.equal(g.wildWeather, undefined);
}
{
	const g = play();
	g.player = 3;
	owned(g, 0)[0].owner = 1;
	issue(g, owned(g)[0].id, { type: "end" });
	assert.equal(g.wildWeather, undefined);
	assert.equal(g.orders, 0);
	assert.ok(stormChoices(g).length);
}
const kinds = new Set();
for (const mode of ["local4", "duel", "alliance"]) {
	const g = play(mode);
	g.round = 1;
	while (!g.done) {
		const last = g.round;
		const result = issue(g, owned(g)[0].id, { type: "end" });
		assert.ok(!result.error);
		if (last === g.round) {
			assert.ok(!g.wildWeather);
			continue;
		}
		const event = g.wildWeather;
		assert.equal(event.round, last);
		kinds.add(event.kind);
		if (last <= g.truce) assert.ok(!["quake", "squall"].includes(event.kind));
		assert.ok(event.after >= 1);
		assert.ok(Math.abs(event.after - event.before) <= 2);
		assert.equal(g.stormLocks[event.id], g.round * g.players - 1);
	}
	assert.ok(!g.wildWeather);
}
console.log(
	"Automatic weather, reload, truce, independent rolls and player priority passed",
	kinds,
);

// Both the CPU and the offline weather model must open a climb from the
// lower bank, including when the opposing bank can already descend.
for (const kind of ["falls", "pass"]) {
	const g = play();
	g.computers = [true];
	g.orders = 0;
	for (const n of g.nodes) n.owner = neutral;
	const [top, base] = g.nodes;
	top.owner = 1;
	top.units = 1;
	base.owner = 2;
	base.units = 5;
	g.edges = [{ kind, a: top.id, b: base.id }];
	const lab = structuredClone(g);
	const pick = stormChoices(g)[0];
	assert.equal(pick.kind, "updraft");
	assert.equal(pick.id, base.id);
	assert.equal(pick.to, top.id);
	resolveStorm(g, pick);
	const locks = [];
	const trial = weather(lab, 0, 1, true, locks, 12);
	assert.equal(trial.kind, "updraft");
	assert.equal(locks[base.id], 16);
	for (const match of [g, lab]) {
		assert.equal(routes(match, base.id)[0].kind, "updraft");
		assert.equal(
			routes(match, top.id)[0].kind,
			kind === "pass" ? "blocked" : "falls",
		);
	}
}
