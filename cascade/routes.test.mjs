import assert from "node:assert/strict";
import {
	generateMap,
	roundLimit,
	finishOrder,
	newMatch,
	neutral,
	donation,
	choices,
	issue,
	preview,
	routes,
	owned,
	oreIncome,
	islandYield,
	landmarkName,
	winners,
	points,
	rounds,
	odds,
} from "./routes.mjs";

{
	const g = newMatch(728, 4);
	g.round = 11;
	const island = owned(g, 1)[0];
	island.kind = "Foundry";
	island.base = { kind: "Factory" };
	island.built = [];
	g.ore[1] = 0;
	assert.equal(points(g, 1), 3);
	assert.equal(oreIncome([island]).income, 1);
	issue(g, owned(g)[0].id, { type: "end" });
	assert.equal(g.ore[1], 1);
	island.built.push({ kind: "Factory" }, { kind: "Factory" });
	assert.deepEqual(oreIncome([island, { kind: "Mine" }]), {
		base: 1,
		mines: 1,
		rigs: 2,
		extra: 0,
		income: 4,
	});
	assert.equal(oreIncome([]).income, 0);
	assert.equal(islandYield(island), "3 pts · +2 ore");
	const capital = {
		kind: "Keep",
		built: [{ kind: "Keep" }, { kind: "Farm" }, { kind: "Depot" }],
	};
	assert.equal(landmarkName(capital), "Capital");
	assert.equal(islandYield(capital), "5 pts · +2 troops");
	assert.equal(
		islandYield({ kind: "Harbor", built: [{ kind: "Keep" }] }),
		"3 pts",
	);
}
function connected(g, id) {
	const visited = new Set([id]);
	for (const a of visited)
		for (const r of routes(g, a)) if (r.kind !== "blocked") visited.add(r.to);
	return visited;
}
for (let seed = 700; seed < 800; seed++) {
	const g = generateMap(seed, 2 + (seed % 3)),
		three = seed % 3 === 1;
	assert.equal(g.nodes.length, three ? 27 : 33);
	const sizes = g.nodes.map((n) => n.rx * n.rz);
	assert.ok(Math.max(...sizes) > 4 * Math.min(...sizes));
	assert.equal(g.edges.filter((e) => e.kind === "falls").length, three ? 6 : 8);
	for (let p = 0; p < g.players; p++) {
		const a = owned(g, p)[0];
		assert.equal(connected(g, a.id).size, g.nodes.length);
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
			// Rivers bend at the pool, but the spring sits right under the lip.
			const lip = a.rx + 0.73,
				spring = -0.49 * b.rx;
			assert.ok(
				Math.hypot(
					a.x + Math.cos(a.angle) * lip - b.x - Math.cos(b.angle) * spring,
					a.z + Math.sin(a.angle) * lip - b.z - Math.sin(b.angle) * spring,
				) < 1e-5,
			);
			assert.ok(!connected(g, b.id).has(a.id));
		}
	}
	for (const e of g.edges) if (e.kind !== "bridge") e.updraft = true;
	assert.equal(connected(g, 2).size, g.nodes.length);
}
const g = generateMap(724);
assert.deepEqual(g, generateMap(724));
// The first player's capital and the island below its waterfall.
const top = owned(g, 0)[0].id,
	low = top + 1;
const order = (i, type, to) =>
	choices(g, i).find((o) => o.type === type && o.to === to);
const drop = order(top, "move", low);
assert.ok(issue(g, top, drop, 8).error);
assert.ok(issue(g, top, drop, 6).wins);
assert.equal(g.nodes[low].units, 4);
assert.equal(g.nodes[top].units, 2);
assert.equal(g.ore[0], 3);
assert.equal(order(low, "move", top), undefined);
const edge = g.edges.findIndex((e) => e.a === top && e.b === low);
assert.ok(!choices(g, low).some((o) => o.edge === edge));
assert.ok(issue(g, low, { type: "move", edge, to: top }, 1).error);
assert.equal(g.ore[0], 3);
assert.equal(g.orders, 1);
g.edges[edge].updraft = true;
assert.equal(order(low, "move", top).kind, "updraft");
issue(g, low, { type: "end" });
assert.equal(g.player, 1);
g.nodes[low].owner = 1;
for (g.round = 1; g.round <= 2; g.round++) {
	assert.match(issue(g, low, order(low, "move", top), 3).error, /protected/);
	assert.equal(g.orders, 2);
}

