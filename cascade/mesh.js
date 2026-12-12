import * as T from "./vendor/three.module.js";
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
	C = (c) => new T.Color(c);
export function random(seed) {
	let n = seed | 0;
	return () => {
		n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
		return n / 4294967296;
	};
}
const up = V(0, 1, 0);
const unit = {
	box: new T.BoxGeometry(),
	rock: new T.IcosahedronGeometry(1, 0),
	ball: new T.IcosahedronGeometry(1, 1),
};
export const standardMaterial = new T.MeshStandardMaterial({
	vertexColors: true,
	roughness: 0.87,
	flatShading: true,
	side: T.DoubleSide,
});
// Batches are non-indexed. The normal attribute already holds one normal per face.
export const tvMaterial = new T.MeshLambertMaterial({
	vertexColors: true,
	side: T.DoubleSide,
});
const material = new URLSearchParams(globalThis.location?.search).has("tv")
	? tvMaterial
	: standardMaterial;
export class Batch {
	constructor() {
		this.positions = [];
		this.colors = [];
	}
	tri(a, b, c, color) {
		const k = C(color);
		this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
		for (let j = 0; j < 3; j++) this.colors.push(k.r, k.g, k.b);
	}
	shape(geo, p, x, y, z, color, rot = 0) {
		const k = C(color),
			att = geo.attributes.position,
			idx = geo.index,
			v = V(),
			q =
				typeof rot === "number"
					? new T.Quaternion().setFromAxisAngle(up, rot)
					: rot;
		for (let i = 0; i < (idx ? idx.count : att.count); i++) {
			v.fromBufferAttribute(att, idx ? idx.getX(i) : i);
			v.x *= x;
			v.y *= y;
			v.z *= z;
			v.applyQuaternion(q).add(p);
			this.positions.push(v.x, v.y, v.z);
			this.colors.push(k.r, k.g, k.b);
		}
	}
	box(p, x, y, z, c, a = 0) {
		this.shape(unit.box, p, x, y, z, c, a);
	}
	stone(p, x, y, z, c, a = 0) {
		this.shape(unit.rock, p, x, y, z, c, a);
	}
	blob(p, x, y, z, c) {
		this.shape(unit.ball, p, x, y, z, c);
	}
	cylinder(p, rt, rb, h, color, n = 8, a = 0) {
		const key = n + "_" + (rt / rb).toFixed(2);
		unit[key] ??= new T.CylinderGeometry(rt / rb, 1, 1, n);
		this.shape(unit[key], p, rb, h, rb, color, a);
	}
	beam(a, b, w, c) {
		const d = b.clone().sub(a);
		this.box(
			a.clone().lerp(b, 0.5),
			w,
			d.length(),
			w,
			c,
			new T.Quaternion().setFromUnitVectors(up, d.normalize()),
		);
	}
	mesh(mat = material) {
		const g = new T.BufferGeometry();
		g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
		g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
		g.computeVertexNormals();
		const m = new T.Mesh(g, mat);
		m.castShadow = m.receiveShadow = true;
		return m;
	}
}
