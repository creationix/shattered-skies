// Whole-match certificate and within-turn mobility are different questions.
// Only for free play without resurrection, land creation or point destruction.
import {
	fixed,
	bridgeCosts,
	donationCosts,
	baseOrders,
	odds,
	owned,
	points,
	protectedKeep,
	roundLimit,
	routes,
	value,
	neutral,
} from "../routes.mjs";
import { fit, armorBonus, used, holdsClock, clocks } from "../plots.mjs";

// The most base actions anyone could take in a turn: every Clock standing now,
// plus one more for each kingdom still able to build its own.
function mostActions(g) {
	const kingdoms = new Set(g.nodes.map((n) => n.owner).filter((o) => o !== neutral));
	const builders = [...kingdoms].filter((p) => !holdsClock(owned(g, p))).length;
	return baseOrders(g, []) + clocks(g.nodes) + builders;
}
export function certificate(g, { revivals = false } = {}) {
	if (fixed(g) || revivals || g.done) return null;
	const p = g.player,
		holdings = owned(g),
		maxOrders = mostActions(g) + donationCosts.length,
		k =
			g.orders +
			donationCosts.length -
			(g.donations ?? 0) +
			maxOrders * (roundLimit(g) - g.round);
	const alive = new Set(),
		reachable = new Set(holdings.map((n) => n.id));
	let bank = 0;
	for (const n of g.nodes)
		if (n.owner !== neutral) {
			alive.add(n.owner);
			bank += value(n);
		}
	const current = points(g, p),
		floor = Math.ceil(bank / alive.size);
	// Two points per order is already an optimistic allowance for building.
	if (current + 2 * k >= floor)
		return { current, floor, orders: k, excluded: false };
	// Allow every future wind route, unlimited troops, perfect rolls and zero resistance.
	let layer = [...reachable];
	for (let i = 0; i < k && layer.length; i++) {
		const next = [];
		for (const id of layer)
			for (const { to } of routes(g, id)) {
				if (!reachable.has(to)) {
					reachable.add(to);
					next.push(to);
				}
			}
		layer = next;
	}
	const gains = [],
		capacity = [];
	for (const id of reachable) {
		const n = g.nodes[id];
		const base = n.owner === p ? 0 : value(n);
		// Include improvements even if a rival first takes and develops our land.
		const occupied = used(n);
		const room = n.lots
			? Math.floor(n.lots.filter((c) => !occupied.has(c)).length / 2)
			: Infinity;
		gains.push(base);
		capacity.push(base + room);
	}
	const best = (values) =>
		values
			.sort((a, b) => b - a)
			.slice(0, k)
			.reduce((a, x) => a + Math.max(0, x - 2), 2 * k);
	// Include all extra orders on both sides, even if unaffordable. Buildings
	// placed after our last action cannot transfer back to us.
	const bonus = 2 * maxOrders * (alive.size - 1) * (roundLimit(g) - g.round);
	const ceiling = current + Math.min(best(capacity), best(gains) + bonus);
	return {
		current,
		orders: k,
		bank,
		sides: alive.size,
		floor,
		ceiling,
		excluded: ceiling < floor,
	};
}

// On one island, pay for any bridge repairs and recruits before attacking. If a
// surprise loss weakens the garrison, account for a follow-up attack.
function attempts(troops, units, armor, orders, memo) {
	const d = units + armor;
	let best = odds(troops, d);
	if (orders <= 1 || troops < 2 || best === 1) return best;
	const key = [troops, units, orders].join(",");
	if (memo.has(key)) return memo.get(key);
	for (let sent = 1; sent < troops; sent++) {
		const first = odds(sent, d);
		const left = Math.min(units, Math.max(1, d - sent));
		best = Math.max(
			best,
			first +
				(1 - first) * attempts(troops - sent, left, armor, orders - 1, memo),
		);
	}
	memo.set(key, best);
	return best;
}
export function breakout(g, a) {
	let best = 0;
	for (const route of routes(g, a.id)) {
		const b = g.nodes[route.to];
		if (b.owner === g.player || protectedKeep(g, b)) continue;
		const repair = g.edges[route.edge]?.broken;
		if (route.kind === "blocked" && !repair) continue;
		const armor = armorBonus(b),
			memo = new Map();
		let ore = g.ore[g.player] - (repair ? bridgeCosts.repair : 0);
		let orders = g.orders - Number(!!repair);
		for (let i = g.donations ?? 0; ore >= 0; i++) {
			for (let recruit = 0; recruit < orders && recruit * 2 <= ore; recruit++) {
				const troops = a.units - 1 + 3 * recruit;
				if (!troops) continue;
				if (!g.chance) {
					if (troops > b.units + armor) return 1;
				} else
					best = Math.max(
						best,
						attempts(troops, b.units, armor, orders - recruit, memo),
					);
			}
			if (i >= donationCosts.length) break;
			ore -= donationCosts[i];
			orders++;
		}
	}
	return best;
}
export function position(g) {
	const islands = owned(g);
	if (islands.length !== 1) return null;
	const a = islands[0],
		probability = breakout(g, a);
	const canScore =
		(g.ore[g.player] >= 1 && fit(a, "Depot")) ||
		(g.ore[g.player] >= 3 && fit(a, "Keep"));
	return { id: a.id, probability, stuck: probability === 0 && !canScore };
}
