// The native wrappers already deliver their own controller events. Browsers
// expose snapshots, so sample them alongside the game's animation frame.
const commands = [
	[0, "tour"],
	[1, "back"],
	[2, "seed"],
	[3, "map"],
	[4, "lb"],
	[5, "rb"],
	[9, "menu"],
	[11, "recenter"],
];
export function browserPads(onConnection) {
	if (window.skiesNative || !navigator.getGamepads) return;
	const previous = new Map();
	let connected = false,
		moving = false,
		disabled = false;
	function reset() {
		previous.clear();
		if (moving) window.tvAxes([]);
		moving = false;
	}
	window.addEventListener("blur", reset);
	window.addEventListener("gamepaddisconnected", (e) =>
		previous.delete(e.gamepad.index),
	);
	return () => {
		if (disabled || document.hidden || !document.hasFocus()) return;
		let pads;
		try {
			pads = navigator.getGamepads();
		} catch {
			// An embedding page may disable the gamepad permission.
			disabled = true;
			reset();
			return;
		}
		let active,
			action,
			strongest = 0;
		for (const [i] of previous) if (!pads[i]?.connected) previous.delete(i);
		for (const pad of pads) {
			if (!pad?.connected || pad.mapping !== "standard") continue;
			const held = (i) => !!pad.buttons[i]?.pressed;
			const before = previous.get(pad.index);
			let mask = 0;
			for (const [index, key] of commands) {
				if (!held(index)) continue;
				const bit = 1 << index;
				mask |= bit;
				// Connecting, switching tabs or passing a held button must not
				// confirm anything. Require a release and a fresh press.
				if (before !== undefined && !(before & bit)) action ??= key;
			}
			previous.set(pad.index, mask);
			const axes = [
				...pad.axes.slice(0, 4),
				pad.buttons[6].value,
				pad.buttons[7].value,
				Number(held(15)) - Number(held(14)),
				Number(held(13)) - Number(held(12)),
			];
			const magnitude = Math.max(...axes.map(Math.abs));
			if (magnitude > 0.08 && magnitude > strongest) {
				active = axes;
				strongest = magnitude;
			}
		}
		const hasPad = previous.size > 0;
		if (connected !== hasPad) {
			connected = hasPad;
			onConnection(connected);
		}
		if (active || moving)
			window.tvAxes(active ? active.map((x) => Math.round(x * 100)) : []);
		moving = !!active;
		if (action) window.tvAction(action, true);
	};
}
