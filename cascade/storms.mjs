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
export function bestWeather(g, p, target, ghost, locks, when) {
	const targets = owned(g, target).filter((n) => (locks[n.id] ?? -1) <= when);
	const candidates = [];
	for (const n of targets) {
		const neighbors = openings(g, n).filter((b) => enemy(n, b));
		if (n.units > 1) {
			const open = neighbors.some(
				(b) => b.units - 1 > defense(n) - 2 && b.units - 1 <= defense(n),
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
					b.units + 1 > defense(n)
				)
					candidates.push({ kind: "tailwind", id: b.id, score: 5 + value(n) });
		for (const r of routes(g, n.id)) {
			const b = g.nodes[r.to];
			if (!enemy(n, b) || r.kind !== "blocked" || b.units <= defense(n) + 1)
				continue;
			candidates.push({
				kind: "thaw",
				id: n.id,
				edge: r.edge,
				score: 6 + value(n),
			});
		}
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
							(b) => b.owner !== p && n.units + 2 > defense(b),
						),
					) *
						3,
			});
			for (const r of routes(g, n.id)) {
				const b = g.nodes[r.to];
				if (r.kind === "blocked" && b.owner !== p && n.units > defense(b) + 1)
					candidates.push({
						kind: "thaw",
						id: n.id,
						edge: r.edge,
						score: 11 + value(b),
					});
			}
		}
	return maxBy(candidates, (c) => c.score);
}
export function weather(g, p, target, ghost, locks, when) {
	return apply(g, bestWeather(g, p, target, ghost, locks, when), locks, when);
}
function apply(g, pick, locks, when) {
	if (!pick) return null;
	const n = g.nodes[pick.id];
	if (pick.kind === "quake" || pick.kind === "squall")
		n.units = Math.max(1, n.units - 2);
	if (pick.kind === "thaw") g.edges[pick.edge].lift = true;
	if (pick.kind === "updraft") g.edges[pick.edge].updraft = true;
	if (pick.kind === "rain") n.units += 3;
	if (pick.kind === "tailwind") n.units += 2;
	locks[pick.id] = when + g.players;
	return pick;
}
const turn = (g) => (g.round - 1) * g.players + g.player;
export function stormChoices(g) {
	if (g.done || !weatherEnabled(g) || g.stormTurn === turn(g)) return [];
	const list = owned(g),
		ghost = !list.length,
		p = g.player;
	if (
		!ghost &&
		(g.donations || g.orders !== 2 || list.length !== 1 || g.round <= 2)
	)
		return [];
	const scores = g.ore.map((_, i) => points(g, i));
	if (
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

	const choices = [];
	// Offer human players every legal target, including a rival they want to help.
	for (const n of g.nodes) {
		if (n.owner === neutral || (locks[n.id] ?? -1) > t) continue;
		if (n.owner === p) choices.unshift({ kind: "rain", id: n.id });
		else {
			if (n.units > 1)
				choices.push({ kind: "squall", id: n.id }, { kind: "quake", id: n.id });
			if (ghost) choices.push({ kind: "tailwind", id: n.id });
		}
	}
	// A waterfall still flows downhill. Wind starts at the lower bank and
	// never supplies a downhill trip on an otherwise closed pass.
	g.edges.forEach((e, edge) => {
		if (e.kind === "bridge" || e.updraft || e.lift) return;
		const top = g.nodes[e.a],
			base = g.nodes[e.b];
		if (
			(locks[base.id] ?? -1) > t ||
			(top.owner === neutral && base.owner === neutral)
		)
			return;
		choices.push({ kind: "updraft", id: base.id, to: top.id, edge });
	});
	if (cpu(g)) {
		const focus = weatherTarget(scores, p);
		const pick = bestWeather(g, p, focus, ghost, locks, t);
		if (pick?.kind === "thaw") {
			const draft = choices.find(
				(c) =>
					c.edge === pick.edge &&
					g.nodes[c.id].owner !== (ghost ? focus : neutral) &&
					g.nodes[c.to].owner !== p,
			);
			if (draft) return [draft];
		} else if (pick) {
			if (pick.kind === "squall" && (g.seed + g.round + p) % 2)
				pick.kind = "quake";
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
	g.stormTurn = turn(g);
	if (pick.kind !== "skip") apply(g, pick, (g.stormLocks ??= []), g.stormTurn);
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
