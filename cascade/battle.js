// Soldiers in the world. While you plan, they stand on the islands and queue on
// the crossing behind a flag that counts them. The ones who would fall turn
// dark. On your order they cross, brace and clash until one side is left.
import * as T from "./vendor/three.module.js";
import { V, C, Batch } from "./mesh.js";
import { corps, lineup, stand } from "./corps.mjs";
const { min, max, ceil, floor, round, sin, cos, abs, PI } = Math;
const clamp = (v, low, high) => max(low, min(high, v));
const ease = (f) => f * f * (3 - 2 * f);
const up = V(0, 1, 0);
// A big army shares a figure between several troops.
const crowd = 16,
	limit = 240;

// Work out who falls in which clash. Uneven armies fall unevenly, and an
// upset is a few mighty blows instead of an even trade.
export function clashes(attackers, defenders, upset = false) {
	const most = max(attackers, defenders);
	const rounds = upset ? min(3, most) : most;
	const share = (total, k) =>
		floor(((k + 1) * total) / rounds) - floor((k * total) / rounds);
	return Array.from({ length: rounds }, (_, k) => [
		share(attackers, k),
		share(defenders, k),
	]);
}
// How many figures stand for a force, and how many of them fall.
function figures(troops, fallen, per) {
	const all = ceil(troops / per),
		left = troops - fallen;
	return [all, all - (left ? clamp(round(left / per), 1, all) : 0)];
}
// Deal the losses around the attacking islands in turn.
function deal(sides, fallen) {
	const lost = sides.map(() => 0);
	for (let k = 0; fallen > 0 && k < 999; k++) {
		const i = k % sides.length;
		if (lost[i] < sides[i].count) {
			lost[i]++;
			fallen--;
		}
	}
	return lost;
}
// What each kind wears, in what color, and how big it stands.
const extras = ["wings", "bow", "shield", "helm", "keg", "balloon"];
const looks = {
	windriders: { wings: 0xffffff },
	falcons: { wings: 0xd9a066, size: 0.92 },
	archers: { bow: 0xffffff },
	rangers: { bow: 0xffc46b },
	shieldbearers: { shield: 0xb9c4cc, size: 1.08 },
	champions: { helm: 0xffd257, shield: 0xffe39a, size: 1.25 },
	golems: { kit: 0xc98b4a, helm: 0xb5763a, size: 1.25 },
	sellswords: { helm: 0x8d99a3 },
	boarders: { helm: 0xd8434e },
	sappers: { keg: 0xffffff },
	airships: { balloon: 0xffffff, size: 1.1 },
};
// Toy soldiers with big heads, so their faces still read on a phone. Parts in
// white take the kingdom's color.
function model() {
	const cloth = new Batch(),
		kit = new Batch(),
		eyes = new Batch(),
		crosses = new Batch(),
		spear = new Batch(),
		wings = new Batch(),
		bow = new Batch(),
		shield = new Batch(),
		helm = new Batch(),
		keg = new Batch(),
		balloon = new Batch();
	const white = 0xffffff,
		tilt = (a) => new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
	cloth.cylinder(V(0, 0.32, 0), 0.13, 0.25, 0.4, white, 8);
	cloth.blob(V(0, 0.85, -0.1), 0.28, 0.22, 0.25, white);
	cloth.stone(V(0, 1.08, -0.12), 0.06, 0.1, 0.13, white);
	const face = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2);
	cloth.shape(
		new T.CylinderGeometry(1, 1, 1, 8),
		V(-0.2, 0.38, 0.2),
		0.17,
		0.05,
		0.17,
		white,
		face,
	);
	kit.blob(V(-0.2, 0.38, 0.23), 0.055, 0.055, 0.04, 0xffe6a3);
	kit.blob(V(0, 0.74, 0.04), 0.27, 0.24, 0.25, 0xf6cda0);
	for (const x of [-0.1, 0.1]) {
		kit.box(V(x, 0.07, 0.02), 0.11, 0.14, 0.17, 0x4b3527);
		eyes.box(V(x, 0.78, 0.27), 0.065, 0.12, 0.05, 0x20262e);
		for (const a of [PI / 4, -PI / 4])
			crosses.box(V(x * 1.25, 0.79, 0.28), 0.2, 0.055, 0.05, 0xffffff, tilt(a));
	}
	spear.cylinder(V(0, 0.22, 0), 0.022, 0.026, 1.05, 0x7a5230, 5);
	spear.cylinder(V(0, 0.82, 0), 0.004, 0.06, 0.2, 0xe9f0f4, 4);
	// What sets the others apart: a glider on the back, a hood and longbow, a
	// tall shield, a crested helm or a keg of powder.
	shield.box(V(0.05, 0.42, 0.36), 0.56, 0.62, 0.07, 0xffffff);
	shield.box(V(0.05, 0.42, 0.41), 0.16, 0.16, 0.05, 0xffe6a3);
	helm.stone(V(0, 0.93, -0.02), 0.31, 0.2, 0.31, 0xffffff);
	helm.box(V(0, 1.14, -0.04), 0.07, 0.22, 0.46, 0xffffff);
	keg.cylinder(V(0, 0.42, -0.36), 0.19, 0.19, 0.46, 0xa8663a, 8);
	for (const y of [0.27, 0.57]) keg.cylinder(V(0, y, -0.36), 0.2, 0.2, 0.05, 0x39424a, 8);
	keg.beam(V(0, 0.65, -0.36), V(0.08, 0.86, -0.36), 0.03, 0xffd257);
	// An Airship is a little gasbag on ropes, striped in the kingdom's color.
	balloon.blob(V(0, 1.85, -0.1), 0.42, 0.3, 0.58, 0xffffff);
	balloon.box(V(0, 1.85, -0.1), 0.86, 0.1, 0.5, 0xffe6a3);
	for (const x of [-0.22, 0.22]) balloon.beam(V(x, 1.6, -0.1), V(x * 0.6, 1.05, -0.05), 0.025, 0x7a5230);
	for (const side of [1, -1]) {
		const [root, tip, tail] = [
			V(side * 0.06, 0.72, -0.3),
			V(side * 0.78, 1.02, -0.5),
			V(side * 0.2, 0.2, -0.46),
		];
		wings.tri(root, tip, tail, 0xfff4d8);
		wings.beam(root, tip, 0.05, 0x8a5a34);
	}
	bow.stone(V(0, 0.98, -0.1), 0.31, 0.24, 0.31, 0x3f7a4c);
	const arc = [-2, -1, 0, 1, 2].map((i) =>
		V(0.36, 0.45 + i * 0.22, 0.38 - 0.05 * i * i),
	);
	for (let i = 0; i < 4; i++) bow.beam(arc[i], arc[i + 1], 0.06, 0x8a5a34);
	bow.beam(arc[0], arc[4], 0.02, 0xfff4d8);
	return { cloth, kit, eyes, crosses, spear, wings, bow, shield, helm, keg, balloon };
}
function swords(b) {
	for (const a of [0.72, -0.72]) {
		const q = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a),
			z = a > 0 ? 0.16 : 0.24;
		const put = (y, w, h, d, color) =>
			b.box(V(0, y, 0).applyQuaternion(q).add(V(0, 0, z)), w, h, d, color, q);
		put(0.14, 0.15, 0.92, 0.05, 0xf4f8fa);
		put(0.65, 0.09, 0.12, 0.05, 0xf4f8fa);
		put(-0.34, 0.42, 0.09, 0.09, 0xffc94f);
		put(-0.52, 0.1, 0.28, 0.08, 0x7a4b2c);
	}
}
// A coin that faces the player. Its rim and field take the color of the news.
function medal(mat, mark) {
	const group = new T.Group();
	const flat = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2);
	const disc = new T.CylinderGeometry(1, 1, 1, 28);
	const part = (r, d, z) => {
		const b = new Batch();
		b.shape(disc, V(0, 0, z), r, d, r, 0xffffff, flat);
		const m = b.mesh(mat.clone());
		group.add(m);
		return m;
	};
	const rim = part(1, 0.16, 0),
		field = part(0.86, 0.06, 0.08);
	const b = new Batch();
	mark(b);
	group.add(b.mesh(mat));
	return {
		group,
		paint(a, c) {
			rim.material.color.set(a);
			field.material.color.set(c);
		},
	};
}