assert.ok(issue(g, low, order(low, "move", top), 3).wins);
assert.equal(g.nodes[top].owner, 1);
assert.equal(g.nodes[top].units, 1);
assert.ok(issue(g, top, drop, 1).error);
assert.equal(
	preview(g, low, order(low, "move", top)).error,
	"Leave one troop behind",
);
for (const bad of [0, 4, 51, -1, 8.5, "20"])
	assert.throws(() => newMatch(728, 4, null, bad), RangeError);
for (const [p, length] of [
	[2, 5],
	[3, rounds],
	[4, rounds],
	[10, 24],
	[10, 50],
]) {
	let m = newMatch(728, p, null, length);
	if (p === 3) delete m.roundLimit;
	assert.equal(roundLimit(m), length);
	for (let i = 0; i < p * length; i++) {
		if (i === 10 * p) m = JSON.parse(JSON.stringify(m));
		assert.ok(!m.done);
		assert.equal(m.round, Math.floor(i / p) + 1);
		assert.equal(m.player, i % p);
		issue(m, owned(m)[0].id, { type: "end" });
	}
	assert.ok(m.done);
	assert.equal(m.round, length);
	assert.equal(winners(m).length, p);
	assert.equal(choices(m, 0).length, 0);
}
console.log(
	"100 seeded maps, waterfall commitment, updraft return, elimination and scoring passed",
);

import { plans, cells, fit, key, conflict, armorBonus } from "./plots.mjs";
const garden = generateMap(724);
const home = owned(garden, 0)[0].id,
	site = garden.nodes[home];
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
	assert.ok(issue(garden, home, build(bad)).error);
	assert.deepEqual(garden, before);
}
const farm = fit(site, "Farm");
assert.equal(issue(garden, home, build(farm)).cost, 2);
assert.equal(garden.orders, 1);
assert.equal(garden.ore[0], 1);
assert.equal(issue(garden, home, build(farm)).error, "Site occupied");
assert.equal(
	issue(garden, home, build(fit(site, "Factory"))).error,
	"Need 2 more ore",
);
assert.equal(garden.orders, 1);
garden.ore[0] = 3;
const second = { ...build(fit(site, "Factory")), reward: "market" };
assert.equal(issue(garden, home, second).cost, 3);
while (garden.player !== 0) issue(garden, owned(garden)[0].id, { type: "end" });
assert.equal(garden.ore[0], 3); // The rig and the Market each dig one.
assert.equal(site.units, 10);
const defended = garden.nodes[home + 1];
defended.built = [{ kind: "Armory" }, { kind: "Keep" }, { kind: "Depot" }];
const attack = choices(garden, home).find((o) => o.type === "move" && o.to === home + 1);
assert.equal(preview(garden, home, attack, 4).wins, false);
assert.equal(preview(garden, home, attack, 4).after, 2);
assert.equal(preview(garden, home, attack, 6).wins, false);
garden.chance = true;
assert.equal(preview(garden, home, attack, 6).chance, 0.5);
assert.equal(preview(garden, home, attack, 6).defense, 6);
defended.built.push({ kind: "Armory" });
assert.equal(preview(garden, home, attack, 6).defense, 10);
defended.built.pop();
defended.built.push({ kind: "Watchtower" });
assert.equal(preview(garden, home, attack, 8).defense, 8);
assert.equal(preview(garden, home, attack, 8).chance, 0.5);
garden.chance = false;
assert.equal(preview(garden, home, attack, 7).wins, false);
const fortified = structuredClone(garden);
assert.equal(issue(fortified, home, attack, 7).after, 1);
assert.equal(fortified.nodes[home + 1].owner, defended.owner);
defended.built.pop();
assert.equal(issue(garden, home, attack, 7).after, 1);
assert.equal(defended.owner, 0);
assert.equal(points(garden, 0), 6);
console.log(
	"Rotation, collisions, construction costs, income, defenses and captured buildings passed",
);

