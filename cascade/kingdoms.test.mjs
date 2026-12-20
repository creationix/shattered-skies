import assert from "node:assert/strict";
import {
	newMatch,
	islandCount,
	maxActions,
	rounds,
	neutral,
	owned,
	routes,
	cpu,
	issue,
	winners,
	choices,
	points,
} from "./routes.mjs";
import {
	fit,
	used,
	key,
	cells,
	placements,
	conflict,
	armorBonus,
} from "./plots.mjs";
import { decide } from "./captain.mjs";
import { surveyIsland } from "./crossing.js";
import { found } from "./peoples.mjs";
import { lobby, pick, settings, setupKey, setupPanel } from "./lobby.mjs";
import { stormChoices, resolveStorm } from "./storms.mjs";
import { cultures, kingdom } from "./cultures.mjs";
assert.ok(cultures.length > 10);
for (let count = 2; count <= 10; count++) {
	const game = newMatch(724, count);
	const before = structuredClone(game);
	const choices = lobby(game);
	assert.deepEqual(settings(choices).captains, [
		null,
		...Array(count - 1).fill("adaptive"),
	]);
	assert.equal(settings(choices).preset, null);
	assert.deepEqual(game, before);
}
const press = (l, ...keys) => keys.map((k) => setupKey(l, k)).at(-1);
// Move with the arrows alone: up to the player count, then pick 6.
const room = lobby(newMatch(724, 4));
assert.deepEqual(room.focus, ["seats", 0]);
press(room, "up", "right", "right", "tour");
assert.equal(room.count, 6);
assert.equal(room.roundLimit, 12);
// OK on a player opens the peoples, at their own. Colors are one row further.
press(room, "down", "tour");
assert.equal(room.focus[0], "people");
press(room, "down");
assert.deepEqual(room.focus, ["color", 0]);
press(room, "right", "right", "right", "right", "tour"); // Swap with P5.
// The next player keeps the focus on colors, at their own.
press(room, "rb");
assert.deepEqual([room.seat, room.focus], [1, ["color", 1]]);
press(room, "down", "down", "left", "tour");
assert.deepEqual(room.focus[0], "who");
const seats = settings(room);
assert.deepEqual(seats.palette, [4, 1, 2, 3, 0, 5]);
assert.deepEqual(seats.captains, [null, null, ...Array(4).fill("adaptive")]);
// Give the second seat back to a CPU for the simulation below.
press(room, "right", "tour");
assert.equal(settings(room).captains[1], "adaptive");
// The focus shows each choice before it's made, and moving changes nothing else.
{
	const before = structuredClone(settings(room));
	for (const k of ["up", "left", "right", "down", "right", "right", "right", "up", "up", "down", "lb"])
		press(room, k);
	assert.deepEqual(settings(room), before);
}
// Down from anywhere reaches Start, and every button can be reached.
for (const count of [2, 3, 4, 7, 10]) {
	const l = lobby(newMatch(724, count));
	for (let i = 0; i < 16; i++) press(l, "down");
	assert.deepEqual(l.focus, ["start", 0]);
	const seen = new Set(),
		queue = [l];
	for (const at of queue)
		for (const k of ["up", "down", "left", "right"]) {
			const next = { ...structuredClone(at) };
			setupKey(next, k);
			const id = next.focus.join(":");
			if (!seen.has(id)) {
				seen.add(id);
				queue.push(next);
			}
		}
	const html = setupPanel(l, { confirm: "OK", cancel: "Back", map: "Hold OK" }, true);
	const drawn = new Set([...html.matchAll(/<button data-pick="([^"]+)"/g)].map((m) => m[1]));
	assert.deepEqual([...seen].sort(), [...drawn].sort());
	assert.match(html, /replaces the current match/);
	assert.equal((html.match(/class="home/g) ?? []).length, count);
	assert.equal(press(l, "tour"), "start");
	assert.equal(press(l, "back"), "back");
}
// A new color is free to take, and handing one over swaps them.
{
	const l = lobby(newMatch(724, 3));
	pick(l, "color", 10);
	pick(l, "seats", 1);
	pick(l, "color", 10);
	assert.deepEqual(settings(l).palette, [1, 10, 2]);
	assert.equal(new Set(l.seats.map((s) => s.color)).size, 10);
	pick(l, "world", 0);
	assert.equal(l.seed, 725);
	// Everyone starts with a people of their own, and two can share one.
	assert.equal(new Set(settings(l).peoples).size, 3);
	pick(l, "people", 5);
	pick(l, "seats", 0);
	pick(l, "people", 5);
	assert.deepEqual(settings(l).peoples.slice(0, 2), ["tinkers", "tinkers"]);
	// The next setup starts from the last match.
	const last = settings(l);
	const next = found({ ...newMatch(724, 3), ...last }, last.peoples);
	assert.deepEqual(settings(lobby(next)), last);
}
for (const count of [3, 4]) {
	const teamRoom = lobby(newMatch(724, count));
	pick(teamRoom, "teams", 1);
	const teamGame = settings(teamRoom);
	assert.equal(teamGame.preset, count === 3 ? "practice" : "alliance");
	assert.deepEqual(teamGame.computers, [false, ...Array(count - 1).fill(true)]);
	pick(teamRoom, "count", 3); // Five players can't play in teams.
	assert.equal(settings(teamRoom).preset, null);
	pick(teamRoom, "teams", 1);
	assert.equal(settings(teamRoom).preset, null);
}

for (const kind of ["pass", "falls"]) {
	const g = newMatch(724, 6);
	g.secondChances = true;
	const e = g.edges.find((e) => e.kind === kind);
	const lower = g.nodes[e.b],
		upper = g.nodes[e.a];
	lower.owner = 1;
	upper.owner = 2;
	for (const n of owned(g, 0)) n.owner = neutral;
	g.orders = 0;
	const o = stormChoices(g).find(
		(o) => o.kind === "updraft" && o.id === e.b && o.to === e.a,
	);
	assert.ok(o);
	resolveStorm(g, o);
	assert.equal(routes(g, e.b).find((r) => r.to === e.a).kind, "updraft");
	assert.equal(
		routes(g, e.a).find((r) => r.to === e.b).kind,
		kind === "pass" ? "blocked" : "falls",
	);
	assert.deepEqual(
		choices(g, e.b)
			.filter((o) => o.to === e.a)
			.map((o) => [o.type, o.kind]),
		[["move", "updraft"]],
	);
}
pick(room, "count", 8);
const full = settings(room);
assert.equal(full.players, 10);
assert.deepEqual(full.captains, [null, ...Array(9).fill("adaptive")]);
assert.equal(full.roundLimit, 20);
assert.equal(new Set(full.palette).size, 10);
// Hiding a seat and bringing it back keeps what was chosen for it.
const guests = lobby(newMatch(724, 5));
pick(guests, "seats", 4);
pick(guests, "who", 2);
pick(guests, "count", 1);
assert.equal(guests.seat, 2);
pick(guests, "count", 3);
assert.equal(settings(guests).captains[4], "raider");
// A length chosen by hand stays when the number of players changes.
pick(guests, "rounds", 0);
assert.equal(settings(guests).roundLimit, 5);
pick(guests, "count", 8);
assert.equal(settings(guests).roundLimit, 5);
console.log(
	"New match: default seats, focus, colors, teams, limits and remembered setups passed",
);
assert.throws(() => islandCount(11), RangeError);
const custom = lobby({ ...newMatch(724, 4), palette: [9, 8, 3, 4] });
pick(custom, "count", 0);
assert.equal(custom.count, 2);
pick(custom, "count", 8);
assert.equal(new Set(settings(custom).palette).size, 10);
// Every vacant square can take a tower, including gaps left after construction.
const narrow = newMatch(724, 4);
const starting = owned(narrow)[0];
surveyIsland(narrow, starting);
const free = starting.lots.filter((k) => !used(starting).has(k));
assert.deepEqual(
	[...placements(starting, "Watchtower")].map((p) => key(p.x, p.z)),
	free,
);
const tower = fit(starting, "Watchtower");
assert.ok(tower);
assert.equal(
	issue(narrow, starting.id, { type: "build", plan: tower }).cost,
	1,
);
assert.equal(armorBonus(starting), 3); // Watchtower and standing guard
assert.equal(narrow.orders, 2);
assert.equal(conflict(starting, tower), "Site occupied");
const reload = structuredClone(starting);
surveyIsland(narrow, reload);
assert.deepEqual(reload, starting);
const lone = { lots: ["0,0", "1,1"], reserved: ["1,1"] };
assert.equal(fit(lone, "Depot"), null);
assert.deepEqual(cells(fit(lone, "Watchtower")), [[0, 0]]);
let matches = 0,
	homes = 0,
	armories = 0,
	towers = 0,
	gifts = 0;
for (const size of [5, 6, 7, 8, 9, 10]) {
	for (let seed = 700; seed < 800; seed++) {
		const length =
			seed === 700 ? 50 : seed % 10 === 1 ? 5 : seed % 10 === 2 ? 20 : rounds;
		const map = newMatch(seed, size, null, length);
		assert.equal(map.nodes.length, [42, 51, 60, 66, 75, 84][size - 5]);
		assert.equal(new Set(map.nodes.map((n) => n.name)).size, map.nodes.length);
		for (const n of map.nodes) surveyIsland(map, n);
		for (let p = 0; p < size; p++) {
			assert.equal(points(map, p), 2);
			const home = owned(map, p)[0];
			assert.equal(home.units, 8);
			homes++;
			if (fit(home, "Armory")) armories++;
			if (fit(home, "Watchtower")) towers++;
			assert.ok(routes(map, home.id).some((r) => r.kind === "falls"));
			const seen = new Set([home.id]);
			for (const id of seen)
				for (const r of routes(map, id))
					if (r.kind !== "blocked" || map.edges[r.edge].broken) seen.add(r.to);
			assert.equal(seen.size, map.nodes.length);
		}
		for (const chance of [true, false]) {
			const g = structuredClone(map);
			Object.assign(g, {
				secondChances: true,
				chance,
				captains: full.captains.slice(0, size),
				palette: full.palette.slice(0, size),
			});
			assert.ok(cpu(g, 1) && !cpu(g, 0) && !cpu(g, neutral));
			assert.equal(kingdom(g, 0), "Forge");
			assert.equal(kingdom(g, neutral), undefined);
			let n = 0;
			while (!g.done) {
				assert.ok(++n <= size * length * (maxActions + 1));
				const weather = stormChoices(g);
				if (weather.length) {
					resolveStorm(g, weather[(n + seed) % weather.length]);
					continue;
				}
				const a = decide(g);
				if (a.order.type === "donate") gifts++;
				assert.ok(!issue(g, a.id, a.order, a.count).error);
			}
			assert.ok(winners(g).length);
			assert.ok(g.round <= length);
			if (g.round < length)
				assert.equal(
					new Set(
						g.nodes.filter((t) => t.owner !== neutral).map((t) => t.owner),
					).size,
					1,
				);
			matches++;
		}
	}
}
console.log({ homes, armories, towers });
console.log(
	"Color swaps, directional wind and",
	matches,
	"large matches passed with",
	gifts,
	"donations",
);
