import * as T from "./vendor/three.module.js";
import { V, C, Batch, random } from "./mesh.js";

// Ownership is separate from geography. Unclaimed islands have no border.
export const colors = [0xff4757, 0x16e1ed, 0xffc328, 0xb77aff, 0xb1b5a6];
const initial = [0, 1, 2, 3, 1, 1, 3, 0, 3, 0, 0, 4, 1, 4, 2, 2, 2, 4, 3];
export function outlying(seed) {
	const r = random(seed * 873);
	const anchors = [
		[-20, -1, 4.3, 3.8],
		[-25, 9, 3.35, 2.7],
		[-24, -15, 3.2, 3.7],
		[-15, -17, 4.3, 3.1],
		[-5, -16, 2.7, 2.65],
		[5, -19, 3.2, 2.45],
		[15, -19, 3.4, 2.1],
		[24, -9, 3.65, 3.9],
		[24, 1, 4.5, 3.25],
		[23, 12, 3.4, 3.8],
		[0, 14, 3.6, 3.1],
		[-13, 17, 3.7, 2.65],
	];
	const drift = () => (seed === 724 ? 0 : Math.round(r() * 2 - 1));
	return anchors.map(([x, z, a, b], i) => [
		7 + i,
		x + drift(),
		0,
		z + drift(),
		a * (0.9 + 0.17 * r()),
		b * (0.88 + 0.2 * r()),
		false,
	]);
}
const material = new T.MeshBasicMaterial({
	side: T.DoubleSide,
	vertexColors: true,
});
export function claim(w, owner = initial[w.id], neutral = 4) {
	w.owner = owner;
	if (w.border) {
		w.border.geometry.dispose();
		w.border.removeFromParent();
		w.border = null;
	}
	if (owner === neutral) return;
	const b = new Batch(),
		tone = C(colors[owner]),
		edge = w.edge;
	// Fold a narrow band over the exact rim, leaving the river mouth open.
	const rows = edge.map((p) => {
		const d = V(p.x - w.X, 0, p.z - w.Z).normalize();
		const point = (r, h) =>
			p
				.clone()
				.addScaledVector(d, r)
				.add(V(0, h, 0));
		return [
			point(-0.21, 0.135),
			point(0.08, 0.09),
			point(0.09, -0.15),
			point(0.09, -0.25),
		];
	});
	for (let i = 0; i < edge.length; i++) {
		const p = edge[i],
			j = (i + 1) % edge.length;
		if (
			w.river &&
			p.x > w.X + w.rx * 0.8 &&
			Math.abs((p.z + edge[j].z) * 0.5 - w.Z - w.stream(w.rx)) <
				w.width(w.rx) + 0.17
		)
			continue;
		for (let k = 0; k < 3; k++) {
			const shade =
				k === 0
					? tone.clone().lerp(C(0xffffff), 0.09)
					: k === 1
						? tone
						: tone.clone().multiplyScalar(0.19);
			b.tri(rows[i][k], rows[j][k], rows[i][k + 1], shade);
			b.tri(rows[j][k], rows[j][k + 1], rows[i][k + 1], shade);
		}
	}
	// A standard on the near bank keeps small holdings legible at a distance.
	const site =
		w.standard ??
		w.tiles
			.filter((t) => t.z >= w.Z)
			.sort(
				(a, b) => Math.abs(a.x - w.X) - Math.abs(b.x - w.X) || b.z - a.z,
			)[0];
	if (site) {
		const x = site.x - (w.standard ? 0 : 0.48),
			y = site.y,
			z = site.z + (w.standard ? 0 : 0.43);
		b.cylinder(V(x, y + 0.99, z), 0.034, 0.052, 2.4, 0x382e3b, 6);
		b.stone(V(x, y + 2.23, z), 0.095, 0.13, 0.095, 0xffdf91);
		const point = (dx, dy) => V(x + dx, y + dy, z + 0.04 * Math.sin(4 * dx));
		const a = point(0, 2.14),
			c = point(0, 1.43),
			d = point(1.15, 1.34),
			e = point(0.88, 1.72),
			f = point(1.15, 2.05);
		b.tri(a, c, e, tone);
		b.tri(c, d, e, tone);
		b.tri(a, e, f, tone);
		for (let i = 0; i <= owner; i++)
			b.box(
				point(
					0.48 + ((i % 5) - Math.min(owner, 4) * 0.5) * 0.16,
					owner < 5 ? 1.75 : i < 5 ? 1.88 : 1.63,
				),
				0.075,
				owner < 5 ? 0.31 : 0.16,
				0.11,
				0x17233a,
			);
	}
	w.border = b.mesh(material);
	w.border.castShadow = w.border.receiveShadow = false;
	w.group.add(w.border);
}
export function score(world) {
	const el = document.querySelector("#owners");
	el.innerHTML = colors
		.slice(0, 4)
		.map(
			(c, i) =>
				'<span style="--team:#' +
				c.toString(16).padStart(6, "0") +
				'">P' +
				(i + 1) +
				" <b>" +
				world.filter((w) => w.owner === i).length +
				"</b></span>",
		)
		.join("");
}
