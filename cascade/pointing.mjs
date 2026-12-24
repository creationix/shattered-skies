// Controllers and keys point at a place, then choose what to do there. Troops
// always go to the island under the cursor, so an attack belongs to its target.
import {
	allied,
	approaches,
	bridgeCosts,
	canAid,
	choices,
	neutral,
	preview,
} from "./routes.mjs";
import { strike } from "./corps.mjs";

// The next island that way on the screen. `at` gives an island's offset there
// from the one under the cursor. The nearest in each quarter of the view links
// every island to every other, so four arrows can reach them all. An empty
// quarter looks wider before the press goes to waste.
export function hop(nodes, from, at, x, y) {
	const length = Math.hypot(x, y);
	for (const fan of [1, 6]) {
		let best = Infinity,
			next = null;
		for (const n of nodes) {
			if (n === from) continue;
			const [dx, dy] = at(n);
			const along = (dx * x + dy * y) / length,
				across = Math.abs(dx * y - dy * x) / length;
			if (along <= 0.01 || across > along * fan) continue;
			const cost = along + 0.4 * across;
			if (cost < best) {
				best = cost;
				next = n;
			}
		}
		if (next) return next;
	}
	return from;
}

const march = (g, a, n) =>
	choices(g, a.id).find((o) => o.type === "move" && o.to === n.id);
// Islands that can send troops here, the strongest first.
export const senders = (g, n) =>
	approaches(g, n)
		.filter((a) => a !== n)
		.sort((a, b) => strike(b) - strike(a));

// Everything the player can do at an island, best first. A deed that can't be
// done yet stays in the list and says why.
// `all` lists every special troop, which otherwise share a row once there are
// more than two.
export function deeds(g, n, all = false) {
	const mine = n.owner === g.player,
		friend = allied(g, n.owner, g.player),
		list = [];
	const add = (kind, from, order, p = preview(g, from.id, order)) =>
		list.push({ kind, from: from.id, order, text: p.text ?? "", error: p.error });
	const own = mine ? choices(g, n.id) : [];
	const [first] = senders(g, n);
	if (first && !friend) add("attack", first, march(g, first, n));
	const recruits = own.filter((o) => o.type === "recruit"),
		few = all || recruits.length <= 3;
	for (const o of recruits) if (few || !o.unit) add("recruit", n, o);
	if (!few) add("troops", n, { type: "recruit" }, {});
	if (own.length)
		add("build", n, { type: "build" }, g.ore[g.player] ? {} : { error: "Need 1 ore" });
	if (first && friend) add("bring", first, march(g, first, n));
	if (first && !friend && n.owner !== neutral) {
		const order = march(g, first, n);
		if (canAid(g, order)) add("aid", first, order, preview(g, first.id, { ...order, aid: true }));
	}
	// A bridge can be worked on from either bank.
	const banks = mine ? [n] : g.nodes.filter((a) => a.owner === g.player);
	for (const a of banks)
		for (const o of choices(g, a.id))
			if (["cut", "repair"].includes(o.type) && (mine || o.to === n.id))
				add(o.type, a, o, g.ore[g.player] < bridgeCosts[o.type]
					? { error: "Need " + bridgeCosts[o.type] + " ore" }
					: undefined);
	for (const o of own.filter((o) => o.type === "revive")) add("revive", n, o);
	return list;
}
