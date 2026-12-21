import assert from "node:assert/strict";
import { crafts } from "./crafts.mjs";
import { corps, enough, holding, power, stand, strike, survive, trains } from "./corps.mjs";
import { deal, found, people, peoples } from "./peoples.mjs";
import { armorBonus, fit } from "./plots.mjs";
import { surveyIsland } from "./crossing.js";
import { buildCost, choices, donation, giftCost, issue, neutral, newMatch, owned, preview, routes, troopIncome } from "./routes.mjs";
import { spread } from "./crafts.mjs";
// Mixed garrisons of every kind add up the same way marching, holding and falling.
const kinds = Object.keys(corps);
for (let seed = 1; seed <= 400; seed++) {
	const n = { units: 1 + (seed % 4) };
	for (const [i, unit] of kinds.entries())
		if ((seed >> i % 7) & 1 && (seed + i) % 3) {
			n[unit] = 1 + ((seed + i) % 3);
			n.units += n[unit];
		}
	for (let s = 1; s <= strike(n); s++) {
		const c = enough(n, s);
		assert.ok(power(n, c) >= s && power(n, c - 1) < s);
	}
	for (let s = 1; s <= stand(n); s++) assert.ok(holding(n, s) <= n.units);
	for (const [role, now] of [["attack", strike], ["defense", stand]]) {
		const total = now(n);
		for (let blows = 0; blows <= total; blows++) {
			const left = survive(n, blows, role);
			const spared = now(left) - (total - blows);
			assert.ok(spared >= 0 && spared <= 2);
			assert.equal(left.units > 0, blows < total);
			assert.ok(kinds.reduce((sum, unit) => sum + (left[unit] ?? 0), 0) <= left.units);
		}
	}
}
// A deal gives everyone a different people while they last.
for (let seed = 0; seed < 50; seed++) {
	assert.equal(new Set(deal(seed, 6)).size, 6);
	assert.equal(deal(seed, 10).length, 10);
}
assert.ok(new Set(Array.from({ length: 50 }, (_, seed) => deal(seed, 2)[0])).size === 6);
// One people on every seat, with ore to spare.
function play(id) {
	const g = found(newMatch(42, 4), [id, id, id, id]);
	g.ore[0] = 50;
	g.orders = 9;
	return { g, home: owned(g)[0] };
}
const plain = newMatch(42, 4),
	base = owned(plain)[0];
