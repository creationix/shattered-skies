import * as T from "./vendor/three.module.js";
import { Batch, V } from "./mesh.js";
import { architecture } from "./encantis/town.js";
import { colors } from "./territory.js";
import { rewards } from "./levels.mjs";
import { hasEngine, enginePoints } from "./engine.mjs";
import {
	used,
	footprints,
	placements,
	key,
	cells,
	conflict,
} from "./plots.mjs";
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
	function edgePlan(kind, preserve) {
		let best = null,
			score = Infinity;
		for (const p of placements(n, kind)) {
			const cut = cells(p).reduce(
				(sum, c) => sum + neighbors.get(key(...c)),
				0,
			);
			if (cut < score) {
				if (preserve) {
					const after = {
						...n,
						reserved: [...n.reserved, ...cells(p).map((c) => key(...c))],
					};
					if (preserve.some((k) => placements(after, k).next().done)) continue;
				}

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
			(open.size > footprints[kind].tiles.length && edgePlan(kind)) ||
			(open.size > 2 && edgePlan("Depot")) ||
			null;
		if (kind === "Keep" && n.base?.kind === "Keep" && open.size >= 10) {
			// Prefer the six-tile palace only when the original settlement's
			// most useful opening blueprints still fit.
			const prior = {
				...n,
				reserved: [...n.reserved, ...cells(n.base).map((c) => key(...c))],
			};
			const keep = ["Armory", "Farm", "Factory", "Keep"].filter(
				(k) => !placements(prior, k).next().done,
			);
			n.base = edgePlan("Palace", keep) ?? n.base;
		}
		if (!n.base)
			n.outpost = free
				.map((c) => key(...c))
				.sort((a, b) => neighbors.get(a) - neighbors.get(b))[0];
	}
	if (n.base) n.reserved.push(...cells(n.base).map((c) => key(...c)));
	if (n.outpost) n.reserved.push(n.outpost);
	if (hasEngine(n)) {
		// The Engine keeps the open plot nearest the middle.
		const taken = used(n);
		w.engine = plots.map((c) => key(...c)).find((k) => !taken.has(k)) ?? plots[0].join();
		n.reserved.push(w.engine);
	}
	// A pennant fits beside a plot at the front rim, without monopolizing it.
	// Pick the clearest rim point away from bridge landings and wind routes.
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
	for (const [x, z] of footprints[kind].tiles) {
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
	Object.keys(footprints).map((k) => [k, perimeter(k)]),
);
function complex(b, w, p, model = p.kind) {
	const lots = cells(p).map((c) => w.maps.get(key(...c)));
	const y = Math.max(...lots.map((t) => t.y)) + 0.08,
		base = Math.min(...lots.map((t) => t.y)) - y - 0.43;
	const angle = (-p.turn * Math.PI) / 2,
		cs = Math.cos(angle),
		sn = Math.sin(angle);
	const pos = (x, h, z) =>
		V(lots[0].x + x * cs + z * sn, y + h, lots[0].z + z * cs - x * sn);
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
	shell(base, -0.07, 0.035, 0x695951);
	shell(-0.07, 0, 0.018, 0xb69c78);
	architecture(b, model, lots.length, pos(0, 0, 0), p.turn, colors[w.owner]);
}
// The Great Engine is a brass orrery on a stone tower. Its rings turn faster as
// it pays more.
const brass = 0xe2ab45;
function tower(b, w) {
	const { x, y, z } = w.maps.get(w.engine);
	const at = (h) => V(x, y + h, z);
	b.cylinder(at(0.1), 0.5, 0.56, 0.3, 0x8d8494, 8);
	b.cylinder(at(0.85), 0.2, 0.36, 1.3, 0xc9bda8, 8);
	b.cylinder(at(0.42), 0.36, 0.38, 0.12, colors[w.owner], 8);
	b.cylinder(at(1.54), 0.4, 0.2, 0.16, brass, 8);
	b.stone(at(2.45), 0.3, 0.44, 0.3, 0x86fff0);
}
export function rings(w) {
	const { x, y, z } = w.maps.get(w.engine);
	w.rings = [1, 0.74, 0.5].map((r, i) => {
		const b = new Batch();
		b.shape(new T.TorusGeometry(r, 0.07, 4, 20), V(), 1, 1, 1, i === 1 ? 0xffdc8c : brass);
		for (const s of [-r, r]) b.blob(V(s, 0, 0), 0.13, 0.13, 0.13, 0xffe08a);
		const ring = b.mesh();
		ring.castShadow = false;
		ring.position.set(x, y + 2.45, z);
		ring.rotation.set(0.5 + i, i * 1.3, 0);
		w.decor.add(ring);
		return ring;
	});
}
export function turnRings(w, n, ms) {
	if (!w.rings) return;
	const step = Math.min(ms, 100) * 0.0003 * enginePoints(n);
	for (const [i, ring] of w.rings.entries()) {
		ring.rotation.y += step * (i % 2 ? -1.3 : 1);
		ring.rotation.x += step * 0.3 * i;
	}
}
// Level rewards show on the ground that's still open. They give way to any
// building placed there later.
function adorn(b, w, n, id, open) {
	const { x, z } = w.standard ?? n;
	const near = ([, t]) => Math.hypot(t.x - x, t.z - z);
	const size = { market: 2, militia: 1, gardens: 4, citadel: 2 }[id];
	const spots = open.sort((a, c) => near(a) - near(c)).splice(0, size);
	const flag = colors[w.owner];
	for (const [i, [, t]] of spots.entries()) {
		const at = (x, y, z) => V(t.x + x, t.y + y, t.z + z);
		if (id === "market") {
			// Striped stalls with crates out front.
			for (const x of [-0.26, 0.26])
				for (const z of [-0.2, 0.2]) b.box(at(x, 0.2, z), 0.05, 0.42, 0.05, 0x6d4a33);
			for (let s = 0; s < 5; s++)
				b.box(at(-0.28 + s * 0.14, 0.44, 0), 0.14, 0.07, 0.6, s % 2 ? 0xfff2d6 : flag);
			b.close.box(at(0, 0.12, 0.12), 0.44, 0.2, 0.2, i ? 0xd08a4a : 0x9fd8ff);
		}
		if (id === "militia") {
			b.cylinder(at(0, 0.22, 0), 0.02, 0.38, 0.46, flag, 5);
			b.close.box(at(0.02, 0.5, 0), 0.03, 0.24, 0.03, 0x6d4a33);
		}
		if (id === "gardens") {
			b.box(at(0, 0.04, 0), 0.82, 0.08, 0.82, 0x4f8f4a);
			b.cylinder(at(0, 0.24, 0), 0.05, 0.07, 0.36, 0x6d4a33, 5);
			b.blob(at(0, 0.56, 0), 0.27, 0.25, 0.27, i % 2 ? 0xf6b3d0 : 0xffd8ea);
			for (const [x, z] of [[-0.28, -0.26], [0.29, -0.2], [-0.22, 0.29], [0.26, 0.27]])
				b.close.blob(at(x, 0.12, z), 0.08, 0.07, 0.08, x < 0 ? 0xffd86b : 0xf28ac0);
		}
		if (id === "citadel") {
			b.cylinder(at(0, 0.42, 0), 0.29, 0.34, 0.86, 0xb9ad99, 8);
			b.cylinder(at(0, 0.9, 0), 0.38, 0.34, 0.14, 0xd5c9b2, 8);
			b.cylinder(at(0, 1.14, 0), 0.02, 0.3, 0.36, flag, 8);
		}
	}
	return spots;
}
export function develop(b, w, n, preview) {
	const taken = used(n);
	if (preview) {
		for (const c of cells(preview)) taken.add(key(...c));
		complex(b, w, preview);
	}
	const landmark = n.kind === "Keep" ? "Capital" : n.kind;
	if (n.base) complex(b, w, n.base, landmark);
	if (n.outpost) {
		const tile = w.maps.get(n.outpost);
		b.box(V(tile.x, tile.y - 0.19, tile.z), 0.92, 0.54, 0.92, 0x695951);
		architecture(
			b,
			landmark,
			1,
			V(tile.x, tile.y + 0.08, tile.z),
			0,
			colors[w.owner],
		);
	}
	for (const p of n.built) complex(b, w, p);
	if (w.engine) {
		taken.add(w.engine);
		tower(b, w);
	}
	const open = [...w.maps].filter(([k]) => !taken.has(k));
	for (const id of Object.keys(rewards))
		if (n.rewards?.includes(id)) for (const [k] of adorn(b, w, n, id, open)) taken.add(k);
	for (const [k, t] of w.maps) if (!taken.has(k) && t.woods) b.append(t.woods);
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