// Extra orders are immediate, with the same deterministic recipient on replay.
{
	const match = newMatch(725, 5),
		home = owned(match)[0];
	const gift = donation(match);
	assert.deepEqual(gift, { type: "donate", recipient: 1, cost: 4 });
	const before = structuredClone(match);
	assert.ok(issue(match, home.id, gift).error);
	assert.deepEqual(match, before);
	match.ore = [10, 0, 7, 7, 0];
	owned(match, 1)[0].built = [{ kind: "Depot" }];
	owned(match, 4)[0].owner = neutral;
	assert.equal(donation(match).recipient, 2); // Lower score outranks lower ore.
	for (const recipient of [0, 1, 3, 4, neutral])
		assert.ok(issue(match, home.id, { ...gift, recipient }).error);
	assert.equal(issue(match, home.id, { ...donation(match), cost: -1 }).cost, 4);
	assert.deepEqual(match.ore, [6, 0, 11, 7, 0]);
	assert.equal(match.orders, 4);
	const restored = JSON.parse(JSON.stringify(match));
	assert.deepEqual(donation(restored), {
		type: "donate",
		recipient: 3,
		cost: 6,
	});
	assert.equal(issue(restored, home.id, donation(restored)).cost, 6);
	assert.deepEqual(restored.ore, [0, 0, 11, 13, 0]);
	assert.equal(restored.orders, 5);
	assert.equal(restored.player, 0);
	restored.ore[0] = 99;
	assert.equal(donation(restored), undefined);
	assert.ok(issue(restored, home.id, gift).error);
	issue(restored, home.id, { type: "end" });
	assert.equal(restored.player, 1);
	assert.equal(restored.orders, 3);
	assert.equal(donation(restored).cost, 4);
	const team = newMatch(725, 4, "alliance");
	// Seat 2 starts with an extra ore, so the gift goes to its partner.
	assert.equal(donation(team).recipient, 3);
	const late = newMatch(725, 2);
	late.orders = 1;
	late.ore[0] = 4;
	const id = owned(late)[0].id;
	issue(late, id, donation(late));
	assert.equal(late.orders, 2);
	assert.equal(late.ore[1], 8); // The second player starts a duel with four.
	assert.equal(late.player, 0);
}
console.log(
	"Extra orders, eligibility, prices, ties, replay and turn limits passed",
);

// The pause is a presentation choice. Advancing a saved result must be
// identical to playing through once, including rolls and income.
for (const chance of [true, false])
	for (const count of [1, 7]) {
		const match = generateMap(724);
		match.round = 4;
		match.orders = 1;
		match.chance = chance;
		match.captains = [null, "adaptive", null, null];
		const move = choices(match, 0).find((a) => a.type === "move" && a.to === 1);
		const normal = structuredClone(match);
		const result = issue(normal, 0, move, count);
		assert.equal(result.passed, true);
		issue(match, 0, move, count, { pauseAfterOrder: true });
		assert.equal(match.player, 0);
		assert.equal(match.lastOrder.wins, result.wins);
		assert.equal(match.lastOrder.defense, 2);
		assert.equal(match.nodes[1].units, result.after);
		assert.equal(match.orders, 0);
		assert.deepEqual(choices(match, 0), []);
		const resumed = JSON.parse(JSON.stringify(match));
		assert.ok(finishOrder(resumed));
		assert.equal(finishOrder(resumed), false);
		assert.deepEqual(resumed, JSON.parse(JSON.stringify(normal)));
	}
