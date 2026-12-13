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
import { lobby, settings, setupKey } from "./lobby.mjs";
import { stormChoices, resolveStorm } from "./storms.mjs";
import { cultures, kingdom } from "./cultures.mjs";
import { arrangement, books, playlist } from "./score.mjs";
assert.equal(cultures.length, books.length);
const titles = new Set();
for (const [i, book] of books.entries()) {
	for (let seed = 0; seed < 100; seed++) {
		const tracks = playlist(i, seed, 50);
		assert.equal(tracks.length, 50);
		assert.deepEqual(playlist(i, seed), tracks.slice(0, 10));
		assert.deepEqual(playlist(i, seed, 50), tracks);
		assert.equal(new Set(tracks.slice(0, 4)).size, 4);
		assert.ok(tracks.every((s, j) => s !== tracks[j - 1]));
	}
	for (const [k, [title]] of book[5].entries()) {
		titles.add(title);
		for (let j = 0; j < 32; j++) {
			const { events, seconds } = arrangement(i, k, j);
			assert.ok(events.length > 1);
			for (const e of events)
				assert.ok(
					e.t < seconds &&
						e.pitch >= 30 &&
						e.pitch <= 95 &&
						e.duration > 0 &&
						e.amp > 0,
				);
		}
	}
}
assert.equal(titles.size, 40);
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
const room = lobby(newMatch(724, 4));
for (const k of [
	"right",
	"right",
	"down",
	"down",
	"tour",
	"right",
	"right",
	"right",
	"right",
	"tour",
	"down",
	"tour",
	"down",
	"right",
	"tour",
])
	setupKey(room, k);
const seats = settings(room);
assert.deepEqual(seats.palette, [4, 1, 2, 3, 0, 5]);
assert.deepEqual(seats.captains, [
	null,
	null,
	"adaptive",
	"adaptive",
	"adaptive",
	"adaptive",
]);
// Toggle the second seat back to CPU for the simulation.
for (const k of ["tour", "down", "right", "tour"]) setupKey(room, k);
for (const count of [3, 4]) {
	const teamRoom = lobby(newMatch(724, count));
	for (const k of ["up", "up", "right"]) setupKey(teamRoom, k);
	const teamGame = settings(teamRoom);
	assert.equal(teamGame.preset, count === 3 ? "practice" : "alliance");
	assert.deepEqual(teamGame.computers, [false, ...Array(count - 1).fill(true)]);
	for (const k of ["down", "down", "right", "right"]) setupKey(teamRoom, k);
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
	assert.equal(e.lift, false);
	assert.ok(choices(g, e.b).some((x) => x.type === "move" && x.to === e.a));
}
room.row = 0;
for (let i = 0; i < 5; i++) setupKey(room, "right");
const full = settings(room);
assert.equal(full.players, 10);
assert.deepEqual(full.captains, [null, ...Array(9).fill("adaptive")]);
// Configuring a guest, hiding that seat and restoring it keeps their choice.
const guests = lobby(newMatch(724, 5));
for (const k of [
	"up",
	"up",
	"up",
	"tour",
	"down",
	"right",
	"tour",
	"down",
	"down",
	"down",
	"left",
	"right",
])
	setupKey(guests, k);
assert.equal(settings(guests).captains[4], null);
console.log(
	"Default CPU seats, guest edits, team layouts and new-match limits passed",
);
assert.equal(full.roundLimit, 20);
for (const key of ["down", "tour", "left", "up", "left", "right"])
	setupKey(room, key);
assert.equal(settings(room).roundLimit, 24);
setupKey(room, "down");
for (let i = 0; i < 30; i++) setupKey(room, "right");
assert.equal(settings(room).roundLimit, 50);
setupKey(room, "tour");
setupKey(room, "left");
assert.equal(settings(room).roundLimit, 5);
assert.equal(new Set(full.palette).size, 10);
assert.throws(() => islandCount(11), RangeError);
const custom = lobby({ ...newMatch(724, 4), palette: [9, 8, 3, 4] });
for (let i = 0; i < 5; i++) setupKey(custom, "left");
assert.equal(custom.count, 2);
for (let i = 0; i < 8; i++) setupKey(custom, "right");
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
assert.equal(armorBonus(starting), 1);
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
					if (r.kind !== "blocked") seen.add(r.to);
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
	"40 scores, playlist shuffles, color swaps, directional wind and",
	matches,
	"large matches passed with",
	gifts,
	"donations",
);
