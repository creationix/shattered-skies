import { plans, total, conflict } from "./plots.mjs";
// No rendering dependencies. The seed controls both geography and the transport graph.
export const bands = ["Highlands", "Midlands", "Lowlands"];
export const names = ["Ember", "Tide", "Sol", "Iris"];
export const rounds = 10,
	neutral = 4;
export const value = (n) =>
	(n.kind === "Foundry" ? 3 : n.kind === "Keep" ? 2 : 1) +
	total(n, "Keep") * 2 +
	total(n, "Depot");
export const bonus = {
	Keep: "+1 troop here each turn",
	Farm: "+1 troop here each turn",
	Mine: "+1 ore each turn",
	Foundry: "Worth 3 points",
	Harbor: "Worth 1 point",
};
export function generateMap(seed, players = 4, attempt = 0) {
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
		edges.push({ a, b, kind, lift: false });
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
	for (let i = 0; i < 4; i++) {
		let best = -Infinity,
			plan;
		for (let k = 0; k < 100; k++) {
			const angle = range(-0.88, 0.88);
			let x = range(-21, -1),
				z = range(-30, 30);
			const sites = [];
			for (let t = 0; t < 3; t++) {
				const rx = range(3.9, 7.35),
					rz = range(2.8, 5.5);
				if (t) {
					const len = sites[t - 1].rx + 0.73 + 0.49 * rx;
					x += Math.cos(angle) * len;
					z += Math.sin(angle) * len;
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
				...sites.flatMap((a) => [
					32 - Math.abs(a.z),
					27 - Math.abs(a.x),
					...nodes.map((b) => gap(a, b) - (a.tier === b.tier ? 2 : 0)),
				]),
			);
			const diff = Math.min(1, ...nodes.map((n) => Math.abs(n.angle - angle)));
			const score = Math.min(4, margin) + diff * 2 + roll() * 1.3;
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
	function tree(layer) {
		const used = [layer[0]],
			unused = layer.slice(1),
			links = [];
		while (unused.length) {
			let best = Infinity,
				pair;
			for (const a of used)
				for (const b of unused) {
					const d = distance(a, b);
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
	for (let j = 0; j < 21; j++) {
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
			const clear = Math.min(
				...nodes.map((n) => gap(n, site) - (tier === n.tier ? 1.7 : -0.35)),
			);
			const margin = Math.min(
				36 - Math.abs(z) - r,
				28 - Math.abs(x) - r,
				clear,
			);
			const score =
				Math.min(1.4, margin) +
				roll() * 1.4 -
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
		const links = tree(band);
		// Add bypasses on short edges of the relative neighbourhood graph.
		const pairs = band
			.flatMap((a) => band.filter((b) => b.id > a.id).map((b) => [a, b]))
			.sort(([a, b], [c, d]) => gap(a, b) - gap(c, d));
		for (const [a, b] of pairs) {
			if (links.length >= 13 || gap(a, b) > 10) break;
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
			if (links.some(([c, d]) => (c === a && d === b) || (c === b && d === a)))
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
				if (used.size >= 4 || gap(a, b) > 10) break;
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
	// Earlier movers get the watersheds that fared better in rotated starts.
	const order =
		balanced && (!preset || versus[preset].free)
			? players === 2
				? variant === "v2"
					? [2, 0]
					: [3, 0]
				: players === 3
					? variant !== "v1" && seed % 4 === 0
						? [2, 0, 3]
						: [2, 3, 0]
					: [2, 1, 3, 0]
			: players === 2
				? [0, 3]
				: players === 3
					? [0, 2, 3]
					: [1, 3, 0, 2];

	for (let i = 0; i < 4; i++) {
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
		orders: 2,
		ore: Array(players).fill(3),
		done: false,
	};
	if (variant === "v4") {
		if (players === 2) g.ore[0]++;
		if (preset === "alliance") {
			g.ore[0]++;
			g.ore[1]++;
		}
	}
	return preset ? pair(g, preset) : g;
}
export function owned(g, p = g.player) {
	return g.nodes.filter((n) => n.owner === p);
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
export function newMatch(seed, players, preset) {
	return seatMap(generateMap(seed), players, preset, true, "v4");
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
	!!g.preset && p >= versus[g.preset].humans && p < g.players;
export const fixed = (g) => !!g.preset && !versus[g.preset].free;
export const team = (g, p) =>
	!fixed(g) || p === neutral ? p : Number(cpu(g, p));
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
export function winners(g) {
	const scores = g.ore.map((_, i) => teamPoints(g, i));
	return scores.flatMap((s, i) => (s === Math.max(...scores) ? [i] : []));
}
export function routes(g, id) {
	const result = [];
	for (let i = 0; i < g.edges.length; i++) {
		const e = g.edges[i];
		if (e.a !== id && e.b !== id) continue;
		const to = e.a === id ? e.b : e.a;
		const kind = e.lift
			? "lift"
			: e.kind === "bridge"
				? "bridge"
				: e.kind === "falls" && id === e.a
					? "falls"
					: "blocked";
		result.push({ to, kind, edge: i });
	}
	return result;
}
export function choices(g, id) {
	if (g.done || g.nodes[id]?.owner !== g.player) return [];
	const moves = [],
		build = [];
	for (const r of routes(g, id)) {
		if (r.kind !== "blocked") moves.push({ ...r, type: "move" });
		if (["falls", "blocked"].includes(r.kind))
			build.push({ ...r, type: "lift" });
	}
	return [
		...moves,
		...build,
		{ type: "recruit" },
		{ type: "end" },
		{ type: "build" },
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
function roll(g) {
	let x = (g.rollState = ((g.rollState ?? g.seed) + 0x9e3779b9) >>> 0);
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
export function preview(g, id, order, count) {
	const fail = (error) => ({ error });
	const a = g.nodes[id];
	if (
		!order ||
		!choices(g, id).some(
			(o) =>
				o.type === order.type && o.to === order.to && o.edge === order.edge,
		)
	)
		return fail("No route");
	if (order.aid && !canAid(g, order)) return fail("Choose another kingdom");
	if (order.type === "build") {
		const error = conflict(a, order.plan);
		if (error) return fail(error);
		const { cost, benefit } = plans[order.plan.kind];
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		return { cost, text: benefit };
	}
	if (order.type === "end") return { text: "Pass the remote", cost: 0 };
	if (order.type !== "move") {
		const cost = order.type === "lift" ? 3 : 2;
		if (g.ore[g.player] < cost)
			return fail("Need " + (cost - g.ore[g.player]) + " more ore");
		return {
			cost,
			text:
				order.type === "lift"
					? "Both banks can use this route"
					: "Add 3 troops here",
		};
	}
	const b = g.nodes[order.to],
		max = a.units - 1;
	if (protectedKeep(g, b)) return fail("Keeps protected this round");
	if (max < 1) return fail("Leave one troop behind");
	if (count == null) count = max;
	if (!Number.isInteger(count) || count < 1 || count > max)
		return fail("Invalid force");
	const friendly = !!order.aid || allied(g, b.owner, g.player);
	const attack = Math.max(0, count - 2 * total(b, "Armory"));
	if (g.chance && !friendly) {
		const defense = b.units + 2 * total(b, "Armory");
		const chance = odds(count, defense);
		return {
			count,
			max,
			cost: 0,
			friendly,
			chance,
			defense,
			text: percent(chance) + " to capture",
		};
	}
	const wins = !friendly && attack > b.units;
	const after = friendly ? b.units + count : Math.abs(attack - b.units);
	return {
		count,
		max,
		cost: 0,
		wins,
		after,
		friendly,
		text: order.aid
			? names[b.owner] + " gets " + count + " · " + after + " total"
			: friendly
				? after + " troops at destination"
				: wins
					? "Capture · " + after + " remain"
					: "Repelled · " + after + " defenders left",
	};
}
function advance(g) {
	const alive = g.ore.map((_, p) => p).filter((p) => owned(g, p).length);
	const next = alive.find((p) => p > g.player);
	if (survivingSides(g) === 1 || (next === undefined && g.round === rounds)) {
		g.done = true;
		return;
	}
	if (next === undefined) {
		g.round++;
		g.standings = g.ore.map((_, i) => teamPoints(g, i));
	}
	g.player = next ?? alive[0];
	g.orders = 2;
	if (g.round === 1) return;
	g.ore[g.player]++;
	for (const n of owned(g)) {
		g.ore[g.player] += total(n, "Factory");
		n.units += total(n, "Farm");
		if (n.kind === "Mine") g.ore[g.player]++;
		if (n.kind === "Farm" || n.kind === "Keep") n.units++;
	}
}
export function issue(g, id, order, count) {
	const result = preview(g, id, order, count);
	if (result.error) return result;
	const a = g.nodes[id],
		b = g.nodes[order.to],
		p = g.player;
	g.ore[p] -= result.cost;
	if (order.type === "build") (a.built ??= []).push({ ...order.plan });
	if (order.type === "lift") g.edges[order.edge].lift = true;
	if (order.type === "recruit") a.units += 3;
	if (order.type === "move") {
		if (result.chance !== undefined) {
			result.wins = result.chance === 1 || roll(g) < result.chance;
			// A surprise winner still has to hold the island. Armor never creates troops.
			result.after = result.wins
				? Math.max(1, result.count - result.defense)
				: Math.min(b.units, Math.max(1, result.defense - result.count));
		}
		a.units -= result.count;
		b.units = result.after;
		if (result.wins) b.owner = p;
	}
	g.orders--;
	if (order.type === "end" || !g.orders || survivingSides(g) === 1) advance(g);
	return { ...result, passed: p !== g.player };
}
