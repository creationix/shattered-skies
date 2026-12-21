// Troops with a craft of their own. Nobody has to sort them: they march in the
// order below with ordinary troops ahead of those who stay, and ordinary
// troops fall before any of them. Attack and defense say how many each one
// counts as. Everyone else counts as one.
import { recruits, skilled } from "./crafts.mjs";
export const corps = {
	airships: {
		name: "Airships",
		craft: "skyships",
		count: 1,
		cost: 4,
		carry: 4,
		benefit: "Each flies 4 troops to any island two crossings away",
	},
	sappers: {
		name: "Sappers",
		craft: "blasting",
		count: 2,
		cost: 4,
		breach: 3,
		benefit: "Each breaks 3 armor or guard",
	},
	falcons: {
		name: "Falcons",
		craft: "falconers",
		count: 2,
		cost: 3,
		attack: 2,
		benefit: "Each attacks as two and flies home if beaten",
	},
	boarders: {
		name: "Boarders",
		craft: "corsairs",
		count: 3,
		cost: 3,
		loot: 2,
		benefit: "+2 ore when they help take an island",
	},
	windriders: {
		name: "Windriders",
		craft: "windriding",
		count: 3,
		cost: 4,
		attack: 2,
		benefit: "Each attacks as two",
	},
	golems: {
		name: "Golems",
		craft: "tinkers",
		count: 3,
		cost: 4,
		attack: 2,
		defense: 2,
		benefit: "Each fights as two",
	},
	champions: {
		name: "Champions",
		craft: "chivalry",
		count: 3,
		cost: 6,
		attack: 3,
		defense: 3,
		benefit: "Each fights as three",
	},
	sellswords: {
		name: "Sellswords",
		craft: "merchants",
		count: 3,
		cost: 2,
		free: true,
		benefit: "Once a turn, hiring takes no action",
	},
	rangers: {
		name: "Rangers",
		craft: "shepherds",
		count: 3,
		cost: 2,
		stays: true,
		benefit: "+1 troop a turn on their island",
	},
	archers: {
		name: "Archers",
		craft: "ramparts",
		count: 3,
		cost: 3,
		defense: 2,
		stays: true,
		benefit: "Each defends as two",
	},
	shieldbearers: {
		name: "Shieldbearers",
		craft: "stonefolk",
		count: 3,
		cost: 4,
		defense: 3,
		stays: true,
		benefit: "Each defends as three",
	},
};
const { min, max, floor, ceil } = Math;
const kinds = Object.entries(corps).map(([unit, { attack = 1, defense = 1, stays }]) => ({
	unit,
	attack,
	defense,
	stays,
}));
// What a recruit order brings: how many troops, at what price.
export const draft = (n, unit) =>
	unit ? corps[unit] : { name: "Troops", count: recruits(n), cost: 2 };
export const trains = (n) =>
	Object.keys(corps).filter((unit) => skilled(n, corps[unit].craft));
// The groups in a garrison, in marching order.
function ranks(n) {
	const first = [],
		last = [];
	let plain = n.units;
	for (const kind of kinds) {
		const count = n[kind.unit];
		if (!count) continue;
		plain -= count;
		(kind.stays ? last : first).push({ ...kind, count });
	}
	return [...first, { count: plain, attack: 1, defense: 1 }, ...last];
}
// One name for each troop, or nothing for ordinary ones, from the front of a
// march to the back. Given a role, from the first to fall to the last.
export const lineup = (n, role) =>
	(role ? toughest(n, role) : ranks(n)).flatMap((r) => Array(r.count).fill(r.unit ?? ""));
const toughest = (n, role) =>
	ranks(n).sort((a, b) => a[role] - b[role] || !!a.unit - !!b.unit);
// The strength of a whole garrison, marching out or standing its ground.
function strength(n, role) {
	let sum = n.units;
	for (const kind of kinds) if (n[kind.unit]) sum += n[kind.unit] * (kind[role] - 1);
	return sum;
}
export const strike = (n) => strength(n, "attack");
export const stand = (n) => strength(n, "defense");
// Who goes when an island sends this many.
export function squad(n, units) {
	const party = { units };
	for (const { unit, count } of ranks(n)) {
		const going = min(count, units);
		if (unit && going) party[unit] = going;
		units -= going;
	}
	return party;
}
export const power = (n, units) => strike(squad(n, units));
// The fewest troops that reach a strength, taken from one end of the line.
function fewest(line, role, want) {
	let sum = 0;
	for (const r of line) {
		if (want <= r.count * r[role]) return sum + ceil(want / r[role]);
		want -= r.count * r[role];
		sum += r.count;
	}
	return sum + max(0, want);
}
// The fewest troops that march with this strength, and the fewest that hold it.
export const enough = (n, want) => fewest(ranks(n), "attack", want);
export const holding = (n, want) => fewest(ranks(n).reverse(), "defense", want);
export function station(n, left) {
	n.units = left.units;
	for (const { unit } of kinds)
		if (left[unit] > 0) n[unit] = left[unit];
		else delete n[unit];
}
export function combine(a, b, sign = 1) {
	const sum = { units: a.units + sign * b.units };
	for (const { unit } of kinds) {
		const count = (a[unit] ?? 0) + sign * (b[unit] ?? 0);
		if (count) sum[unit] = count;
	}
	return sum;
}
// Who is left after taking this many blows, with the toughest falling last. It
// takes as many blows to fell one as it counts for.
export function survive(n, blows, role) {
	const left = combine(n, { units: 0 });
	for (const r of toughest(n, role)) {
		const felled = min(r.count, floor(blows / r[role]));
		blows -= felled * r[role];
		left.units -= felled;
		if (r.unit) left[r.unit] -= felled;
		// Too few blows left for this one, and the rest are as tough.
		if (felled < r.count) break;
	}
	for (const { unit } of kinds) if (!left[unit]) delete left[unit];
	return left;
}
// A storm took some. Those who stay hold on the longest.
export const settle = (n) => {
	const left = { units: n.units };
	let room = n.units;
	for (const { unit } of kinds.slice().reverse()) {
		left[unit] = min(n[unit] ?? 0, room);
		room -= left[unit];
	}
	station(n, left);
};
// How many troops this island's Airships can fly at once.
export const lift = (n) => (n.airships ?? 0) * corps.airships.carry;
// How much armor and guard a party knocks down.
export const breach = (party) => (party.sappers ?? 0) * corps.sappers.breach;
