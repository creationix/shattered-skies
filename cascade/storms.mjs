import { settle } from "./corps.mjs";
import { weatherOptions, applyWeather } from "./weather-rules.mjs";
export { weatherDelta } from "./weather-rules.mjs";
import {
	owned,
	points,
	neutral,
	value,
	routes,
	weatherEnabled,
	finishFallenTurn,
	cpu,
} from "./routes.mjs";
import { strength as defense } from "./plots.mjs";
import { breakout } from "./balance/agency.mjs";
export { defense };
export const maxBy = (list, score) =>
	list.reduce(
		(best, n) => (best === null || score(n) > score(best) ? n : best),
		null,
	);
export const weatherTarget = (scores, p) =>
	maxBy(
		scores.map((_, i) => i).filter((i) => i !== p && scores[i]),
		(i) => scores[i],
	);
const enemy = (a, b) => a.owner !== b.owner && b.owner !== neutral;
export function openings(g, a) {
	return routes(g, a.id)
		.filter((o) => o.kind !== "blocked")
		.map((o) => g.nodes[o.to]);
}
export function hazard(g, land) {
	return Math.max(
		0,
		...g.nodes
			.filter(
				(n) =>
					n.owner !== neutral &&
					n.owner !== land.owner &&
					n.units > 1 &&
					openings(g, n).includes(land),
			)
			.map((n) => n.units - 1),
	);
}
// Weather never removes points or changes ownership directly. A living
// captain may open a route, replenish a garrison or weaken a rival.
export function bestWeather(g, p, target, ghost, locks, when, live = false) {
	const targets = owned(g, target).filter((n) => (locks[n.id] ?? -1) <= when);
	const candidates = [];
	for (const n of targets) {
		const neighbors = openings(g, n).filter((b) => enemy(n, b));
		if (n.units > 1) {
			const open = neighbors.some(
				(b) =>
					b.units - 1 > defense(n) - (live ? 4 : 2) &&
					b.units - 1 <= defense(n),
			);
			candidates.push({
				kind: "squall",
				id: n.id,
				score: 2 + value(n) + (open ? 6 : 0),
			});
		}
		if (ghost)
			for (const b of neighbors)
				if (
					(locks[b.id] ?? -1) <= when &&
					b.units - 1 <= defense(n) &&
					b.units + (live ? 2 : 1) > defense(n)
				)
					candidates.push({ kind: "tailwind", id: b.id, score: 5 + value(n) });
	}
	if (!ghost)
		for (const n of owned(g, p)) {
			if ((locks[n.id] ?? -1) > when) continue;
			const danger = hazard(g, n) > defense(n);
			candidates.push({
				kind: "rain",
				id: n.id,
				score:
					8 +
					Number(danger) * 3 +
					Number(
						openings(g, n).some(
							(b) => b.owner !== p && n.units + (live ? 3 : 2) > defense(b),
						),
					) *
						3,
			});
		}
	// Open a climb for a force below the target, or for a stranded captain.
	// An open path downhill says nothing about access from the lower bank.
	g.edges.forEach((e, edge) => {
		if (e.kind === "bridge" || e.updraft || (locks[e.b] ?? -1) > when) return;
		const top = g.nodes[e.a],
			base = g.nodes[e.b];
		if (base.units <= defense(top) + 1 || top.owner === p) return;
		const escape = !ghost && base.owner === p;
		if (!escape && (top.owner !== target || !enemy(top, base))) return;
		candidates.push({
			kind: "updraft",
			id: base.id,
			to: top.id,
			edge,
			score: (escape ? 11 : 6) + value(top),
		});
	});
	return maxBy(candidates, (c) => c.score);
}
export function weather(g, p, target, ghost, locks, when) {
	return apply(g, bestWeather(g, p, target, ghost, locks, when), locks, when);
}
// The archived weather study above keeps the original two-troop values.
function apply(g, pick, locks, when) {
	if (!pick) return null;
	const n = g.nodes[pick.id];
	if (pick.kind === "quake" || pick.kind === "squall")
		n.units = Math.max(1, n.units - 2);
	settle(n);

	if (pick.kind === "updraft") g.edges[pick.edge].updraft = true;
	if (pick.kind === "rain") n.units += 3;
	if (pick.kind === "tailwind") n.units += 2;
	locks[pick.id] = when + g.players;
	return pick;
}
const turn = (g) => (g.round - 1) * g.players + g.player;
export function commitWeather(g, kind) {
	if (kind === "skip" || !stormChoices(g).some((c) => c.kind === kind))
		throw Error("Unavailable weather");
	g.weatherLock = { turn: turn(g), kind };
}
export function stormChoices(g) {
	if (g.done || !weatherEnabled(g) || g.stormTurn === turn(g)) return [];
	const locked = g.weatherLock?.turn === turn(g) ? g.weatherLock.kind : null;
	const list = owned(g),
		ghost = !list.length,
		p = g.player;
	if (
		!locked &&
		!ghost &&
		(g.donations || g.orders !== 2 || list.length !== 1 || g.round <= 2)
	)
		return [];
	const scores = g.ore.map((_, i) => points(g, i));
	if (
		!locked &&
		!ghost &&
		(scores[p] >= Math.max(...scores) || breakout(g, list[0]) >= 1 / 3)
	)
		return [];
	const locks = g.stormLocks || [],
		t = turn(g),
		skip = {
			kind: "skip",
			id: (list[0] || owned(g, weatherTarget(scores, p))[0]).id,
		};

	const choices = weatherOptions(g, t, p, ghost);
	if (locked) return choices.filter((c) => c.kind === locked);
	if (cpu(g)) {
		const focus = weatherTarget(scores, p);
		const pick = bestWeather(g, p, focus, ghost, locks, t, true);
		if (pick) {
			if (pick.kind === "squall") {
				// Prefer to strand a leader's forward army when it threatens another player.
				const quake = choices.find(
					(c) =>
						c.kind === "quake" &&
						c.id === pick.id &&
						enemy(g.nodes[c.id], g.nodes[c.to]) &&
						g.nodes[c.id].units - 1 > defense(g.nodes[c.to]),
				);
				if (quake) return [quake];
			}
			return [pick];
		}
		return [
			choices.find(
				(c) =>
					c.kind === "rain" ||
					(c.kind === "squall" && g.nodes[c.id].owner === focus),
			) || skip,
		];
	}
	return [...choices, skip];
}
export function resolveStorm(g, choice, { pauseAfterOrder = false } = {}) {
	const pick = stormChoices(g).find(
		(o) =>
			o.kind === choice.kind && o.id === choice.id && o.edge === choice.edge,
	);
	if (!pick) throw Error("Unavailable weather");
	const before = g.nodes[pick.id].units;
	delete g.weatherLock;
	g.stormTurn = turn(g);
	if (pick.kind !== "skip") applyWeather(g, pick, g.stormTurn);
	if (!owned(g).length) {
		if (pauseAfterOrder && !cpu(g) && pick.kind !== "skip")
			g.lastOrder = {
				type: "weather",
				kind: pick.kind,
				from: pick.id,
				to: pick.to,
				before,
			};
		else finishFallenTurn(g);
	}
}