console.log("Last battle, pause, save, resume and CPU handoff passed");

// A final order stays with the active player until they confirm. The outcome
// must include the action but exclude the next player's income or growth.
for (const type of ["recruit", "build", "cut", "revive", "aid", "reinforce"]) {
	const held = generateMap(724);
	held.round = 4;
	held.orders = 1;
	held.secondChances = true;
	const a = held.nodes[0],
		b = held.nodes[1];
	let order = { type };
	if (type === "aid" || type === "reinforce") {
		b.owner = type === "aid" ? 1 : 0;
		order = {
			...choices(held, a.id).find((o) => o.type === "move" && o.to === b.id),
			aid: type === "aid",
		};
	} else if (type === "cut") {
		order = choices(held, a.id).find((o) => o.type === "cut");
	} else if (type === "build") {
		a.lots = ["1,1"];
		order.plan = fit(a, "Watchtower");
	} else if (type === "revive") {
		for (const island of owned(held, 1)) island.owner = 0;
		order.recipient = 1;
	}
	const auto = structuredClone(held);
	const nextOre = held.ore[1];
	const count = order.type === "move" ? 2 : undefined;
	assert.equal(issue(auto, a.id, order, count).passed, true, type);
	assert.equal(
		issue(held, a.id, order, count, { pauseAfterOrder: true }).passed,
		false,
		type,
	);
	assert.equal(held.player, 0);
	assert.equal(held.orders, 0);
	assert.equal(held.lastOrder.type, order.type);
	assert.equal(held.ore[1], nextOre);
	if (type === "recruit") {
		assert.equal(held.lastOrder.before, 8);
		assert.equal(a.units, 11);
	}
	assert.ok(issue(held, a.id, { type: "end" }).error);
	const saved = JSON.parse(JSON.stringify(held));
	assert.equal(finishOrder(saved), true);
	assert.deepEqual(saved, JSON.parse(JSON.stringify(auto)));
}
console.log(
	"Recruit, construction, bridge, revival, aid and reinforcement pauses passed",
);
// Cuts keep the original endpoints. A rival can reopen from the far bank.
{
	const g = newMatch(26000, 4);
	// A protected capital across a cut bridge from another.
	const a = owned(g, 0)[0],
		span = g.edges.find(
			(e) => e.kind === "bridge" && (e.a === a.id || e.b === a.id),
		),
		b = g.nodes[span.a === a.id ? span.b : span.a];
	Object.assign(b, { owner: 1, home: true, units: 8 });
	span.broken = true;
	const order = (n, type) =>
		choices(g, n.id).find((o) => o.type === type && g.edges[o.edge] === span);
	g.player = a.owner;
	g.orders = 2; // The cut below is the last order of the turn.
	assert.notEqual(a.owner, b.owner);
	assert.ok(!order(a, "move"));
	const repair = order(a, "repair");
	assert.equal(issue(g, a.id, repair).cost, 1);
	assert.ok(!span.broken);
	const march = order(a, "move");
	assert.match(preview(g, a.id, march).error, /protected/);
	assert.ok(issue(g, a.id, repair).error);
	const cut = order(a, "cut");
	assert.equal(issue(g, a.id, cut, null, { pauseAfterOrder: true }).cost, 2);
	assert.equal(g.lastOrder.type, "cut");
	assert.equal(g.ore[g.player], 0);
	finishOrder(g);
	g.player = b.owner;
	g.round = 3;
	assert.ok(!order(b, "move"));
	assert.equal(issue(g, b.id, order(b, "repair")).cost, 1);
	assert.equal(order(b, "move").to, a.id);
	assert.equal(g.orders, 2);
	assert.ok(!preview(g, b.id, order(b, "move")).error);
}

