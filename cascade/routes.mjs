import { bank, witness } from "./awards.mjs";
import { naturalWeather } from "./weather-rules.mjs";
import { kingdom, cultures, maxPlayers } from "./cultures.mjs";
import { crafts, locked, price, skilled, spread, unready } from "./crafts.mjs";
import {
	breach,
	combine,
	corps,
	draft,
	lift,
	squad,
	stand,
	station,
	strike,
	survive,
	trains,
} from "./corps.mjs";
import { engineNote, enginePoints, hasEngine, placeEngine, speedup, wind } from "./engine.mjs";
import { has, level, offers, rewards, rising } from "./levels.mjs";
import {
	plans,
	holdsClock,
	clocks,
	total,
	conflict,
	armorBonus,
} from "./plots.mjs";
// No rendering dependencies. The seed controls both geography and the transport graph.
export const bands = ["Highlands", "Midlands", "Lowlands"];
export { maxPlayers };
export const names = cultures.map((c) => c[0]);
export const rounds = 10,
	neutral = maxPlayers;
export const minRounds = 5,
	maxRounds = 50;
// Older campaigns did not persist a turn limit.
export function roundLimit(g) {
	const n = g.roundLimit;
	return Number.isInteger(n) && n >= minRounds && n <= maxRounds ? n : rounds;
}
export const value = (n) =>
	(n.kind === "Foundry" ? 3 : n.kind === "Keep" ? 2 : 1) +
	total(n, "Keep") * 2 +
	total(n, "Depot") +
	(has(n, "gardens") ? 3 : 0) +
	enginePoints(n) +
	(n.kind === "Keep" && skilled(n, "coronation") ? 2 : 0) +
	(skilled(n, "monuments") ? level(n) - 1 : 0);
// A capital is a settled island. A Keep built later only adds prestige.
export const landmarkName = (n) =>
	n.kind === "Keep" ? "Capital" : n.kind === "Harbor" ? "Sky Harbor" : n.kind;
export const troopIncome = (n) =>
	Number(n.kind === "Farm" || n.kind === "Keep") +
	total(n, "Farm") +
	(skilled(n, "harvest") ? Number(n.kind === "Farm") + total(n, "Farm") : 0) +
	Number(!!n.rangers);
const mined = (n) =>
	Number(n.kind === "Mine") +
	Number(["Mine", "Keep"].includes(n.kind) && skilled(n, "prospecting")) +
	Number(has(n, "market"));
