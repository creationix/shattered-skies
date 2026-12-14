import { field } from "./encantis/terrain.js";
import { colors } from "./territory.js";
import { V, C, Batch, random } from "./mesh.js";
const { sin, cos, PI, max, abs, floor } = Math;
const greens = [0x236447, 0x358553, 0x5f963b, 0x83a740, 0x12645b, 0x2e7459];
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
			(j < 2 ? b : b.close).stone(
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
	const [id, X, Y, Z, rx, rz, river] = def;
	const spring = campaign ? -0.49 * rx : ([-3.28, -2.77, -3.27][id] ?? 0);
	const start = spring - 1.28;
	const { stream, width, frac, hills, h, phase, generate } = field(
		seed,
		def,
		spring,
	);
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
		stream,
		width,
		h,
		frac,
		start,
	};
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
	const surface = generate(
		campaign ? (river ? 64 : 36) : id < 7 ? 84 : 48,
		campaign ? (river ? 15 : 7) : id < 7 ? 19 : 10,
	);
	island.edge = surface.edge;
	const r = random(surface.state),
		b = new Batch();
	// The same correlated field distributes groves, open grass and exposed stone.
	for (let i = 0; i < rx * rz * (campaign ? 17 : id < 7 ? 31 : 21); i++) {
		const x = rx * (r() - 0.5) * 2.46,
			z = rz * (r() - 0.5) * 2.46,
			f = frac(x, z);
		if (f > 0.98 || abs(z - stream(x)) < width(x) + 0.29) continue;
		const p = V(X + x, h(x, z), Z + z),
			tile = island.maps.get(Math.round(x) + "," + Math.round(z));
		// Keep vegetation beside a potential crossing separate until its endpoints are known.
		const fringe = !tile && f > 0.57 && (campaign || (id !== 0 && id !== 2));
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
			out.close.stone(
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
	island.mesh = b.mesh(undefined, surface);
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