for (const id of Object.keys(peoples)) {
	const { g, home } = play(id);
	const { craft, troop } = peoples[id];
	assert.equal(people(g, 0), id);
	assert.ok(crafts[craft] && !crafts[craft].needs);
	assert.ok(trains(home).includes(troop));
	assert.equal(issue(g, home.id, { type: "recruit", unit: troop }).error, undefined);
	assert.equal(home[troop], corps[troop].count);
	assert.equal(g.orders, corps[troop].free ? 9 : 8);
	assert.equal(preview(g, home.id, { type: "learn", craft }).error, "Already known");
	assert.equal(preview(g, home.id, { type: "learn", craft: id }).error, "Unknown craft");
}
// Falconers march home to home without an action, once a turn.
{
	const { g, home } = play("falconers");
	const own = choices(g, home.id).find((o) => o.type === "move"),
		next = g.nodes[own.to],
		{ owner, units } = next;
	next.owner = 0;
	issue(g, home.id, own, 1);
	assert.equal(g.orders, 9);
	issue(g, home.id, own, 1);
	assert.equal(g.orders, 8);
	Object.assign(next, { owner, units });
	// Falcons come back from a fight they can't win. The others don't.
	Object.assign(home, { units: 8, falcons: 3 });
	const o = choices(g, home.id).find((o) => o.type === "move" && g.nodes[o.to].owner !== 0),
		b = g.nodes[o.to];
	b.units = 30;
	assert.equal(issue(g, home.id, o, 5).wins, false);
	assert.deepEqual([home.units, home.falcons], [6, 3]);
	assert.equal(b.units, 30 + armorBonus(b) - 8);
}
// Merchants pay less for an action, and hire without one once a turn.
{
	const { g, home } = play("merchants");
	assert.deepEqual([giftCost(plain), giftCost(g), donation(g).cost], [4, 2, 2]);
	const hire = { type: "recruit", unit: "sellswords" };
	issue(g, home.id, hire);
	assert.equal(issue(g, home.id, hire).error, "Hired this turn");
	g.orders = 1;
	issue(g, home.id, { type: "recruit" });
	assert.equal(g.hired, undefined);
}
// A Shepherd's Farm brings troops with it, and Rangers add more.
{
	const { g, home } = play("shepherds");
	surveyIsland(g, home);
	const { units } = home;
	assert.equal(issue(g, home.id, { type: "build", plan: fit(home, "Farm") }).error, undefined);
	assert.equal(home.units, units + 4);
	home.rangers = 2;
	assert.equal(troopIncome(home), troopIncome(base) + 3);
}
// Corsairs gain from every rival island they take.
{
	const { g, home } = play("corsairs");
	Object.assign(home, { units: 20, boarders: 3 });
	const o = choices(g, home.id).find((o) => o.type === "move"),
		b = g.nodes[o.to];
	delete b.ruin;
	Object.assign(b, { owner: 1, home: false });
	const { left } = preview(g, home.id, o, 10);
	assert.equal(issue(g, home.id, o, 10).wins, true);
	assert.deepEqual([b.units, g.ore[0]], [left.units + 3, 52]);
}
// Stonefolk stand behind a stronger guard.
assert.equal(armorBonus(play("stonefolk").home), armorBonus(base) + 4);
// Tinkers save on the first building of the turn.
{
	const { g } = play("tinkers");
	assert.equal(buildCost(g, "Farm"), buildCost(plain, "Farm") - 1);
	g.tinkered = true;
	assert.equal(buildCost(g, "Farm"), buildCost(plain, "Farm"));
}
// Sappers bring down walls, and Monuments pay for islands built up.
{
	const { g, home } = play("stonefolk");
	Object.assign(home, { units: 9, sappers: 1 });
	const o = choices(g, home.id).find((o) => o.type === "move"),
		b = g.nodes[o.to];
	Object.assign(b, { owner: 1, units: 4, home: false, built: [{ kind: "Armory" }], crafts: undefined });
	assert.equal(preview(g, home.id, o, 5).armor, armorBonus(b) - 3);
}
console.log("Peoples, powers and their troops passed");
// The fourth row: Airships fly over gaps with a few troops, Roads join your
// land, and Anchors keep Airships away.
{
	const g = found(newMatch(42, 4), Array(4).fill("stonefolk"));
	const home = owned(g)[0];
	g.orders = 9;
	const ground = new Set(routes(g, home.id).filter((r) => r.kind !== "blocked").map((r) => r.to));
	Object.assign(home, { units: 20, airships: 1 });
	const flights = choices(g, home.id).filter((o) => o.kind === "flight");
	assert.ok(flights.length >= 2);
	for (const o of flights) assert.ok(!ground.has(o.to) && o.edge === undefined);
	const o = flights.find((o) => g.nodes[o.to].owner === neutral) ?? flights[0],
		b = g.nodes[o.to];
	delete b.ruin;
	Object.assign(b, { owner: neutral, units: 1, crafts: undefined });
	assert.equal(preview(g, home.id, o).count, 4);
	assert.equal(preview(g, home.id, o, 5).error, "Invalid force");
	assert.equal(issue(g, home.id, o, 4).wins, true);
	assert.deepEqual([home.units, home.airships, b.owner], [16, undefined, 0]);
	// No more Airships, no more flights. Roads take over between your own land.
	assert.ok(!choices(g, home.id).some((o) => o.kind === "flight"));
	const beside = g.nodes[[...ground].find((id) => g.nodes[id].owner === neutral && routes(g, id).some((r) => r.to === b.id && r.kind !== "blocked"))];
	if (beside) {
		beside.owner = 0;
		g.crafts[0].push("roads");
		spread(g);
		assert.ok(choices(g, home.id).some((o) => o.kind === "road" && o.to === b.id));
		assert.ok(!choices(g, home.id).some((o) => o.kind === "road" && g.nodes[o.to].owner !== 0));
	}
	// Anchored islands of others are out of the Airships' reach.
	home.airships = 1;
	for (const n of g.nodes) if (n.owner === neutral) n.owner = 1;
	g.crafts[1].push("anchors");
	spread(g);
	assert.ok(!choices(g, home.id).some((o) => o.kind === "flight" && g.nodes[o.to].owner !== 0));
	assert.equal(armorBonus(owned(g, 1).find((n) => n.home)), 1 + 1 + 3 + 2); // Guard, Ramparts, Stonefolk, Anchors
}
console.log("Airships, Roads and Anchors passed");