// The bell is checked at handoff. A captured clock follows the island and
// a built and a captured clock stack. Purchased orders are still independent.
{
	const g = newMatch(9102, 2),
		a = owned(g, 0)[0],
		b = owned(g, 1)[0];
	a.lots = Array.from({ length: 81 }, (_, i) =>
		key((i % 9) - 4, Math.floor(i / 9) - 4),
	);
	a.built = [];
	const clock = fit(a, "Clock");
	g.ore[0] = plans.Clock.cost;
	assert.equal(issue(g, a.id, build(clock)).cost, plans.Clock.cost);
	assert.equal(g.orders, 2);
	assert.equal(
		preview(g, a.id, build(fit(a, "Clock"))).error,
		"Already hold a Grand Clock",
	);
	const end = () => issue(g, owned(g)[0].id, { type: "end" });
	end();
	end();
	assert.equal(g.orders, 4);
	g.ore[0] = 12;
	issue(g, a.id, donation(g));
	assert.equal(g.orders, 5);
	const backup = g.nodes.find((n) => n.owner === neutral);
	backup.owner = 0;
	end();
	g.round = 3;
	g.edges = [{ a: b.id, b: a.id, kind: "bridge" }];
	b.units = 40;
	const attack = choices(g, b.id).find((o) => o.type === "move");
	assert.ok(issue(g, b.id, attack, 32).wins);
	assert.equal(g.orders, 2);
	end();
	assert.equal(g.orders, 3);
	b.built = [clock];
	end();
	assert.equal(g.orders, 5); // A built and a captured Clock stack.
}

// Older saves move to the current rules in place.
{
	const { migrate, seatMap, generateMap, points } = await import("./routes.mjs");
	const old = seatMap(generateMap(9), 4, null, true, "v4");
	old.player = 2;
	const before = old.nodes.map((n) => n.units);
	migrate(old);
	assert.equal(old.variant, "v5");
	assert.deepEqual(old.banked, [0, 0, 0, 0]);
	assert.ok(old.nodes.some((n) => n.ruin));
	assert.equal(old.nodes.filter((n) => n.engine === 0).length, 1);
	assert.ok(old.nodes.every((n) => n.guard === 1));
	for (const [i, n] of old.nodes.entries())
		if (n.owner === neutral && n.kind !== "Keep")
			assert.equal(n.units, n.engine === 0 ? 3 : Math.max(1, before[i] - 1));
	const again = structuredClone(old);
	assert.deepEqual(migrate(again), old);
	console.log("Saved matches migrate to the current rules");
}

// Each turn ends by banking what that kingdom holds, before anyone replies.
// Taking the last rival island wins outright, whatever was banked.
{
	const { score, winners, points } = await import("./routes.mjs");
	const g = newMatch(733, 2);
	assert.deepEqual(g.banked, [0, 0]);
	const held = points(g, 0);
	issue(g, owned(g)[0].id, { type: "end" });
	assert.deepEqual(g.banked, [held, 0]);
	assert.equal(score(g, 0), held);
	g.banked = [0, 50];
	const last = owned(g, 1)[0];
	for (const n of owned(g, 1)) if (n !== last) n.owner = neutral;
	last.owner = 0;
	g.done = true;
	assert.deepEqual(winners(g), [0]);
	console.log("End-of-turn banks and elimination wins passed");
}

