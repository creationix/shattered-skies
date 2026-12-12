import assert from "node:assert/strict";
import { init, world } from "./balance/match.mjs";
import {
	maxActions,
	rounds,
	choices,
	issue,
	owned,
	neutral,
	points,
} from "./routes.mjs";
import { stormChoices, resolveStorm } from "./storms.mjs";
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
	assert.equal(owned(restored)[0].units, 4);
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
