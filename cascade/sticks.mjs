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

// Menus and construction move in discrete steps with pressure-dependent repeat.
// Latch on transitions so a stick held through a press cannot also step.
export function stepper() {
	let held = "",
		next = 0,
		blocked = false;
	return {
		// A stick pushed in the same frame as the press counts as held too.
		block(x = 0, y = 0) {
			blocked = !!held || Math.hypot(x, y) >= 0.17;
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