// The score bar's forecast, and the recap of what settled the last round.
{
	const { banksLeft, projected, points, approaches, linked, winners } =
		await import("./routes.mjs");
	const { finale } = await import("./finale.mjs");
	const g = newMatch(733, 3);
	const held = points(g, 0);
	assert.equal(banksLeft(g, 0), g.roundLimit);
	assert.equal(projected(g, 0), held * g.roundLimit);
	g.round = g.roundLimit;
	g.player = 1;
	assert.deepEqual([0, 1, 2].map((p) => banksLeft(g, p)), [0, 1, 1]);
	g.banked = [30, 20, 18];
	assert.equal(projected(g, 0), 30);
	// P2 takes P3's land before P3 can bank it.
	const home = owned(g, 1)[0];
	const march = routes(g, home.id).find((r) => r.kind === "bridge"),
		{ to } = march;
	const prize = g.nodes[to];
	Object.assign(prize, { owner: 2, units: 1, home: undefined });
	delete prize.ruin;
	home.units = 30;
	assert.ok(linked(g, prize).includes(home));
	assert.deepEqual(approaches(g, prize), [home]);
	assert.ok(issue(g, home.id, { ...march, type: "move" }).wins);
	issue(g, home.id, { type: "end" });
	issue(g, owned(g, 2)[0].id, { type: "end" });
	assert.ok(g.done);
	const total = 20 + points(g, 1);
	g.banked[0] = total - 1;
	const end = finale(g);
	assert.equal(end.leader, 0);
	assert.equal(end.first.p, 1);
	assert.equal(end.first.bank, points(g, 1));
	assert.deepEqual(end.decisive, [to]);
	assert.deepEqual(winners(g), [1]);
	assert.equal(projected(g, 1), total);
	for (const n of g.nodes) if (n.owner < 3) n.owner = 1;
	assert.deepEqual(finale(g), { conquest: g.round });
	console.log("Forecast, approaches and final-round recap passed");
}
{
	// Islands that share a target attack it together, as one action.
	const g = newMatch(733, 3);
	g.banked = undefined;
	const target = g.nodes.find(
		(n) => !n.home && linkedTo(n.id).length > 1,
	);
	function linkedTo(id) {
		return g.edges
			.filter((e) => e.kind === "bridge" && !e.broken && (e.a === id || e.b === id))
			.map((e) => (e.a === id ? e.b : e.a));
	}
	const [a, b] = linkedTo(target.id).map((i) => g.nodes[i]);
	for (const n of [a, b]) Object.assign(n, { owner: g.player, units: 5 });
	Object.assign(target, { owner: 2, units: 5, built: [], home: undefined });
	delete target.ruin;
	g.round = 4;
	const route = routes(g, a.id).find((r) => r.to === target.id);
	const order = { ...route, type: "move" };
	assert.equal(preview(g, a.id, order).wins, false);
	const joint = { ...order, joined: [{ from: b.id, count: 3 }] };
	// The island's armor counts once against the whole force.
	assert.equal(armorBonus(target), 1);
	const p = preview(g, a.id, joint, 4);
	assert.deepEqual([p.force, p.count, p.wins, p.after], [7, 4, true, 1]);
	for (const joined of [
		[{ from: b.id, count: 5 }],
		[{ from: b.id, count: 0 }],
		[{ from: b.id, count: 1.5 }],
		[{ from: a.id, count: 1 }],
		[{ from: b.id, count: 1 }, { from: b.id, count: 1 }],
		[{ from: target.id, count: 1 }],
		[{ from: 9999, count: 1 }],
	])
		assert.equal(preview(g, a.id, { ...order, joined }, 1).error, "Invalid force");
	assert.ok(preview(g, a.id, { ...joint, aid: true }, 1).error);
	const orders = g.orders;
	const lucky = structuredClone(g);
	issue(g, a.id, joint, 4);
	assert.deepEqual([a.units, b.units, target.units], [1, 2, 1]);
	assert.equal(target.owner, g.player);
	assert.equal(g.orders, orders - 1);
	lucky.chance = true;
	assert.equal(preview(lucky, a.id, joint, 4).chance, odds(7, 6));
	const { clashes } = await import("./battle.js");
	assert.deepEqual(clashes(3, 3), [[1, 1], [1, 1], [1, 1]]);
	assert.deepEqual(clashes(0, 7, true).map(([, d]) => d), [2, 2, 3]);
	for (const [x, y, upset] of [[5, 2, false], [0, 0, true], [9, 1, true]]) {
		const sum = clashes(x, y, upset).reduce((s, c) => [s[0] + c[0], s[1] + c[1]], [0, 0]);
		assert.deepEqual(sum, [x, y]);
	}
	console.log("Joint attacks and their clashes passed");
}