// `land` says where the ground and the crossings are.
export function battlefield(parent, tv, land) {
	const mat = new (tv ? T.MeshLambertMaterial : T.MeshStandardMaterial)({
		vertexColors: true,
		flatShading: true,
		side: T.DoubleSide,
		...(tv ? {} : { roughness: 0.75 }),
	});
	const root = new T.Group();
	root.visible = false;
	parent.add(root);
	const crew = {};
	for (const [name, batch] of Object.entries(model())) {
		const { geometry } = batch.mesh(mat);
		crew[name] = new T.InstancedMesh(geometry, mat, limit);
	}
	const soft = new T.MeshBasicMaterial({
		color: 0x0c1a12,
		transparent: true,
		opacity: 0.3,
		depthWrite: false,
	});
	crew.shadow = new T.InstancedMesh(
		new T.CircleGeometry(0.31, 14).rotateX(-PI / 2),
		soft,
		limit,
	);
	crew.spark = new T.InstancedMesh(
		new T.OctahedronGeometry(0.09),
		new T.MeshBasicMaterial({ color: 0xffffff }),
		limit,
	);
	for (const m of Object.values(crew)) {
		m.frustumCulled = false;
		m.renderOrder = 1;
		root.add(m);
	}
	const strike = medal(mat, swords);
	const stops = [];
	const cross = (b) => {
		for (const a of [PI / 4, -PI / 4])
			b.box(
				V(0, 0, 0.16),
				1.05,
				0.22,
				0.08,
				0xffffff,
				new T.Quaternion().setFromAxisAngle(V(0, 0, 1), a),
			);
	};
	root.add(strike.group);
	// Flags carry the numbers, on cloth that always turns to the player.
	const pole = new Batch();
	pole.cylinder(V(0, 0.95, 0), 0.035, 0.045, 1.9, 0x6b4a2e, 6);
	pole.blob(V(0, 1.94, 0), 0.075, 0.075, 0.075, 0xffd257);
	const staff = pole.mesh(mat).geometry;
	const sheet = new T.PlaneGeometry(1.02, 0.68).translate(0, 1.5, 0.07);
	const handle = new T.TorusGeometry(0.42, 0.055, 5, 24).rotateX(PI / 2);
	const arrow = new T.ConeGeometry(0.15, 0.3, 4).rotateX(PI / 2);
	const gold = new T.MeshBasicMaterial({ color: 0xffd968 });
	function flag() {
		const canvas = document.createElement("canvas");
		canvas.width = 144;
		canvas.height = 96;
		const map = new T.CanvasTexture(canvas);
		map.colorSpace = T.SRGBColorSpace;
		const group = new T.Group(),
			grip = new T.Group();
		const cloth = new T.Mesh(
			sheet,
			new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
		);
		group.add(new T.Mesh(staff, mat), cloth);
		grip.add(
			new T.Mesh(handle, gold),
			...[1, -1].map((side) => {
				const m = new T.Mesh(arrow, gold);
				m.position.z = side * 0.66;
				if (side < 0) m.rotation.y = PI;
				return m;
			}),
		);
		root.add(group, grip);
		let last;
		return {
			group,
			grip,
			// Fly to one side of the pole, or hang from its middle.
			fly: (side) => (cloth.position.x = side * 0.53),
			write(text, color) {
				if (last === (last = text + color)) return;
				const pen = canvas.getContext("2d");
				pen.fillStyle = color;
				pen.fillRect(0, 0, 144, 96);
				pen.fillStyle = "#ffffff30";
				pen.fillRect(0, 0, 144, 10);
				pen.fillStyle = "#00000026";
				pen.fillRect(0, 84, 144, 12);
				pen.font = "800 72px system-ui,sans-serif";
				pen.textAlign = "center";
				pen.textBaseline = "middle";
				pen.lineWidth = 12;
				pen.lineJoin = "round";
				pen.strokeStyle = "#14222f";
				pen.fillStyle = "#ffffff";
				pen.strokeText(text, 72, 51, 126);
				pen.fillText(text, 72, 51, 126);
				map.needsUpdate = true;
			},
		};
	}
	const flags = [];
	const pose = new T.Object3D(),
		hand = new T.Object3D(),
		color = new T.Color();
	pose.add(hand);
	let scene = null,
		fight = null,
		plan = null,
		layout = null,
		last = 0,
		states = new Map();

	// Choose the ground once per battle. Guards stand between the heart of the
	// island and the crossings. Each side lands on what is left nearest to it.
	function survey() {
		const { target, sides, guard } = scene;
		// Islands that send nobody drop out, but the rest keep their places.
		if (plan?.target === target.id && sides.every((s) => plan.roads.has(s.node.id)))
			return;
		if (plan) states.clear();
		const most = max(guard.units, ...sides.map((s) => s.units)),
			per = max(1, ceil(most / crowd));
		const roads = sides.map(({ node, edge }) => land.road(node, edge, target));
		const take = (spots, to, n) => {
			spots.sort((a, b) => a.distanceToSquared(to) - b.distanceToSquared(to));
			const own = spots.splice(0, n);
			// A crowd on a tiny island closes ranks.
			for (let i = own.length; i < n; i++)
				own.push(
					(own[i % max(1, own.length)] ?? to)
						.clone()
						.add(V(0.22 * cos(i * 2.4), 0, 0.22 * sin(i * 2.4))),
				);
			return own;
		};
		const ground = land.open(target);
		const heart = land.heart(target).multiplyScalar(0.5);
		for (const r of roads) heart.addScaledVector(r.at(r.length), 0.5 / roads.length);
		const posts = take(ground, heart, ceil(guard.units / per));
		plan = {
			target: target.id,
			per,
			posts,
			roads: new Map(
				sides.map(({ node, units }, k) => {
					const road = roads[k],
						all = ceil(units / per);
					const camp = take(land.open(node), road.at(0), all),
						beach = take(ground, road.at(road.length), all);
					return [node.id, { ...road, camp, beach }];
				}),
			),
		};
	}
	// Where a soldier stands `way` along a road: behind its start is the walk
	// from camp, past its end the last steps to a place on the far island.
	function place(road, i, way, out) {
		const { length } = road,
			camp = road.camp[i],
			beach = road.beach[i];
		const spread = (i & 1 ? 1 : -1) * 0.2;
		const on = road.at(clamp(way, 0, length)).addScaledVector(road.across, spread);
		if (way < 0) on.lerp(camp, min(1, -way / walk(road, i)));
		if (way > length) on.lerp(beach, min(1, (way - length) / landing(road, i)));
		return out.copy(on);
	}
	const walk = (r, i) => max(0.3, r.camp[i].distanceTo(r.at(0))),
		landing = (r, i) => max(0.3, r.beach[i].distanceTo(r.at(r.length)));

	let drawn = 0;
	function soldier(at, yaw, o) {
		if (drawn >= limit) return;
		const { tint, kind, dark = 0, fall = 0, gone = 0, level = 0, size = 1 } = o;
		pose.position.copy(at);
		pose.position.y += (o.hop ?? 0) + 0.12 * fall - gone * 0.5;
		pose.rotation.set(0, yaw, 0);
		// Whoever faces the camera leans back a little to look up at it.
		pose.rotateX(-fall * 1.5 - (!fight && yaw === facing ? 0.32 : 0));
		pose.scale.setScalar(size * (looks[kind]?.size ?? 1) * scale * (1 - gone));
		pose.updateMatrix();
		const i = drawn++;
		const lit = 1 - 0.72 * dark;
		const look = looks[kind] ?? {};
		for (const name of ["cloth", "kit", "eyes", "crosses", "spear", ...extras]) {
			const m = crew[name];
			let { matrix } = pose;
			if (name === "spear") {
				hand.position.set(0.27, 0.42, 0.1 + 0.1 * level);
				hand.rotation.x = 0.1 + 1.25 * level;
				hand.updateMatrix();
				matrix = spear.multiplyMatrices(pose.matrix, hand.matrix);
			}
			if (name === (dark > 0.5 ? "eyes" : "crosses")) matrix = nothing;
			if (extras.includes(name) && !look[name]) matrix = nothing;
			if (name === "spear" && look.bow) matrix = nothing;
			m.setMatrixAt(i, matrix);
			color.set(0xffffff);
			if (name === "cloth" || name === "balloon") color.set(tint);
			else if (look[name]) color.set(look[name]);
			if (name !== "crosses") color.multiplyScalar(lit);
			m.setColorAt(i, color);
		}
		pose.position.copy(at);
		pose.position.y += 0.035;
		pose.rotation.set(0, 0, 0);
		pose.updateMatrix();
		crew.shadow.setMatrixAt(i, pose.matrix);
	}
	const spear = new T.Matrix4(),
		nothing = new T.Matrix4().makeScale(0, 0, 0);
	let scale = 1,
		facing = 0;
	const heading = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

	function draw(t, camera, tile) {
		const step = min(60, t - last) / 1000;
		last = t;
		root.visible = !!scene;
		if (!scene) return;
		const { sides, guard, friendly, outcome, target, buttons, active } = scene,
			{ per } = plan;
		const now = fight ? (t - fight.start) * fight.rate : 0;
		scale = clamp(max(30, innerHeight / 18) / (1.15 * tile), 0.95, 1.45);
		const face = camera.quaternion,
			near = V(0, 0, 1).applyQuaternion(face),
			yaw = (facing = Math.atan2(near.x, near.z));
		// Things that float move toward the camera, which hides nothing here: an
		// orthographic view shows them at the same point, in front of the land.
		const float = (o, at, size) => {
			o.position.copy(at).addScaledVector(near, 24);
			o.quaternion.copy(face);
			o.scale.setScalar(size);
		};
		const lost = deal(sides, outcome?.lost ?? 0);
		drawn = 0;
		const foes = plan.posts.map((p) => ({ at: p.clone() }));
		const [, felled] = figures(guard.units, outcome?.killed ?? 0, per);
		const garrison = lineup(target, "defense"),
			fighters = [];
		layout = { roads: [] };
		sides.forEach((side, k) => {
			const road = plan.roads.get(side.node.id),
				all = road.camp.length,
				sent = min(all, ceil(side.count / per)),
				[, dead] = figures(side.count, lost[k], per);
			const line = lineup(side.node),
				kind = (i) => line[min(line.length - 1, i * per)];
			// Falcons that can't win fly home. The toughest of the rest fall last.
			const beaten = fight && outcome && !outcome.wins,
				flies = (i) => beaten && kind(i) === "falcons",
				worth = (i) => (flies(i) ? 9 : kind(i) ? (corps[kind(i)].attack ?? 1) + 0.5 : 1);
			const fallen = new Set(
				Array.from({ length: sent }, (_, i) => i)
					.sort((a, b) => worth(a) - worth(b))
					.slice(0, dead),
			);
			const dies = (i) => fallen.has(i);
			// Even a full column halts short of the far bank until the order.
			const start = 0.06 * road.length,
				halt = 0.74 * road.length;
			const head = start + (halt - start) * clamp(side.count / max(1, side.units - 1), 0, 1);
			for (let i = 0; i < all; i++) {
				const id = side.node.id + ":" + i,
					home = -walk(road, i);
				let m = states.get(id);
				if (!m) states.set(id, (m = { way: home, yaw, from: home }));
				const before = m.way;
				const goes = i < sent;
				const goal = !goes
					? home
					: fight
						? road.length + landing(road, i)
						: max(home, head - 0.35 - (i >> 1) * 0.52);
				if (fight && goes)
					m.way =
						m.from +
						(goal - m.from) * ease(clamp((now - min(i >> 1, 6) * 60) / fight.march, 0, 1));
				else m.way += clamp(goal - m.way, -step * 7, step * 7);
				const at = place(road, i, m.way, V());
				const moved = abs(m.way - before);
				if (moved > 0.002) {
					const ahead = place(road, i, m.way + (m.way > before ? 0.1 : -0.1), V());
					m.yaw = heading(at, ahead);
				} else if (goes && m.way > 0) m.yaw = heading(at, land.heart(target));
				else if (!fight) m.yaw = yaw;
				const c = {
					at,
					// The doomed look at you while you can still change your mind.
					yaw: fight || !goes || !dies(i) ? m.yaw : yaw,
					tint: side.color,
					kind: kind(i),
					hop: moved > 0.002 ? abs(sin(t * 0.016 + i)) * 0.13 : 0,
					dies: goes && dies(i),
					flies: goes && !dies(i) && flies(i),
				};
				(goes ? fighters : []).push(c);
				if (!goes) soldier(at, c.yaw, c);
			}
			// The flag leads its column. Dragging it sends more or calls some back.
			const f = (flags[k] ??= flag()),
				spot = road.at(head);
			f.group.visible = f.grip.visible = !fight;
			f.write(side.count + (side.bonus ? "+" + side.bonus : ""), side.color);
			const big = clamp(34 / (0.68 * tile), 0.9, 2.2);
			float(f.group, spot, big);
			f.group.quaternion.copy(face);
			// Fly away from the fight, so the flags never meet.
			const right = V(1, 0, 0).applyQuaternion(face);
			f.fly(road.at(0).sub(road.at(road.length)).dot(right) < 0 ? -1 : 1);
			f.grip.position.copy(spot).addScaledVector(up, 0.08);
			f.grip.rotation.y = heading(road.at(0), road.at(road.length));
			const on = buttons || active === side.node.id;
			f.grip.visible = !fight && on;
			f.grip.scale.setScalar(big * (0.72 + 0.05 * sin(t * 0.005)));
			// A quiet way out, hovering over each attacking island.
			const stop = (stops[k] ??= medal(mat, cross));
			if (!stop.group.parent) root.add(stop.group);
			stop.group.visible = !!buttons && !fight;
			stop.paint("#dfe9ef", "#31506a");
			const exit = road.at(0).lerp(road.camp.at(-1), 0.6).add(V(0, 2.4, 0));
			float(stop.group, exit, 14 / tile);
			layout.roads.push({
				id: side.node.id,
				flag: spot.clone().addScaledVector(up, 1 * big),
				exit,
				rail: [road.at(start), road.at(halt)],
			});
		});
		const guardFlag = (flags[9] ??= flag());
		const heart = land.heart(target);
		guardFlag.group.visible = !fight;
		guardFlag.grip.visible = false;
		// Archers stand for two, so the flag adds them to the armor.
		const cover = guard.armor + (friendly ? 0 : stand(target) - target.units);
		guardFlag.write(String(guard.units) + (cover ? "+" + cover : ""), guard.color);
		guardFlag.fly(0);
		const tall = clamp(30 / (0.68 * tile), 0.9, 2);
		float(guardFlag.group, heart.clone().add(V(0, 0.9, 0)), tall);
		for (let k = sides.length; k < 9; k++) {
			if (flags[k]) flags[k].group.visible = flags[k].grip.visible = false;
			if (stops[k]) stops[k].group.visible = false;
		}
		// The order itself: crossed swords that knock together over the target.
		const order = heart
			.clone()
			.add(V(0, 0.9, 0))
			.addScaledVector(V(0, 1, 0).applyQuaternion(face), 1.92 * tall + 31 / tile);
		const knock = 1 + 0.045 * max(0, sin(t * 0.004)) ** 6;
		strike.group.visible = !fight;
		float(strike.group, order, (28 / tile) * knock);
		strike.paint(
			...(friendly
				? ["#bfeccb", "#2f7d57"]
				: outcome.wins
					? ["#ffd968", "#24506f"]
					: ["#ffb3a2", "#8d3a36"]),
		);
		layout.order = order;

		const sparks = [];
		const middle = fighters.length
			? fighters
					.reduce((sum, c) => sum.add(c.at), V())
					.multiplyScalar(1 / fighters.length)
			: heart;
		const hero =
			fight && outcome?.upset
				? (outcome.wins ? fighters : foes).find(
						(c, i) => !(outcome.wins ? c.dies : i < felled),
					)
				: null;
		foes.forEach((c, i) => {
			c.yaw = fight && !friendly ? heading(c.at, middle) : yaw;
			c.tint = guard.color;
			c.dies = i < felled;
			c.kind = garrison[min(garrison.length - 1, i * per)];
		});
		const done = fight
			? clamp((now - fight.march - 500 - fight.clashing) / 450, 0, 1)
			: 0;
		if (fight && !friendly) {
			const doomed = fighters.filter((c) => c.dies),
				victims = [
					...Array(outcome.blocked).fill(null),
					...foes.filter((c) => c.dies),
				];
			let a = 0,
				d = 0;
			clashes(doomed.length, victims.length, outcome.upset).forEach(([x, y], k) => {
				const f = (now - fight.march - 260 - k * fight.gap) / 260;
				const hit = [
					...doomed.slice(a, a + x),
					...victims.slice(d, d + y).filter(Boolean),
				];
				a += x;
				d += y;
				const lunge = sin(PI * clamp(f, 0, 1));
				const at = V();
				for (const c of hit) {
					c.fall = clamp((f - 0.4) * 1.5, 0, 1);
					c.gone = clamp((f - 4.2) * 0.6, 0, 1);
					c.at.add(V(sin(c.yaw), 0, cos(c.yaw)).multiplyScalar(0.3 * lunge));
					at.addScaledVector(c.at, 1 / hit.length);
				}
				if (!hit.length) at.copy(middle);
				if (hero) hero.hop = (hero.hop ?? 0) + lunge * 0.7;
				const burst = (f - 0.3) / (outcome.upset ? 2.2 : 1.2);
				if (burst > 0 && burst < 1) sparks.push([at, burst]);
				if (f > 0.3 && !fight.struck.has(k)) {
					fight.struck.add(k);
					fight.hit?.();
				}
			});
		}
		for (const c of [...fighters, ...foes]) {
			const won = done && !c.dies && (fighters.includes(c) ? outcome?.wins : !outcome?.wins);
			soldier(c.at, c.yaw, {
				...c,
				tint: c === hero ? "#ffd257" : c.tint,
				size: (c === hero ? 1.5 : 1) * (c.flies ? 1 - done : 1),
				dark: fight ? (c.fall ?? 0) : c.dies ? 1 : 0,
				level: fight && !friendly && !done && (foes.includes(c) || now > fight.march * 0.8) ? 1 : 0,
				hop: (c.hop ?? 0) + (c.flies ? done * 5 : 0) + (won ? abs(sin(now * 0.011)) * 0.3 : 0),
			});
		}
		let lit = 0;
		for (const [at, f] of sparks)
			for (let i = 0; i < 9 && lit < limit; i++) {
				const a = i * 2.4,
					r = (outcome.upset ? 1.9 : 0.8) * ease(f);
				pose.position
					.copy(at)
					.add(V(cos(a) * r, 0.5 + r * (0.6 + 0.4 * sin(i * 5)), sin(a) * r));
				pose.rotation.set(a, f * 5, 0);
				pose.scale.setScalar((outcome.upset ? 1.6 : 1) * (1 - f));
				pose.updateMatrix();
				crew.spark.setMatrixAt(lit, pose.matrix);
				crew.spark.setColorAt(lit++, color.set(i % 2 ? 0xffd968 : 0xffffff));
			}
		for (const [name, m] of Object.entries(crew)) {
			m.count = name === "spark" ? lit : drawn;
			m.instanceMatrix.needsUpdate = true;
			if (m.instanceColor) m.instanceColor.needsUpdate = true;
		}
	}
	function show(next) {
		scene = { ...next };
		survey();
		if (scene.outcome) {
			const force = next.sides.reduce((sum, s) => sum + s.count, 0);
			// Armor takes the first blows without losing anyone.
			scene.outcome.blocked = min(next.guard.armor, force);
		}
	}
	return {
		draw,
		show,
		layout: () => scene && layout,
		active: () => !!scene,
		clear() {
			scene = fight = plan = layout = null;
			states.clear();
		},
		// Act out what is about to happen and say how long it takes.
		play(next, rate = 1, hit) {
			show(next);
			const { outcome, friendly } = scene,
				{ per } = plan;
			const falls = friendly
				? 0
				: clashes(
						ceil(outcome.lost / per),
						ceil(outcome.killed / per) + outcome.blocked,
						outcome.upset,
					).length;
			const gap = clamp(1500 / (falls || 1), 80, outcome?.upset ? 460 : 260);
			const march = 1300,
				clashing = falls * gap;
			for (const m of states.values()) m.from = m.way;
			fight = {
				start: performance.now(),
				rate,
				march,
				gap,
				clashing,
				hit,
				struck: new Set(),
			};
			return (march + (friendly ? 250 : 1250 + clashing)) / rate;
		},
	};
}