export const oreYield = (n) => mined(n) + total(n, "Factory");
export function islandYield(n) {
	const ore = oreYield(n);
	const troops = troopIncome(n);
	return [
		value(n) + (value(n) === 1 ? " pt" : " pts"),
		hasEngine(n) && engineNote(n),
		total(n, "Clock") && "Grand Clock",
		n.ruin && ruins[n.ruin].name + " " + ruins[n.ruin].reward,
		ore && "+" + ore + " ore",
		troops && "+" + troops + (troops === 1 ? " troop" : " troops"),
	]
		.filter(Boolean)
		.join(" · ");
}
// Capitals ring the rim, one to a river, with room for at least a duel and two
// empty thrones. Three players fill a ring of three, so nobody sits between
// the other two.
export const rivers = (players) => (players === 3 ? 3 : Math.max(4, players));
export function islandCount(players) {
	if (!Number.isInteger(players) || players < 2 || players > maxPlayers)
		throw RangeError("Choose 2–" + maxPlayers + " players");
	const chains = rivers(players);
	return 3 * (chains + Math.ceil((7 * chains) / 4));
}
export function generateMap(seed, players = 4, attempt = 0) {
	const chains = rivers(players),
		extra = islandCount(players) / 3 - chains,
		// A ring of three bends too tightly at its fair share of the sky.
		scale = chains === 3 ? 0.96 : Math.sqrt(chains / 4),
		// Extend along the horizontal axis of the atlas. Keep older seeds intact.
		width = scale * (chains > 6 ? 1 + (chains - 6) * 0.065 : 1);
	let state = seed * 1327 + attempt * 977;
	const roll = () =>
		(state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
	const int = (a, b) => a + Math.floor(roll() * (1 + b - a));
	const nodes = [],
		edges = [];
	function add(
		tier,
		x,
		z,
		rx,
		rz,
		kind,
		units,
		owner = neutral,
		river = false,
	) {
		const id = nodes.length;
		nodes.push({
			id,
			tier,
			x,
			z,
			y: [5.7, 0, -5.8][tier],
			rx,
			rz,
			kind,
			units,
			owner,
			river,
		});
		return id;
	}
	function link(a, b, kind = "bridge") {
		edges.push({ a, b, kind });
	}
	const starts = [
		"Lark",
		"Mist",
		"Rose",
		"Whisper",
		"Ash",
		"Fair",
		"Sun",
		"Wind",
		"Grey",
		"Gold",
		"Thorn",
		"Star",
		"Storm",
		"Pine",
		"Fox",
		"Red",
		"Dawn",
		"Dusk",
		"Elm",
		"Briar",
		"Cloud",
		"Oak",
		"Sea",
		"Sky",
		"Wren",
		"Moon",
		"Bell",
		"Glass",
		"Fern",
		"Moss",
		"Snow",
		"Frost",
		"Rain",
	];
	if (chains > 4)
		starts.push(
			"Ochre",
			"Glen",
			"Drift",
			"Silver",
			"Flint",
			"Reed",
			"West",
			"Azure",
			"Bright",
			"Brass",
			"Mistwood",
			"Nettle",
			"Birch",
			"Cairn",
			"Pearl",
			"Copper",
			"Lake",
			"Rust",
		);
	if (chains > 6)
		starts.push(
			"Aster",
			"Brine",
			"Cloudfall",
			"Birchwood",
			"Shale",
			"Hawk",
			"Marsh",
			"Cove",
			"Juniper",
			"Tor",
			"Steel",
			"Willow",
			"Flame",
			"Hearth",
			"Raven",
			"Gale",
			"Ruby",
			"Quartz",
			"Sage",
			"Cedar",
			"Poppy",
			"Vale",
			"Salt",
			"Vine",
			"Night",
			"Reef",
			"Bluff",
			"Briarwood",
			"Pear",
			"Eagle",
			"Ivy",
			"Drum",
			"Quartzwood",
		);
	for (let i = starts.length - 1; i > 0; i--) {
		const j = int(0, i);
		[starts[i], starts[j]] = [starts[j], starts[i]];
	}
	// Place each watershed as a rigid chain with its own heading. The outlet
	// of each lip has to be directly above the next spring after rotation.
	const range = (a, b) => a + (b - a) * roll();
	const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
	function radius(n, angle) {
		const a = angle - (n.angle || 0);
		return Math.hypot(Math.cos(a) * n.rx, Math.sin(a) * n.rz);
	}
	function gap(a, b) {
		const direction = Math.atan2(a.z - b.z, a.x - b.x);
		return distance(a, b) - radius(a, direction) - radius(b, direction);
	}
	function place(sites) {
		for (const n of sites) {
			const id = add(
				n.tier,
				n.x,
				n.z,
				n.rx,
				n.rz,
				n.kind,
				n.units,
				n.owner,
				n.river,
			);
			nodes[id].angle = n.angle || 0;
		}
	}
	// Capitals ring the rim of an oval sky and their rivers drain inward to a
	// shared lowland basin. Each river bends at the pool below every waterfall,
	// so a chain zigzags toward the middle instead of running straight.
	const semi = [27 * scale, 32 * width];
	const oval = (bearing) =>
		1 / Math.hypot(Math.cos(bearing) / semi[0], Math.sin(bearing) / semi[1]);
	// How far out a site sits, as a fraction of the rim at its bearing.
	const reach = (n) => Math.hypot(n.x, n.z) / oval(Math.atan2(n.z, n.x));
	const spin = range(0, 2 * Math.PI);
	for (let i = 0; i < chains; i++) {
		let best = -Infinity,
			plan;
		for (let k = 0; k < 100; k++) {
			const bearing = spin + (2 * Math.PI * (i + range(-0.16, 0.16))) / chains;
			const rim = oval(bearing) * range(0.72, 0.82);
			const inward = bearing + Math.PI;
			// Alternate the bends: the river leaves each pool on the other side of
			// the line to the middle from the one it arrived on.
			const side = roll() < 0.5 ? -1 : 1;
			const headings = [
				inward + side * range(0.15, 0.6),
				inward - side * range(0.15, 0.6),
				inward + side * range(0.05, 0.6),
			];
			const sites = [];
			for (let t = 0; t < 3; t++) {
				const rx = range(3.9, 7.35),
					rz = range(2.8, 5.5),
					angle = headings[t];
				let x = Math.cos(bearing) * rim,
					z = Math.sin(bearing) * rim;
				if (t) {
					// The spring sits under the lip of the island above.
					const up = sites[t - 1],
						lip = up.rx + 0.73;
					x = up.x + Math.cos(up.angle) * lip + Math.cos(angle) * 0.49 * rx;
					z = up.z + Math.sin(up.angle) * lip + Math.sin(angle) * 0.49 * rx;
				}
				sites.push({
					x,
					z,
					rx,
					rz,
					tier: t,
					angle,
					kind: ["Keep", "Farm", "Foundry"][t],
					units: [3, 2, 3][t],
					owner: neutral,
					river: true,
				});
			}
			const margin = Math.min(
				gap(sites[0], sites[2]),
				...sites.flatMap((a) => [
					(1 - reach(a)) * oval(Math.atan2(a.z, a.x)) - Math.max(a.rx, a.rz),
					...nodes.map((b) => gap(a, b) - (a.tier === b.tier ? 2 : 0)),
				]),
			);
			// Lowlands should reach toward the basin, not stall out on the slope.
			const score =
				Math.min(4, margin) - 3 * Math.abs(reach(sites[2]) - 0.3) + roll() * 1.3;
			if (score > best) {
				best = score;
				plan = sites;
			}
		}
		place(plan);
		link(i * 3, i * 3 + 1, "falls");
		link(i * 3 + 1, i * 3 + 2, "falls");
	}
	// Fill large gaps on each level first. Sprout shorter branches once a
	// continuous crossing is possible. No rectangular slots or uniform pitch.
	// Two capitals never share a bridge: a neutral island always stands
	// between them, so a neighbour is a choice and not a starting war.
	const capitals = (a, b) => a.kind === "Keep" && b.kind === "Keep";
	function tree(layer, apart = false) {
		const used = [layer[0]],
			unused = layer.slice(1),
			links = [];
		while (unused.length) {
			let best = Infinity,
				pair;
			for (const a of used)
				for (const b of unused) {
					const d = distance(a, b) + (apart && capitals(a, b) ? 1e6 : 0);
					if (d < best) {
						best = d;
						pair = [a, b];
					}
				}
			links.push(pair);
			used.push(pair[1]);
			unused.splice(unused.indexOf(pair[1]), 1);
		}
		return links;
	}
	for (let j = 0; j < extra * 3; j++) {
		const tier = [0, 2, 1][j % 3];
		const band = nodes.filter((n) => n.tier === tier);
		const [u, v] = tree(band).sort(
			([a, b], [c, d]) => gap(c, d) - gap(a, b),
		)[0];
		const split = gap(u, v) > 10;
		let best = -Infinity,
			plan;
		for (let k = 0; k < 115; k++) {
			const r = range(1.7, 5.65),
				a = range(0, 6.283),
				anchor = band[int(0, band.length - 1)];
			const len = r + range(5, 11);
			const x = split
				? (u.x + v.x) / 2 + range(-6, 6)
				: anchor.x + Math.cos(a) * len;
			const z = split
				? (u.z + v.z) / 2 + range(-6, 6)
				: anchor.z + Math.sin(a) * len;
			const site = {
				tier,
				x,
				z,
				rx: r,
				rz: range(1.65, Math.min(4.8, r * 1.3)),
				angle: range(-1.5, 1.5),
			};
			// The best possible placement score caps clearance at 1.4. Even the
			// two largest islands have that much room beyond 17 world units.
			let clear = 1.4;
			for (const n of nodes) {
				if ((n.x - x) ** 2 + (n.z - z) ** 2 > 17 ** 2) continue;
				clear = Math.min(clear, gap(n, site) - (tier === n.tier ? 1.7 : -0.35));
			}
			const margin = Math.min(
				(1.06 - reach(site)) * oval(Math.atan2(z, x)) - r,
				clear,
			);
			// Highlands ring the rim, midlands the slopes, lowlands the basin.
			const ring = [0.78, 0.52, 0.22][tier];
			const score =
				Math.min(1.4, margin) +
				roll() * 1.4 -
				2.2 * Math.abs(reach(site) - ring) -
				(split ? 0.14 * Math.abs(distance(site, u) - distance(site, v)) : 0);
			if (score > best) {
				best = score;
				plan = site;
			}
		}
		plan.kind =
			tier === 0
				? "Mine"
				: tier === 1
					? roll() < 0.62
						? "Farm"
						: "Mine"
					: roll() < 0.45
						? "Foundry"
						: "Harbor";
		plan.units = int(1, plan.kind === "Foundry" ? 4 : 2);
		place([plan]);
	}
	for (let t = 0; t < 3; t++) {
		const band = nodes.filter((n) => n.tier === t);
		const links = tree(band, true);
		// Add bypasses on short edges of the relative neighbourhood graph.
		const pairs = band
			.flatMap((a) => band.filter((b) => b.id > a.id).map((b) => [a, b]))
			.sort(([a, b], [c, d]) => gap(a, b) - gap(c, d));
		for (const [a, b] of pairs) {
			if (
				links.length >=
					band.length + (chains > 6 ? Math.ceil(chains * 0.6) - 1 : 2) ||
				gap(a, b) > 10
			)
				break;
			const side = (p, q, r) =>
				(q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
			if (
				links.some(
					([c, d]) =>
						side(a, b, c) * side(a, b, d) < 0 &&
						side(c, d, a) * side(c, d, b) < 0,
				)
			)
				continue;
			if (
				capitals(a, b) ||
				links.some(([c, d]) => (c === a && d === b) || (c === b && d === a))
			)
				continue;
			if (
				band.some(
					(c) =>
						Math.max(distance(a, c), distance(c, b)) < distance(a, b) * 0.88,
				)
			)
				continue;
			links.push([a, b]);
		}
		for (const [a, b] of links) link(a.id, b.id);
		if (t < 2) {
			const used = new Set();
			const passes = band
				.filter((n) => !n.river)
				.flatMap((a) =>
					nodes.filter((n) => !n.river && n.tier === t + 1).map((b) => [a, b]),
				)
				.sort(([a, b], [c, d]) => gap(a, b) - gap(c, d));
			for (const [a, b] of passes) {
				if (
					used.size >= (chains > 6 ? 2 * Math.ceil(chains / 2) : 4) ||
					gap(a, b) > 10
				)
					break;
				if (used.has(a) || used.has(b)) continue;
				link(a.id, b.id, "pass");
				used.add(a);
				used.add(b);
			}
		}
	}
	// Reject pinched shorelines on a common tier before building the 3D meshes.
	if (
		nodes.some((a) =>
			nodes.some((b) => b.id > a.id && a.tier === b.tier && gap(a, b) < 1.35),
		)
	) {
		if (attempt >= 64) throw Error("World too crowded");
		return generateMap(seed, players, attempt + 1);
	}
	// Grow upstream and across the river into unused sky. Slide the center
	// back by the extension so the waterfall still feeds the same spring.
	for (const n of nodes) {
		if (n.kind !== "Keep") continue;
		const old = { ...n };
		const back = Math.max(0.45, 5.65 - n.rx);
		const widthGain = Math.max(0.45, 4.68 - n.rz);
		for (let i = 8; i > 0; i--) {
			const extend = (back * i) / 8;
			n.rx = old.rx + extend;
			n.rz = old.rz + (widthGain * i) / 8;
			n.x = old.x - Math.cos(n.angle) * extend;
			n.z = old.z - Math.sin(n.angle) * extend;
			if (nodes.every((b) => b === n || b.tier !== n.tier || gap(n, b) >= 1.35))
				break;
			Object.assign(n, old);
		}
	}
	for (const n of nodes)
		n.name = starts[n.id] + ["crest", "vale", "port"][n.tier];
	return seatMap({ seed, nodes, edges }, players);
}
// Start fresh games from a surveyed world. Share immutable terrain only.
export function seatMap(
	world,
	players,
	preset,
	balanced = false,
	variant = "v1",
) {
	const { seed } = world;
	const nodes = world.nodes.map((n) => ({
		...n,
		...(n.lots ? { built: [] } : {}),
	}));
	const edges = world.edges.map((e) => ({ ...e }));
	if (preset) players = versus[preset].players;
	// Chains are numbered around the rim. Space the players evenly around it,
	// so spare chains sit between rivals as neutral capitals.
	const chains = nodes.filter((n) => n.river && n.tier === 0).length;
	if (players > chains) throw Error("Generate a larger world first");
	const order = Array.from(
		{ length: players },
		(_, p) => (Math.round((p * chains) / players) + seed) % chains,
	);

	// From v5 neutral islands hold one troop fewer, and every island keeps a
	// standing guard of one once a kingdom holds it.
	if (variant >= "v5")
		for (const n of nodes) {
			n.units = Math.max(1, n.units - 1);
			n.guard = 1;
		}
	for (let i = 0; i < chains; i++) {
		const p = order.indexOf(i);
		nodes[3 * i].owner = p < 0 ? neutral : p;
		nodes[3 * i].home = p >= 0;
		nodes[3 * i].units = p < 0 ? 3 : 8;
	}
	const g = {
		truce: 2,
		variant,
		seed,
		players,
		nodes,
		edges,
		player: 0,
		round: 1,
		roundLimit: roundLimit(world),
		orders: variant >= "v5" ? 3 : 2,
		ore: Array(players).fill(3),
		done: false,
	};
	if (variant >= "v4") {
		// Banking rewards the first mover, so from v5 the second one gets the ore.
		if (players === 2) g.ore[variant >= "v5" ? 1 : 0]++;
		if (preset === "alliance" && variant < "v5") {
			g.ore[0]++;
			g.ore[1]++;
		}
		// One ore more buys a craft a turn sooner. Simulated games come out most
		// even when the middle seats get it, or one seat of the second team.
		if (variant >= "v5" && (players === 3 || players === 4))
			for (const p of players === 3 ? [1] : preset === "alliance" ? [2] : [1, 2])
				g.ore[p]++;
	}
	if (preset) pair(g, preset);
	if (variant >= "v5") {
		placeEngine(g, routes, neutral);
		hideRuins(g);
		g.banked = g.ore.map(() => 0);
		g.crafts = g.ore.map(() => []);
		g.tally = g.ore.map(() => ({}));
	}
	return g;
}
// One-time finds for whoever first takes the island. Each capital has one
// across a bridge, and a few more lie in the basin.
export const ruins = {
	cache: { name: "Sky cache", reward: "+4 ore" },
	legion: { name: "Lost legion", reward: "+4 troops" },
	beacon: { name: "Old beacon", reward: "+1 action" },
};
function hideRuins(g) {
	const kinds = Object.keys(ruins),
		free = (n) => n.owner === neutral && !n.river && !n.ruin && !hasEngine(n);
	let k = g.seed;
	for (let p = 0; p < g.players; p++) {
		const home = owned(g, p)[0];
		if (!home) continue;
		const near = routes(g, home.id)
			.map((r) => g.nodes[r.to])
			.find((n) => n.tier === 0 && free(n));
		if (near) near.ruin = kinds[k++ % kinds.length];
	}
	const basin = g.nodes
		.filter((n) => n.tier === 2 && free(n))
		.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
	for (const n of basin.slice(0, Math.ceil(g.players / 2)))
		n.ruin = kinds[k++ % kinds.length];
}
// Bring a saved match up to the current rules in place, keeping its board.
export function migrate(g) {
	g.crafts ??= g.ore.map(() => []);
	const engine = () =>
		g.done || g.nodes.some(hasEngine) || placeEngine(g, routes, neutral);
	if (g.variant >= "v5") {
		engine();
		return g;
	}
	g.variant = "v5";
	for (const n of g.nodes) {
		if (n.owner === neutral && n.kind !== "Keep") n.units = Math.max(1, n.units - 1);
		n.guard = 1;
	}
	engine();
	hideRuins(g);
	// Banking starts now, at the end of the current turn.
	g.banked = g.ore.map(() => 0);
	return g;
}
export function owned(g, p = g.player) {
	return g.nodes.filter((n) => n.owner === p);
}
// Foundries can share the footprint of an Ore Rig. Only structures
// in the player-built list produce ore, including those inherited by capture.
export function oreIncome(lands) {
	const base = lands.length ? 1 : 0;
	let mines = 0,
		rigs = 0,
		extra = 0;
	for (const n of lands) {
		if (n.kind === "Mine") mines++;
		extra += mined(n) - Number(n.kind === "Mine");
		rigs += total(n, "Factory");
	}
	return { base, mines, rigs, extra, income: base + mines + rigs + extra };
}
export function points(g, p) {
	return owned(g, p).reduce((s, n) => s + value(n), 0);
}
// A campaign without a preset is the original every-player-for-themselves game.
export const versus = {
	rivals: {
		title: "Free-for-all · 2 players + 2 CPUs",
		free: true,
		humans: 2,
		players: 4,
	},
	triangle: {
		title: "Free-for-all · 2 players + 1 CPU",
		free: true,
		humans: 2,
		players: 3,
	},
	trio: {
		title: "Free-for-all · 3 players + 1 CPU",
		free: true,
		humans: 3,
		players: 4,
	},
	solo: {
		title: "Free-for-all · 1 player + 3 CPUs",
		free: true,
		humans: 1,
		players: 4,
	},
	alliance: {
		title: "Teams · 2 players vs 2 CPUs",
		humans: 2,
		players: 4,
		detail: "Two allies against the two captains of the Brass Fleet.",
	},
	practice: {
		title: "Practice · 2 players vs 1 CPU",
		humans: 2,
		players: 3,
		detail: "Learn together against a single CPU captain.",
	},
	duel: {
		title: "Solo vs CPU",
		free: true,
		humans: 1,
		players: 2,
		detail: "One captain on each side.",
	},
};
export function newMatch(seed, players, preset, length = rounds) {
	if (roundLimit({ roundLimit: length }) !== length)
		throw RangeError("Choose " + minRounds + "–" + maxRounds + " rounds");
	const g = seatMap(
		generateMap(seed, preset ? versus[preset].players : players),
		players,
		preset,
		true,
		"v5",
	);
	g.roundLimit = length;
	return g;
}
function pair(g, preset) {
	const setup = versus[preset];
	g.preset = preset;
	// Pair nearby keeps so both allies can reach the same front.
	if (!setup.free && setup.humans === 2) {
		const homes = g.ore.map((_, i) => owned(g, i)[0]);
		const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
		const cost = (k) =>
			distance(homes[0], homes[k]) +
			(homes.length === 4
				? distance(...homes.filter((_, i) => i !== 0 && i !== k))
				: 0);
		const partner = homes
			.map((_, i) => i)
			.slice(1)
			.sort((a, b) => cost(a) - cost(b))[0];
		homes[1].owner = partner;
		homes[partner].owner = 1;
		// Compare the two approaches in the simulator. A wider front offers more exits.
		if (g.variant !== "v1" && preset === "alliance") {
			const border = [0, 0];
			for (const e of g.edges)
				if (e.kind === "bridge")
					for (const id of [e.a, e.b]) {
						const node = g.nodes[id];
						if (node.home) border[Number(node.owner >= 2)]++;
					}
			if (g.variant !== "v2" ? border[0] < border[1] : border[0] > border[1])
				for (const n of homes) n.owner = (n.owner + 2) % 4;
		}
	}
	return g;
}
export const cpu = (g, p = g.player) =>
	p >= 0 &&
	p < g.players &&
	(g.computers?.[p] ??
		(g.preset ? p >= versus[g.preset].humans : !!g.captains?.[p]));
export const fixed = (g) => !!g.preset && !versus[g.preset].free;
export const team = (g, p) =>
	// A substitute plays the same seat on the same team.
	!fixed(g) || p === neutral ? p : Number(p >= versus[g.preset].humans);
export const canAid = (g, o) =>
	!fixed(g) &&
	o?.type === "move" &&
	g.nodes[o.to]?.owner < g.players &&
	g.nodes[o.to].owner !== g.player;
export function dissolve(g) {
	if (!fixed(g) || g.done) return false;
	g.preset = g.players === 4 ? "rivals" : "triangle";
	return true;
}
export const allied = (g, p, q) => team(g, p) === team(g, q);
export function teamPoints(g, p) {
	return g.nodes.reduce(
		(sum, n) => sum + (allied(g, p, n.owner) ? value(n) : 0),
		0,
	);
}
function survivingSides(g) {
	return new Set(
		g.nodes.filter((n) => n.owner !== neutral).map((n) => team(g, n.owner)),
	).size;
}
// From v5 a score is the points banked at the end of each of a kingdom's
// turns, so every bank counts what it held before anyone could reply.
// Earlier rules score the land held at the end.
export const score = (g, p) => (g.banked ? g.banked[p] : points(g, p));
export function teamScore(g, p) {
	if (!g.banked) return teamPoints(g, p);
	return g.ore.reduce((sum, _, q) => sum + (allied(g, p, q) ? g.banked[q] : 0), 0);
}
// Banks a player still has to come. Each turn banks as it ends.
export const banksLeft = (g, p) =>
	g.done ? 0 : Math.max(0, roundLimit(g) - g.round) + (p >= g.player ? 1 : 0);
// The final score if no more land changes hands.
export const projected = (g, p) =>
	score(g, p) +
	(g.banked
		? points(g, p) * banksLeft(g, p) +
			owned(g, p).reduce((sum, n) => sum + speedup(n, banksLeft(g, p)), 0)
		: 0);
// Standing in board points: what a side holds plus its banked points spread
// over the turns left, so on the last turn it is the final score.
export function outlook(g, p) {
	const turns = Math.max(0, roundLimit(g) - g.round) + 1;
	return teamPoints(g, p) + (g.banked ? teamScore(g, p) / turns : 0);
}
export function winners(g) {
	// Taking the last rival island wins outright, whatever was banked.
	if (g.done && survivingSides(g) === 1) {
		const side = team(g, g.nodes.find((n) => n.owner !== neutral).owner);
		return g.ore.flatMap((_, i) => (team(g, i) === side ? [i] : []));
	}
	const scores = g.ore.map((_, i) => teamScore(g, i));
	return scores.flatMap((s, i) => (s === Math.max(...scores) ? [i] : []));
}
// The first bank of a vertical link is always the higher island.
export function travelKind(e, from, n) {
	if (e.broken) return "blocked";
	if (e.kind === "bridge") return "bridge";
	if (from === e.a) return e.kind === "falls" ? "falls" : "blocked";
	return e.updraft || skilled(n, "windriding") ? "updraft" : "blocked";
}
// The crossings at an island, whichever way they can be used.
function crossings(g, id) {
	const result = [];
	for (let i = 0; i < g.edges.length; i++) {
		const e = g.edges[i];
		if (e.a !== id && e.b !== id) continue;
		const to = e.a === id ? e.b : e.a;
		result.push({ to, kind: travelKind(e, id, g.nodes[id]), edge: i });
	}
	return result;
}
export function routes(g, id) {
	const ground = crossings(g, id);
	return [...ground, ...skyways(g, id, ground)];
}
// Ways that use no crossing. Airships fly to anything two crossings away that
// the troops couldn't march to, unless it is anchored. With Roads, troops
// march to any island of their own that their land joins.
export function skyways(g, id, ground = crossings(g, id), fly = g.nodes[id].airships) {
	const n = g.nodes[id],
		near = new Set([id, ...ground.filter((r) => r.kind !== "blocked").map((r) => r.to)]),
		result = [];
	if (fly) {
		const two = new Set(ground.flatMap((r) => crossings(g, r.to).map((s) => s.to)));
		for (const r of ground) two.add(r.to);
		for (const to of two) {
			const b = g.nodes[to];
			if (near.has(to) || (b.owner !== n.owner && skilled(b, "anchors"))) continue;
			result.push({ to, kind: "flight" });
			near.add(to);
		}
	}
	if (n.owner < g.players && skilled(n, "roads")) {
		const seen = new Set([id]);
		for (const at of seen)
			for (const r of crossings(g, at))
				if (r.kind !== "blocked" && g.nodes[r.to].owner === n.owner) seen.add(r.to);
		for (const to of seen) if (!near.has(to)) result.push({ to, kind: "road" });
	}
	return result;
}
// Every island joined to this one, and the player's islands that can march there.
export const linked = (g, n) =>
	[...new Set(routes(g, n.id).map((r) => r.to))].map((to) => g.nodes[to]);
// Airships and Roads reach farther than the crossings at the target show.
export function approaches(g, n, p = g.player) {
	const near = new Set(linked(g, n));
	return g.nodes.filter(
		(a) =>
			a.owner === p &&
			a !== n &&
			(near.has(a) || a.airships || skilled(a, "roads")) &&
			routes(g, a.id).some((r) => r.to === n.id && r.kind !== "blocked"),
	);
}
export const weatherEnabled = (g) =>
	!!g.secondChances && g.players >= 3 && !fixed(g);
function revivalOrders(g) {
	if (!weatherEnabled(g) || cpu(g) || owned(g).length < 2) return [];
	return g.ore.flatMap((_, recipient) =>
		!g.revived?.[recipient] && !owned(g, recipient).length
			? [{ type: "revive", recipient }]
			: [],
	);
}
export const donationCosts = [4, 6];
// What the next extra action costs this kingdom, if it may buy another.
export function giftCost(g) {
	const cost = donationCosts[g.donations ?? 0];
	return cost && cost - (are(g, "merchants") ? 2 : 0);
}
const are = (g, people) => !!g.crafts?.[g.player]?.includes(people);
// Tinkers pay less for their first building of the turn, but nothing is free.
export const buildCost = (g, kind) =>
	Math.max(
		1,
		plans[kind].cost - Number(are(g, "tinkers") && !g.tinkered),
	);
// Falconers march once a turn between their own islands without an action.
export const freeMarch = (g, order) =>
	order?.type === "move" &&
	!g.marched &&
	are(g, "falconers") &&
	g.nodes[order.to].owner === g.player;
// Three actions, plus one for every kingdom's Clock captured into one hand.
export const maxBaseOrders = 3 + maxPlayers;
// Each gift and the order it buys, and a beacon or two.
// One craft a turn and one company of Sellswords or one march are free of actions.
export const maxActions = maxBaseOrders + 2 * donationCosts.length + 4;
// From v5 every kingdom gives three actions a turn. Each Grand Clock held adds one.
export function baseOrders(g, lands) {
	return (g.variant >= "v5" ? 3 : 2) + clocks(lands);
}
export function donation(g) {
	const cost = giftCost(g);
	if (!cost || g.done || !g.orders) return;
	// Rank live rivals by what they banked and hold, then ore, then turn order.
	const scores = g.ore.map((_, p) => (g.banked?.[p] ?? 0) + points(g, p));
	let recipient;
	for (let step = 1; step < g.players; step++) {
		const p = (g.player + step) % g.players;
		if (!points(g, p) || allied(g, p, g.player)) continue;
		if (
			recipient === undefined ||
			scores[p] < scores[recipient] ||
			(scores[p] === scores[recipient] && g.ore[p] < g.ore[recipient])
		)
			recipient = p;
	}
	if (recipient !== undefined) return { type: "donate", recipient, cost };
}
export const bridgeCosts = { cut: 2, repair: 1 };
export function choices(g, id, includeDonation = true) {
	if (g.lastOrder || g.done || g.nodes[id]?.owner !== g.player) return [];
	const offer = includeDonation && !locked(g, "donate") && donation(g);
	const moves = [],
		spans = [];
	for (const r of routes(g, id)) {
		const e = g.edges[r.edge];
		if (!e) {
			moves.push({ ...r, type: "move" });
			continue;
		}
		if (e.kind === "bridge" && !locked(g, "cut"))
			spans.push({ ...r, type: e.broken ? "repair" : "cut" });
		if (e.broken) continue;
		if (r.kind !== "blocked") moves.push({ ...r, type: "move" });
	}
	return [
		...moves,
		{ type: "recruit" },
		...trains(g.nodes[id]).map((unit) => ({ type: "recruit", unit })),
		...revivalOrders(g),
		{ type: "end" },
		{ type: "build" },
		...(g.crafts ? [{ type: "learn" }] : []),
		...(offer ? [offer] : []),
		...spans,
	];
}
// Symmetric odds. Extra strength matters more than a linear lottery, but
// even a lone troop can win. Empty, unfortified land never needs a roll.
export function odds(troops, defense) {
	if (!defense) return 1;
	return 1 / (1 + (defense / troops) ** 1.5);
}
export function percent(chance) {
	if (chance === 1) return "100%";
	if (chance < 0.005) return "<1%";
	if (chance >= 0.995) return ">99%";
	return Math.round(100 * chance) + "%";
}
function roll(g, stream = "rollState") {
	let x = (g[stream] = ((g[stream] ?? g.seed) + 0x9e3779b9) >>> 0);
	x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
	x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
	return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function protectedKeep(g, n) {
	return (
		g.round <= g.truce &&
		n.home &&
		n.owner !== neutral &&
		!allied(g, n.owner, g.player)
	);
}
// Windriders drop in over the walls. One company on a river is enough.
export const overWalls = (g, from, to) =>
	skilled(g.nodes[from], "windriding") &&
	routes(g, from).some((r) => r.to === to && ["falls", "updraft"].includes(r.kind));
// Islands that share a target can attack it together, as one action. The order
// names the others in `joined`, each with the troops it sends.
function joinedForce(g, id, order) {
	const joined = order.joined ?? [];
	if (new Set([id, ...joined.map((j) => j.from)]).size <= joined.length) return;
	let force = { units: 0 };
	for (const { from, count } of joined) {
		// Only troops on foot join in.
		const ready = choices(g, from, false).some(
			(o) => o.type === "move" && o.to === order.to && o.edge !== undefined,
		);
		const most = g.nodes[from]?.units - 1;
		if (!ready || !Number.isInteger(count) || count < 1 || count > most) return;
		force = combine(force, squad(g.nodes[from], count));
	}
	return force;
}
// Who is left once the dice have fallen. At least one troop of the side that
// keeps the island lives to tell of it.
export function aftermath(b, { wins, party, power, armor, defense }) {
	return wins
		? survive(party, Math.min(defense, power - 1), "attack")
		: survive(
				b,
				Math.max(0, Math.min(stand(b) - 1, power - armor)),
				"defense",
			);
}
export function preview(g, id, order, count) {
	const fail = (error) => ({ error });
	const a = g.nodes[id];
	if (
		!order ||
		!choices(g, id, order.type === "donate").some(
			(o) =>
				o.type === order.type &&
				o.to === order.to &&
				o.edge === order.edge &&
				o.unit === order.unit &&
				o.recipient === order.recipient,
		)
	)
		return fail("No route");
	if (order.aid && !canAid(g, order)) return fail("Choose another kingdom");
	if (order.type === "donate") {
		const cost = giftCost(g);
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		return { cost, text: "+1 action this turn" };
	}
	if (order.type === "build") {
		const error = conflict(a, order.plan);
		if (error) return fail(error);
		const craft = locked(g, order.plan.kind);
		if (craft) return fail("Learn " + crafts[craft].name + " first");
		if (order.plan.kind === "Clock" && holdsClock(owned(g)))
			return fail("Already hold a Grand Clock");
		const { benefit } = plans[order.plan.kind],
			cost = buildCost(g, order.plan.kind);
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		if (order.reward && !offers(a).includes(order.reward))
			return fail("Choose another reward");
		const { reward } = order;
		return {
			cost,
			rise: rising(a),
			text: benefit + (reward ? " · " + rewards[reward].benefit : ""),
		};
	}
	if (order.type === "learn") {
		const error = unready(g, order.craft);
		if (error) return fail(error);
		return { cost: price(g, order.craft), text: crafts[order.craft].benefit };
	}
	if (order.type === "revive")
		return { cost: 0, text: "Revive " + kingdom(g, order.recipient) };
	if (order.type === "cut" || order.type === "repair") {
		const cost = bridgeCosts[order.type];
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		return {
			cost,
			text:
				order.type === "cut" ? "Either bank can rebuild" : "Open to both sides",
		};
	}
	if (order.type === "end") return { text: "Pass to the next player", cost: 0 };
	if (order.type === "recruit") {
		const { cost, count, benefit, free } = draft(a, order.unit);
		if (free && g.hired) return fail("Hired this turn");
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		return { cost, text: benefit ?? "Add " + count + " troops here" };
	}
	const b = g.nodes[order.to],
		max = order.kind === "flight" ? Math.min(a.units - 1, lift(a)) : a.units - 1;
	if (protectedKeep(g, b)) return fail("Capitals protected this round");
	if (max < 1) return fail("Leave one troop behind");
	if (count == null) count = max;
	if (!Number.isInteger(count) || count < 1 || count > max)
		return fail("Invalid force");
	const friendly = !!order.aid || allied(g, b.owner, g.player);
	const find = b.ruin && !friendly ? " · " + ruins[b.ruin].reward : "";
	const help = joinedForce(g, id, order);
	if (!help || (help.units && friendly)) return fail("Invalid force");
	// How many march, and how hard they hit.
	const party = combine(squad(a, count), help),
		force = party.units,
		power = strike(party);
	const armor = [id, ...(order.joined ?? []).map((j) => j.from)].some((from) =>
		overWalls(g, from, order.to),
	)
		? 0
		: Math.max(0, armorBonus(b) - breach(party));
	const attack = Math.max(0, power - armor);
	if (g.chance && !friendly) {
		const defense = stand(b) + armor;
		const chance = odds(power, defense);
		return {
			count,
			force,
			power,
			party,
			armor,
			max,
			cost: 0,
			friendly,
			chance,
			defense,
			text: percent(chance) + " to capture" + find,
		};
	}
	const wins = !friendly && attack > stand(b);
	const left = friendly
		? combine(b, party)
		: wins
			? survive(party, armor + stand(b), "attack")
			: survive(b, attack, "defense");
	const after = left.units;
	return {
		count,
		force,
		power,
		party,
		left,
		armor,
		max,
		cost: 0,
		wins,
		after,
		friendly,
		text: order.aid
			? kingdom(g, b.owner) + " gets " + count + " · " + after + " total"
			: friendly
				? after + " troops at destination"
				: wins
					? "Capture · " + after + (after === 1 ? " remains" : " remain") + find
					: "Repelled · " + after + (after === 1 ? " defender left" : " defenders left"),
	};
}
export function finishFallenTurn(g) {
	if (g.done || !weatherEnabled(g) || owned(g).length || g.orders !== 0)
		throw Error("No fallen turn");
	advance(g);
}
// Kept for the recap on the final score.
const lastRound = (g) => (g.finale ??= { banks: [], taken: [] });
function advance(g) {
	if (g.banked) {
		const held = points(g, g.player);
		g.banked[g.player] += held;
		bank(g, g.player, held, owned(g));
		if (g.round >= roundLimit(g)) lastRound(g).banks[g.player] = held;
		else wind(owned(g));
	}
	delete g.wildWeather;
	g.donations = 0;
	delete g.learned;
	delete g.hired;
	delete g.tinkered;
	delete g.marched;
	const alive = g.ore.map((_, p) => p).filter((p) => owned(g, p).length);
	const calendar = weatherEnabled(g) ? g.ore.map((_, i) => i) : alive;
	const next = calendar.find((p) => p > g.player);
	if (
		survivingSides(g) === 1 ||
		(!alive.some((p) => p > g.player) && g.round >= roundLimit(g))
	) {
		g.done = true;
		return;
	}
	if (next === undefined) {
		// Only between rounds, after all weather choices (including Pass) and
		// before the next income tick. A newly fallen seat takes precedence too.
		if (
			g.secondChances &&
			g.autoWeather !== false &&
			(!weatherEnabled(g) || alive.length === g.players) &&
			(g.stormTurn ?? -1) < (g.round - 1) * g.players
		) {
			g.weatherState ??= (g.seed ^ 0x5805ab6d) >>> 0;
			const event = naturalWeather(g, () => roll(g, "weatherState"));
			if (event) g.wildWeather = event;
		}
		g.round++;
		g.standings = g.ore.map((_, i) => outlook(g, i));
	}
	g.player = next ?? calendar[0];
	if (!alive.includes(g.player)) {
		g.orders = 0;
		return;
	}
	const lands = owned(g);
	g.orders = baseOrders(g, lands);
	if (g.round === 1) return;
	g.ore[g.player] += oreIncome(lands).income;
	for (const n of lands) n.units += troopIncome(n);
}
// Hold a local human's last order before the next income tick. The saved
// outcome is already applied. Continuing only advances the turn.
export function finishOrder(g) {
	if (!g.lastOrder) return false;
	delete g.lastOrder;
	advance(g);
	return true;
}
export function issue(g, id, order, count, options) {
	const p = g.player,
		b = g.nodes[order?.to],
		before = b ? { owner: b.owner, defense: stand(b), name: b.name } : {};
	const result = carryOut(g, id, order, count, options);
	if (!result.error) witness(g, p, order, result, before);
	return result;
}
function carryOut(g, id, order, count, { pauseAfterOrder = false } = {}) {
	const result = preview(g, id, order, count);
	if (result.error) return result;
	if (result.rise && !order.reward) return { error: "Choose a reward" };
	const a = g.nodes[id],
		b = g.nodes[order.to],
		p = g.player;
	const free = freeMarch(g, order);
	// Capture pre-order numbers only when a local player may need a receipt.
	const hold = pauseAfterOrder && !cpu(g) && order.type !== "end";
	const before = hold ? (b ?? a).units : 0,
		defended = hold && b ? stand(b) : 0,
		defender = b?.owner;
	g.ore[p] -= result.cost;
	if (order.type === "donate") {
		g.ore[order.recipient] += result.cost;
		g.donations = (g.donations ?? 0) + 1;
		g.orders++;
		return { ...result, passed: false };
	}
	if (order.type === "learn") {
		g.crafts[p].push(order.craft);
		g.learned = true;
		spread(g);
		return { ...result, passed: false };
	}
	if (order.type === "revive") {
		a.owner = order.recipient;
		(g.revived ??= [])[order.recipient] = true;
	}
	if (order.type === "cut") g.edges[order.edge].broken = true;
	if (order.type === "repair") delete g.edges[order.edge].broken;
	if (order.type === "build") {
		(a.built ??= []).push({ ...order.plan });
		if (order.reward) (a.rewards ??= []).push(order.reward);
		if (order.reward === "militia") a.units += 4;
		if (order.plan.kind === "Farm" && are(g, "shepherds")) a.units += 4;
		g.tinkered = true;
	}
	if (order.type === "recruit") {
		const { count, free } = draft(a, order.unit);
		a.units += count;
		if (order.unit) a[order.unit] = (a[order.unit] ?? 0) + count;
		if (free) {
			g.hired = true;
			return { ...result, passed: false };
		}
	}
	if (order.type === "move") {
		if (result.chance !== undefined) {
			result.wins = result.chance === 1 || roll(g) < result.chance;
			// A surprise winner still has to hold the island. Armor never creates troops.
			result.left = aftermath(b, result);
			result.after = result.left.units;
		}
		for (const { from, count } of [
			{ from: id, count: result.count },
			...(order.joined ?? []),
		]) {
			const n = g.nodes[from],
				gone = squad(n, count);
			// Falcons always live to fly home.
			if (!result.friendly && !result.wins && gone.falcons) {
				gone.units -= gone.falcons;
				delete gone.falcons;
			}
			station(n, combine(n, gone, -1));
		}
		station(b, result.left);
		if (result.wins) {
			if (g.banked && g.round >= roundLimit(g))
				lastRound(g).taken.push([p, b.owner, b.id]);
			b.owner = p;
			if (hasEngine(b)) b.engine = 0;
			if (result.party.boarders) g.ore[p] += corps.boarders.loot;
			if (are(g, "corsairs") && defender !== neutral) b.units += 3;
		}
		if (result.wins && b.ruin) {
			result.ruin = b.ruin;
			if (b.ruin === "cache") g.ore[p] += 4;
			if (b.ruin === "legion") b.units += 4;
			if (b.ruin === "beacon") g.orders++;
			delete b.ruin;
		}
	}
	spread(g);
	if (free) {
		g.marched = true;
		return { ...result, passed: false };
	}
	g.orders--;
	if (order.type === "end" || !g.orders || survivingSides(g) === 1) {
		if (!hold) advance(g);
		else {
			const receipt = { type: order.type, from: id, before };
			if (b) receipt.to = b.id;
			if (order.unit) receipt.unit = order.unit;
			if (order.type === "move") {
				receipt.sent = result.friendly ? result.force : result.power;
				if (result.ruin) receipt.ruin = result.ruin;
				if (!result.friendly)
					Object.assign(receipt, {
						type: "battle",
						defender,
						defense: defended + result.armor,
						wins: result.wins,
						chance: result.chance,
					});
			}
			if (order.type === "build") {
				receipt.kind = order.plan.kind;
				if (order.reward) receipt.reward = order.reward;
			}
			g.lastOrder = receipt;
		}
	}
	return { ...result, passed: p !== g.player };
}
