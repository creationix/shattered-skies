// The peoples a kingdom can be. Each starts with one craft already learned,
// has a power of its own and trains a troop nobody else can. A people is kept
// among the crafts its kingdom knows, so any island can answer for its owner.
import { spread } from "./crafts.mjs";
export const peoples = {
	falconers: {
		name: "Falconers",
		craft: "prospecting",
		power: "One free march a turn between your islands",
		troop: "falcons",
	},
	merchants: {
		name: "Merchants",
		craft: "prospecting",
		power: "Extra actions cost 2 less ore",
		troop: "sellswords",
	},
	shepherds: {
		name: "Shepherds",
		craft: "harvest",
		power: "Every Farm you build brings 4 troops",
		troop: "rangers",
	},
	corsairs: {
		name: "Corsairs",
		craft: "harvest",
		power: "+3 troops when you take a rival's island",
		troop: "boarders",
	},
	stonefolk: {
		name: "Stonefolk",
		craft: "ramparts",
		power: "+3 guard on your Capitals",
		troop: "shieldbearers",
	},
	tinkers: {
		name: "Tinkers",
		craft: "ramparts",
		power: "Your first building each turn costs 1 less ore",
		troop: "golems",
	},
};
export const people = (g, p) => g.crafts?.[p]?.find((id) => peoples[id]);
// Found each kingdom. Matches saved before peoples have none, and play on.
export function found(g, chosen) {
	g.crafts = chosen.map((id) => (id ? [peoples[id].craft, id] : []));
	g.gated = true;
	// A head start helps whoever moves first, so the other side of a duel gets
	// more ore to answer with.
	if (g.players === 2) g.ore[1]++;
	spread(g);
	return g;
}
// Everyone gets a different people until they run out.
export function deal(seed, players) {
	const all = Object.keys(peoples);
	let x = (seed * 2654435761) >>> 0;
	for (let i = all.length - 1; i > 0; i--) {
		x = (Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + i) >>> 0;
		const j = x % (i + 1);
		[all[i], all[j]] = [all[j], all[i]];
	}
	return Array.from({ length: players }, (_, p) => all[p % all.length]);
}
