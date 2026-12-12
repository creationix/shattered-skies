import { claim, outlying, score } from "./territory.js";
import { profile } from "./profile.js";
import * as T from "./vendor/three.module.js";
import { V, Batch, random } from "./mesh.js";
import { water, time, waterLighting } from "./water.js";
import { terrain, building } from "./world.js";
import { sky, moods } from "./sky.js";
const $ = (s) => document.querySelector(s);
const test = location.search.includes("test");
const tv = new URLSearchParams(location.search).has("tv");
if (tv) {
	document.body.classList.add("tv");
	$("footer").textContent =
		"◀ ▶ Orbit　 ▲ Light　 ▼ Zoom　 OK Tour　 Hold OK Capture";
}
const renderer = new T.WebGLRenderer({ antialias: !tv });
const canvas = renderer.domElement;
document.body.append(canvas);
renderer.setPixelRatio(
	tv
		? Math.min(1920 / innerWidth, 1080 / innerHeight)
		: Math.min(devicePixelRatio, 1.6),
);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = tv ? T.BasicShadowMap : T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene(),
	camera = new T.OrthographicCamera(-20, 20, 12, -12, 0.1, 180);
const bg = sky(renderer, tv),
	sun = new T.DirectionalLight(),
	fill = new T.HemisphereLight(0xffffff, 0xc3a4ce, 2.04);
scene.add(sun, fill);
scene.add(bg);
sun.position.set(-12, 19, 9);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
	left: -26,
	right: 26,
	top: 22,
	bottom: -22,
	near: 0.1,
	far: 70,
});
sun.shadow.mapSize.setScalar(tv ? 1024 : 2048);
sun.shadow.normalBias = 0.028;
sun.shadow.bias = -0.00024;
let mood = 0,
	seed = 724,
	layer = 0,
	tool = 0,
	grid = false,
	world = [],
	bridges = [],
	history = [],
	first = null,
	hover = null;
let yaw, pitch, scale, focus;
function lighting() {
	const colors = moods[mood];
	bg.setMood(colors);
	waterLighting(mood === 2);
	sun.color.set(colors[4]);
	fill.color.set(colors[5]);
	sun.intensity = mood === 2 ? 2.15 : 2.52;
	fill.intensity = mood === 2 ? 1.62 : 2.16;
	$("#look").textContent = colors[0];
}
let tour = null,
	tourFrames = 0;
