import { colors } from "./territory.js";
import { V, C, Batch, random } from "./mesh.js";
const { sin, cos, PI, max, min, abs, floor, hypot, atan2, exp } = Math;
const tau = 2 * PI,
	clamp = (x) => max(0, min(1, x));
const rock = [
		0x41404c, 0x62505a, 0x675853, 0x796354, 0x997568, 0x8b7463, 0x514855,
	],
	greens = [0x236447, 0x358553, 0x5f963b, 0x83a740, 0x12645b, 0x2e7459];
function patch(b, p, rng, s, variant) {
	const k = p.clone();
	k.y += 0.22 * s;
	b.cylinder(k, 0.036 * s, 0.058 * s, 0.53 * s, 0x5f3a21, 5);
	if (variant === 0) {
		for (let j = 0; j < 3; j++)
			b.cylinder(
				p.clone().add(V(0, (0.48 + j * 0.22) * s, 0)),
				0.011 * s,
				(0.32 - 0.055 * j) * s,
				0.62 * s,
				[0x12584c, 0x187059, 0x388654][j],
				6,
				j * 0.35,
			);
	} else {
		const shade =
			variant === 1
				? greens[floor(rng() * greens.length)]
				: variant === 2
					? 0xe98046
					: 0xed8696;
		for (let j = 0; j < 5; j++) {
			const q = p
				.clone()
				.add(
					V(
						s * (rng() - 0.5) * 0.46,
						s * (0.46 + rng() * 0.36),
						s * (rng() - 0.5) * 0.46,
					),
				);
			b.stone(
				q,
				s * (0.24 + rng() * 0.17),
				s * 0.32,
				s * 0.32,
				C(shade).multiplyScalar(0.68 + rng() * 0.65),
				rng() * 3,
			);
		}
	}
}
export function terrain(seed, def, campaign = false, lotsOnly = false) {
	const [id, X, Y, Z, rx, rz, river] = def,
		r = random(seed * 151 + id * 617),
		phase = r() * tau;
	const island = {
			id,
			X,
			Y,
			Z,
			rx,
			rz,
			river,
			tiles: [],
			maps: new Map(),
			fringe: [],
		},
		b = new Batch();
	const stream = (x) =>
		river
			? (0.69 * sin((0.72 + 0.15 * cos(phase)) * x + phase) +
					0.21 * cos(x * 1.34 + phase * 0.3)) *
					(1 - clamp((abs(x) / rx - 0.43) * 1.85)) +
				0.15 * sin(0.64 * x)
			: 99;
	const spring = campaign ? -0.49 * rx : ([-3.28, -2.77, -3.27][id] ?? 0);
	const start = spring - 1.28;
	const width = (x) =>
		!river || x < start
			? -5
			: (0.5 +
					0.14 * cos(x * 1.6 + phase) +
					0.12 * sin(0.5 * x) +
					0.7 * exp(-((x - spring) ** 2) / 1.1)) *
				Math.sqrt(clamp((x - start) * 1.25));
	island.start = start;
	const radius = (a) =>
		1 +
		((0.09 + 0.071 * sin(phase)) * cos(3 * a + phase) +
			0.124 * sin((4 + (id % 4)) * a + phase * 0.6) +
			0.065 * sin(9 * a - phase) +
			0.023 * cos(14 * a + phase)) *
			(river ? min(1, abs(sin(a)) * 4) : 1);
	const frac = (x, z) => hypot(x / rx, z / rz) / radius(atan2(z / rz, x / rx));
	const hills = (x, z) => {
		const m =
			sin(0.9 * x + 0.7 * z + phase) * 0.2 +
			sin(z * 1.6 - phase) * 0.16 +
			0.1 * sin(2 * x + z);
		return max(
			0,
			(m + 0.56) * clamp((-z / rz - 0.18) * 2.4) +
				0.13 * sin(x * 0.8 + z * 0.2) +
				0.07,
		);
	};
	const h = (x, z) => {
		const f = frac(x, z),
			dist = abs(z - stream(x)) - width(x);
		const bed = clamp((dist + 0.13) * 3.6);
		return (
			Y -
			0.18 +
			bed *
				(0.32 +
					hills(x, z) * clamp((1.08 - f) * 3) +
					0.025 * sin(6 * x + 2 * z)) -
			0.18 * clamp((f - 0.93) * 13)
		);
	};
	Object.assign(island, { stream, width, h, frac });
	for (let x = -Math.ceil(rx * 1.3); x <= rx * 1.3; x++)
		for (let z = -Math.ceil(rz * 1.3); z <= rz * 1.3; z++) {
			if (
				frac(x, z) > (campaign ? 0.9 : 0.83) ||
				abs(z - stream(x)) < width(x) + 0.66 ||
				hills(x, z) > (campaign ? 0.93 : 0.75)
			)
				continue;
			const corners = [
				[-0.46, -0.46],
				[0.46, -0.46],
				[0.46, 0.46],
				[-0.46, 0.46],
			];
			if (corners.some(([u, v]) => frac(x + u, z + v) > (campaign ? 1 : 0.98)))
				continue;
			const y = lotsOnly
				? 0
				: max(...corners.map(([u, v]) => h(x + u, z + v)), h(x, z));
			const tile = { x: X + x, z: Z + z, y, site: "", island };
			island.tiles.push(tile);
			island.maps.set(x + "," + z, tile);
		}
	if (lotsOnly) return island;
	// Triangulate a warped perimeter. Every edge is shared by its neighbors.
	const n = campaign ? (river ? 64 : 36) : id < 7 ? 84 : 48,
		layers = campaign ? (river ? 15 : 7) : id < 7 ? 19 : 10;
	let previous = [];
	for (let k = 0; k <= layers; k++) {
		const row = [];
		for (let j = 0; j < n; j++) {
			const a =
					((j + (k > 0 && k < layers ? (r() - 0.5) * 0.55 : 0)) * tau) / n,
				t = (k + (k > 0 && k < layers ? (r() - 0.5) * 0.65 : 0)) / layers;
			const x = cos(a) * radius(a) * rx * t,
				z = sin(a) * radius(a) * rz * t;
			row.push(V(X + x, h(x, z), Z + z));
		}
		if (k > 0)
			for (let i = 0; i < n; i++) {
				const j = (i + 1) % n;
				for (let face of [
					[previous[i], row[j], row[i]],
					[previous[i], previous[j], row[j]],
				]) {
					if (k === 1 && face[1] === previous[j]) continue;
					const x = row[i].x - X,
						z = row[i].z - Z;
					const lush =
						0.5 + 0.25 * cos(x * 0.8 + phase) + 0.25 * sin(z * 0.74 + x * 0.4);
					const c = C(
						[
							0xb2b95b, 0x91b848, 0xcdab48, 0x9cb963, 0xa8b84a, 0x87bc83,
							0xb7b247,
						][id % 7],
					).lerp(
						C(
							[
								0x66994e, 0x489451, 0x899440, 0x328355, 0x699343, 0x337858,
								0x8c9548,
							][id % 7],
						),
						lush,
					);
					if (k === layers || abs(z - stream(x)) < width(x) + 0.24)
						c.lerp(C(0xe1bc79), 0.7);
					if (hills(x, z) > 0.7) c.lerp(C(0x788466), 0.57);
					b.tri(...face, c.multiplyScalar(0.9 + 0.15 * r()));
				}
			}
		previous = row;
	}
	// Continuous faceted underside with locally fractured basalt, moss and roots.
	island.edge = previous;
	const depth = rx * (0.82 + 0.21 * cos(phase * 2));
	for (const [scale, d] of [
		[1.01, 0.065],
		[0.93, 0.22],
		[0.77, 0.5],
		[0.51, 0.72],
		[0.23, 0.91],
		[0.001, 1],
	]) {
		const row = [];
		for (let i = 0; i < n; i++) {
			const a = (i * tau) / n,
				s = radius(a) * scale * (1 + (r() - 0.5) * d * 0.32);
			row.push(
				V(
					X + cos(a) * rx * s + 1.25 * d * sin(phase),
					Y - depth * d * (0.91 + r() * 0.18),
					Z + sin(a) * rz * s - 0.68 * d * cos(phase),
				),
			);
		}
		for (let i = 0; i < n; i++) {
			const j = (i + 1) % n;
			const shade = () =>
				d < 0.08
					? C(r() > 0.45 ? 0x74883d : 0xa1a64c)
					: C(rock[floor(r() * rock.length)]).lerp(C(0x303452), d * 0.63);
			b.tri(previous[i], previous[j], row[i], shade());
			b.tri(row[i], previous[j], row[j], shade());
			if (
				(d === 0.22 || d === 0.5) &&
				r() < 0.63 &&
				(!river || abs(sin((i * tau) / n)) > 0.24)
			) {
				const p = row[i],
					w = 0.18 + r() * 0.47;
				b.stone(p, w, 0.34 + r() * 0.92, w * 0.86, shade(), r() * 3);
			}
			if (
				d < 0.08 &&
				r() < 0.54 &&
				(!river || abs(sin((i * tau) / n)) > 0.24)
			) {
				const p = row[i],
					w = 0.13 + r() * 0.25;
				b.stone(p, w, 0.12 + r() * 0.18, w, 0x56953d, r() * 2);
				for (let v = 0; v < 3; v++) {
					const q = p.clone().add(V(r() * 0.18, -r() * 0.18, r() * 0.15)),
						end = q.clone().add(V(0.06, -(0.35 + r() * 0.98), 0.05));
					b.beam(q, end, 0.032 + r() * 0.046, r() < 0.5 ? 0x458445 : 0x7ba23b);
				}
			}
		}
		previous = row;
	}
	for (let i = 0; i < 20; i++) {
		const a = r() * tau,
			w = 0.025 + r() * 0.14;
		b.stone(
			V(
				X + rx * cos(a) * (0.5 + r() * 0.45),
				Y - depth * (0.5 + r() * 0.61),
				Z + rz * sin(a) * (0.45 + 0.54 * r()),
			),
			w,
			w * (1 + r() * 1.9),
			w,
			0x52546a,
			a,
		);
	}
	// The same correlated field distributes groves, open grass and exposed stone.
	for (let i = 0; i < rx * rz * (campaign ? 17 : id < 7 ? 31 : 21); i++) {
		const x = rx * (r() - 0.5) * 2.46,
			z = rz * (r() - 0.5) * 2.46,
			f = frac(x, z);
		if (f > 0.98 || abs(z - stream(x)) < width(x) + 0.29) continue;
		const p = V(X + x, h(x, z), Z + z),
			tile = island.maps.get(Math.round(x) + "," + Math.round(z));
		// Keep vegetation beside a potential crossing separate until its endpoints are known.
		const fringe = !tile && f > 0.57 && id !== 0 && id !== 2;
		const dense =
			sin(x * 1.4 + phase) + cos(z * 1.6 - phase) + sin(0.8 * x - 1.24 * z);
		const out = tile ? (tile.woods ??= new Batch()) : fringe ? new Batch() : b;
		if (fringe) island.fringe.push({ p, out });
		if (!tile && z < -0.43 * rz && hills(x, z) > 0.48 && r() < 0.44) {
			const w = 0.24 + r() * 0.44,
				peak = (0.46 + r() * 1.44) * hills(x, z) * 1.65;
			out.stone(
				p,
				w,
				peak,
				w * 0.82,
				C(0x7d7773).multiplyScalar(0.76 + r() * 0.35),
				r() * 2,
			);
			if (peak > 2)
				out.stone(
					p.clone().add(V(0, peak * 0.65, 0)),
					w * 0.52,
					peak * 0.36,
					w * 0.48,
					0xe0e5df,
					r() * 3,
				);
		} else if ((dense > 0.7 && r() < 0.44) || (f > 0.76 && r() < 0.26)) {
			const s = (0.33 + r() * 0.92) * (z > 2 ? 0.72 : 1);
			patch(out, p, r, s, dense > 1.8 ? 0 : r() < 0.91 ? 1 : (id % 2) + 2);
		} else if (r() < 0.64) {
			const w = r() * 0.081 + 0.023;
			out.stone(
				p,
				w,
				w * (0.5 + r()),
				w,
				r() < 0.24 ? 0xf3c75d : 0x73a348,
				r() * 2,
			);
		}
	}
	if (id === 0 || (campaign && river && id % 3 === 0)) {
		// A broken spine of stone cups the headwater pool.
		for (let j = 0; j < 18; j++) {
			const x = start + 0.03 + r() * 1.94,
				z = stream(x) - width(x) - 0.18 - r() * 0.83;
			if (
				frac(x, z) > 0.95 ||
				island.maps.has(Math.round(x) + "," + Math.round(z))
			)
				continue;
			const high = 0.36 + r() * 1.45;
			b.stone(
				V(X + x, h(x, z), Z + z),
				0.34 + r() * 0.35,
				high,
				0.39,
				0x726559,
				r() * 3,
			);
		}
	}
	island.mesh = b.mesh();
	return island;
}
export function building(b, t, kind) {
	const { x, y, z, island } = t,
		color = colors[island.owner];
	const p = (a, h, d) => V(x + a, y + h, z + d);
	const box = (a, h, d, w, v, l, c, rot = 0) =>
		b.box(p(a, h, d), w, v, l, c, rot);
	const cream = 0xf5dfaf,
		ink = 0x283545,
		wood = 0x915538;
	box(0, -0.29, 0, 0.95, 0.66, 0.95, 0x817166);
	box(0, 0.055, 0, 0.94, 0.06, 0.94, 0xd1ae80);
	function windows(a, h, d, w, n) {
		for (let j = 0; j < n; j++) {
			const u = -w * 0.5 + (w * (j + 0.5)) / n;
			box(a + u, h, d + w / 2, 0.056, 0.13, 0.022, ink);
			box(a + w / 2, h, d + u, 0.022, 0.13, 0.056, ink);
		}
	}
	function roof(a, h, d, w) {
		box(a, h, d, w, 0.077, w, ink);
		b.cylinder(
			p(a, h + w * 0.45, d),
			0.015,
			w * 0.71,
			w * 0.94,
			color,
			4,
			Math.PI / 4,
		);
		b.cylinder(p(a, h + w * 0.94, d), 0.02, 0.032, 0.15, 0xffce52, 6);
	}
	if (kind === "Keep") {
		box(0, 0.65, 0, 0.56, 1.18, 0.56, cream);
		windows(0, 0.88, 0, 0.57, 3);
		roof(0, 1.24, 0, 0.68);
		for (const a of [-0.31, 0.31])
			for (const d of [-0.31, 0.31]) {
				box(a, 0.45, d, 0.245, 0.77, 0.245, cream);
				windows(a, 0.64, d, 0.25, 2);
				roof(a, 0.85, d, 0.32);
			}
		box(0, 0.27, 0.31, 0.22, 0.37, 0.22, wood);
		box(0, 0.36, 0.438, 0.27, 0.18, 0.08, color);
		b.cylinder(p(0, 2.07, 0), 0.012, 0.014, 0.52, wood);
		box(0.16, 2.22, 0, 0.32, 0.16, 0.038, color);
	} else if (kind === "Factory") {
		box(0, 0.32, 0, 0.78, 0.48, 0.78, 0x9e4e34);
		windows(0, 0.34, 0, 0.8, 5);
		for (const a of [-0.26, 0, 0.26])
			box(a, 0.62, 0, 0.27, 0.11, 0.8, ink, -0.07);
		for (const a of [-0.22, 0.15]) {
			b.cylinder(p(a, 0.99, -0.19), 0.071, 0.1, 1.04, wood);
			b.cylinder(p(a, 1.44, -0.19), 0.092, 0.092, 0.08, cream);
			b.cylinder(p(a, 1.53, -0.19), 0.085, 0.085, 0.09, ink);
		}
		box(0, 0.55, 0.4, 0.75, 0.088, 0.025, color);
	} else if (kind === "Armory") {
		box(0, 0.36, 0, 0.83, 0.56, 0.77, 0x667582);
		box(0, 0.62, 0, 0.87, 0.13, 0.81, color);
		box(0, 0.71, 0, 0.8, 0.07, 0.75, ink);
		for (const a of [-0.345, 0, 0.345])
			for (const d of [-0.32, 0.32]) box(a, 0.8, d, 0.15, 0.16, 0.15, cream);
		box(0, 0.27, 0.4, 0.31, 0.36, 0.06, ink);
		box(0, 0.72, 0, 0.34, 0.3, 0.35, cream);
		roof(0, 0.9, 0, 0.44);
	} else {
		for (let a = -0.4; a < 0.45; a += 0.13)
			box(a, 0.16, 0, 0.085, 0.14, 0.85, 0xe4ae32);
		box(-0.21, 0.27, -0.21, 0.37, 0.39, 0.38, cream);
		roof(-0.21, 0.46, -0.21, 0.44);
	}
}
