// Look from the action toward the camera. At each island's altitude the
// sightline crosses a short horizontal segment, from the hanging cliffs to
// the treetops. Test it in the island's local frame against its oval rim.
export function frameAction(nodes, source, targets, bearing) {
	const pair = targets.length === 1;
	const obstacles = [];
	function watch(p, weight, crossing = false) {
		for (const n of nodes) {
			const dy = n.y - p.y;
			if (n === p || (crossing && (n === source || n === targets[0])) || dy < -3) continue;
			const x = n.x - p.x, z = n.z - p.z;
			if (x * x + z * z > 38 * 38) continue;
			const c = Math.cos(n.angle), s = Math.sin(n.angle);
			const rx = 1 / (n.rx + 1.2), rz = 1 / (n.rz + 1.2);
			obstacles.push({
				x: (x * c + z * s) * rx, z: (z * c - x * s) * rz,
				c, s, rx, rz, weight,
				base: Math.max(0, dy - n.rx * 0.8 - 1),
				top: Math.max(0, dy + 2.5),
			});
		}
	}
	watch(source, 2);
	for (const n of targets) watch(n, pair ? 2 : 0.6);
	if (pair) {
		const b = targets[0];
		watch({
			x: (b.x + source.x) / 2, y: (b.y + source.y) / 2,
			z: (b.z + source.z) / 2,
		}, 1, true);
	}
	let best = Infinity, pan = bearing, slant = 0.68;
	for (const pitch of [0.68, 0.88, 1.08, 1.28]) {
		const run = 1 / Math.tan(pitch);
		for (let i = -12; i < 12; i++) {
			const angle = bearing + i * Math.PI / 12;
			const x = Math.sin(angle), z = Math.cos(angle);
			// Keep the shot steady unless another angle improves visibility.
			let cost = 0.06 * Math.abs(i) + (pitch - 0.68) * 2.4;
			for (const n of targets) {
				const dx = n.x - source.x, dz = n.z - source.z;
				const ahead = (dx * x + dz * z) / Math.hypot(dx, dz);
				// Prefer a broadside crossing with the downhill end nearer us.
				const high = Math.sign(n.y - source.y);
				cost += (pair ? 2 : 0.25) * (ahead + 0.25 * high) ** 2;
			}
			if (cost >= best) continue;
			for (const o of obstacles) {
				const u = (x * o.c + z * o.s) * o.rx;
				const v = (z * o.c - x * o.s) * o.rz;
				const along = (o.x * u + o.z * v) / (u * u + v * v);
				const t = Math.max(o.base * run, Math.min(o.top * run, along));
				const d2 = (o.x - t * u) ** 2 + (o.z - t * v) ** 2;
				cost += o.weight * 12 * Math.max(0, 1.4 - d2) ** 2;
				if (cost >= best) break;
			}
			if (cost < best) {
				best = cost;
				pan = angle;
				slant = pitch;
			}
		}
	}
	return { pan, slant };
}
