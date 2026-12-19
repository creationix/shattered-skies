// Troops with a craft of their own. Windriders count twice in an attack and
// Archers count twice on defense. Nobody has to sort them: Windriders are the
// first to march and Archers the last, and ordinary troops fall before either.
import { recruits, skilled } from "./crafts.mjs";
export const corps = {
	windriders: {
		name: "Windriders",
		craft: "windriding",
		count: 3,
		cost: 4,
		benefit: "Each attacks as two",
	},
	archers: {
		name: "Archers",
		craft: "ramparts",
		count: 3,
		cost: 3,
		benefit: "Each defends as two",
	},
};
const { min, max, floor, ceil } = Math;
const riders = (n) => n.windriders ?? 0,
	archers = (n) => n.archers ?? 0;
// What a recruit order brings: how many troops, at what price.
export const draft = (n, unit) =>
	unit ? corps[unit] : { name: "Troops", count: recruits(n), cost: 2 };
export const trains = (n) =>
	Object.keys(corps).filter((unit) => skilled(n, corps[unit].craft));
// The strength of a whole garrison, marching out or standing its ground.
export const strike = (n) => n.units + riders(n);
export const stand = (n) => n.units + archers(n);
// Who goes when an island sends this many.
export function squad(n, units) {
	const archery = max(0, units - (n.units - archers(n)));
	return { units, windriders: min(riders(n), units - archery), archers: archery };
}
export const power = (n, units) => strike(squad(n, units));
// The fewest troops that march with this strength, and the fewest that hold it.
export const enough = (n, strength) =>
	strength <= 2 * riders(n) ? ceil(strength / 2) : strength - riders(n);
export const holding = (n, strength) =>
	strength <= 2 * archers(n) ? ceil(strength / 2) : strength - archers(n);
export function station(n, { units, windriders = 0, archers = 0 }) {
	n.units = units;
	for (const [unit, count] of Object.entries({ windriders, archers }))
		if (count) n[unit] = count;
		else delete n[unit];
}
export const combine = (a, b, sign = 1) => ({
	units: a.units + sign * b.units,
	windriders: riders(a) + sign * riders(b),
	archers: archers(a) + sign * archers(b),
});
// Who is left after taking this many blows. It takes two to fell a Windrider
// on the attack or an Archer on defense.
export function survive(n, blows, tough) {
	const other = tough === "archers" ? "windriders" : "archers";
	const left = { units: n.units, windriders: riders(n), archers: archers(n) };
	const lose = (count) => {
		left.units -= count;
		blows -= count;
	};
	lose(min(blows, n.units - riders(n) - archers(n)));
	const light = min(blows, left[other]);
	left[other] -= light;
	lose(light);
	const felled = min(left[tough], floor(blows / 2));
	left[tough] -= felled;
	left.units -= felled;
	return left;
}
// A storm took some. Archers and Windriders hold on the longest.
export function settle(n) {
	if (n.archers) n.archers = min(n.archers, n.units);
	if (n.windriders) n.windriders = min(n.windriders, n.units - archers(n));
	station(n, n);
}
