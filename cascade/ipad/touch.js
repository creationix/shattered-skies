// Touch and physical controllers share all gameplay, including the handoff lock.
export function installTouch({ context, gesture, send, move, tap }) {
	const style = document.createElement("style");
	style.textContent = `
		html{overscroll-behavior:none}
		html,button,canvas{touch-action:manipulation;-webkit-touch-callout:none;-webkit-user-select:none}
		canvas{touch-action:none}
		footer{pointer-events:none}
		footer .box{pointer-events:auto}
		.stick{--ink:#ffda87;position:fixed;z-index:6;pointer-events:none;left:0;top:0;
			width:var(--diameter);height:var(--diameter);border-radius:50%;border:2px solid var(--ink);
			background:radial-gradient(circle,#0b1e3159 28%,#0b1e3185);box-shadow:0 2px 12px #0013225c,inset 0 0 0 1px #16273790}
		.stick.right{--ink:#94e9ff}
		.stick:before{content:"";position:absolute;inset:27%;border-radius:50%;border:1px solid var(--ink);opacity:.42}
		.stick i{position:absolute;inset:30%;border-radius:50%;background:var(--ink);opacity:.85;
			border:2px solid #fff6d9;box-shadow:0 3px 10px #04152499}
		#touch{position:fixed;inset:0;pointer-events:none;z-index:12;--side:clamp(44px,4.55vw,70px)}
		#touch section{position:absolute;bottom:max(3.5vh,env(safe-area-inset-bottom));display:grid;
			grid-template-columns:repeat(3,var(--side));grid-template-rows:repeat(3,var(--side));gap:2px}
		#touch section:first-child{left:1.8vw}
		#touch section:last-child{right:1.8vw}
		#touch button{pointer-events:auto;touch-action:none;font-weight:bold;background:#0a2036e6;
			color:#ffdf98;border:1px solid #fdd8948c;border-radius:50%;font-size:1.32rem;
			padding:0;box-shadow:0 2px 8px #0c1b3940;-webkit-tap-highlight-color:transparent}
		#touch button:first-child{grid-area:1/2}
		#touch button:nth-child(2){grid-area:2/1}
		#touch button:nth-child(3){grid-area:2/3}
		#touch button:nth-child(4){grid-area:3/2}
		#touch section:first-child button{border-radius:30%}
		#touch button[data-action=tour]{background:#ffda8b;color:#102637}
		#touch button[data-action=back]{color:#ff9b84}
		#touch button[data-action=seed]{color:#82d8ff}
		#touch button:active{transform:scale(.91);background:#336386}
		#modal:not([hidden])~#touch section{display:flex;bottom:max(2vh,env(safe-area-inset-bottom));gap:.65em}
		#modal:not([hidden])~#touch button{height:var(--side);width:var(--side)}
		#modal:not([hidden]){top:42vh;max-height:78vh;overflow:auto}
		#modal.manual{font-size:min(1.5vw,2.4vh)}
		#modal.players{font-size:min(1.4vw,2.2vh)}
		#keys button{padding-block:.5em}
		#flightHints{bottom:max(4vh,env(safe-area-inset-bottom))}
		body.flying #touch{display:none}
		body.flying #flightHints button{padding:.65em .8em}
	`;
	document.head.append(style);
	const pad = document.createElement("div");
	pad.id = "touch";
	for (const group of [
		[
			["up", "▲"],
			["left", "◀"],
			["right", "▶"],
			["down", "▼"],
		],
		[
			["map", "Y"],
			["seed", "X"],
			["back", "B"],
			["tour", "A"],
		],
	]) {
		const section = document.createElement("section");
		for (const [action, title] of group) {
			const b = document.createElement("button");
			b.textContent = title;
			b.dataset.action = action;
			// A second thumb on Y while aiming will not generate an iOS click.
			b.onpointerdown = (e) => {
				for (const f of fingers.values()) f.multi = true;
				lastTap = null;
				e.preventDefault();
				b.setPointerCapture(e.pointerId);
			};
			b.onpointerup = (e) => {
				if (
					b.hasPointerCapture(e.pointerId) &&
					document.elementFromPoint(e.clientX, e.clientY) === b
				)
					send(action);
			};
			b.onclick = (e) => {
				e.stopPropagation();
				if (!e.detail) send(action);
			};
			section.append(b);
		}
		pad.append(section);
	}
	document.body.append(pad);
	const canvas = document.querySelector("canvas");
	// The play surface owns pinch, but text and menu areas still scroll normally.
	for (const type of ["gesturestart", "gesturechange", "gestureend"])
		canvas.addEventListener(type, (e) => e.preventDefault(), {
			passive: false,
		});
	canvas.addEventListener(
		"touchmove",
		(e) => {
			if (e.touches.length > 1) e.preventDefault();
		},
		{ passive: false },
	);
	canvas.addEventListener("contextmenu", (e) => e.preventDefault());

	const fingers = new Map();
	const sticks = ["left", "right"].map((side) => {
		const ring = document.createElement("div");
		ring.className = "stick " + side;
		ring.hidden = true;
		ring.innerHTML = "<i></i>";
		document.body.append(ring);
		return ring;
	});
	let pinch = null,
		waiting = false,
		startContext = null,
		lastTap = null;
	const position = (e) => ({ x: e.clientX, y: e.clientY });
	function pair() {
		const [a, b] = fingers.values();
		return {
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2,
			span: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)),
		};
	}
	function axes() {
		const input = [0, 0, 0, 0];
		for (const f of fingers.values()) {
			const i = f.side * 2;
			input[i] = f.dx * 100;
			input[i + 1] = f.dy * 100;
		}
		move(input);
	}
	function clear() {
		if (fingers.size) move([]);
		fingers.clear();
		for (const ring of sticks) ring.hidden = true;
		pinch = startContext = lastTap = null;
		waiting = false;
	}
	function stick(f) {
		const ring = sticks[f.side];
		let x = f.x - f.ox,
			y = f.y - f.oy;
		const d = Math.hypot(x, y);
		f.travel = Math.max(f.travel, d);
		// Bring the center along on long drags so reversing is always easy.
		if (d > f.radius * 1.55) {
			const follow = 1 - (f.radius * 1.55) / d;
			f.ox += x * follow;
			f.oy += y * follow;
		}
		const scale = 1 / Math.max(f.radius, d);
		f.dx = x * scale;
		f.dy = y * scale;
		ring.hidden = false;
		ring.style.setProperty("--diameter", 2 * f.radius + "px");
		ring.style.transform = `translate3d(${f.ox - f.radius}px,${f.oy - f.radius}px,0)`;
		ring.firstChild.style.transform = `translate3d(${f.dx * f.radius}px,${f.dy * f.radius}px,0)`;
	}
	canvas.addEventListener("pointerdown", (e) => {
		if (e.pointerType === "mouse" || !context() || waiting || fingers.size >= 2)
			return;
		e.preventDefault();
		canvas.setPointerCapture(e.pointerId);
		if (!fingers.size) startContext = context();
		const { x, y } = position(e);
		const f = {
			x,
			y,
			ox: x,
			oy: y,
			side: Number(x >= innerWidth / 2),
			dx: 0,
			dy: 0,
			radius: Math.min(70, Math.max(44, innerHeight * 0.078)),
			start: e.timeStamp,
			travel: 0,
		};
		const first = fingers.values().next().value;
		fingers.set(e.pointerId, f);
		// Nearby fingers form one camera gesture, including across the center.
		// Widely spaced thumbs on opposite halves drive independent sticks.
		if (first) {
			first.multi = f.multi = true;
			lastTap = null;
			if (first.side === f.side || Math.abs(first.x - x) < innerWidth * 0.36) {
				pinch = pair();
				move([]);
				for (const ring of sticks) ring.hidden = true;
				return;
			}
		}
		stick(f);
	});
	canvas.addEventListener("pointermove", (e) => {
		const f = fingers.get(e.pointerId);
		if (!f || waiting) return;
		if (startContext !== context()) return clear();
		Object.assign(f, position(e));
		if (pinch) {
			const now = pair();
			gesture(pinch, now);
			pinch = now;
		} else {
			stick(f);
			axes();
		}
	});
	function release(e) {
		const f = fingers.get(e.pointerId);
		if (!f) return;
		fingers.delete(e.pointerId);
		if (
			e.type === "pointerup" &&
			!f.multi &&
			f.travel < 9 &&
			Math.hypot(e.clientX - f.ox, e.clientY - f.oy) < 9 &&
			e.timeStamp - f.start < 280 &&
			startContext === context()
		) {
			if (
				lastTap &&
				e.timeStamp - lastTap.t < 330 &&
				Math.hypot(lastTap.x - f.x, lastTap.y - f.y) < 32
			) {
				send("recenter");
				lastTap = null;
			} else {
				// Only a completed single tap can change the selected island.
				tap(f.ox, f.oy);
				lastTap = { x: f.ox, y: f.oy, t: e.timeStamp };
			}
		} else lastTap = null;
		sticks[f.side].hidden = true;
		// A remaining finger never becomes a new stick after a pinch.
		if (pinch || waiting) {
			waiting = fingers.size > 0;
			pinch = null;
		} else if (fingers.size) axes();
		else move([]);
	}
	for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
		canvas.addEventListener(name, release);
	window.addEventListener("blur", clear);
	window.addEventListener("resize", clear);
	document.addEventListener("visibilitychange", clear);
	return () => {
		if (!fingers.size) return;
		if (startContext !== context()) return clear();
		if (!pinch && !waiting) axes();
	};
}
