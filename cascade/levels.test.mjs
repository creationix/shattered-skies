import assert from "node:assert/strict";
import { armorBonus, fit } from "./plots.mjs";
import { level, offers, rewards, rising, steps, toGo } from "./levels.mjs";
import { finishOrder, issue, newMatch, oreIncome, owned, preview, seatMap, value } from "./routes.mjs";
import { orderEvent } from "./match-log.mjs";
import { surveyIsland } from "./crossing.js";
const fresh = () => {
	const g = newMatch(42, 4);
	for (const n of g.nodes) surveyIsland(g, n);
	g.orders = 30;
	g.ore[0] = 50;
	return [g, owned(g)[0]];
};
const raise = (g, home, reward) => {
	const order = { type: "build", plan: fit(home, "Watchtower") };
	assert.ok(order.plan);
	if (reward) order.reward = reward;
	return issue(g, home.id, order);
};
const [g, home] = fresh();
assert.deepEqual([level(home), toGo(home), rising(home)], [1, 2, 0]);
assert.equal(raise(g, home).error, undefined);
assert.deepEqual([level(home), toGo(home), rising(home)], [1, 1, 2]);
assert.deepEqual(offers(home), ["market", "militia"]);
// The building waits for a choice, and only this level's rewards count.
const before = structuredClone(g);
assert.equal(raise(g, home).error, "Choose a reward");
assert.equal(raise(g, home, "gardens").error, "Choose another reward");
assert.equal(raise(g, home, "toString").error, "Choose another reward");
assert.deepEqual(g, before);
const plan = fit(home, "Watchtower");
assert.equal(preview(g, home.id, { type: "build", plan }).rise, 2);
// One action and the building's own price. The reward is free.
const { income } = oreIncome(owned(g));
const r = raise(g, home, "market");
assert.deepEqual([g.ore[0], g.orders], [before.ore[0] - 1, before.orders - 1]);
assert.equal(oreIncome(owned(g)).income, income + 1);
assert.equal(level(home), 2);
assert.equal(orderEvent(home.id, { type: "build", plan, reward: "market" }, r).reward, "market");
raise(g, home);
const points = value(home);
raise(g, home, "gardens");
assert.equal(value(home), points + 3);
assert.deepEqual([level(home), toGo(home), rising(home)], [3, 0, 0]);
assert.equal(home.built.length, steps[1]);
// More building brings nothing further, and a capture keeps it all.
assert.equal(raise(g, home, "citadel").error, "Choose another reward");
assert.equal(raise(g, home).error, undefined);
home.owner = 1;
assert.equal(value(home), points + 3);
// The other two choices.
{
	const [g, home] = fresh();
	raise(g, home);
	const { units } = home;
	raise(g, home, "militia");
	assert.equal(home.units, units + 4);
	raise(g, home);
	const armor = armorBonus(home);
	raise(g, home, "citadel");
	assert.equal(armorBonus(home), armor + 7); // The Watchtower adds two.
}
// The last action of a turn can raise an island, and the receipt says so.
{
	const [g, home] = fresh();
	raise(g, home);
	g.orders = 1;
	const order = { type: "build", plan: fit(home, "Watchtower"), reward: "market" };
	issue(g, home.id, order, undefined, { pauseAfterOrder: true });
	assert.equal(g.lastOrder.reward, "market");
	finishOrder(g);
	assert.equal(g.player, 1);
}
// A save from before levels keeps its buildings and grows one level at a time.
{
	const [g, home] = fresh();
	for (let i = 0; i < 4; i++) raise(g, home, offers(home)[0]);
	delete home.rewards;
	assert.deepEqual([level(home), rising(home), toGo(home)], [1, 2, 1]);
	raise(g, home, "militia");
	assert.deepEqual([level(home), rising(home)], [2, 3]);
}
// Worlds are shared between matches, so a new one starts at level one.
assert.ok(seatMap(newMatch(42, 4), 4).nodes.every((n) => level(n) === 1));
assert.ok(Object.values(rewards).every((r) => r.level === 2 || r.level === 3));
console.log("Levels, rewards, receipts and old saves passed");
