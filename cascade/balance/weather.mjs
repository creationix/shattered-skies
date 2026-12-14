// Offline experiments only. Captains see the actual board after each event.
import { decide } from "../captain.mjs";
import { init } from "./match.mjs";
import {
	maxActions,
	points,
	owned,
	roundLimit,
	issue,
	value,
	neutral,
	routes,
	winners,
} from "../routes.mjs";
import { total } from "../plots.mjs";
import { position, certificate } from "./agency.mjs";

import {
	defense,
	maxBy,
	weatherTarget,
	openings,
	hazard,
	weather,
} from "../storms.mjs";
export { weatherTarget, weather };
const standings = (g) => g.ore.map((_, p) => points(g, p));
const slot = (g) => (g.round - 1) * g.players + g.player;
function gate(g, scores, state, variant) {
	const mine = scores[g.player],
		lead = Math.max(...scores);
	if (
		g.round <= 2 ||
		mine >= lead ||
		variant === "off" ||
		variant === "spirits"
	)
		return 0;
	if (variant === "locked") return state?.stuck ? 100 : 0;
	if (variant === "blocked") return state?.probability === 0 ? 100 : 0;
	if (variant === "narrow") return state && state.probability < 1 / 3 ? 100 : 0;
	if (variant === "single") return state ? 50 : 0;
	if (variant !== "meter") throw Error("Unknown weather " + variant);
	if (state) return 50;
	const strength = g.ore.map((_, i) =>
		owned(g, i).reduce(
			(v, n) =>
				v +
				2 * value(n) +
				n.units * 0.3 +
				total(n, "Factory") +
				total(n, "Farm") +
				Number(n.kind === "Farm" || n.kind === "Mine"),
			0,
		),
	);
	const ratio = strength[g.player] / Math.max(...strength);
	return ratio < 0.4 ? 35 : ratio < 0.7 ? 15 : ratio < 0.9 ? 5 : 0;
}
// A neutral opening or a reachable rival matters more than raw island value.
function quality(g, n) {
	const danger = hazard(g, n);
	const exit = openings(g, n).some(
		(b) => b.owner !== n.owner && n.units + 2 > defense(b),
	);
	return (
		4 * Number(exit) +
		Math.min(6, n.units) +
		2 * Number(["Keep", "Farm"].includes(n.kind)) +
		2 * total(n, "Farm") -
		7 * Number(danger > defense(n)) -
		value(n)
	);
}
export function give(g, id, recipient) {
	const p = g.player,
		n = g.nodes[id],
		list = owned(g);
	if (
		g.done ||
		g.preset !== "rivals" ||
		n?.owner !== p ||
		!Number.isInteger(recipient) ||
		recipient < 0 ||
		recipient >= g.players ||
		owned(g, recipient).length ||
		list.length < 2 ||
		g.orders < 1
	)
		throw Error("Illegal revival");
	n.owner = recipient;
	// The second order ends the turn. Let the real rules handle skipped seats
	// and income, including the newly returned player.
	if (g.orders === 1) {
		const res = issue(g, list.find((x) => x.id !== id).id, { type: "end" });
		if (res.error) throw Error(res.error);
	} else g.orders--;
}
function cageChoice(g, style, normal) {
	const o = normal.order;
	const b = g.nodes[o.to];
	if (
		o.type !== "move" ||
		o.aid ||
		!b ||
		b.owner === neutral ||
		b.owner === g.player ||
		owned(g, b.owner).length !== 1
	)
		return normal;
	// Mask final holdings as protected to ask the same policy for its next choice.
	const lone = new Set(
		g.ore
			.map((_, i) => i)
			.filter((i) => i !== g.player && owned(g, i).length === 1),
	);
	const shadow = {
		...g,
		truce: g.round,
		nodes: g.nodes.map((n) => ({
			...n,
			home: lone.has(n.owner) || (n.home && g.truce >= g.round),
		})),
	};
	return decide(shadow, style);
}
export const rules = {
	base: { power: "off" },
	dead: { power: "spirits" },
	single: { power: "single" },
	meter: { power: "meter" },
	locked: { power: "locked" },
	blocked: { power: "blocked" },
	narrow: { power: "narrow" },
	cheap: { power: "narrow", gift: "cheap" },
	harbor: { power: "narrow", gift: "harbor" },
	revenge: { power: "narrow", vengeful: true },
};
export function play(
	map,
	lineup,
	combat,
	rule,
	{ trial = 0, cage = -1, trace = null, front = false, farewell = false } = {},
) {
	const g = init(map, "rivals", true, "v4"),
		opt = rules[rule];
	g.chance = combat === "chance";
	g.rollState = (g.seed * 971 + trial * 2654435761) >>> 0;
	const ids = [0, 1, 2, 3];
	const meters = ids.map((p) =>
		g.chance
			? ((Math.imul(g.seed + trial * 33, 2654435761) +
					Math.imul(p + 1, 2246822519)) >>>
					0) %
				100
			: 0,
	);
	const proofs = new Set(),
		stranded = new Set(),
		lost = new Set(),
		revived = new Map(),
		killer = [],
		locks = [];
	const results = {
		early: 0,
		missing: 0,
		deadStorms: 0,
		storms: 0,
		farewells: 0,
		rain: 0,
		squall: 0,
		updraft: 0,
		tailwind: 0,
		one: 0,
		trapped: 0,
		immobile: 0,
		noProgress: 0,
		unlikely: 0,
		rescued: 0,
		active: 0,
		provable: 0,
		firstProof: 0,
		proofGames: 0,
		byEight: 0,
		stuckGames: 0,
		stuckByEight: 0,
		mobileButOut: 0,
		proofWhileOne: 0,
		afterLowOdds: 0,
		spentStuck: 0,
		repeatStuck: 0,
		earlyAttacks: 0,
		gifts: 0,
		acted: 0,
		expanded: 0,
		returned: 0,
		relost: 0,
		lasting: 0,
		offers: 0,
		overrides: 0,
		changes: 0,
	};
	let previous = -1,
		last = -1,
		n = 0,
		firstOffer = null;
	const lastStuck = [];
	function trigger(p, ghost, t, parting = false) {
		const scores = standings(g);
		const target =
			opt.vengeful && scores[killer[p]] ? killer[p] : weatherTarget(scores, p);
		if (target == null) return;
		const event = weather(g, p, target, ghost, locks, t);
		if (!event) return;
		results[parting ? "farewells" : ghost ? "deadStorms" : "storms"]++;
		results[event.kind]++;
		trace?.({ round: Math.floor(t / 4) + 1, p, ghost, ...event });
	}
	while (!g.done) {
		const t = slot(g),
			p = g.player,
			r = g.round;
		// The live engine skips empty seats. Restore their slots in calendar order.
		for (let j = last + 1; j < t; j++) {
			const dead = j % 4;
			if (owned(g, dead).length) throw Error("Skipped living seat");
			results.missing++;
			if (opt.power !== "off") trigger(dead, true, j);
		}
		last = t;
		const sides = standings(g),
			list = owned(g),
			state = position(g);
		const proof = certificate(g, { revivals: !!opt.gift });
		results.active++;
		if (proof?.excluded) {
			if (!proofs.size) results.firstProof = r;
			results.proofGames = 1;
			if (r <= 8) results.byEight = 1;
			if (state) results.proofWhileOne++;
			if (!state || state.probability > 0) results.mobileButOut++;
			proofs.add(p);
			results.provable++;
			trace?.({ r, p, proof });
		}
		if (state) {
			results.one++;
			if (state.probability === 0) results.immobile++;
			if (state.probability < 1 / 3) results.unlikely++;
			if (state.stuck) {
				results.noProgress++;
				results.stuckGames = 1;
				if (r <= 8) results.stuckByEight = 1;
				if (lastStuck[p] === r - 1) results.repeatStuck++;
				lastStuck[p] = r;
			}
			if (state.probability < 1 / 3) stranded.add(p);
		}
		const comeback = revived.get(p);
		// Let a newly restored player direct a final ghost storm instead of any
		// ordinary relief event. No banking a second storm during that turn.
		const parting = farewell && comeback?.turns === 0;
		if (parting) trigger(p, true, t, true);
		const gain = parting ? 0 : gate(g, sides, state, opt.power);
		if (gain && (meters[p] += gain) >= 100) {
			meters[p] -= 100;
			trigger(p, false, t);
		}
		const after = state && position(g);
		if (state?.stuck && !after.stuck) results.rescued++;
		if (after?.stuck) results.spentStuck++;
		if (after && after.probability < 1 / 3) results.afterLowOdds++;
		if (comeback && !comeback.out) comeback.turns++;
		// Same offer window for both gift policies. No last-island handouts,
		// late score dumping or immediate second gifts in this experiment.
		const recipient = ids.find((i) => !sides[i] && !revived.has(i));
		// In the selective trial the first donor opens one new front against
		// a rival at least three points ahead. Only one transfer in the match.
		const leader = Math.max(...sides);
		const choices = front
			? list.filter(
					(a) =>
						!revived.size &&
						leader >= sides[p] + 3 &&
						value(a) === 1 &&
						openings(g, a).some((b) => sides[b.owner] === leader),
				)
			: list.filter((a) => value(a) <= 2);
		if (r <= 8 && list.length >= 3 && recipient != null && choices.length) {
			if (!firstOffer)
				firstOffer = {
					p,
					recipient,
					r,
					leaders: ids.filter((i) => sides[i] === leader),
				};
			results.offers++;
			if (opt.gift) {
				const country = maxBy(choices, (a) =>
					opt.gift === "cheap" ? -10 * value(a) - a.units : quality(g, a),
				);
				give(g, country.id, recipient);
				meters[recipient] = 0;
				revived.set(recipient, { p, turns: 0, expanded: false, out: false });
				results.gifts++;
				trace?.({ r, p, gift: country.id, recipient });
			}
		}
		while (!g.done && g.player === p && g.round === r) {
			if (++n > g.players * roundLimit(g) * maxActions)
				throw Error("Too many orders");
			const normal = decide(g, lineup[p]),
				choice = p === cage ? cageChoice(g, lineup[p], normal) : normal;
			results.overrides += Number(choice !== normal);
			const { id, order: o, count } = choice;
			const b = g.nodes[o.to],
				victim = b?.owner;
			const v = issue(g, id, o, count);
			if (v.error) throw Error(v.error);
			trace?.({ r, p, id, order: o.type, to: o.to, count, wins: v.wins });
			if (o.type === "move" && !v.friendly && victim !== neutral && r <= 5)
				results.earlyAttacks++;
			if (v.wins) {
				if (comeback) comeback.expanded = true;
				if (victim !== neutral && !owned(g, victim).length) {
					killer[victim] = p;
					lost.add(victim);
					if (r <= 5) results.early = 1;
					if (revived.has(victim)) revived.get(victim).out = true;
				}
			}
		}
		if (g.done || g.round !== r) {
			const scores = standings(g),
				i = scores.indexOf(Math.max(...scores));
			trace?.({ round: r, scores });
			if (i === scores.lastIndexOf(scores[i])) {
				if (previous >= 0 && previous !== i) results.changes++;
				previous = i;
			}
		}
	}
	const final = standings(g),
		win = winners(g),
		sorted = final.slice().sort((a, b) => b - a);
	if (win.some((i) => proofs.has(i))) throw Error("Unsound certificate");
	for (const [id, b] of revived) {
		results.acted += Number(b.turns > 0);
		results.expanded += Number(b.expanded);
		results.returned += Number(win.includes(id));
		results.relost += Number(b.out);
		results.lasting += Number(owned(g, id).length >= 2);
	}
	results.trapped = stranded.size;
	results.proven = proofs.size;
	results.eliminated = lost.size;
	results.close = Number(sorted[0] - sorted[1] <= 3);
	results.swing = Number(results.changes > 0);
	results.tie = Number(win.length > 1);
	results.skipped = results.missing - results.deadStorms;
	return {
		results,
		final,
		win,
		firstOffer,
		proofs: [...proofs],
		revivals: [...revived.keys()],
	};
}
