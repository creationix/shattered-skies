import { maxPlayers } from "./cultures.mjs";
import { skilled } from "./crafts.mjs";
import { has } from "./levels.mjs";
import { stand } from "./corps.mjs";
export const armoryDefense = 4;
export const watchtowerDefense = 2;
// The internal kind is stable across saves. The name is the player-facing label.
// Rotation pivots stay on a lot, so even a thin wing can turn at a cliff.
export const plans = {
	Farm: {
		name: "Farm",
		cost: 2,
		benefit: "+1 troop per turn",
		tiles: [
			[0, 0],
			[1, 0],
			[0, 1],
		],
	},
	Factory: {
		name: "Ore Rig",
		cost: 3,
		benefit: "+1 ore per turn",
		tiles: [
			[0, 0],
			[0, -1],
			[0, 1],
			[1, 1],
		],
	},
	Armory: {
		name: "Armory",
		cost: 2,
		benefit: "+" + armoryDefense + " defense",
		tiles: [
			[0, 0],
			[-1, 0],
			[1, 0],
			[0, 1],
		],
	},
	Keep: {
		name: "Keep",
		cost: 3,
		benefit: "+2 points",
		tiles: [
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		],
	},
	Watchtower: {
		name: "Watchtower",
		cost: 1,
		benefit: "+" + watchtowerDefense + " defense",
		tiles: [[0, 0]],
	},
	Clock: {
		name: "Grand Clock",
		cost: 7,
		benefit: "+1 action per turn",
		tiles: [
			[0, 0],
			[-1, 0],
			[1, 0],
			[0, -1],
			[-1, -1],
			[0, 1],
			[1, 1],
		],
	},
	Depot: {
		name: "Guildhall",
		cost: 1,
		benefit: "+1 point",
		tiles: [
			[0, 0],
			[1, 0],
		],
	},
};
// Capitals have a settlement-only footprint. They cannot be ordered as plans.
export const footprints = {
	...plans,
	Palace: {
		tiles: [
			[0, 0],
			[-1, 0],
			[1, 0],
			[-1, 1],
			[0, 1],
			[1, 1],
		],
	},
};
export const structures = Object.keys(plans);
export const total = (n, kind) =>
	(n.built || []).filter((p) => p.kind === kind).length;
export const holdsClock = (lands) => lands.some((n) => total(n, "Clock") > 0);
// A kingdom builds one Clock at most, but captured Clocks stack.
export const clocks = (lands) => lands.reduce((sum, n) => sum + total(n, "Clock"), 0);
// From v5 a held island keeps a standing guard that never marches.
export const guard = (n) =>
	n.owner < maxPlayers
		? (n.guard ?? 0) + Number(skilled(n, "ramparts")) + (n.kind === "Keep" && skilled(n, "stonefolk") ? 3 : 0) +
			2 * Number(skilled(n, "anchors"))
		: 0;
export const armorBonus = (n) =>
	total(n, "Armory") * armoryDefense +
	total(n, "Watchtower") * watchtowerDefense +
	(has(n, "citadel") ? 5 : 0) +
	guard(n);
export const strength = (n) => stand(n) + armorBonus(n);
export const key = (x, z) => x + "," + z;
export function cells({ x, z, kind, turn }) {
	return footprints[kind].tiles.map(([a, b]) => {
		for (let i = 0; i < turn; i++) [a, b] = [-b, a];
		return [x + a, z + b];
	});
}
export function used(n) {
	return new Set([
		...(n.reserved || []),
		...(n.built || []).flatMap((p) => cells(p).map((c) => key(...c))),
	]);
}
export function conflict(n, p) {
	if (
		!p ||
		!Object.hasOwn(plans, p.kind) ||
		!Number.isInteger(p.turn) ||
		p.turn < 0 ||
		p.turn > 3 ||
		!Number.isInteger(p.x) ||
		!Number.isInteger(p.z)
	)
		return "Choose a plan";
	const taken = used(n);
	for (const c of cells(p)) {
		const k = key(...c);
		if (!n.lots?.includes(k)) return "Outside building land";
		if (taken.has(k)) return "Site occupied";
	}
	return "";
}
export function fit(n, kind, foreground = false) {
	return placements(n, kind, foreground).next().value ?? null;
}
// One source of legal footprints for placement, starting towns and the overlay.
export function* placements(n, kind, foreground = false) {
	// Keep the preview in front of the original settlement when there's space.
	const candidates = foreground
		? [...n.lots].sort((a, b) => distance(a) - distance(b))
		: n.lots;
	function distance(k) {
		const [x, z] = k.split(",").map(Number);
		return Math.hypot(x - 1, z - 2);
	}
	const open = new Set(n.lots);
	for (const k of used(n)) open.delete(k);
	for (const k of candidates) {
		if (!open.has(k)) continue;
		const [x, z] = k.split(",").map(Number);
		for (let turn = 0; turn < (kind === "Watchtower" ? 1 : 4); turn++) {
			const p = { kind, x, z, turn };
			if (cells(p).every(([a, b]) => open.has(key(a, b)))) yield p;
		}
	}
}
