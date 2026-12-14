// Dead zones are radial so diagonals keep the same sensitivity as the axes.
function stick(x, y, dead) {
	const length = Math.hypot(x, y);
	if (length <= dead) return [0, 0];
	const scale = Math.min(1, (length - dead) / (1 - dead)) / length;
	return [x * scale, y * scale];
}
export function controls([
	lx = 0,
	ly = 0,
	rx = 0,
	ry = 0,
	lt = 0,
	rt = 0,
	hx = 0,
	hy = 0,
]) {
	const [x, y] = stick(lx, ly, 0.22);
	const [u, v] = stick(rx, ry, 0.18);
	return {
		x,
		y,
		u,
		v,
		zoom: Math.max(0, rt - 0.06) - Math.max(0, lt - 0.06),
		hx: Math.sign(hx),
		hy: Math.sign(hy),
	};
}

// Pick a route in screen space. Keep the current target through small hand
// tremors. Movement and repairs follow the route under the stick. Breaking
// a bridge shares a destination with movement and must be chosen explicitly.
export function aimOrder(options, project, x, y, current) {
	let best = 0.42,
		result = -1;
	const breaking = options[current]?.type === "cut";
	const seen = new Set();
	for (let i = 0; i < options.length; i++) {
		const { to, type } = options[i];
		if ((type === "cut") !== breaking) continue;
		if (to == null || seen.has(to)) continue;
		seen.add(to);
		const [dx, dy] = project(to);
		const len = Math.hypot(dx, dy) * Math.hypot(x, y);
		if (!len) continue;
		const dot = (x * dx + y * dy) / len;
		const score = dot + (i === current ? 0.012 : 0);
		if (score > best) {
			result = i;
			best = score;
		}
	}
	return result;
}

// Menus and construction move in discrete steps with pressure-dependent repeat.
// Latch on transitions so aiming at an island cannot change the troop count.
export function stepper() {
	let held = "",
		next = 0,
		blocked = false;
	return {
		block() {
			blocked = !!held;
		},
		step(t, x, y, diagonal = false) {
			const strength = Math.hypot(x, y);
			if (strength < 0.17) {
				held = "";
				blocked = false;
				return;
			}
			if (blocked || strength < 0.34) return;
			const dx =
				Math.abs(x) >= Math.abs(y) * (diagonal ? 0.45 : 1) ? Math.sign(x) : 0;
			const dy =
				Math.abs(y) > Math.abs(x) * (diagonal ? 0.45 : 1) ? Math.sign(y) : 0;
			const direction = dx + "," + dy;
			if (held === direction && t < next) return;
			next = t + (held === direction ? 265 - 155 * Math.min(1, strength) : 355);
			held = direction;
			return [dx, dy];
		},
	};
}

// Rank only legal destinations in the requested half-plane. Prefer short
// hops near the heading and keep a deterministic cycle for overlapping banks.
export function spatial(items, from, xy, x, y) {
	if (!items.length) return;
	if (!items.includes(from)) return items[0];
	const [u, v] = xy(from);
	let best = Infinity,
		next = from;
	for (const item of items) {
		const [a, b] = xy(item),
			dx = a - u,
			dy = b - v;
		const along = dx * x + dy * y,
			across = Math.abs(dx * y - dy * x);
		if (along <= 0.01) continue;
		const cost = along + 1.45 * across + (across * across) / along;
		if (cost < best) {
			next = item;
			best = cost;
		}
	}
	return next;
}
