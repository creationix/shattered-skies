import * as T from "./vendor/three.module.js";
import { Batch, V } from "./mesh.js";
import { building } from "./world.js";
import { colors } from "./territory.js";
import { used, plans, placements, key, cells, conflict } from "./plots.mjs";
export function survey(n, w, landings) {
	const plots = w.tiles.map((t) => [
		Math.round(t.x - n.x),
		Math.round(t.z - n.z),
	]);
	plots.sort(
		([x, z], [a, b]) =>
			Math.hypot(x, z + (w.river ? 2 : 0)) -
			Math.hypot(a, b + (w.river ? 2 : 0)),
	);
	n.lots = plots.map((c) => key(...c));
	n.built ??= [];
	// Keep existing settlements fixed on reload. Newly surveyed land may
	// extend their edges, but can never displace a player building.
	n.reserved = plots
		.filter(([x, z]) =>
			landings.some((p) => {
				const dx = Math.max(0, Math.abs(p.x - w.X - x) - 0.5);
				const dz = Math.max(0, Math.abs(p.z - w.Z - z) - 0.5);
				return Math.hypot(dx, dz) < 0.34;
			}),
		)
		.map((c) => key(...c));
	const open = new Set(n.lots);
	for (const k of used(n)) open.delete(k);
	// Prefer isolated cells and the edge of a cluster over cutting it in two.
	const neighbors = new Map();
	for (const [x, z] of plots) {
		const k = key(x, z);
		if (open.has(k))
			neighbors.set(
				k,
				[key(x - 1, z), key(x + 1, z), key(x, z - 1), key(x, z + 1)].filter(
					(a) => open.has(a),
				).length,
			);
	}
	const free = plots.filter((c) => open.has(key(...c)));
	function edgePlan(kind) {
		let best = null,
			score = Infinity;
		for (const p of placements(n, kind)) {
			const cut = cells(p).reduce(
				(sum, c) => sum + neighbors.get(key(...c)),
				0,
			);
			if (cut < score) {
				score = cut;
				best = p;
			}
		}
		return best;
	}
	if (!n.base && !n.outpost) {
		const kind =
			{ Mine: "Depot", Foundry: "Factory", Harbor: "Depot" }[n.kind] || n.kind;
		n.base =
			(open.size > plans[kind].tiles.length && edgePlan(kind)) ||
			(open.size > 2 && edgePlan("Depot")) ||
			null;
		if (!n.base)
			n.outpost = free
				.map((c) => key(...c))
				.sort((a, b) => neighbors.get(a) - neighbors.get(b))[0];
	}
	if (n.base) n.reserved.push(...cells(n.base).map((c) => key(...c)));
	if (n.outpost) n.reserved.push(n.outpost);
	// A pennant fits beside a plot at the front rim, without monopolizing it.
	// Pick the clearest rim point away from bridge and lift landings.
	let best = -Infinity;
	for (let i = -9; i <= 9; i++) {
		const x = i * 0.075 * w.rx;
		let z = w.rz * 1.45;
		while (z > 0 && w.frac(x, z) > 0.94) z -= 0.05;
		if (z <= 0 || Math.abs(z - w.stream(x)) < w.width(x) + 0.16) continue;
		const clearance = Math.min(
			1.2,
			...landings.map((p) => Math.hypot(p.x - w.X - x, p.z - w.Z - z)),
		);
		const score =
			clearance +
			Math.min(0.8, Math.hypot(x - Math.round(x), z - Math.round(z))) -
			Math.abs(i) * 0.025;
		if (score > best) {
			best = score;
			w.standard = { x: w.X + x, z: w.Z + z, y: w.h(x, z) };
		}
	}
}
// Assemble one continuous foundation from the perimeter of the occupied lots.
// Internal edges cancel, so an L or T has no seams or interior walls.
function perimeter(kind) {
	const edges = new Map();
	for (const [x, z] of plans[kind].tiles) {
		const corners = [
			[-0.5, -0.5],
			[0.5, -0.5],
			[0.5, 0.5],
			[-0.5, 0.5],
		].map(([u, v]) => [u + x, v + z]);
		corners.forEach((a, i) => {
			const b = corners[(i + 1) % 4];
			if (!edges.delete(b + "|" + a)) edges.set(a + "|" + b, [a, b]);
		});
	}
	const next = new Map([...edges.values()].map(([a, b]) => [String(a), b]));
	const path = [];
	let at = edges.values().next().value[0];
	for (let i = 0; i < edges.size; i++) {
		path.push(at);
		at = next.get(String(at));
	}
	return path.filter(([x, z], i) => {
		const a = path[(i + path.length - 1) % path.length],
			b = path[(i + 1) % path.length];
		return (x !== a[0] && z !== b[1]) || (z !== a[1] && x !== b[0]);
	});
}
const outlines = Object.fromEntries(
	Object.keys(plans).map((k) => [k, perimeter(k)]),
);
// A bronze casting bowl marks a scoring island, even on a one-tile base.
function crucible(b, center, tone) {
	const band = (h, top, bottom, height, color) =>
		b.cylinder(
			V(center.x, center.y + h, center.z),
			top,
			bottom,
			height,
			color,
			10,
		);
	band(0.25, 0.38, 0.47, 0.5, 0x394052);
	band(0.47, 0.46, 0.46, 0.15, tone);
	band(0.84, 0.5, 0.31, 0.65, 0xaf532c);
	band(1.14, 0.53, 0.53, 0.12, 0x392e35);
	band(1.22, 0.48, 0.51, 0.06, 0xffae38);
	band(1.26, 0.41, 0.41, 0.04, 0xff570e);
	band(1.29, 0.32, 0.36, 0.04, 0xffed84);
}
function complex(b, w, p, foundry = false) {
	const lots = cells(p).map((c) => w.maps.get(key(...c)));
	const y = Math.max(...lots.map((t) => t.y)) + 0.08,
		base = Math.min(...lots.map((t) => t.y)) - y - 0.43;
	const angle = (-p.turn * Math.PI) / 2,
		cs = Math.cos(angle),
		sn = Math.sin(angle);
	const pos = (x, h, z) =>
		V(lots[0].x + x * cs + z * sn, y + h, lots[0].z + z * cs - x * sn);
	const tone = colors[w.owner],
		slate = 0x344052,
		stone = 0xe4cc9c,
		iron = 0x273744,
		oak = 0x844837,
		gold = 0xffcc64;
	const box = (x, h, z, dx, dy, dz, c) =>
		b.box(pos(x, h, z), dx, dy, dz, c, angle);
	const drum = (x, h, z, r1, r2, height, c, sides = 8) =>
		b.cylinder(pos(x, h, z), r1, r2, height, c, sides, angle + Math.PI / sides);
	function shell(lo, hi, inset, c) {
		const outline = outlines[p.kind],
			n = outline.length;
		const corners = outline.map(([x, z], i) => {
			const a = outline[(i + n - 1) % n],
				d = outline[(i + 1) % n];
			return new T.Vector2(
				x - inset * Math.sign(d[1] - a[1]),
				z + inset * Math.sign(d[0] - a[0]),
			);
		});
		const roof = corners.map((v) => pos(v.x, hi, v.y)),
			floor = corners.map((v) => pos(v.x, lo, v.y));
		for (let i = 0; i < n; i++) {
			const j = (i + 1) % n;
			b.tri(floor[i], roof[i], floor[j], c);
			b.tri(roof[i], roof[j], floor[j], c);
		}
		for (const [i, j, k] of T.ShapeUtils.triangulateShape(corners, []))
			b.tri(roof[i], roof[k], roof[j], c);
	}
	function gable(x, z, h, length, width, rise, c, alongZ = false) {
		const v = (a, d, y) =>
			alongZ ? pos(x + d, h + y, z + a) : pos(x + a, h + y, z + d);
		const l = length / 2,
			r = width / 2;
		for (const s of [-1, 1]) {
			const a = v(-l, s * r, 0),
				d = v(l, s * r, 0),
				e = v(l, 0, rise),
				f = v(-l, 0, rise);
			b.tri(a, d, e, c);
			b.tri(e, f, a, c);
			b.tri(v(s * l, -r, 0), v(s * l, r, 0), v(s * l, 0, rise), stone);
		}
		b.beam(v(-l, 0, rise), v(l, 0, rise), 0.055, gold);
	}
	shell(base, -0.07, 0.035, 0x695951);
	shell(-0.07, 0, 0.018, 0xb69c78);
	if (foundry) {
		crucible(b, pos(0, 0, 0), tone);
		for (const [x, z] of plans[p.kind].tiles.slice(1)) {
			box(x, 0.13, z, 0.86, 0.26, 0.86, slate);
			for (const offset of [-0.21, 0.21])
				box(x + offset, 0.39, z, 0.33, 0.26, 0.72, 0xb96627);
			box(x, 0.63, z, 0.34, 0.23, 0.7, gold);
		}
	} else if (p.kind === "Factory") {
		shell(0, 0.64, 0.115, 0x9b4e36);
		shell(0.64, 0.71, 0.075, tone);
		for (let i = 0; i < 5; i++) {
			const z = -1.19 + i * 0.41;
			gable(0, z, 0.71, 0.88, 0.41, 0.17, slate);
			for (const x of [-0.39, 0.39]) box(x, 0.39, z, 0.034, 0.27, 0.23, iron);
		}
		box(0.5, 0.75, 1, 1.8, 0.12, 0.85, slate);
		for (const x of [0.78, 1.18]) {
			drum(x, 1.34, 1, 0.114, 0.165, 1.22, oak);
			drum(x, 1.73, 1, 0.142, 0.144, 0.13, stone);
			drum(x, 1.96, 1, 0.15, 0.15, 0.1, iron);
		}
		box(0.1, 0.34, 1.394, 0.5, 0.66, 0.035, iron);
	} else if (p.kind === "Keep") {
		shell(0, 0.78, 0.16, stone);
		shell(0.78, 0.89, 0.1, tone);
		for (const x of [-0.18, 1.18])
			for (const z of [-0.18, 1.18]) {
				drum(x, 0.65, z, 0.27, 0.29, 1.3, stone);
				drum(x, 1.31, z, 0.31, 0.31, 0.14, slate);
				drum(x, 1.64, z, 0.025, 0.36, 0.63, tone);
				drum(x, 1.98, z, 0.019, 0.035, 0.15, gold);
			}
		box(0.5, 1.25, 0.5, 0.92, 1.22, 0.94, 0xffe8b9);
		for (const i of [0.21, 0.5, 0.79]) {
			box(i, 1.52, 0.98, 0.105, 0.29, 0.025, iron);
			box(0.97, 1.52, i, 0.025, 0.29, 0.105, iron);
		}
		drum(0.5, 2.26, 0.5, 0.03, 0.78, 0.91, tone, 4);
		drum(0.5, 2.8, 0.5, 0.02, 0.04, 0.34, gold);
		box(0.5, 0.34, 1.36, 0.47, 0.68, 0.07, iron);
		box(0.5, 0.73, 1.39, 0.6, 0.09, 0.11, oak);
	} else if (p.kind === "Watchtower") {
		drum(0, 0.47, 0, 0.29, 0.4, 0.94, stone);
		drum(0, 0.94, 0, 0.43, 0.36, 0.17, oak);
		for (const x of [-0.22, 0.22])
			for (const z of [-0.22, 0.22]) box(x, 1.2, z, 0.07, 0.51, 0.07, iron);
		drum(0, 1.19, 0, 0.18, 0.17, 0.37, gold);
		drum(0, 1.63, 0, 0.04, 0.47, 0.48, tone);
		drum(0, 1.91, 0, 0.035, 0.055, 0.14, gold);
	} else if (p.kind === "Armory") {
		shell(0, 0.62, 0.12, 0x677689);
		shell(0.62, 0.71, 0.075, iron);
		gable(0, 0, 0.71, 2.89, 0.91, 0.42, tone);
		gable(0, 0.84, 0.71, 1.23, 0.85, 0.32, slate, true);
		for (const x of [-1.26, -0.95, -0.64, 0.64, 0.95, 1.26])
			box(x, 0.44, 0.39, 0.09, 0.26, 0.05, iron);
		box(0, 0.29, 1.39, 0.44, 0.58, 0.05, oak);
		for (const x of [-1.24, 1.24]) drum(x, 0.67, 0, 0.18, 0.2, 1.34, stone, 4);
	} else if (p.kind === "Farm") {
		for (let j = 0; j < 7; j++)
			box(
				j * 0.125 - 0.375,
				0.079,
				0.53,
				0.094,
				0.15,
				1.79,
				j % 2 ? 0xeaba42 : 0xaeb83b,
			);
		box(0.84, 0.32, 0, 0.98, 0.62, 0.69, stone);
		gable(0.84, 0, 0.63, 1.12, 0.84, 0.41, tone);
		box(0.79, 0.235, 0.355, 0.27, 0.47, 0.05, oak);
		for (const x of [-0.44, 0.44]) box(x, 0.16, 1, 0.04, 0.25, 0.93, oak);
	} else {
		shell(0, 0.42, 0.1, oak);
		gable(0.5, 0, 0.42, 1.92, 0.88, 0.38, tone);
		for (const x of [-0.18, 0.5, 1.18])
			box(x, 0.18, 0.41, 0.39, 0.36, 0.04, slate);
	}
}
export function develop(b, w, n, preview) {
	const taken = used(n);
	if (preview) {
		for (const c of cells(preview)) taken.add(key(...c));
		complex(b, w, preview);
	}
	if (n.base) complex(b, w, n.base, n.kind === "Foundry");
	if (n.outpost) {
		const tile = w.maps.get(n.outpost);
		if (n.kind === "Foundry") crucible(b, tile, colors[w.owner]);
		else building(b, tile, n.kind === "Keep" ? "Keep" : "Farm");
	}
	for (const p of n.built) complex(b, w, p);
	for (const [k, t] of w.maps)
		if (!taken.has(k) && t.woods) {
			b.positions.push(...t.woods.positions);
			b.colors.push(...t.woods.colors);
		}
}
const gridMat = new T.MeshBasicMaterial({
	vertexColors: true,
	transparent: true,
	opacity: 0.75,
	depthTest: false,
	depthWrite: false,
	side: T.DoubleSide,
});
export function overlay(w, n, p, preview) {
	const b = new Batch(),
		occupied = used(n),
		ok = !conflict(n, p);
	const shape = new Set(preview && !ok ? [] : cells(p).map((c) => key(...c)));
	function square(x, z, y, r, c) {
		const v = (a, d) => V(n.x + x + a, y, n.z + z + d);
		b.tri(v(-r, -r), v(r, -r), v(-r, r), c);
		b.tri(v(r, -r), v(r, r), v(-r, r), c);
	}
	const level = n.y + 0.58;
	const usable = new Set();
	for (const plan of placements(n, p.kind))
		for (const c of cells(plan)) usable.add(key(...c));
	for (const k of new Set([...usable, ...shape])) {
		const [x, z] = k.split(",").map(Number);
		if (shape.has(k)) {
			const free = usable.has(k);
			if (!ok) square(x, z, level, 0.465, free ? 0x46ffbe : 0xff4c59);
			if (!preview && p.x === x && p.z === z)
				square(x, z, level, 0.095, 0xffffff);
			if (ok) {
				for (const [dx, dz] of [
					[1, 0],
					[-1, 0],
					[0, 1],
					[0, -1],
				])
					if (!shape.has(key(x + dx, z + dz))) {
						const line = (s) =>
							V(
								n.x + x + dx * 0.51 + dz * s,
								level,
								n.z + z + dz * 0.51 + dx * s,
							);
						b.beam(line(-0.54), line(0.54), 0.077, 0x56ffbb);
					}
			}
		} else if (!occupied.has(k)) {
			const corners = [
				[-1, -1],
				[1, -1],
				[1, 1],
				[-1, 1],
			];
			const v = (i, r) =>
				V(n.x + x + corners[i][0] * r, level, n.z + z + corners[i][1] * r);
			for (let i = 0; i < 4; i++) {
				const j = (i + 1) % 4;
				b.tri(v(i, 0.49), v(i, 0.45), v(j, 0.49), 0xfff2b9);
				b.tri(v(j, 0.49), v(j, 0.45), v(i, 0.45), 0xfff2b9);
			}
		}
	}
	const grid = b.mesh(gridMat);
	grid.renderOrder = 40;
	grid.castShadow = grid.receiveShadow = false;
	w.group.add(grid);
	return grid;
}