function stopTour() {
	if (!tour) return;
	tour = null;
	$("#tour").textContent = "Tour";
	document.body.classList.remove("clean");
}
function startTour() {
	if (tour) {
		stopTour();
		return;
	}
	home();
	choose(0);
	layer = 0;
	layers();
	document.body.classList.add("clean");
	$("#tour").textContent = "Stop";
	tourFrames = 0;
	tour = performance.now();
}
function fly(t) {
	const f = Math.max(0, (t - tour) / 18500);
	if (f >= 1) {
		if (tv)
			console.log(
				"Cascades full tour " +
					((tourFrames * 1000) / (t - tour)).toFixed(1) +
					" callbacks/s",
			);
		home();
		return;
	}
	tourFrames++;
	const u = Math.sin(Math.PI * f) ** 2;
	const v = (1 - Math.cos(Math.PI * f)) / 2;
	focus.set((-9 + 18 * v) * u, 1.15 + (4.2 - 11 * v) * u, 0);
	yaw = 0.19 + 0.55 * Math.sin(2 * Math.PI * f);
	pitch = 0.67 - 0.3 * u + 0.1 * Math.sin(Math.PI * 2 * f);
	scale = overviewScale() * (1 - u) + 0.46 * u;
	cameraUpdate();
}
function overviewScale() {
	return Math.max(1.5, 34 / Math.max((14.5 * innerWidth) / innerHeight, 21.5));
}
function home() {
	stopTour();
	yaw = 0.19;
	pitch = 0.67;
	scale = overviewScale();
	focus = V(0, 1.15, 0);
	cameraUpdate();
}
function cameraUpdate() {
	bg.orient(yaw, pitch, innerWidth / innerHeight);
	const size = Math.max(14.5, (21.5 * innerHeight) / innerWidth) * scale;
	camera.top = size;
	camera.bottom = -size;
	camera.left = (-size * innerWidth) / innerHeight;
	camera.right = -camera.left;
	camera.position
		.copy(focus)
		.addScaledVector(
			V(
				Math.sin(yaw) * Math.cos(pitch),
				Math.sin(pitch),
				Math.cos(yaw) * Math.cos(pitch),
			),
			65,
		);
	camera.lookAt(focus);
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
}
function resize() {
	renderer.setSize(innerWidth, innerHeight);
	cameraUpdate();
}
function release(obj) {
	obj.traverse((m) => {
		m.geometry?.dispose();
		if (m.isInstancedMesh) m.dispose();
	});
	obj.removeFromParent();
}
function path(a, b) {
	if (
		a.island === b.island ||
		a.island.Y !== b.island.Y ||
		(a.x !== b.x && a.z !== b.z)
	)
		return false;
	const len = Math.abs(a.x - b.x) + Math.abs(a.z - b.z);
	if (len > 11 || len < 2) return false;
	for (let i = 1; i < len; i++) {
		const x = a.x + ((b.x - a.x) * i) / len,
			z = a.z + ((b.z - a.z) * i) / len;
		if (
			world.some(
				(w) => w.Y === a.island.Y && w.maps.has(x - w.X + "," + (z - w.Z)),
			)
		)
			return false;
	}
	return true;
}
function bridge(batch, a, b) {
	const from = V(a.x, a.y + 0.19, a.z),
		to = V(b.x, b.y + 0.19, b.z);
	for (const t of [a, b])
		batch.box(V(t.x, t.y - 0.12, t.z), 0.77, 0.48, 0.77, 0x78604d);
	const len = Math.round(from.distanceTo(to));
	const at = (f, d, h) =>
		from
			.clone()
			.lerp(to, f)
			.add(
				V(
					a.z === b.z ? 0 : d,
					h + 0.24 * Math.sin(f * Math.PI),
					a.x === b.x ? 0 : d,
				),
			);
	for (let i = 0; i <= len * 5; i++) {
		const f = i / (len * 5);
		batch.beam(
			at(f, -0.39, 0),
			at(f, 0.39, 0),
			0.175,
			i % 3 === 0 ? 0xbc7948 : 0xcd955b,
		);
	}
	for (const side of [-0.34, 0.34])
		for (let i = 0; i <= len; i++) {
			const f = i / len;
			batch.beam(at(f, side, -0.17), at(f, side, 0.49), 0.09, 0x482e34);
			if (i)
				batch.beam(
					at((i - 1) / len, side, 0.4),
					at(f, side, 0.4),
					0.045,
					0xf1be72,
				);
		}
}
const smoke = new T.MeshBasicMaterial({
	color: 0xffebcf,
	transparent: true,
	opacity: 0.26,
	depthWrite: false,
});
const matrix = new T.Matrix4();
function exhaust(w, t) {
	if (!w.plume) return;
	w.chimneys.forEach(({ x, y, z }, j) => {
		for (let i = 0; i < 10; i++) {
			const f = (t * 0.46 + i * 0.1 + j * 0.3) % 1,
				r = 0.035 + 0.155 * Math.sin(Math.PI * f);
			matrix
				.makeScale(r, r * 0.85, r)
				.setPosition(
					x + (i % 2 ? 0.15 : -0.22) + f * f * 0.71,
					y + 1.58 + f * 1.32,
					z - 0.19 + 0.09 * Math.sin(i + t),
				);
			w.plume.setMatrixAt(j * 10 + i, matrix);
		}
	});
	w.plume.instanceMatrix.needsUpdate = true;
}
function rebuild(w) {
	if (w.decor) release(w.decor);
	const b = new Batch();
	for (const t of w.tiles) {
		if (t.site) building(b, t, t.site);
		else if (t.woods && !occupied(t)) {
			b.positions.push(...t.woods.positions);
			b.colors.push(...t.woods.colors);
		}
	}
	for (const { p, out } of w.fringe) {
		const blocked = bridges.some(
			([a, c]) =>
				a.island.Y === w.Y &&
				p.x >= Math.min(a.x, c.x) - 0.87 &&
				p.x <= Math.max(a.x, c.x) + 0.87 &&
				p.z >= Math.min(a.z, c.z) - 0.87 &&
				p.z <= Math.max(a.z, c.z) + 0.87,
		);
		if (!blocked) {
			b.positions.push(...out.positions);
			b.colors.push(...out.colors);
		}
	}
	for (const [a, c] of bridges) if (a.island === w) bridge(b, a, c);
	w.decor = b.mesh();
	w.group.add(w.decor);
	w.chimneys = w.tiles.filter((t) => t.site === "Factory");
	if (w.plume) release(w.plume);
	w.plume = null;
	if (w.chimneys.length) {
		w.plume = new T.InstancedMesh(
			new T.IcosahedronGeometry(1, 0),
			smoke,
			w.chimneys.length * 10,
		);
		w.plume.frustumCulled = false;
		w.group.add(w.plume);
	}
	renderer.shadowMap.needsUpdate = true;
}
function occupied(t) {
	return bridges.find((pair) => pair.includes(t));
}
const gridMat = new T.LineBasicMaterial({
	transparent: true,
	opacity: 0.62,
	color: 0xfff1b2,
});
function outline(tiles, mat) {
	const pts = [];
	for (const { x, y, z } of tiles) {
		const p = (a, b) => V(x + a, y + 0.095, z + b),
			d = 0.47;
		pts.push(
			p(-d, -d),
			p(d, -d),
			p(d, -d),
			p(d, d),
			p(d, d),
			p(-d, d),
			p(-d, d),
			p(-d, -d),
		);
	}
	return new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), mat);
}
function generate() {
	for (const w of world) release(w.group);
	bridges = [];
	history = [];
	layer = 0;
	first = null;
	hover = null;
	const r = random(seed * 173);
	// Keep the three river mouths registered. Shift the satellite chains on the tile lattice.
	const offset = random(seed * 471);
	const shift = () => (seed === 724 ? 0 : Math.floor(offset() * 5) - 2);
	const west = shift(),
		east = shift();
	const defs = [
		[0, -9, 5.7, 0, 5.5, 4.3, true],
		[1, 0, 0, 0, 6, 5, true],
		[2, 10, -5.8, 0, 6, 4.8, true],
		[
			3,
			-9 + west,
			0,
			9 + Math.max(0, shift()),
			5.1 + 0.35 * shift(),
			3.45,
			false,
		],
		[
			4,
			6 + east,
			0,
			-10 + Math.min(0, shift()),
			4.8 + 0.4 * shift(),
			3.2,
			false,
		],
		[5, 15 + east, 0, -9 + shift(), 2.5, 3.1 + 0.43 * shift(), false],
		[6, -17 + west, 0, 8 + shift(), 1.45, 1.8 + 0.3 * shift(), false],
	];
	defs.push(...outlying(seed));
	world = defs.map((d) => terrain(seed, d));
	for (const w of world) {
		w.group = new T.Group();
		scene.add(w.group);
		w.group.add(w.mesh);
		claim(w);
		w.grid = outline(w.tiles, gridMat);
		w.group.add(w.grid);
		if (w.river) water(w, world[w.id + 1]?.river ? world[w.id + 1] : null);
	}
	const tiles = world.flatMap((w) => w.tiles);
	for (const t of tiles) t.links = tiles.filter((b) => path(t, b));
	for (let id = 3; id < world.length; id++) {
		const pairs = world[id].tiles.flatMap((a) =>
			a.links.filter((b) => b.island.id < id).map((b) => [a, b]),
		);
		const score = ([a, b]) =>
			Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y);
		const best = pairs
			.filter(([a, b]) => !occupied(a) && !occupied(b))
			.sort((a, b) => score(a) - score(b))[0];
		if (best) bridges.push(best);
	}
	for (const w of world) {
		let choices = w.tiles.filter((t) => !occupied(t));
		const cx = w.X + r() * 2 - 1,
			cz = w.Z + (w.river ? -1.8 : 0);
		const score = (t) => Math.hypot(t.x - cx, t.z - cz);
		choices.sort((a, b) => score(a) - score(b));
		const sites =
			[
				["Keep", "Armory", "Farm", "Farm"],
				["Keep", "Farm", "Armory", "Farm", "Factory"],
				["Factory", "Factory", "Armory"],
				["Keep", "Farm", "Farm"],
				["Armory", "Factory"],
				["Farm"],
				[],
			][w.id] ??
			(w.owner === 4
				? []
				: w.id % 3 === 0
					? ["Keep", "Farm"]
					: w.id % 3 === 1
						? ["Factory", "Armory"]
						: ["Farm", "Farm"]);
		sites.forEach((s, i) => {
			if (choices[i]) choices[i].site = s;
		});
		rebuild(w);
	}
	score(world);
	$("#seed").textContent = "World " + seed;
	layers();
	choose(0);
}
function layers() {
	$("#layer").textContent = ["All heights", "Mid + low", "Low only"][layer];
	world.forEach((w) => (w.group.visible = w.Y <= [10, 0, -1][layer]));
	renderer.shadowMap.needsUpdate = true;
	first = null;
	highlight(null);
}
const cursor = new T.Mesh(
	new T.BoxGeometry(0.98, 0.055, 0.98),
	new T.MeshBasicMaterial({
		color: 0xffcb44,
		transparent: true,
		opacity: 0.52,
		depthTest: false,
	}),
);
cursor.renderOrder = 100;
scene.add(cursor);
const bright = new T.LineBasicMaterial({
	color: 0xffdf58,
	depthTest: false,
	transparent: true,
});
let mark;
function highlight(t) {
	hover = t;
	cursor.visible = !!t;
	if (t) cursor.position.set(t.x, t.y + 0.11, t.z);
	if (mark) release(mark);
	const options =
		tool === 5
			? (first
					? first.links
					: world
							.flatMap((w) => w.tiles)
							.filter((a) => a.links.some((b) => !b.site && !occupied(b)))
				).filter((a) => a.island.group.visible && !a.site && !occupied(a))
			: [];
	mark = outline([...options, first, t].filter(Boolean), bright);
	mark.renderOrder = 99;
	if (mark.geometry.attributes.position.count) scene.add(mark);
	$("#tip").textContent =
		tool === 7
			? "Select a plot to change island ownership"
			: tool === 5
				? first
					? "Select a highlighted landing"
					: "Choose a gold bridge landing"
				: t
					? t.site || (occupied(t) ? "Bridge" : "Open ground")
					: "";
}
const tools = [
	"Explore",
	"Keep",
	"Factory",
	"Armory",
	"Farm",
	"Bridge",
	"Clear",
	"Claim",
];
function choose(i) {
	tool = i;
	first = null;
	highlight(null);
	world.forEach((w) => (w.grid.visible = grid || i !== 0));
	document
		.querySelectorAll("nav button")
		.forEach((b, j) => b.classList.toggle("on", j === i));
}
tools.forEach((s, i) => {
	const b = document.createElement("button");
	b.innerHTML = "<i>" + i + "</i>" + s;
	b.onclick = () => choose(i);
	$("nav").append(b);
});
function capture(w) {
	const old = w.owner;
	function setOwner(owner) {
		claim(w, owner);
		rebuild(w);
		score(world);
		highlight(null);
	}
	history.push(() => setOwner(old));
	setOwner((old + 1) % 4);
}
function edit(t) {
	if (tool === 7 && t) {
		capture(t.island);
		return;
	}
	if (!t || !tool) return;
	const old = bridges.slice(),
		site = t.site,
		link = occupied(t);
	if (tool === 5) {
		if (link || site || !t.links.some((b) => !b.site && !occupied(b))) return;
		if (!first || !first.links.includes(t)) {
			first = first === t ? null : t;
			highlight(t);
			return;
		}
		bridges.push([first, t]);
		first = null;
	} else {
		if (link && tool !== 6) return;
		if (link) bridges.splice(bridges.indexOf(link), 1);
		t.site = tool === 6 ? "" : tools[tool];
	}
	const refresh = () => {
		world.forEach(rebuild);
		highlight(null);
	};
	history.push(() => {
		bridges = old;
		t.site = site;
		refresh();
	});
	refresh();
}
const ray = new T.Raycaster();
function pick(e) {
	ray.setFromCamera(
		new T.Vector2(
			(2 * e.clientX) / innerWidth - 1,
			1 - (2 * e.clientY) / innerHeight,
		),
		camera,
	);
	const islands = world.filter((w) => w.group.visible);
	const hit = ray.intersectObjects(
		islands.flatMap((w) => [w.mesh, w.decor]),
		false,
	)[0];
	if (!hit) return null;
	const w = islands.find(
		(w) => w.mesh === hit.object || w.decor === hit.object,
	);
	return (
		w.maps.get(
			Math.round(hit.point.x - w.X) + "," + Math.round(hit.point.z - w.Z),
		) || null
	);
}
let down;
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
	stopTour();
	canvas.setPointerCapture(e.pointerId);
	down = {
		x: e.clientX,
		y: e.clientY,
		pan: e.button !== 0 || e.shiftKey,
		yaw,
		pitch,
		focus: focus.clone(),
	};
};
canvas.onpointermove = (e) => {
	if (tour) return;
	if (!down) {
		const t = pick(e);
		if (hover !== t) highlight(t);
		return;
	}
	const dx = e.clientX - down.x,
		dy = e.clientY - down.y;
	if (Math.hypot(dx, dy) < 4 && !down.drag) return;
	down.drag = true;
	if (down.pan) {
		const f = (2 * camera.top) / innerHeight;
		focus
			.copy(down.focus)
			.addScaledVector(V(Math.cos(yaw), 0, -Math.sin(yaw)), -dx * f)
			.addScaledVector(
				V(Math.sin(yaw), 0, Math.cos(yaw)),
				(-dy * f) / Math.sin(pitch),
			);
	} else {
		yaw = down.yaw - dx * 0.006;
		pitch = T.MathUtils.clamp(down.pitch + dy * 0.005, 0.14, 1.55);
	}
	cameraUpdate();
};
canvas.onpointerup = (e) => {
	if (down && !down.pan && !down.drag) edit(pick(e));
	down = null;
};
canvas.onpointercancel = () => (down = null);
canvas.onwheel = (e) => {
	stopTour();
	const t = pick(e),
		before = scale;
	scale = T.MathUtils.clamp(scale * Math.exp(e.deltaY * 0.001), 0.14, 2);
	if (t && scale < before) focus.lerp(V(t.x, t.y, t.z), 1 - scale / before);
	cameraUpdate();
};
$("#tour").onclick = startTour;
$("#seed").onclick = () => {
	seed++;
	generate();
	home();
};
$("#look").onclick = () => {
	mood = (mood + 1) % 3;
	lighting();
};
$("#layer").onclick = () => {
	layer = (layer + 1) % 3;
	layers();
};
$("#reset").onclick = () => {
	home();
	layer = 0;
	layers();
};
window.onkeydown = (e) => {
	const k = e.key.toLowerCase();
	if (k === "f") {
		startTour();
		return;
	}
	if (tour) {
		stopTour();
		return;
	}
	if (/^[0-7]$/.test(k)) choose(+k);
	if (k === "escape") choose(0);
	if (k.startsWith("arrow")) {
		e.preventDefault();
		const tiles = world.filter((w) => w.group.visible).flatMap((w) => w.tiles);
		const project = (t) => V(t.x, t.y, t.z).project(camera);
		const dir = {
			arrowright: [1, 0],
			arrowleft: [-1, 0],
			arrowdown: [0, -1],
			arrowup: [0, 1],
		}[k];
		const pos = hover ? project(hover) : V();
		let best = null,
			min = Infinity;
		for (const t of tiles) {
			const d = project(t).sub(pos),
				x = d.x * innerWidth,
				y = d.y * innerHeight;
			const forward = x * dir[0] + y * dir[1];
			if (hover && forward < 0.01) continue;
			const score = hover
				? forward + Math.abs(x * dir[1] - y * dir[0]) * 2.7
				: Math.hypot(x, y);
			if (score < min) {
				min = score;
				best = t;
			}
		}
		if (best) {
			highlight(best);
			const v = project(best);
			if (Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.65) {
				focus = V(best.x, best.y, best.z);
				cameraUpdate();
			}
		}
	}
	if (k === "enter" && hover) {
		e.preventDefault();
		const t = hover;
		edit(t);
		highlight(t);
	}
	if (k === "z") {
		first = null;
		history.pop()?.();
		highlight(null);
	}
	if (k === "h") document.body.classList.toggle("clean");
	if (k === "t") {
		pitch = 1.47;
		yaw = 0;
		scale = 1.9;
		focus = V(0, 0, 1);
		cameraUpdate();
	}
	if (k === "g") {
		grid = !grid;
		choose(tool);
	}
	if (k === "n") $("#seed").click();
	if (k === " ") {
		e.preventDefault();
		$("#reset").click();
	}
};
home();
resize();
lighting();
generate();
window.onresize = resize;
let frames = 0,
	lastReport = 0;
