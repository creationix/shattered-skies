import { eventScene, currentPath, updraft } from "./weather-fx.js";
import { cultures, identity } from "./cultures.mjs";
import { neutral } from "./routes.mjs";
import { conflict } from "./plots.mjs";
import { survey, develop, overlay } from "./town.js";
import * as T from "./vendor/three.module.js";
import { V, Batch } from "./mesh.js";
import { terrain } from "./world.js";
import { claim, colors } from "./territory.js";
import { water, time, waterLighting } from "./water.js";
import { sky, moods } from "./sky.js";
import { flyover, skyline } from "./flyover.js";
const atlasPitch = 1.42;
// The overhead camera looks down the X axis. Match label positions even
// during the flight to the map, before the camera reaches its final pose.
export function atlasPoint(n) {
	return [-n.z, n.x * Math.sin(atlasPitch) - (n.y + 1) * Math.cos(atlasPitch)];
}
export const ink = (i) => "#" + colors[i].toString(16).padStart(6, "0");
const point = (n) => V(n.x, n.y, n.z);
const local = (n, x, y, z) =>
	V(x, y, z)
		.applyAxisAngle(V(0, 1, 0), -n.angle)
		.add(point(n));
function dispose(o) {
	o.traverse((c) => {
		c.geometry?.dispose();
		if (c.isInstancedMesh) c.dispose();
	});
	o.removeFromParent();
}
export function endpoints(a, b, side = 0) {
	const d = point(b).sub(point(a));
	d.y = 0;
	d.normalize();
	const perp = V(-d.z, 0, d.x);
	const shore = (n, k) => {
		const angle = Math.atan2(d.z, d.x) - n.angle;
		const r = 1 / Math.hypot(Math.cos(angle) / n.rx, Math.sin(angle) / n.rz);
		return point(n)
			.addScaledVector(d, 0.72 * k * r)
			.addScaledVector(perp, Math.min(side, n.rz * 0.55))
			.add(V(0, 0.55, 0));
	};
	return [shore(a, 1), shore(b, -1), perp];
}
function islandTerrain(g, n, lotsOnly = false) {
	return terrain(
		g.seed,
		[n.id, n.x, n.y, n.z, n.rx, n.rz, n.river],
		true,
		lotsOnly,
	);
}
// Simulations need the same plot exclusions, without drawing any meshes.
export function surveyIsland(g, n, w = islandTerrain(g, n, true)) {
	const landings = [];
	for (const e of g.edges) {
		if (e.a !== n.id && e.b !== n.id) continue;
		const pair = endpoints(
			g.nodes[e.a],
			g.nodes[e.b],
			e.kind === "bridge" ? 0 : 1.7,
		);
		const spot = pair[e.a === n.id ? 0 : 1];
		landings.push(
			spot
				.sub(point(n))
				.applyAxisAngle(V(0, 1, 0), n.angle)
				.add(point(n)),
		);
	}
	survey(n, w, landings);
}
function bridge(batch, a, b) {
	const [p, q, normal] = endpoints(a, b);
	const len = p.distanceTo(q);
	function at(t, y, z) {
		return p
			.clone()
			.lerp(q, t)
			.addScaledVector(normal, z)
			.add(V(0, y - 0.32 * Math.sin(Math.PI * t), 0));
	}
	const steps = Math.ceil(len * 3);
	for (let j = 0; j <= steps; j++) {
		const t = j / steps;
		batch.beam(
			at(t, 0, -0.36),
			at(t, 0, 0.36),
			0.287,
			j % 3 ? 0xbd844a : 0x966340,
		);
	}
	const posts = Math.ceil(len / 1.3);
	for (const s of [-0.32, 0.32])
		for (let i = 0; i <= posts; i++) {
			const t = i / posts;
			batch.beam(at(t, -0.25, s), at(t, 0.51, s), 0.087, 0x57312b);
			if (i)
				batch.beam(
					at((i - 1) / posts, 0.41, s),
					at(t, 0.41, s),
					0.054,
					0xffc974,
				);
		}
}
function lift(batch, a, b) {
	const [p, q, normal] = endpoints(a, b, 1.7);
	for (const station of [p, q]) {
		for (const side of [-0.45, 0.45]) {
			const base = station.clone().addScaledVector(normal, side);
			batch.beam(
				base.clone().add(V(0, -1, 0)),
				base.clone().add(V(0, 2.2, 0)),
				0.19,
				0x4a3a39,
			);
		}
		batch.box(station.clone().add(V(0, 1.98, 0)), 1.3, 0.25, 1.35, 0xf4b94f);
		batch.box(station, 0.95, 0.28, 1.26, 0x545c68);
	}
	for (const side of [-0.35, 0.35]) {
		const delta = normal
			.clone()
			.multiplyScalar(side)
			.add(V(0, 1.87, 0));
		batch.beam(p.clone().add(delta), q.clone().add(delta), 0.092, 0x262032);
	}
	const mid = p.clone().lerp(q, 0.5);
	batch.box(mid.clone().add(V(0, 1.15, 0)), 0.94, 1.14, 0.99, 0xffad32);
	batch.box(mid.clone().add(V(0, 1.35, 0)), 0.98, 0.41, 1.03, 0x193849);
	batch.box(mid.clone().add(V(0, 1.8, 0)), 1.08, 0.13, 1.13, 0xffe5af);
}
function town(w, n, preview) {
	if (w.decor) dispose(w.decor);
	if (w.owner !== n.owner || w.count == null) claim(w, n.owner, neutral);
	const b = new Batch();
	develop(b, w, n, preview);
	w.count = n.built.length;
	for (const { out } of w.fringe) {
		b.positions.push(...out.positions);
		b.colors.push(...out.colors);
	}
	w.decor = b.mesh();
	w.group.add(w.decor);
}
export function landscape(tv) {
	const renderer = new T.WebGLRenderer({ antialias: !tv });
	document.body.prepend(renderer.domElement);
	const scene = new T.Scene(),
		camera = new T.OrthographicCamera(-30, 30, 18, -18, 0.1, 200);
	const drone = new T.PerspectiveCamera(54, 1, 0.08, 280);
	const mist = new T.FogExp2(0xffce93, 0.025);
	let flight = null;
	function fly(seed) {
		flight = flyover(g, world, endpoints, skyline(land), seed);
		scene.fog = mist;
	}
	function landCamera() {
		flight = null;
		scene.fog = null;
	}
	const bg = sky(renderer, tv),
		sun = new T.DirectionalLight(),
		fill = new T.HemisphereLight(0xffffff, 0xc3a4ce);
	scene.add(bg, sun, fill);
	sun.position.set(-30, 48, 22);
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, {
		left: -42,
		right: 42,
		top: 42,
		bottom: -42,
		near: 1,
		far: 120,
	});
	sun.shadow.mapSize.setScalar(tv ? 1024 : 2048);
	sun.shadow.bias = -0.00035;
	sun.shadow.normalBias = 0.036;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = tv ? T.BasicShadowMap : T.PCFSoftShadowMap;
	renderer.shadowMap.autoUpdate = false;
	function lighting(m) {
		const c = moods[m];
		mist.color.set(c[2]);
		bg.setMood(c);
		waterLighting(m === 2);
		sun.color.set(c[4]);
		sun.intensity = m === 2 ? 2.15 : 2.52;
		fill.color.set(c[5]);
		fill.intensity = m === 2 ? 1.62 : 2.16;
	}
	lighting(0);
	let land,
		world = [],
		g,
		marker,
		route,
		links,
		caravan = null;
	const gold = new T.MeshBasicMaterial({
		color: 0xffdd72,
		transparent: true,
		opacity: 0.97,
		depthTest: false,
	});
	const shade = new T.MeshBasicMaterial({
		color: 0x162339,
		transparent: true,
		opacity: 0.83,
		depthTest: false,
	});
	const trail = new T.InstancedMesh(
		new T.IcosahedronGeometry(0.16, 0),
		gold,
		12,
	);
	trail.frustumCulled = false;
	trail.renderOrder = 5;
	scene.add(trail);
	const matrix = new T.Matrix4();
	let effect = null,
		broken = null;
	function cast(choice) {
		const a = g.nodes[choice.id];
		if (choice.kind === "quake") {
			broken = g.edges.find(
				(e) => e.kind === "bridge" && (e.a === a.id || e.b === a.id),
			);
			if (broken) roads();
		}
		effect = eventScene(
			scene,
			choice.kind,
			a,
			world[a.id].group,
			broken ? endpoints(g.nodes[broken.a], g.nodes[broken.b]) : null,
		);
	}
	function roads() {
		if (links) dispose(links);
		const batches = [new Batch(), new Batch(), new Batch(), new Batch()];
		for (const e of g.edges) {
			const b = batches[e.lift ? 3 : g.nodes[e.a].tier];
			if (e.kind === "bridge" && e !== broken)
				bridge(b, g.nodes[e.a], g.nodes[e.b]);
			if (e.lift) lift(b, g.nodes[e.a], g.nodes[e.b]);
		}
		links = new T.Group();
		for (const batch of batches) {
			const m = batch.mesh();
			m.visible = batch.positions.length > 0;
			links.add(m);
		}
		for (const e of g.edges)
			if (e.updraft && !e.lift) {
				const [top, base] = endpoints(g.nodes[e.a], g.nodes[e.b], 1.7);
				links.add(updraft(base, top));
			}
		land.add(links);
		renderer.shadowMap.needsUpdate = true;
	}
	function load(state) {
		effect?.end();
		effect = broken = null;
		if (land) dispose(land);
		g = state;
		const extent = Math.max(
			42,
			...g.nodes.map((n) => Math.hypot(n.x, n.z) + Math.max(n.rx, n.rz) + 2),
		);
		Object.assign(sun.shadow.camera, {
			top: extent,
			right: extent,
			left: -extent,
			bottom: -extent,
			far: extent + 95,
		});
		sun.shadow.camera.updateProjectionMatrix();
		for (let i = 0; i < neutral; i++) colors[i] = cultures[identity(g, i)][2];
		colors[neutral] = 0xb1b5a6;
		land = new T.Group();
		scene.add(land);
		world = g.nodes.map((n) => {
			const w = islandTerrain(g, n);
			w.group = new T.Group();
			w.group.userData.island = n.id;
			land.add(w.group);
			w.group.rotation.y = -n.angle;
			w.group.position
				.copy(point(n))
				.sub(point(n).applyAxisAngle(V(0, 1, 0), -n.angle));
			w.group.add(w.mesh);
			surveyIsland(g, n, w);
			town(w, n);
			return w;
		});
		for (const n of g.nodes)
			if (n.river) {
				const next = world[n.id + 1];
				water(
					world[n.id],
					n.tier === 2
						? null
						: {
								X: n.x + n.rx + 0.73 + 0.49 * next.rx,
								Y: next.Y,
								Z: n.z,
								stream: next.stream,
							},
				);
			}
		links = null;
		lastBand = -2;
		roads();
	}
	function sync() {
		g.nodes.forEach((n) => {
			if (n.owner !== world[n.id].owner || n.built.length !== world[n.id].count)
				town(world[n.id], n);
		});
		roads();
	}
	const aim = V(),
		center = V();
	let distance = 14,
		goal = 14,
		angle = 1.09,
		slant = 0.7,
		pitch = 0.7,
		pan = 1.09,
		last = 0,
		overview = false;
	function travel(n, team) {
		if (!route) return;
		const mat = new T.MeshBasicMaterial({
			color: colors[team],
			depthTest: false,
			transparent: true,
		});
		const units = new T.Group();
		for (let i = 0; i < Math.min(n, 9); i++) {
			const chip = new T.Mesh(new T.OctahedronGeometry(0.36), mat);
			chip.renderOrder = 9;
			units.add(chip);
		}
		marker.add(units);
		caravan = { units, t: performance.now(), mat };
	}
	let grid, previewIsland;
	function plan(n, p, preview) {
		focus(n, null, null, false, false, true);
		slant = preview ? 0.8 : 1.15;
		pan = -n.angle + (preview ? 0.36 : 0);
		goal = Math.max(6.1, n.rz * 1.6, ((n.rx * innerHeight) / innerWidth) * 1.5);
		aim.copy(point(n));
		aim.z += Math.cos(pan) * goal * 0.08;
		aim.x += Math.sin(pan) * goal * 0.08;
		if (!conflict(n, p)) {
			previewIsland = n;
			town(world[n.id], n, p);
		} else if (previewIsland) {
			town(world[n.id], n);
			previewIsland = null;
		}
		grid = overlay(world[n.id], n, p, preview);
	}
	function focus(
		a,
		b,
		kind,
		wide = false,
		snap = false,
		planning = false,
		neighbors = null,
	) {
		if (grid) {
			dispose(grid);
			grid = null;
		}
		if (previewIsland && !planning) {
			if (g.nodes[previewIsland.id] === previewIsland)
				town(world[previewIsland.id], previewIsland);
			previewIsland = null;
		}
		overview = wide;
		aim.copy(wide ? V() : point(a));
		if (b && !wide && !neighbors) aim.lerp(point(b), 0.49);
		goal = wide
			? Math.max(44, ((g.players > 6 ? 62 : 52) * innerHeight) / innerWidth) *
				Math.sqrt(g.nodes.length / 33)
			: Math.max(13.6, (17 * innerHeight) / innerWidth);
		slant = wide ? atlasPitch : 0.68;
		pan = wide ? Math.PI / 2 : 0.81 - (a.river ? a.angle * 0.73 : 0);
		if (neighbors) {
			// Anchor the source while aiming so cycling routes never moves the board.
			for (const n of neighbors) {
				const d = point(n).sub(point(a)),
					r = Math.hypot(d.x, d.z);
				goal = Math.max(
					goal,
					Math.min(
						24,
						1.35 * (r * Math.sin(slant) + Math.abs(d.y) * Math.cos(slant) + 2),
					),
					((r + 2) * innerHeight) / innerWidth,
				);
			}
		} else if (!wide && b) {
			const span = point(b).sub(point(a));
			const height = Math.abs(
				span.y * Math.cos(slant) -
					(span.x * Math.sin(pan) + span.z * Math.cos(pan)) * Math.sin(slant),
			);
			goal = Math.max(goal, (height + 3.5) / 1.16);
		}
		aim.y -= goal * (wide ? 0.08 : 0.025);
		if (snap) {
			center.copy(aim);
			distance = goal;
			pitch = slant;
			angle = pan;
		}
		if (caravan) {
			caravan.mat.dispose();
			caravan = null;
		}
		if (marker) dispose(marker);
		marker = new T.Group();
		scene.add(marker);
		route = null;
		trail.visible = false;
		if (!b || wide || !kind) return;
		const from = point(a).add(V(0, 1.1, 0)),
			to = point(b).add(V(0, 1.1, 0));
		const dir = to.clone().sub(from).normalize();
		const p = from.clone().addScaledVector(dir, 1.25),
			q = to.clone().addScaledVector(dir, -1.55);
		let path;
		if (kind === "falls") {
			const lip = world[a.id],
				waterZ = lip.stream(a.rx);
			path = [
				p,
				local(a, a.rx - 0.6, 1, waterZ),
				local(a, a.rx + 0.65, 0.38, waterZ),
				local(a, a.rx + 0.89, b.y - a.y + 0.9, waterZ),
				q,
			];
		} else if (kind === "lift") {
			const [top, base] = endpoints(a.y > b.y ? a : b, a.y > b.y ? b : a, 1.7);
			path = [top.add(V(0, 2.55, 0)), base.add(V(0, 2.55, 0))];
			if (a.y < b.y) path.reverse();
		} else
			path = [
				p,
				p
					.clone()
					.lerp(q, 0.5)
					.add(V(0, 0.47, 0)),
				q,
			];
		if (kind === "updraft") {
			const [top, base] = endpoints(b, a, 1.7);
			route = currentPath(base, top);
		} else route = new T.CatmullRomCurve3(path);
		const curve = new T.Mesh(
			new T.TubeGeometry(route, 32, 0.1, 5, false),
			shade,
		);
		curve.renderOrder = 3;
		marker.add(curve);
		const arrow = new T.Mesh(new T.ConeGeometry(0.57, 1.22, 7), gold);
		arrow.position.copy(route.getPointAt(kind === "falls" ? 0.69 : 0.85));
		arrow.quaternion.setFromUnitVectors(
			V(0, 1, 0),
			route.getTangentAt(kind === "falls" ? 0.69 : 0.85),
		);
		arrow.renderOrder = 6;
		marker.add(arrow);
		trail.visible = true;
	}
	let lastBand = -1;
	function filter(band) {
		if (lastBand === band) return;
		lastBand = band;
		for (const w of world)
			w.group.visible = band < 0 || g.nodes[w.id].tier === band;
		links.children.forEach(
			(m, t) =>
				(m.visible =
					(band < 0 || band === t) && m.geometry.attributes.position.count > 0),
		);
		renderer.shadowMap.needsUpdate = true;
	}
	function resize() {
		drone.aspect = innerWidth / innerHeight;
		drone.updateProjectionMatrix();
		renderer.setPixelRatio(
			tv
				? Math.min(1920 / innerWidth, 1080 / innerHeight)
				: Math.min(devicePixelRatio, 1.6),
		);
		renderer.setSize(innerWidth, innerHeight);
	}
	resize();
	// Camera offsets survive route changes. The atlas and the grid keep their
	// axes fixed, so panning there never changes which way a tile step goes.
	const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
	let yaw = 0,
		tilt = 0,
		zoom = 1,
		shiftX = 0,
		shiftY = 0,
		context = "";
	function centerOnIsland() {
		shiftX = shiftY = 0;
	}
	function recenter() {
		centerOnIsland();
		yaw = tilt = 0;
		zoom = 1;
	}
	function cameraMode(name) {
		if (context !== name) {
			context = name;
			recenter();
		}
	}
	function limitZoom(value) {
		return context === "map"
			? clamp(value, 0.24, 1.15)
			: clamp(value, 0.38, 2.25);
	}
	function panLimit() {
		if (context === "map") return 40 * Math.sqrt(g.nodes.length / 33);
		return context === "board" ? goal : 6;
	}
	function gesture(from, to) {
		// Unproject the two midpoints onto the horizontal plane. The world
		// position that was between the fingers stays there as they spread.
		const next = limitZoom((zoom * from.span) / to.span);
		const scale = (2 * goal) / innerHeight;
		const dx =
			scale *
			((from.x - innerWidth / 2) * zoom - (to.x - innerWidth / 2) * next);
		const dy =
			(scale *
				((from.y - innerHeight / 2) * zoom - (to.y - innerHeight / 2) * next)) /
			Math.sin(slant + tilt);
		const limit = panLimit();
		// Offsets live in the island's original frame, even after orbiting.
		shiftX = clamp(
			shiftX + dx * Math.cos(yaw) + dy * Math.sin(yaw),
			-limit,
			limit,
		);
		shiftY = clamp(
			shiftY + (dy * Math.cos(yaw) - dx * Math.sin(yaw)) * Math.sin(slant),
			-limit,
			limit,
		);
		zoom = next;
	}
	function adjust(u, v, z, dt) {
		if (context === "board") {
			yaw += u * dt * 2.45;
			tilt = clamp(tilt - v * dt * 1.55, -0.37, 0.8);
		} else {
			const limit = panLimit();
			shiftX = clamp(shiftX + u * dt * distance * 1.45, -limit, limit);
			shiftY = clamp(shiftY + v * dt * distance * 1.45, -limit, limit);
		}
		zoom = limitZoom(zoom * Math.exp(-z * dt * 1.38));
	}
	// Project through the rendered camera, including any unfinished camera
	// movement. Test only visible land and its buildings, never sky or links.
	function islandAt(x, y) {
		const ray = new T.Raycaster();
		ray.setFromCamera(
			{ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight },
			camera,
		);
		const meshes = [];
		for (const w of world) {
			if (!w.group.visible) continue;
			meshes.push(w.mesh, w.decor);
			if (w.border) meshes.push(w.border);
		}
		const [front] = ray.intersectObjects(meshes, false);
		return front ? g.nodes[front.object.parent.userData.island] : null;
	}
	function direction(from, to) {
		const { x, y, z } = point(to).sub(point(from));
		return [
			x * Math.cos(angle) - z * Math.sin(angle),
			(x * Math.sin(angle) + z * Math.cos(angle)) * Math.sin(pitch) -
				y * Math.cos(pitch),
		];
	}
	function followMap(n) {
		if (!n || zoom >= 0.94) return;
		const [x, y] = atlasPoint(n);
		shiftX = x;
		shiftY = y + aim.y * Math.cos(atlasPitch);
	}
	// Keep the top island and its waterfall on the open side of the title.
	function showcase() {
		cameraMode("title");
		const island =
			g.nodes.find((n) => n.home && n.tier === 0 && n.river) ?? g.nodes[0];
		goal = distance = Math.max(9.7, (13.8 * innerHeight) / innerWidth);
		pitch = slant = 0.48;
		angle = pan = 0.76 - island.angle;
		aim.copy(point(island));
		aim.y -= goal * 0.36;
		aim.addScaledVector(
			V(Math.cos(pan), 0, -Math.sin(pan)),
			(-0.36 * goal * innerWidth) / innerHeight,
		);
		center.copy(aim);
	}
	const target = V();
	function render(t, labels, instant = false, indicator, rate = 1) {
		if (flight) {
			const shot = flight.frame(t, rate);
			drone.position.copy(shot.position);
			drone.rotation.set(-shot.pitch, shot.yaw + Math.PI, 0, "YXZ");
			drone.updateMatrixWorld();
			bg.follow(drone);
			time.value = t * 0.001;
			for (const w of world) w.animate?.(time.value);
			renderer.render(scene, drone);
			last = t;
			return shot.leg;
		}
		const k = instant ? 1 : 1 - Math.exp(-Math.min(80, t - last) * 0.012);
		last = t;
		target.copy(aim);
		target.x +=
			shiftX * Math.cos(pan) + (shiftY * Math.sin(pan)) / Math.sin(slant);
		target.z +=
			-shiftX * Math.sin(pan) + (shiftY * Math.cos(pan)) / Math.sin(slant);
		center.lerp(target, k);
		distance += (goal * zoom - distance) * k;
		const turn =
			pan +
			yaw +
			(context === "title" ? 0.115 * Math.sin(t * 0.00018) : 0) -
			angle;
		angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
		pitch += (slant + tilt - pitch) * k;
		camera.top = distance;
		camera.bottom = -distance;
		camera.right = (distance * innerWidth) / innerHeight;
		camera.left = -camera.right;
		camera.position
			.copy(center)
			.addScaledVector(
				V(
					Math.sin(angle) * Math.cos(pitch),
					Math.sin(pitch),
					Math.cos(angle) * Math.cos(pitch),
				),
				85,
			);
		camera.lookAt(center);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		bg.orient(angle, pitch, innerWidth / innerHeight);
		time.value = t * 0.001;
		if (effect && !effect.update(t)) {
			effect = null;
			if (broken) {
				broken = null;
				roads();
			}
		}
		for (const w of world) w.animate?.(time.value);
		if (caravan) {
			caravan.units.children.forEach((chip, i) => {
				const f = Math.min(1, Math.max(0, (t - caravan.t - i * 53) / 790));
				chip.position.copy(route.getPointAt(f));
				chip.rotation.y = t * 0.004;
			});
		}
		if (route) {
			const count = Math.max(
				3,
				Math.min(12, Math.ceil(route.getLength() / 1.05)),
			);
			trail.count = count;
			for (let i = 0; i < count; i++) {
				const f = (i + ((t * 0.0018) % 1)) / count;
				trail.setMatrixAt(
					i,
					matrix.makeTranslation(...route.getPointAt(f).toArray()),
				);
			}
			trail.instanceMatrix.needsUpdate = true;
		}
		for (const el of labels) {
			const n = g.nodes[+el.dataset.id],
				pos = point(n)
					.add(V(0, overview ? 1 : 2.75, 0))
					.project(camera);
			const x = Math.round((1 + pos.x) * 0.5 * innerWidth),
				y = Math.round((1 - pos.y) * 0.5 * innerHeight);
			const transform =
				"translate(" + x + "px," + y + "px) translate(-50%,-50%)";
			if (indicator && !indicator.hidden && el.classList.contains("source")) {
				indicator.style.left = x + "px";
				indicator.style.top = y + "px";
			}
			if (el.dataset.last !== transform) {
				el.style.transform = transform;
				el.dataset.last = transform;
			}
		}
		renderer.render(scene, camera);
	}
	return {
		fly,
		landCamera,
		showcase,
		load,
		cast,
		sync,
		filter,
		plan,
		focus,
		travel,
		render,
		resize,
		lighting,
		adjust,
		gesture,
		islandAt,
		centerOnIsland,
		recenter,
		cameraMode,
		direction,
		followMap,
		cameraState: () => ({ yaw, tilt, zoom, shiftX, shiftY }),
	};
}
