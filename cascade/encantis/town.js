import { instantiate } from "./module.js";
import binary from "./town.wasm.js";
import { C } from "../mesh.js";

// The real estate and the structure are independent. A small capital can
// stand on a two-square lot without inheriting the Guildhall's appearance.
const core = instantiate(binary);
const models = {
	Farm: 0,
	Factory: 1,
	Armory: 2,
	Keep: 3,
	Watchtower: 4,
	Depot: 5,
	Mine: 6,
	Foundry: 7,
	Harbor: 8,
	Capital: 9,
	Clock: 10,
};
const templates = new Map();
const palette = new Map();
function pigment(hex) {
	if (!palette.has(hex)) palette.set(hex, C(hex));
	return palette.get(hex);
}
function template(kind, lots) {
	const key = kind + lots;
	if (!templates.has(key)) {
		const count = core.build(models[kind], lots);
		const buf = core.memory.buffer;
		// Detach both arrays from scratch before another design overwrites them.
		const xyz = new Float32Array(buf, core.positions(), count * 9).slice();
		const paint = Array.from(new Uint32Array(buf, core.colors(), count), (c) =>
			c ? pigment(c) : null,
		);
		templates.set(key, { xyz, paint });
	}
	return templates.get(key);
}
export function architecture(batch, kind, lots, origin, turn, color) {
	const { xyz, paint } = template(kind, lots);
	const enamel = pigment(color);
	const cos = [1, 0, -1, 0][turn],
		sin = [0, 1, 0, -1][turn];
	let j = 0;
	for (const face of paint) {
		const c = face ?? enamel;
		for (let k = 0; k < 3; k++) {
			const x = xyz[j++],
				y = xyz[j++],
				z = xyz[j++];
			batch.positions.push(
				origin.x + cos * x - sin * z,
				origin.y + y,
				origin.z + sin * x + cos * z,
			);
			batch.colors.push(c.r, c.g, c.b);
		}
	}
}

// The editor, campaign, debris and flyover all sample the same deck.
export function spanShape(p, q) {
	const length = Math.hypot(q.x - p.x, q.z - p.z);
	const sag = Math.min(0.45, length * 0.049);
	const rise = q.y - p.y;
	return {
		length,
		sag,
		rise,
		boards: Math.max(1, Math.min(96, Math.ceil(length * 3))),
		bays: Math.max(1, Math.min(20, Math.ceil(length / 1.54))),
		point(t) {
			const a = p.clone().lerp(q, t);
			a.y = p.y + core.profile(rise, sag, t);
			return a;
		},
	};
}
export function span(batch, p, q, broken = false) {
	const { length, rise, sag, boards, bays } = spanShape(p, q);
	if (length < 0.1) return;
	const count = core.span(length, rise, sag, boards, bays, +!!broken);
	const buf = core.memory.buffer;
	const xyz = new Float32Array(buf, core.positions(), count * 9);
	const paints = new Uint32Array(buf, core.colors(), count);
	const dx = (q.x - p.x) / length,
		dz = (q.z - p.z) / length;
	let i = 0;
	for (const paint of paints) {
		const c = pigment(paint);
		for (let k = 0; k < 3; k++) {
			const x = xyz[i++],
				y = xyz[i++],
				z = xyz[i++];
			batch.positions.push(
				p.x + dx * x - dz * z,
				p.y + y,
				p.z + dz * x + dx * z,
			);
			batch.colors.push(c.r, c.g, c.b);
		}
	}
}
