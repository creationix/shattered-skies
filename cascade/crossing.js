import { span, spanShape } from "./encantis/town.js";
import { battlefield } from "./battle.js";
import { eventScene, currentPath, updraft } from "./weather-fx.js";
import { cultures, identity, lettering } from "./cultures.mjs";
import { neutral, roundLimit } from "./routes.mjs";
import { cells, conflict } from "./plots.mjs";
import { survey, develop, overlay, rings, turnRings } from "./town.js";
import * as T from "./vendor/three.module.js";
import { V, Batch } from "./mesh.js";
import { terrain } from "./world.js";
import { claim, colors } from "./territory.js";
import { water, time } from "./water.js";
import { selectionGlints } from "./particles.js";
import { bloom } from "./bloom.js";
import { levels } from "./levels.js";
import { sky } from "./sky.js";
import { flyover, skyline } from "./flyover.js";
import { frameAction } from "./framing.mjs";
const atlasPitch = 1.42;
// The overhead camera looks down the X axis. Match label positions even
// during the flight to the map, before the camera reaches its final pose.
export function atlasPoint(n) {
	return [-n.z, n.x * Math.sin(atlasPitch) - (n.y + 1) * Math.cos(atlasPitch)];
}
const letters = [];
export const ink = (i) =>
	letters[i] ?? "#" + colors[i].toString(16).padStart(6, "0");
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
		if (e.kind === "bridge" && w.mesh) {
			// In island coordinates, clear only the strip from the landing
			// out to the cliff. Keep the approach open even during repairs.
			const axis = spot
				.clone()
				.sub(point(n))
				.applyAxisAngle(V(0, 1, 0), n.angle);
			axis.y = 0;
			const reach = axis.length();
			axis.normalize();
			const clear = (p, r) => {
				const x = p.x - n.x,
					z = p.z - n.z;
				return (
					x * axis.x + z * axis.z > reach - r &&
					Math.abs(z * axis.x - x * axis.z) < r
				);
			};
			w.fringe = w.fringe.filter(({ p }) => !clear(p, 0.73));
			for (const t of w.tiles) if (t.woods && clear(t, 0.95)) delete t.woods;
		}
		landings.push(
			spot
				.sub(point(n))
				.applyAxisAngle(V(0, 1, 0), n.angle)
				.add(point(n)),
		);
	}
	survey(n, w, landings);
}
// Retain the surveyed plot and sample the bank under both posts. The
// foundation sinks into the island instead of hanging above a low shore.
export function banks(a, b, world) {
	const pair = endpoints(a, b);
	for (const [i, n] of [a, b].entries()) {
		const p = pair[i];
		const w = world[n.id];
		let high = n.y + 0.05;
		for (const side of [-0.35, 0, 0.35]) {
			const v = p
				.clone()
				.addScaledVector(pair[2], side)
				.sub(point(n))
				.applyAxisAngle(V(0, 1, 0), n.angle);
			high = Math.max(high, w.h(v.x, v.z));
		}
		p.y = high + 0.201;
	}
	return pair;
}
function town(w, n, preview) {
	if (w.decor) dispose(w.decor);
	if (w.owner !== n.owner || w.count == null) claim(w, n.owner, neutral);
	const b = new Batch();
	develop(b, w, n, preview);
	w.count = n.built.length;
	for (const { out } of w.fringe) b.append(out);
	w.decor = b.mesh();
	if (w.engine) rings(w);
	w.group.add(w.decor);
}
export function landscape(tv) {
	let renderer;
	try {
		renderer = new T.WebGLRenderer({ antialias: !tv });
	} catch (error) {
		console.error("Skies graphics unavailable");
		throw error;
	}
	document.body.prepend(renderer.domElement);
	const glints = selectionGlints(time);
	const heights = levels(tv);
	const glow = new URLSearchParams(location.search).get("bloom");
	const finish = tv || glow === "0" ? null : bloom(renderer, glow === "1");
	const scene = new T.Scene(),
		camera = new T.OrthographicCamera(-30, 30, 18, -18, 0.1, 200);
	const drone = new T.PerspectiveCamera(54, 1, 0.08, 280);
	const mist = new T.FogExp2(0xffce93, 0.025);
	let flight = null;
	function fly(seed) {
		mapDetail(false);
		flight = flyover(
			g,
			world,
			(a, b, side) => (side ? endpoints(a, b, side) : banks(a, b, world)),
			skyline(land),
			seed,
		);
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
	// The sun changes color but never moves. Blur its depth distribution
	// once after a geometry change, then sample it once per shaded pixel.
	// The intermediate blur pass draws a screen quad and needs no depth.
	const size = tv ? 1024 : 2048;
	sun.shadow.mapSize.setScalar(size);
	sun.shadow.camera.near = 1;
	sun.shadow.mapPass = new T.WebGLRenderTarget(size, size, {
		depthBuffer: false,
	});
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.VSMShadowMap;
	renderer.shadowMap.autoUpdate = false;
	// Three restores the context, but our static render targets need new pixels.
	// Android uses these signals to offer native recovery if the GPU stays down.
	renderer.domElement.addEventListener("webglcontextlost", () => {
		console.warn("Skies graphics lost");
	});
	renderer.domElement.addEventListener("webglcontextrestored", () => {
		bg.bake();
		renderer.shadowMap.needsUpdate = true;
		console.info("Skies graphics restored");
	});
	// Each seat advances the clock once, even on a weather turn. Orders and
	// time spent thinking have no effect. A new board restores its own sky.
	let daylight;
	function turnTime() {
		if (g.done) return 1;
		const turn = (g.round - 1) * g.players + g.player;
		return turn / (roundLimit(g) * g.players - 1);
	}
	function updateSky(elapsed) {
		const target = turnTime();
		if (target === daylight) return;
		// Follow quick CPU handoffs without restarting a fade for each one.
		daylight = target + (daylight - target) * Math.exp(-elapsed / 1600);
		if (Math.abs(target - daylight) < 0.0001) daylight = target;
		bg.setDaylight(daylight, sun, fill, mist);
	}
	let land,
		world = [],
		g,
		marker,
		route,
		links;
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
	// Where soldiers can stand and how they cross.
	const stand = (n, x, z) => {
		const p = local(n, x, 0, z);
		p.y = world[n.id].h(x, z) + 0.03;
		return p;
	};
	const ground = {
		heart: (n) => stand(n, 0, 0),
		// Level spots clear of houses, and of trees while there is room.
		open(n) {
			const taken = new Set(
				[...(n.base ? [n.base] : []), ...n.built].flatMap(cells).map(String),
			);
			const spots = [],
				wooded = [];
			for (const t of world[n.id].tiles) {
				const x = Math.round(t.x - n.x),
					z = Math.round(t.z - n.z);
				if (taken.has(x + "," + z) || n.outpost === x + "," + z) continue;
				for (const i of [-0.25, 0.25])
					for (const j of [-0.25, 0.25])
						(t.woods ? wooded : spots).push(stand(n, x + i, z + j));
			}
			return spots.length < 30 ? [...spots, ...wooded] : spots;
		},
		road(from, e) {
			const a = g.nodes[e.a],
				b = g.nodes[e.b],
				down = from === a;
			let at, length;
			if (e.kind === "bridge") {
				const [p, q] = banks(a, b, world);
				const deck = down ? spanShape(p, q) : spanShape(q, p);
				length = deck.length;
				at = (d) => deck.point(d / length).add(V(0, 0.06, 0));
			} else {
				const z = world[a.id].stream(a.rx),
					drop = b.y - a.y;
				const [top, base] = endpoints(a, b, 1.7);
				const curve = down
					? new T.CatmullRomCurve3([
							local(a, a.rx - 0.6, 0.15, z),
							local(a, a.rx + 0.5, 0.1, z),
							local(a, a.rx + 0.9, drop * 0.5, z),
							local(a, a.rx + 1.2, drop + 0.25, z),
						])
					: currentPath(base, top);
				length = curve.getLength();
				at = (d) => curve.getPointAt(d / length);
			}
			const along = at(length).sub(at(0)).setY(0).normalize();
			return { at, length, across: V(-along.z, 0, along.x) };
		},
	};
	const army = battlefield(scene, tv, ground);
	const tint = new T.Color(),
		wire = new T.MeshBasicMaterial({
			transparent: true,
			opacity: 0.85,
			depthTest: false,
			depthWrite: false,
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
	let effect = null;
	function cast(choice) {
		effect?.end();
		const a = g.nodes[choice.id];
		const broken =
			choice.kind === "quake" || choice.kind === "cut"
				? g.edges[choice.edge]
				: null;
		effect = eventScene(
			scene,
			choice.kind,
			a,
			world[a.id].group,
			broken ? banks(g.nodes[broken.a], g.nodes[broken.b], world) : null,
		);
	}
	let linkState;
	function roads() {
		// Edge endpoints stay fixed for a world. Recoloring an island or
		// placing a building leaves the bridge batches untouched.
		const state = g.edges
			.map((e) => (e.broken ? "x" : e.updraft ? "^" : "-"))
			.join("");
		if (links && state === linkState) return;
		linkState = state;
		if (links) dispose(links);
		const batches = [new Batch(), new Batch(), new Batch()];
		for (const e of g.edges) {
			if (e.kind !== "bridge") continue;
			const a = g.nodes[e.a];
			const [p, q] = banks(a, g.nodes[e.b], world);
			span(batches[a.tier], p, q, e.broken);
		}
		links = new T.Group();
		for (const batch of batches) {
			const m = batch.mesh();
			m.visible = batch.positions.length > 0;
			links.add(m);
			heights.wear(m, batches.indexOf(batch));
		}
		for (const e of g.edges)
			if (e.updraft) {
				const [top, base] = endpoints(g.nodes[e.a], g.nodes[e.b], 1.7);
				links.add(updraft(base, top));
			}
		land.add(links);
		renderer.shadowMap.needsUpdate = true;
	}
	let compact = false,
		allowCompact = true;
	function mapDetail(enabled) {
		if (!tv || compact === enabled) return;
		compact = enabled;
		for (const w of world) {
			for (const { geometry } of [w.mesh, w.decor]) {
				const count = geometry.userData.mapCount;
				if (count != null) geometry.setDrawRange(0, compact ? count : Infinity);
			}
		}
		// A map layer change can have cached a reduced shadow caster set.
		if (!compact) renderer.shadowMap.needsUpdate = true;
	}
	function load(state) {
		network([]);
		subject = null;
		free.distance = 17;
		shot = null;
		shots.clear();
		heights.clear();
		recenter();
		compact = false;
		effect?.end();
		effect = null;
		glints(null);
		if (land) dispose(land);
		// Release the previous island batches before constructing a larger map.
		world = [];
		links = null;
		g = state;
		daylight = turnTime();
		bg.setDaylight(daylight, sun, fill, mist);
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
		// Thin railings can fall between texels. Soften their shadows over at
		// least five samples per axis so they fade instead of breaking into
		// squares on the deck. Whole texel steps preserve packed depth.
		const texel = (2 * extent) / size;
		sun.shadow.radius = Math.max(2, Math.round(0.166 / texel));
		sun.shadow.blurSamples = 2 * sun.shadow.radius + 1;
		sun.shadow.normalBias = 0.2 * texel;
		sun.shadow.bias =
			(-0.52 * texel) / (sun.shadow.camera.far - sun.shadow.camera.near);
		for (let i = 0; i < neutral; i++) {
			colors[i] = cultures[identity(g, i)][2];
			letters[i] = lettering(identity(g, i));
		}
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
				if (n.tier === 2) {
					water(world[n.id], null);
					continue;
				}
				// Rivers bend at each pool, so find the spring below in this
				// island's own frame rather than assume both point the same way.
				const below = g.nodes[n.id + 1],
					next = world[below.id],
					spring = -0.49 * below.rx,
					pool = local(below, spring, 0, next.stream(spring))
						.sub(point(n))
						.applyAxisAngle(V(0, 1, 0), n.angle)
						.add(point(n));
				water(world[n.id], {
					X: pool.x,
					Y: next.Y,
					Z: pool.z,
					stream: () => 0,
					run: Math.min(1.6, Math.max(0.35, pool.x - n.x - n.rx)),
				});
			}
		dress();
		lastBand = -2;
		roads();
	}
	function raise(n, preview) {
		town(world[n.id], n, preview);
		heights.wear(world[n.id].group, n.tier);
	}
	const dress = () => world.forEach((w, i) => heights.wear(w.group, g.nodes[i].tier));
	function sync() {
		mapDetail(false);
		g.nodes.forEach((n) => {
			const changed = n.built.length !== world[n.id].count;
			if (changed || n.owner !== world[n.id].owner) town(world[n.id], n);
			if (changed) renderer.shadowMap.needsUpdate = true;
		});
		dress();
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
	let grid, previewIsland, shot;
	// The same subject always frames the same way, whatever came before it.
	const shots = new Map();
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
			raise(n, p);
		} else if (previewIsland) {
			raise(n);
			previewIsland = null;
		}
		grid = overlay(world[n.id], n, p, preview);
	}
	const worldCenter = V();
	// Fill the space between the score bar and the footer with the world.
	function measure() {
		const r = (n) => Math.max(n.rx, n.rz);
		const top = Math.min(...g.nodes.map((n) => n.x - r(n))),
			bottom = Math.max(...g.nodes.map((n) => n.x + r(n))),
			side = Math.max(...g.nodes.map((n) => Math.abs(n.z) + r(n)));
		worldSpan = Math.max(
			(bottom - top) / 1.3,
			(1.08 * side * innerHeight) / innerWidth,
		);
		worldCenter.set((top + bottom) / 2, 0, 0);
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
				raise(previewIsland);
			previewIsland = null;
		}
		measure();
		if (free.on && a && !planning) {
			// Follow a new subject once. Redraws never take back a player's pan,
			// and a view of the whole world already shows the next subject.
			const next = wide ? "world" : a.id + ":" + (b?.id ?? "");
			if (next !== subject) {
				const high = free.distance > worldSpan * 0.62;
				if (wide) {
					free.at.copy(worldCenter);
					free.distance = worldSpan;
				} else if (subject === null || subject === "world") {
					free.at.copy(point(a));
					if (b) free.at.lerp(point(b), 0.5);
					if (subject) free.distance = 17;
				} else if (!high) lookAt(a, b);
				subject = next;
			}
		}
		a ??= g.nodes[0];
		overview = wide;
		aim.copy(point(a));
		if (b && !wide && !neighbors) aim.lerp(point(b), 0.49);
		goal = Math.max(13.6, (17 * innerHeight) / innerWidth);
		if (wide) {
			goal = worldSpan;
			aim.copy(worldCenter);
			aim.x += goal * 0.12;
			slant = atlasPitch;
			pan = Math.PI / 2;
		} else if (!planning) {
			// Score once per subject, never per frame or per flick of the aim stick.
			const targets = neighbors ?? (b ? [b] : []);
			const key = a.id + ":" + targets.map((n) => n.id).join(",");
			if (shot?.key !== key) {
				shot = shots.get(key) ?? {
					key,
					...frameAction(g.nodes, a, targets, shot?.pan ?? 0.81),
				};
				shots.set(key, shot);
				// A spectator who has turned the camera keeps that heading as
				// the next order starts. Recenter still reveals the new best shot.
				if (yaw) yaw += pan - shot.pan;
				if (tilt) tilt += slant - shot.slant;
			}
			pan = shot.pan;
			slant = shot.slant;
		}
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
			const width = Math.abs(span.x * Math.cos(pan) - span.z * Math.sin(pan));
			goal = Math.max(
				goal,
				(height + 4) / 1.16,
				((width + 8) * innerHeight) / (1.7 * innerWidth),
			);
		}
		if (!wide) aim.y -= goal * 0.025;
		if (snap && freeing()) settle();
		else if (snap) {
			center.copy(aim);
			distance = goal * zoom;
			pitch = cameraPitch();
			angle = pan + yaw;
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
	// Lines between islands, drawn over the land so no hill hides a route.
	let web, webKey;
	function network(lines) {
		const key = JSON.stringify(lines);
		if (key === webKey) return;
		webKey = key;
		if (web) dispose(web);
		web = null;
		if (!lines.length) return;
		web = new T.Group();
		const heads = lines.filter((l) => l.oneWay);
		const part = (geometry, list, place) => {
			const mesh = new T.InstancedMesh(geometry, wire, list.length);
			mesh.frustumCulled = false;
			mesh.renderOrder = 4;
			const pose = new T.Object3D();
			list.forEach((l, i) => {
				const a = point(g.nodes[l.a]).add(V(0, 1, 0)),
					b = point(g.nodes[l.b]).add(V(0, 1, 0)),
					span = b.clone().sub(a);
				pose.quaternion.setFromUnitVectors(V(0, 1, 0), span.clone().normalize());
				place(pose, a, b, l.width, span.length());
				pose.updateMatrix();
				mesh.setMatrixAt(i, pose.matrix);
				mesh.setColorAt(i, tint.set(l.owner == null ? 0xfff3cf : colors[l.owner]));
			});
			web.add(mesh);
		};
		part(new T.CylinderGeometry(1, 1, 1, 5), lines, (o, a, b, w, length) => {
			o.position.copy(a).lerp(b, 0.5);
			o.scale.set(w, length, w);
		});
		if (heads.length)
			part(new T.ConeGeometry(3.2, 9, 5), heads, (o, a, b, w) => {
				o.position.copy(a).lerp(b, 0.58);
				o.scale.setScalar(w);
			});
		scene.add(web);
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
		subject = "";
		shiftX = shiftY = 0;
	}
	function recenter() {
		shiftX = shiftY = 0;
		yaw = tilt = 0;
		zoom = 1;
	}
	// Camera elevation varies by shot. Never orbit over the pole or below the rim.
	function cameraPitch() {
		return clamp(slant + tilt, 0.31, 1.48);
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
			Math.sin(cameraPitch());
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
	// Touch keeps one camera for the whole match: a point, a heading and a
	// distance. The view tilts from the board up to the atlas with zoom.
	const free = { on: false, at: V(), angle: 0.81, distance: 17 };
	const freeLow = 0.78;
	let worldSpan = 37,
		subject = "";
	function freePitch() {
		const f = clamp((free.distance - 17) / Math.max(1, worldSpan - 17), 0, 1);
		return freeLow + (atlasPitch - freeLow) * f * f * (3 - 2 * f);
	}
	const freeing = () => free.on && context !== "grid" && context !== "title";
	// Fingers move the picture at once. Only automatic moves ease.
	function settle() {
		center.copy(free.at);
		angle = free.angle;
		pitch = freePitch();
		distance = free.distance;
	}
	// The ground under a screen point, measured from the center point.
	function reach(x, y) {
		const s = (2 * free.distance) / innerHeight,
			right = (x - innerWidth / 2) * s,
			back = ((y - innerHeight / 2) * s) / Math.sin(freePitch());
		return V(
			right * Math.cos(free.angle) + back * Math.sin(free.angle),
			0,
			back * Math.cos(free.angle) - right * Math.sin(free.angle),
		);
	}
	// Keep the same ground under the fingers as they move, spread and twist.
	function grab(from, to) {
		if (!freeing()) return gesture(from, to);
		// Start from the picture on screen, even in the middle of a glide.
		free.distance = distance;
		free.angle = angle;
		free.at.copy(center);
		const held = reach(from.x, from.y).add(free.at);
		free.distance = clamp(
			(free.distance * from.span) / to.span,
			6.5,
			worldSpan * 1.2,
		);
		free.angle += (to.angle ?? 0) - (from.angle ?? 0);
		const edge = Math.max(...g.nodes.map((n) => Math.hypot(n.x, n.z))) + 6;
		free.at.copy(held.sub(reach(to.x, to.y)));
		const far = Math.hypot(free.at.x, free.at.z) / edge;
		if (far > 1) {
			free.at.x /= far;
			free.at.z /= far;
		}
		settle();
	}
	// Do these places fit on the screen, clear of the score bar, the info strip
	// and the action buttons? Each has a radius and some headroom.
	function fits(places) {
		const s = (2 * free.distance) / innerHeight,
			tall = Math.sin(freePitch()),
			lean = Math.cos(freePitch());
		return places.every(({ at, r, roof = 0 }) => {
			const d = at.clone().sub(free.at);
			const x =
					innerWidth / 2 +
					(d.x * Math.cos(free.angle) - d.z * Math.sin(free.angle)) / s,
				y =
					innerHeight / 2 +
					((d.x * Math.sin(free.angle) + d.z * Math.cos(free.angle)) * tall -
						d.y * lean) /
						s;
			return (
				x - r / s > 0 &&
				x + r / s < innerWidth - 130 &&
				y - (r * tall + roof * lean) / s > 60 &&
				y + (r * tall) / s < innerHeight - 60
			);
		});
	}
	// An island in view, with everything it connects to and its whole shore.
	const inView = (n) =>
		fits(
			g.nodes
				.filter(
					(o) =>
						o === n ||
						g.edges.some(
							(e) =>
								(e.a === n.id && e.b === o.id) || (e.b === n.id && e.a === o.id),
						),
				)
				.map((o) => ({ at: point(o), r: Math.max(o.rx, o.rz) })),
		);
	// Come close to a battle: the target, and the near end of each crossing.
	// Leave the camera alone when it is already there.
	function gather(target, sides) {
		if (!freeing()) return;
		const places = [
			{ at: point(target), r: 1.5, roof: 6.5 },
			...sides.map(([n, e]) => ({ at: ground.road(n, e).at(0), r: 1.6, roof: 2.5 })),
		];
		const was = { at: free.at.clone(), distance: free.distance };
		const inside = fits(places);
		free.at.set(0, 0, 0);
		for (const { at } of places) free.at.addScaledVector(at, 1 / places.length);
		free.distance = 6.5;
		while (free.distance < worldSpan && !fits(places)) {
			free.distance *= 1.04;
		}
		if (!inside || was.distance > free.distance * 1.25) return;
		free.distance = was.distance;
		free.at.copy(was.at);
	}
	function lookAt(a, b) {
		if (!b && inView(a)) return;
		free.at.copy(point(a));
		if (b) free.at.lerp(point(b), 0.5);
	}
	// Show the whole world, or come back down to the chosen islands.
	function soar([a, b = a]) {
		const high = free.distance > worldSpan * 0.8;
		free.distance = high ? free.back ?? 17 : worldSpan;
		if (high) {
			if (a) free.at.copy(point(a)).lerp(point(b), 0.5);
			return;
		}
		free.back = distance;
		free.at.copy(worldCenter);
	}
	// Distance on screen from a point to each bridge or waterfall.
	const onScreen = (w) => {
		const s = w.clone().project(camera);
		return [(1 + s.x) * 0.5 * innerWidth, (1 - s.y) * 0.5 * innerHeight];
	};
	const crossingSpan = (e) => {
		const a = g.nodes[e.a],
			b = g.nodes[e.b];
		return (e.kind === "bridge" ? banks(a, b, world) : fallLine(a, b)).map(
			onScreen,
		);
	};
	function crossingAt(x, y, margin) {
		let best = margin,
			found = null;
		for (const e of g.edges) {
			const [u, v] = crossingSpan(e);
			const dx = v[0] - u[0],
				dy = v[1] - u[1];
			const f = clamp(
				((x - u[0]) * dx + (y - u[1]) * dy) / (dx * dx + dy * dy || 1),
				0,
				1,
			);
			const d = Math.hypot(x - u[0] - f * dx, y - u[1] - f * dy);
			if (d < best) {
				best = d;
				found = e;
			}
		}
		return found;
	}
	const fallLine = (a, b) => {
		const z = world[a.id].stream(a.rx);
		return [local(a, a.rx + 0.4, 0, z), local(a, a.rx + 0.9, b.y - a.y, z)];
	};
	// The map and construction grid keep their axes aligned with the screen.
	function drag(from, to, pan = false) {
		if (pan || context !== "board") gesture(from, to);
		else adjust(from.x - to.x, to.y - from.y, 0, 2 / innerHeight);
	}
	function adjust(u, v, z, dt) {
		if (context === "board") {
			yaw += u * dt * 2.45;
			tilt = clamp(tilt - v * dt * 1.55, 0.31 - slant, 1.48 - slant);
		} else {
			const limit = panLimit();
			shiftX = clamp(shiftX + u * dt * distance * 1.45, -limit, limit);
			shiftY = clamp(shiftY + v * dt * distance * 1.45, -limit, limit);
		}
		zoom = limitZoom(zoom * Math.exp(-z * dt * 1.38));
	}
	// Project through the rendered camera, including any unfinished camera
	// movement. Test only visible land and its buildings, never sky or links.
	function hitAt(x, y) {
		const n = islandAt(x, y),
			e = crossingAt(x, y, n ? 11 : 26);
		return e ? { edge: g.edges.indexOf(e) } : n ? { island: n.id } : null;
	}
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
		shiftX = x + aim.z;
		shiftY = y - aim.x * Math.sin(atlasPitch);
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
	function render(
		t,
		labels,
		instant = false,
		indicator,
		rate = 1,
		selected,
		subjects = [],
	) {
		glints(world[selected]);
		updateSky(Math.max(0, t - last));
		g.nodes.forEach((n) => world[n.id].rings && turnRings(world[n.id], n, Math.max(0, t - last)));
		if (flight) {
			heights.update([], 1);
			const shot = flight.frame(t, rate);
			drone.position.copy(shot.position);
			drone.rotation.set(-shot.pitch, shot.yaw + Math.PI, 0, "YXZ");
			drone.updateMatrixWorld();
			bg.follow(drone);
			time.value = t * 0.001;
			if (!finish?.(t, scene, drone)) renderer.render(scene, drone);
			last = t;
			return shot.leg;
		}
		const k = instant ? 1 : 1 - Math.exp(-Math.min(80, t - last) * 0.012);
		last = t;
		heights.update(context === "grid" ? [] : subjects, k);
		const roam = freeing();
		if (roam) {
			target.copy(free.at);
			overview = free.distance > worldSpan * 0.62;
		} else {
			target.copy(aim);
			target.x +=
				shiftX * Math.cos(pan) + (shiftY * Math.sin(pan)) / Math.sin(slant);
			target.z +=
				-shiftX * Math.sin(pan) + (shiftY * Math.cos(pan)) / Math.sin(slant);
		}
		center.lerp(target, k);
		distance += ((roam ? free.distance : goal * zoom) - distance) * k;
		const turn =
			(roam ? free.angle : pan + yaw) +
			(context === "title" ? 0.115 * Math.sin(t * 0.00018) : 0) -
			angle;
		angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
		pitch += ((roam ? freePitch() : cameraPitch()) - pitch) * k;
		mapDetail(allowCompact && overview && pitch > 1.33 && distance > 29);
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
		if (effect && !effect.update(t)) effect = null;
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
					// Labels clear the top of the Great Engine.
					.add(V(0, overview ? 1 : world[n.id].rings ? 5 : 2.75, 0))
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
		army.draw(t, camera, innerHeight / (2 * distance));
		renderer.render(scene, camera);
		finish?.(t);
	}
	return {
		allowMapDetail: (enabled) => {
			allowCompact = enabled;
		},
		fly,
		landCamera,
		showcase,
		load,
		cast,
		sync,
		network,
		filter,
		plan,
		focus,
		gather,
		army: {
			...army,
			// The same places on the screen, for the fingers.
			layout() {
				const field = army.layout();
				return (
					field && {
						order: onScreen(field.order),
						roads: field.roads.map(({ id, flag, exit, rail }) => ({
							id,
							flag: onScreen(flag),
							exit: onScreen(exit),
							rail: rail.map(onScreen),
						})),
					}
				);
			},
		},
		render,
		resize,
		adjust,
		drag,
		gesture,
		islandAt,
		hitAt,
		crossingSpan,
		spot: (n) => onScreen(point(n)),
		grab,
		soar,
		lookAt,
		inView,
		far: () => freeing() && free.distance > worldSpan * 0.62,
		tile: () => innerHeight / (2 * distance),
		roam: (on) => {
			if (free.on === on) return;
			free.on = on;
			// Pick up exactly where the other camera was looking.
			if (on && g) {
				subject = null;
				free.angle = angle;
			}
		},
		centerOnIsland,
		recenter,
		cameraMode,
		direction,
		followMap,
		cameraState: () =>
			freeing()
				? { ...free, at: free.at.toArray(), pitch: freePitch() }
				: { yaw, tilt, zoom, shiftX, shiftY },
	};
}
