import assert from "node:assert/strict";
import { init, world, simulate } from "./match.mjs";
import { certificate, position } from "./agency.mjs";
import { give, play, weather, weatherTarget } from "./weather.mjs";
import { neutral, owned, points, rounds, odds, value } from "../routes.mjs";

assert.equal(weatherTarget([12, 7, 1, 0], 3), 0);
assert.equal(weatherTarget([12, 7, 1, 0], 0), 1);
assert.equal(weatherTarget([5, 5, 0, 0], 3), 0);
const roster = ["adaptive", "raider", "builder", "warden"];
for (const seed of [724, 11027, 20000, 20111, 23000, 24009]) {
	const map = world(seed);
	const original = structuredClone(map);
	for (const combat of ["fixed", "chance"]) {
		const live = simulate(map, "rivals", roster, null, { combat });
		const lab = play(map, roster, combat, "base");
		assert.deepEqual(lab.final, live.history.at(-1));
		assert.deepEqual(lab.win, live.winning);
		assert.equal(lab.results.storms + lab.results.deadStorms, 0);
		const base = play(map, roster, combat, "narrow", { front: true });
		const gift = play(map, roster, combat, "harbor", { front: true });
		assert.deepEqual(gift.firstOffer, base.firstOffer);
		assert.equal(gift.results.gifts, Number(!!gift.firstOffer));
		assert.equal(gift.results.proven, 0);
		const lastStorm = play(map, roster, combat, "harbor", {
			front: true,
			farewell: true,
		});
		assert.deepEqual(lastStorm.firstOffer, gift.firstOffer);
		assert.ok(lastStorm.results.farewells <= lastStorm.results.acted);
		if (!gift.firstOffer) assert.deepEqual(lastStorm.final, gift.final);
	}
	assert.deepEqual(map, original);
}
const map = world(724);
const fresh = () => init(map, "rivals");
{
	const g = fresh(),
		a = owned(g)[0],
		b = owned(g, 1)[0];
	g.edges = [{ kind: "bridge", a: a.id, b: b.id }];
	g.round = 3;
	a.lots = [];
	a.units = 2;
	b.units = 3;
	g.ore[0] = 1;
	assert.equal(position(g).stuck, true);
	g.ore[0] = 2;
	assert.equal(position(g).probability, 1); // Recruit, then move.
	g.orders = 1;
	assert.equal(position(g).stuck, true);
	g.chance = true;
	assert.equal(position(g).probability, odds(1, 3));
	g.chance = false;
	g.orders = 2;
	g.edges[0].kind = "pass";
	a.units = 5;
	assert.equal(position(g).stuck, true);
	g.ore[0] = 3;
	assert.equal(position(g).probability, 0); // Ore cannot open a pass.
	b.tier = 1;
	g.edges[0].updraft = true;
	assert.equal(position(g).probability, 0); // Wind never goes downhill.
	a.tier = 1;
	b.tier = 0;
	g.edges[0].a = b.id;
	g.edges[0].b = a.id;
	assert.equal(position(g).probability, 1);
	g.round = 2;
	assert.equal(position(g).stuck, true);
	a.lots = ["0,0", "1,0"];
	a.reserved = [];
	assert.equal(position(g).stuck, false); // Protected enemy, but a Depot fits.
}
{
	const g = fresh();
	g.round = rounds;
	g.orders = 1;
	for (const n of g.nodes) if (n.owner !== 0) n.owner = 1;
	const proof = certificate(g);
	assert.ok(proof.excluded && proof.ceiling < proof.floor);
	assert.equal(certificate(g, { revivals: true }), null);
	assert.equal(certificate(init(map, "alliance")), null);
	// Allow ties at the floor.
	const x = fresh();
	x.round = rounds;
	x.orders = 1;
	for (const n of x.nodes) if (n.owner === 2 || n.owner === 3) n.owner = 1;
	assert.equal(certificate(x).floor, 4);
	assert.equal(certificate(x).excluded, false);
}
{
	const g = fresh(),
		a = owned(g)[0],
		b = owned(g, 1)[0];
	g.round = 4;
	g.edges = [{ a: a.id, b: b.id, kind: "bridge" }];
	a.units = 2;
	b.units = 2;
	b.built = [{ kind: "Armory" }];
	// Four defense plus two troops. It takes two recruits and an attack.
	g.ore[0] = 7;
	assert.equal(position(g).probability, 0);
	g.ore[0] = 8;
	assert.equal(position(g).probability, 1);
	g.donations = 2;
	assert.equal(position(g).probability, 0);
	g.chance = true;
	assert.equal(position(g).probability, odds(4, 6));
}
function ready() {
	const g = fresh();
	g.round = 4;
	const a = owned(g, 1)[0];
	a.owner = neutral;
	assert.throws(() => give(g, owned(g)[0].id, 1));
	a.owner = 0;
	a.built = [{ kind: "Depot", turn: 0, x: 0, z: 0 }];
	return [g, a];
}
{
	const [g, a] = ready();
	const before = points(g, 0),
		ore = g.ore.slice();
	for (const bad of [-1, 0, 2, 4, 1.5]) assert.throws(() => give(g, a.id, bad));
	assert.throws(() => give(g, owned(g, 2)[0].id, 1));
	const old = structuredClone(a);
	give(g, a.id, 1);
	assert.deepEqual(a, { ...old, owner: 1 });
	assert.equal(points(g, 0), before - value(a));
	assert.equal(points(g, 1), value(a));
	assert.equal(g.player, 0);
	assert.equal(g.orders, 1);
	assert.deepEqual(g.ore, ore);
}
{
	const [g, a] = ready();
	g.orders = 1;
	const units = a.units,
		ore = g.ore[1];
	give(g, a.id, 1);
	assert.equal(g.player, 1);
	assert.equal(g.orders, 2);
	assert.equal(g.ore[1], ore + 1);
	assert.equal(a.units, units + 1);
}
{
	const g = fresh(),
		locks = [];
	const n = owned(g, 1)[0],
		score = points(g, 1);
	g.edges = [];
	assert.equal(weather(g, 0, 1, true, locks, 5).kind, "squall");
	assert.equal(weather(g, 0, 1, true, locks, 8), null);
	assert.equal(weather(g, 0, 1, true, locks, 9).kind, "squall");
	assert.equal(n.units, 4);
	assert.equal(points(g, 1), score);
}
// Regression map for the current routes. The second of two revived seats wins.
const story = play(world(11338), roster, "fixed", "harbor");
assert.deepEqual(story.revivals, [2, 3]);
assert.equal(story.win.length, 1);
assert.ok(story.revivals.includes(story.win[0]), "A revived player can win");
console.log(
	"Weather, isolation, certificate, baseline parity and revival checks passed",
);
