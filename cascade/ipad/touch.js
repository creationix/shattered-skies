// One finger moves the view. Two fingers move, spread and twist it at once.
// A tap picks whatever is under the finger. Buttons do everything else.
export function installTouch({ context, view, tap, place }) {
	const canvas = document.querySelector("canvas");
	const fingers = new Map();
	let start = null,
		waiting = false,
		pair = null;
	const point = (e) => ({ x: e.clientX, y: e.clientY });
	function measure() {
		const [a, b] = fingers.values();
		return {
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2,
			// Fingers close together would turn a tiny wobble into a big zoom.
			span: Math.max(70, Math.hypot(a.x - b.x, a.y - b.y)),
			angle: Math.atan2(b.y - a.y, b.x - a.x),
		};
	}
	function clear() {
		fingers.clear();
		start = pair = null;
		waiting = false;
	}
	canvas.addEventListener("pointerdown", (e) => {
		if (e.pointerType === "mouse" || !context() || waiting || fingers.size >= 2)
			return;
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		if (!fingers.size) start = { context: context(), t: e.timeStamp, ...point(e), tap: true };
		fingers.set(e.pointerId, point(e));
		if (fingers.size === 2) {
			start.tap = false;
			place?.(null);
			pair = measure();
		}
	});
	canvas.addEventListener("pointermove", (e) => {
		const f = fingers.get(e.pointerId);
		if (!f || waiting) return;
		if (start.context !== context()) return clear();
		const from = { ...f };
		Object.assign(f, point(e));
		if (pair) {
			const now = measure();
			// Fingers wander while they pan or twist. Zoom waits for a clear
			// pinch, then starts from there so the picture never jumps.
			now.rest = pair.rest ?? pair.span;
			now.zooming =
				pair.zooming ||
				Math.abs(now.span - now.rest) > Math.max(28, now.rest * 0.14);
			view.grab(pair, pair.zooming ? now : { ...now, span: pair.span });
			pair = now;
			return;
		}
		if (start.tap && Math.hypot(f.x - start.x, f.y - start.y) < 9) {
			Object.assign(f, from);
			return;
		}
		start.tap = false;
		if (start.context === "place") place(f.x - start.x, f.y - start.y);
		else view.grab({ ...from, span: 1 }, { ...f, span: 1 });
	});
	function release(e) {
		if (!fingers.delete(e.pointerId)) return;
		const picked =
			e.type === "pointerup" &&
			start.tap &&
			e.timeStamp - start.t < 400 &&
			start.context === context();
		place?.(null);
		// A finger left over from a pinch never starts to drag the view.
		waiting = !!pair && fingers.size > 0;
		if (!waiting) pair = null;
		if (picked) tap(start.x, start.y);
	}
	for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
		canvas.addEventListener(name, release);
	for (const name of ["blur", "resize"]) window.addEventListener(name, clear);
	document.addEventListener("visibilitychange", clear);
	return { clear };
}
