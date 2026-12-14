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
	// TV maps draw the leading range of each batch. Keep fine detail in a
	// contiguous tail so zooming never rebuilds geometry or adds draw calls.
	get close() {
		return material === tvMaterial ? (this.detail ??= new Batch()) : this;
	}
	append(other) {
		this.positions.push(...other.positions);
		this.colors.push(...other.colors);
		if (other.detail) this.close.append(other.detail);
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
	mesh(mat = material, surface) {
		const g = new T.BufferGeometry();
		for (const [name, key] of [
			["position", "positions"],
			["color", "colors"],
		]) {
			const base = this[key],
				tail = this.detail?.[key];
			const [main, detail] = surface?.[key] ?? [];
			const start = main?.length ?? 0;
			const end = start + base.length;
			const array = new Float32Array(
				end + (detail?.length ?? 0) + (tail?.length ?? 0),
			);
			if (main) array.set(main);
			array.set(base, start);
			if (detail) array.set(detail, end);
			if (tail) array.set(tail, end + (detail?.length ?? 0));
			g.setAttribute(name, new T.BufferAttribute(array, 3));
		}
		if (this.detail || (surface && mat === tvMaterial))
			g.userData.mapCount =
				(this.positions.length + (surface?.positions[0].length ?? 0)) / 3;
		g.computeVertexNormals();
		if (mat === tvMaterial) {
			// Keep positions precise for flight clearance. The GPU decodes these
			// normalized attributes directly, saving 15 bytes per vertex on each
			// side of the WebView upload for ordinary, non-HDR batches.
			const { normal, color } = g.attributes;
			const normals = new Int8Array(normal.array.length);
			const colors = new Uint16Array(color.array.length);
			let hdr = false;
			for (let i = 0; i < normals.length; i++) {
				normals[i] = Math.round(normal.array[i] * 127);
				const c = color.array[i];
				if (c < 0 || c > 1) hdr = true;
				colors[i] = Math.round(c * 65535);
			}
			g.setAttribute("normal", new T.BufferAttribute(normals, 3, true));
			if (!hdr) g.setAttribute("color", new T.BufferAttribute(colors, 3, true));
		}
		const m = new T.Mesh(g, mat);
		m.castShadow = m.receiveShadow = true;
		return m;
	}
}
