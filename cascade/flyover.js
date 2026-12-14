import { spanShape } from "./encantis/town.js";
// The tour has a private random stream. It never consumes a combat roll or
// writes to the saved match. A crossing can be filmed in either direction.
import { V, random } from "./mesh.js";

const step = 0.2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const point = (n) => V(n.x, n.y, n.z);
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// Record the actual roofs, trees, parapets, cliff tops and flags once. Use
// world coordinates because each island has its own local grid rotation.
export function skyline(land) {
	land.updateWorldMatrix(true, true);
	const bounds = [];
	land.traverseVisible((m) => {
		if (!m.isMesh || m.isInstancedMesh) return;
		const geo = m.geometry;
		if (!geo.boundingBox) geo.computeBoundingBox();
		bounds.push(geo.boundingBox.clone().applyMatrix4(m.matrixWorld));
	});
	const x0 = Math.floor(Math.min(...bounds.map((b) => b.min.x))) - 2;
	const z0 = Math.floor(Math.min(...bounds.map((b) => b.min.z))) - 2;
	const width = Math.ceil(
		(Math.max(...bounds.map((b) => b.max.x)) - x0 + 2) * 2,
	);
	const depth = Math.ceil(
		(Math.max(...bounds.map((b) => b.max.z)) - z0 + 2) * 2,
	);
	const heights = new Float32Array(width * depth).fill(-100);
	land.traverseVisible((m) => {
		if (!m.isMesh || m.isInstancedMesh) return;
		const p = m.geometry.attributes.position.array,
			a = m.matrixWorld.elements;
		for (let j = 0; j < p.length; j += 3) {
			const x = p[j],
				y = p[j + 1],
				z = p[j + 2];
			const col = Math.floor((x * a[0] + y * a[4] + z * a[8] + a[12] - x0) * 2);
			const row = Math.floor(
				(x * a[2] + y * a[6] + z * a[10] + a[14] - z0) * 2,
			);
			const i = col + width * row;
			heights[i] = Math.max(heights[i], x * a[1] + y * a[5] + z * a[9] + a[13]);
		}
	});
	return (x, z) => {
		const col = Math.floor((x - x0) * 2),
			row = Math.floor((z - z0) * 2);
		let top = -100;
		for (let j = Math.max(row - 2, 0); j <= Math.min(row + 2, depth - 1); j++)
			for (let i = Math.max(col - 2, 0); i <= Math.min(col + 2, width - 1); i++)
				top = Math.max(top, heights[i + j * width]);
		return top;
	};
}

function* journeys(g, rng) {
	const exits = g.nodes.map(() => []);
	for (const e of g.edges) {
		if (e.broken) continue;
		if (e.kind === "pass" && !e.updraft) continue;
		exits[e.a].push({ to: e.b, e });
		exits[e.b].push({ to: e.a, e });
	}
	const visits = new Map();
	const starts = g.nodes.filter((n) => exits[n.id].length);
	let at = starts[Math.floor(rng() * starts.length)].id,
		prev = -1;
	for (let turn = 0; ; turn++) {
		visits.set(at, turn);
		const a = g.nodes[at];
		let best,
			high = -1;
		for (const leg of exits[at]) {
			if (leg.to === prev && exits[at].length > 1) continue;
			const b = g.nodes[leg.to];
			const straight =
				prev < 0
					? 1
					: (1 + Math.cos(bearing(a, b) - bearing(g.nodes[prev], a))) / 2;
			const age = turn - (visits.get(leg.to) ?? -g.nodes.length);
			const weight = (0.28 + straight) * Math.min(1, age / 12) ** 2;
			const score = rng() ** (1 / weight);
			if (score > high) {
				best = leg;
				high = score;
			}
		}
		const { to, e } = best;
		yield { a, b: g.nodes[to], e, turn, reverse: prev === to };
		prev = at;
		at = to;
	}
}

// Sample each bridge on its real sagging deck. On a cataract swing to one
// side of the falling water, with room to look back into the gorge.
function waypoints(leg, world, endpoints, rng) {
	const { a, b, e } = leg;
	const top = a.y > b.y ? a : b,
		low = top === a ? b : a;
	const path = [];
	if (leg.reverse) {
		const v = point(b).sub(point(a));
		v.y = 0;
		v.normalize();
		const r = Math.min(a.rx, a.rz) * 0.63;
		for (const t of [0, 1, 2, 3, 4]) {
			const d = (Math.PI * t) / 4;
			path.push(
				point(a)
					.addScaledVector(v, -r * Math.sin(d))
					.add(V(v.z, 0, -v.x).multiplyScalar(r * Math.cos(d))),
			);
		}
	}
	if (e.kind === "bridge") {
		const [p, q] = endpoints(a, b);
		const deck = spanShape(p, q);
		for (let i = 0; i <= 8; i++) path.push(deck.point(i / 8));
	} else if (e.kind === "falls") {
		const river = world[top.id];
		const local = (x, h, z) =>
			point(top).add(V(x, h, z).applyAxisAngle(V(0, 1, 0), -top.angle));
		const x = top.rx,
			z = river.stream(x),
			side = rng() < 0.5 ? 1 : -1;
		const drop = low.y - top.y;
		const falls = [
			local(x * 0.55, 0.1, river.stream(x * 0.55)),
			local(x, 0.2, z),
			local(x + 1.45, 0, z + side * 1.65),
			local(x + 2.1, drop * 0.6, z + side * 1.9),
			local(x + 2.35, drop, z + side * 0.65),
		];
		path.push(...(top === a ? falls : falls.reverse()));
	} else {
		const pair = (
			e.a === a.id ? endpoints(a, b, 1.7) : endpoints(b, a, 1.7)
		).slice(0, 2);
		if (e.a !== a.id) pair.reverse();
		for (const v of pair) path.push(v.add(V(0, 0.35, 0)));
	}
	path.push(point(b));
	return path;
}

