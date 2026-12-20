// What each kingdom did, counted as the match goes on, and an award for every
// one of them at the end.
import { hasEngine } from "./engine.mjs";
const count = (g, p, key, n = 1) => {
	const row = g.tally?.[p];
	if (row && n) row[key] = (row[key] ?? 0) + n;
};
const most = (g, p, key, n, name) => {
	const row = g.tally?.[p];
	if (row && n > (row[key]?.[0] ?? 0)) row[key] = [n, name];
};
// Called after every order with what stood there before it.
export function witness(g, p, order, result, { owner, defense, name }) {
	const { type } = order;
	if (type === "donate") count(g, p, "ore", result.cost);
	if (type === "learn") count(g, p, "crafts");
	if (type === "build") count(g, p, "built");
	if (type === "recruit") count(g, p, "recruits");
	if (type !== "move") return;
	if (result.friendly) {
		if (owner !== p) count(g, p, "troops", result.force);
		return;
	}
	count(g, p, "attacks");
	if (!result.wins) return count(g, owner, "held");
	count(g, p, "taken");
	if (g.tally?.[owner]) count(g, p, "raids");
	if (result.ruin) count(g, p, "ruins");
	if (result.chance < 0.5) most(g, p, "upset", 1 - result.chance, name);
	most(g, p, "battle", defense, name);
}
// Called as a turn ends with the points it banked.
export function bank(g, p, points, lands) {
	most(g, p, "best", points, g.round);
	if (lands.some(hasEngine)) count(g, p, "engine");
}
const s = (n, one) => n + " " + one + (n === 1 ? "" : "s");
const kinds = {
	upset: ["Biggest upset", (n, name) => "Took " + name + " on " + Math.max(1, Math.round(100 - 100 * n)) + "% odds"],
	engine: ["Engine keeper", (n) => "Held the Engine for " + s(n, "turn")],
	gifts: ["Most generous", (n, _, t) => "Gave " + [t.ore && t.ore + " ore", t.troops && s(t.troops, "troop")].filter(Boolean).join(" and ")],
	raids: ["Boldest", (n) => "Took " + s(n, "island") + " from rivals"],
	held: ["Rock solid", (n) => "Held off " + s(n, "attack")],
	ruins: ["Treasure hunter", (n) => "Found " + s(n, "ruin")],
	battle: ["Giant slayer", (n, name) => "Beat " + n + " defense at " + name],
	taken: ["Trailblazer", (n) => "Took " + s(n, "island")],
	built: ["Master builder", (n) => "Put up " + s(n, "building")],
	crafts: ["Quick study", (n) => "Learned " + s(n, "craft")],
	best: ["Biggest turn", (n, round) => "Banked " + n + " in round " + round],
	recruits: ["Crowd gatherer", (n) => "Recruited " + s(n, "time")],
	attacks: ["Never gave up", (n) => "Attacked " + s(n, "time")],
};
const amount = (row, id) =>
	id === "gifts" ? (row.ore ?? 0) + (row.troops ?? 0) : [row[id] ?? 0].flat()[0];
// One award each, all different. The lowest score picks first, so whoever came
// last still gets the thing they did best.
export function awards(g, scores) {
	if (!g.done || !g.tally) return [];
	const left = new Set(Object.keys(kinds));
	const given = [];
	const order = g.tally.map((_, p) => p).sort((a, b) => scores[a] - scores[b] || b - a);
	// Awards someone leads outright come first. Nobody loses theirs to a rival
	// who did less, until only those are left.
	for (const strict of [true, false])
		for (const p of order) {
			if (given[p]) continue;
			let best, top = 0;
			for (const id of left) {
				const n = amount(g.tally[p], id);
				if (!n) continue;
				const others = Math.max(0, ...g.tally.map((row, q) => (q === p ? 0 : amount(row, id))));
				if (strict && n < others) continue;
				// How far ahead of everyone else. Earlier awards are rarer and win ties.
				const lead = n / (others || n / 3);
				if (lead > top) [best, top] = [id, lead];
			}
			if (!best) continue;
			left.delete(best);
			const [title, tell] = kinds[best],
				[n, about] = [g.tally[p][best] ?? amount(g.tally[p], best)].flat();
			given[p] = { id: best, title, text: tell(n, about, g.tally[p]) };
		}
	return g.tally.map(
		(_, p) => given[p] ?? { title: "Good sport", text: "Saw it through to the end" },
	);
}
