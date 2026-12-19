// Desktop controls operate on the world canvas, leaving the HUD and menus alone.
export function installMouse({ context, view, tap }) {
	const canvas = document.querySelector("canvas");
	let drag, pinch;
	const point = (x, y, span = 1) => ({ x, y, span });
	const zoomAt = (x, y, scale) => view.grab(point(x, y), point(x, y, scale));
	function end() {
		drag = pinch = null;
		canvas.style.cursor = "";
	}
	window.addEventListener("blur", end);
	canvas.addEventListener("lostpointercapture", end);
	canvas.addEventListener("pointercancel", end);
	canvas.addEventListener("contextmenu", (e) => {
		if (context()) e.preventDefault();
	});
	canvas.addEventListener("pointerdown", (e) => {
		const mode = context();
		if (!mode || e.pointerType !== "mouse" || drag || pinch) return;
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		const turn = e.button !== 0 || e.shiftKey;
		drag = {
			id: e.pointerId,
			mode,
			turn,
			click: !turn,
			last: point(e.clientX, e.clientY),
			moved: false,
		};
	});
	canvas.addEventListener("pointermove", (e) => {
		if (drag?.id !== e.pointerId) return;
		if (drag.mode !== context()) return end();
		const next = point(e.clientX, e.clientY);
		if (
			!drag.moved &&
			Math.hypot(next.x - drag.last.x, next.y - drag.last.y) < 5
		)
			return;
		drag.moved = true;
		canvas.style.cursor = "grabbing";
		view.drag(drag.last, next, drag.turn);
		drag.last = next;
	});
	canvas.addEventListener("pointerup", (e) => {
		if (drag?.id !== e.pointerId) return;
		const { mode, click, moved, last } = drag;
		end();
		if (
			click &&
			!moved &&
			mode === context() &&
			Math.hypot(last.x - e.clientX, last.y - e.clientY) < 5
		)
			tap(last.x, last.y);
	});
	canvas.addEventListener(
		"wheel",
		(e) => {
			const mode = context();
			if (!mode) return;
			e.preventDefault();
			if (pinch || drag) return;
			const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
			const dx = e.deltaX * unit,
				dy = e.deltaY * unit;
			if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) {
				view.drag(
					point(e.clientX, e.clientY),
					point(e.clientX - dx, e.clientY),
				);
			} else {
				// Chromium sends trackpad pinches as fine-grained Ctrl+wheel events.
				const delta = dy * (e.ctrlKey ? 0.01 : 0.002);
				zoomAt(
					e.clientX,
					e.clientY,
					Math.exp(-Math.max(-0.45, Math.min(0.45, delta))),
				);
			}
		},
		{ passive: false },
	);

	// WebKit reports the cumulative scale since the start of a trackpad pinch.
	canvas.addEventListener(
		"gesturestart",
		(e) => {
			const mode = context();
			if (!mode) return;
			e.preventDefault();
			pinch = {
				mode,
				x: e.clientX ?? innerWidth / 2,
				y: e.clientY ?? innerHeight / 2,
				scale: 1,
			};
		},
		{ passive: false },
	);
	canvas.addEventListener(
		"gesturechange",
		(e) => {
			if (!pinch) return;
			e.preventDefault();
			if (pinch.mode !== context()) return end();
			if (e.scale > 0) {
				zoomAt(pinch.x, pinch.y, e.scale / pinch.scale);
				pinch.scale = e.scale;
			}
		},
		{ passive: false },
	);
	canvas.addEventListener("gestureend", end);
}