// The path is a stream, never a growing list of places already visited.
// Resample by distance, carrying the fractional step across island joins.
function* track(g, world, endpoints, rng) {
	let last,
		remaining = step;
	for (const leg of journeys(g, rng)) {
		if (!last) {
			last = point(leg.a);
			yield { p: last, leg };
		}
		for (const end of waypoints(leg, world, endpoints, rng)) {
			const d = end.clone().sub(last),
				len = d.length();
			d.normalize();
			while (remaining <= len) {
				yield { p: last.clone().addScaledVector(d, remaining), leg };
				remaining += step;
			}
			remaining -= len;
			last = end;
		}
	}
}

// A centered filter looks ahead as far as it looks behind, so we start a
// climb or turn before reaching the obstacle. Bounded memory even overnight.
function* windowed(source, radius, fn) {
	const first = source.next().value;
	const list = Array(radius + 1).fill(first);
	for (let i = 0; i < radius; i++) list.push(source.next().value);
	for (;;) {
		yield fn(list, list[radius]);
		list.shift();
		list.push(source.next().value);
	}
}
function weights(sigma) {
	const n = Math.ceil((sigma * 3) / step);
	const w = Array.from({ length: n * 2 + 1 }, (_, i) =>
		Math.exp(-0.5 * (((i - n) * step) / sigma) ** 2),
	);
	const sum = w.reduce((a, b) => a + b);
	return w.map((x) => x / sum);
}
function rail(raw, floor) {
	const xy = weights(1.12),
		vertical = weights(1.3),
		pan = weights(2.05);
	const ground = windowed(raw, xy.length >> 1, (list, { leg }) => {
		const p = V();
		for (let i = 0; i < list.length; i++) p.addScaledVector(list[i].p, xy[i]);
		const obstacle = floor(p.x, p.z);
		return { p, leg, eye: Math.max(p.y + 2.25, obstacle + 1.05) };
	});
	const rise = windowed(ground, 74, (list, mid) => {
		let h = mid.eye;
		for (let i = 0; i < list.length; i++)
			h = Math.max(h, list[i].eye - 0.73 * Math.abs(i - 74) * step);
		return { ...mid, h };
	});
	const position = windowed(rise, vertical.length >> 1, (list, mid) => {
		let height = 0;
		for (let i = 0; i < list.length; i++) height += list[i].h * vertical[i];
		return { ...mid, position: V(mid.p.x, height + 0.42, mid.p.z) };
	});
	let lastYaw;
	const gaze = windowed(position, 30, (list, mid) => {
		const near = list[24].p,
			far = list[48].p;
		const angle = bearing(near, far);
		lastYaw = lastYaw === undefined ? angle : lastYaw + delta(angle, lastYaw);
		const pitch = clamp(
			Math.atan2(mid.position.y - list[60].p.y - 0.85, 6),
			0.06,
			0.83,
		);
		return { p: mid.position, leg: mid.leg, yaw: lastYaw, pitch };
	});
	return windowed(gaze, pan.length >> 1, (list, mid) => {
		let yaw = 0,
			pitch = 0;
		for (let i = 0; i < list.length; i++) {
			yaw += list[i].yaw * pan[i];
			pitch += list[i].pitch * pan[i];
		}
		return { ...mid, yaw, pitch };
	});
}

export function flyover(g, world, endpoints, floor, seed) {
	const samples = rail(track(g, world, endpoints, random(seed)), floor);
	const next = () => samples.next().value;
	let prev = next(),
		a = next(),
		b = next(),
		post = next(),
		f = 0,
		speed = 1.52,
		last;
	const pose = { position: V() };
	function advance(distance) {
		f += distance / step;
		while (f >= 1) {
			prev = a;
			a = b;
			b = post;
			post = next();
			f--;
		}
		// Cubic interpolation keeps the velocity continuous at sample boundaries.
		const blend = (w, x, y, z) =>
			x +
			0.5 *
				f *
				(y - w + f * (2 * w - 5 * x + 4 * y - z + f * (3 * (x - y) + z - w)));
		for (const axis of ["x", "y", "z"])
			pose.position[axis] = blend(
				prev.p[axis],
				a.p[axis],
				b.p[axis],
				post.p[axis],
			);
		pose.yaw = blend(prev.yaw, a.yaw, b.yaw, post.yaw);
		pose.pitch = blend(prev.pitch, a.pitch, b.pitch, post.pitch);
		pose.leg = a.leg;
		return pose;
	}
	advance(1.8);
	return {
		advance,
		frame(t, rate) {
			const dt = last == null ? 0 : clamp((t - last) / 1000, 0, 0.08);
			last = t;
			speed += (rate * 1.52 - speed) * (1 - Math.exp(-dt * 2));
			// Ease off on hairpins. At normal speed a tight turn should be
			// a lingering look across the island, never a snap to the next road.
			const turn = ((post.yaw - prev.yaw) * 1.52) / (3 * step);
			return advance((dt * speed) / Math.hypot(1, turn / 0.56));
		},
	};
}
