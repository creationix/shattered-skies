import { surveyIsland } from "../crossing.js";
import {
	maxActions,
	generateMap,
	seatMap,
	versus,
	issue,
	team,
	neutral,
	value,
	roundLimit,
	winners,
} from "../routes.mjs";
import { decide } from "../captain.mjs";

export const modes = {
	...versus,
	local2: { players: 2 },
	local3: { players: 3 },
	local4: { players: 4 },
};
export function world(seed) {
	const g = generateMap(seed);
	for (const n of g.nodes) surveyIsland(g, n);
	return g;
}
export function init(map, mode, balanced = true, variant = "v4") {
	return seatMap(
		map,
		modes[mode].players,
		Object.hasOwn(versus, mode) ? mode : null,
		balanced,
		variant,
	);
}
const leader = (s) =>
	s.indexOf(Math.max(...s)) === s.lastIndexOf(Math.max(...s))
		? s.indexOf(Math.max(...s))
		: -1;
export function simulate(
	map,
	mode,
	lineup,
	trace,
	{
		offset = 0,
		bonus = "",
		truce = 2,
		balanced = true,
		combat = "fixed",
		trial = 0,
		variant = "v4",
	} = {},
) {
	const g = init(map, mode, balanced, variant),
		sides = lineup.map((_, i) => team(g, i)),
		size = 1 + Math.max(...sides);
	if (lineup.length !== g.players)
		throw Error("One strategy per seat required");
	g.truce = truce;
	g.chance = combat === "chance";
	g.rollState = (g.seed * 971 + trial * 2654435761) >>> 0;
	if (offset && size !== g.players)
		throw Error("Position rotations require free-for-all");
	for (const n of g.nodes)
		if (n.owner !== neutral) {
			n.owner = (n.owner + offset) % g.players;
			n.units += Number(bonus[n.owner] || 0);
		}
	const scores = () => {
		const s = Array(size).fill(0);
		for (const n of g.nodes)
			if (n.owner !== neutral) s[sides[n.owner]] += value(n);
		return s;
	};
	const homes = lineup.map((_, p) => g.nodes.find((n) => n.owner === p).id);
	const seats = lineup.map(() => ({
		moves: 0,
		takes: 0,
		firstAttack: 0,
		attacks: 0,
		risky: 0,
		earlyAttacks: 0,
		riskyWins: 0,
		claims: 0,
		aid: 0,
		missed: 0,
		first: "",
		stances: {},
		builds: {},
		lifts: 0,
		recruits: 0,
		donations: 0,
		oreGiven: 0,
		oreReceived: 0,
		out: 0,
	}));
	const result = {
		seed: g.seed,
		mode,
		offset,
		bonus,
		truce,
		balanced,
		combat,
		trial,
		variant,
		lineup,
		sides,
		homes,
		seats,
		history: [],
		changes: 0,
		contact: 0,
		repeat: 0,
		pressure: 0,
		coalitions: 0,
		exposed: 0,
		orders: 0,
		battles: 0,
		upsets: 0,
		underdogs: 0,
		surprises: 0,
	};
	const lastCapture = new Map();
	let prev = -1,
		top = leader(scores()),
		attackers = new Set();
	while (!g.done) {
		const p = g.player,
			side = sides[p],
			stats = seats[p],
			r = g.round;
		const { id, order: o, count, stance = "Classic" } = decide(g, lineup[p]);
		const target = g.nodes[o.to],
			owner = target?.owner,
			targetSide = sides[owner],
			before = g.orders;
		const action =
			o.type === "move"
				? o.aid
					? "aid"
					: owner === neutral
						? "claim"
						: targetSide === side
							? "transfer"
							: "attack"
				: o.plan?.kind || o.type;
		const v = issue(g, id, o, count);
		if (v.error || ++result.orders > g.players * roundLimit(g) * maxActions)
			throw Error(
				JSON.stringify({
					seed: g.seed,
					mode,
					offset,
					bonus,
					truce,
					balanced,
					lineup,
					r,
					p,
					id,
					o,
					count,
					error: v.error,
				}),
			);
		if (v.chance !== undefined && v.chance < 1) {
			result.battles++;
			if (v.chance < 0.5) {
				result.underdogs++;
				if (v.wins) result.upsets++;
			}
			if (v.chance !== 0.5 && v.chance > 0.5 !== v.wins) result.surprises++;
		}
		stats.moves++;
		stats.first ||= action + (target ? "/" + target.kind : "");
		stats.stances[stance] = (stats.stances[stance] || 0) + 1;
		if (o.type === "build")
			stats.builds[action] = (stats.builds[action] || 0) + 1;
		if (action === "donate") {
			stats.donations++;
			stats.oreGiven += v.cost;
			seats[o.recipient].oreReceived += v.cost;
		}
		if (action === "recruit") stats.recruits++;
		if (action === "lift") stats.lifts++;
		if (action === "end") stats.missed += before;
		if (action === "aid" || (action === "transfer" && p !== owner)) stats.aid++;
		if (action === "claim" && v.wins) stats.claims++;
		if (action === "attack") {
			stats.firstAttack ||= r;
			stats.attacks++;
			if (r <= 5) stats.earlyAttacks++;
			if (v.chance < 0.5) {
				stats.risky++;
				if (v.wins) stats.riskyWins++;
			}
			result.contact ||= r;
			if (r >= 7 && targetSide === top) {
				result.pressure++;
				attackers.add(side);
			}
			if (v.wins) {
				stats.takes++;
				if (lastCapture.get(o.to) >= r - 1) result.repeat++;
				lastCapture.set(o.to, r);
				if (!g.nodes.some((n) => n.owner === owner)) seats[owner].out = r;
			}
		}
		if (trace)
			trace({
				r,
				p,
				stance,
				action,
				from: id,
				to: o.to,
				recipient: o.recipient,
				count,
				plan: o.plan,
				chance: v.chance,
				wins: v.wins,
				after: v.after,
				scores: scores(),
			});
		if (g.done || g.round !== r) {
			const s = scores(),
				next = leader(s);
			result.history.push(s);
			if (next >= 0) {
				if (prev >= 0 && prev !== next) result.changes++;
				prev = next;
			}
			if (r >= 7 && top >= 0 && size >= 3) {
				result.exposed++;
				if (attackers.size >= 2) result.coalitions++;
			}
			top = next;
			attackers.clear();
		}
	}
	result.winning = [...new Set(winners(g).map((i) => sides[i]))];
	const final = result.history
		.at(-1)
		.slice()
		.sort((a, b) => b - a);
	result.margin = final[0] - final[1];
	return result;
}