if (tv) {
	let changed = false;
	window.tvAction = (key) => {
		if (key === "back") {
			if (!tour && !changed) return false;
			home();
			changed = false;
			return true;
		}
		if (key === "tour") {
			startTour();
			return true;
		}
		stopTour();
		changed = true;
		if (key === "left") yaw -= Math.PI / 6;
		if (key === "right") yaw += Math.PI / 6;
		if (key === "up") $("#look").click();
		if (key === "down")
			scale = scale > 1.2 ? 1 : scale > 0.8 ? 0.62 : overviewScale();
		if (key === "capture") capture(world[1]);
		if (key === "seed") $("#seed").click();
		cameraUpdate();
		return true;
	};
}
function draw(t) {
	if (tv) {
		frames++;
		if (t - lastReport > 4000) {
			console.log(
				"Cascades " +
					canvas.width +
					"x" +
					canvas.height +
					" " +
					((frames * 1000) / (t - lastReport)).toFixed(1) +
					" callbacks/s " +
					(tour ? "tour" : "map"),
			);
			frames = 0;
			lastReport = t;
		}
	}
	if (tour) fly(t);
	time.value = t * 0.001;
	for (const w of world) {
		w.animate?.(time.value);
		exhaust(w, time.value);
	}
	renderer.render(scene, camera);
}
if (test) {
	window.preview = {
		draw,
		screen: (t) => {
			const p = V(t.x, t.y + 0.08, t.z).project(camera);
			return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
		},
		view: (x, y, z, a, b, s) => {
			focus = V(x, y, z);
			yaw = a;
			pitch = b;
			scale = s;
			cameraUpdate();
			draw(2200);
		},
		world: () => world,
		links: () => bridges,
	};
	draw(2200);
} else if (new URLSearchParams(location.search).has("profile")) {
	profile({
		renderer,
		scene,
		camera,
		bg,
		world,
		draw,
		zoom: (value) => {
			scale = value;
			cameraUpdate();
		},
	});
} else renderer.setAnimationLoop(draw);
