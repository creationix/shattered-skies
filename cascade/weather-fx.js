import { spanShape } from "./encantis/town.js";
import * as T from "./vendor/three.module.js";
import { V, random } from "./mesh.js";
import { time } from "./water.js";

// A current has its own shore path. The same curve carries the travelling units.
export function currentPath(base, top) {
	const rise = top.y - base.y;
	return new T.CatmullRomCurve3([
		base.clone().add(V(0, 0.35, 0)),
		base
			.clone()
			.lerp(top, 0.22)
			.add(V(0, 0.24 * rise, 0)),
		base
			.clone()
			.lerp(top, 0.62)
			.add(V(0, 0.28 * rise, 0)),
		top.clone().add(V(0, 0.6, 0)),
	]);
}
const air = new T.ShaderMaterial({
	transparent: true,
	depthWrite: false,
	side: T.DoubleSide,
	uniforms: { clock: time },
	vertexShader: `varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
	fragmentShader: `varying vec2 p;uniform float clock;
 void main(){
 float u=p.x,v=p.y;
 float sweep=fract(u*1.85-clock*.72);
 float strand=pow(max(0.,cos(6.28318*(v*3.-u*3.4+clock*.34))),11.);
 float arrow=1.-smoothstep(.015,.085,abs(fract(3.*u-clock+abs(fract(v*4.)-.5)*.5)-.5));
 float fade=smoothstep(0.,.12,u)*(1.-smoothstep(.9,1.,u));
 float light=strand*(.15+.85*sweep)+arrow*.67;
 gl_FragColor=vec4(mix(vec3(.11,.8,.87),vec3(1.,1.,.85),min(1.,light)),fade*(.13+.85*light));
 }`,
});
export function updraft(base, top) {
	const mesh = new T.Mesh(
		new T.TubeGeometry(currentPath(base, top), 26, 0.72, 12, false),
		air,
	);
	mesh.renderOrder = 2;
	return mesh;
}

const palette = [
	0xff4830, 0xff8920, 0xffdd61, 0xffffe1, 0x4c373c, 0xe0bb83, 0x885d45,
	0x7feffc, 0xe8ffff, 0x87ffae,
];
const rock = new T.IcosahedronGeometry(1, 0),
	plank = new T.BoxGeometry();
const bright = new T.MeshBasicMaterial();
const ringShape = new T.RingGeometry(0.92, 1, 48);
const haloShape = new T.PlaneGeometry(1, 1);
const TAU = Math.PI * 2;
export function eventScene(scene, kind, n, land, bridge) {
	const root = new T.Group();
	scene.add(root);
	const roll = random(n.id * 3141 + 91);
	const center = V(n.x, n.y + 0.82, n.z);
	const base = land.position.clone();
	const cut = kind === "cut",
		quake = kind === "quake" || cut,
		fire = kind === "squall",
		rain = kind === "rain";
	const deck = bridge && spanShape(bridge[0], bridge[1]);
	if (cut && bridge) center.copy(deck.point(0.5));
	const flashes = fire
		? [
				[-1.45, 0.3, 0.44],
				[1.3, -0.7, 0.66],
				[0, 0.45, 0.89],
			]
		: [[0, 0, 0.48]];
	const matrix = new T.Object3D();
	const bits = new T.InstancedMesh(rock, bright, 512);
	bits.frustumCulled = false;
	root.add(bits);
	const boards = new T.InstancedMesh(plank, bright, 48);
	boards.frustumCulled = false;
	root.add(boards);
	const ringMat = new T.MeshBasicMaterial({
		color: fire ? 0xffaa3e : quake ? 0xffdf89 : 0x75fcf2,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
	});
	const ring = new T.Mesh(ringShape, ringMat);
	ring.rotation.x = -Math.PI / 2;
	ring.position.copy(center);
	root.add(ring);
	const glow = new T.ShaderMaterial({
		uniforms: {
			power: { value: 0 },
			tint: {
				value: new T.Color(fire ? 0xff7027 : quake ? 0xffc965 : 0x56e7ff),
			},
		},
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		vertexShader: `varying vec2 v; void main(){v=uv; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); gl_Position=projectionMatrix*mv;}`,
		fragmentShader: `varying vec2 v;uniform float power;uniform vec3 tint;void main(){float a=max(0.,1.-length(v-.5)*2.);gl_FragColor=vec4(tint,power*a*a);}`,
	});
	const halos = flashes.map(() => {
		const m = new T.Mesh(haloShape, glow);
		root.add(m);
		return m;
	});
	const particles = Array.from({ length: 130 }, () => [
		roll(),
		roll(),
		roll(),
		roll(),
	]);
	const shades = palette.map((c) => new T.Color(c));
	const add = (mesh, x, y, z, a, b, c, tint, rx = 0, ry = 0, rz = 0) => {
		if (a <= 0 || mesh.count >= mesh.instanceMatrix.count) return;
		matrix.position.set(center.x + x, center.y + y, center.z + z);
		matrix.rotation.set(rx, ry, rz);
		matrix.scale.set(a, b, c);
		matrix.updateMatrix();
		mesh.setMatrixAt(mesh.count, matrix.matrix);
		mesh.setColorAt(mesh.count++, shades[tint]);
	};
	const start = performance.now();
	function update(now) {
		const t = Math.max(0, (now - start) / 1000),
			fade = Math.min(1, (2.1 - t) * 2.6);
		bits.count = boards.count = 0;
		if (t >= 2.1) {
			end();
			return false;
		}
		const elapsed = Math.max(0, t - (fire ? 0.88 : 0.42));
		ring.visible = elapsed > 0;
		ring.scale.setScalar(0.32 + Math.sqrt(elapsed) * 6.4);
		ringMat.opacity = Math.max(0, 0.9 - elapsed * 1.1);
		glow.uniforms.power.value = (fire ? 1.5 : 0.65) * fade;
		if (fire) {
			flashes.forEach(([x, z, hit], i) => {
				const dt = t - hit;
				const y = Math.max(0, -dt * 26);
				halos[i].position
					.copy(center)
					.add(V(x + y * 0.38, y + 0.5, z - y * 0.15));
				halos[i].scale.setScalar(dt < 0 ? 6 : Math.max(0, 14 - 12 * dt));
				for (let j = 0; j < 33; j++) {
					const v = y + j * 0.22 + Math.max(0, dt) * 12;
					const size =
						(1 - j / 34) * 0.65 * Math.max(0, 1 - 5 * Math.max(0, dt));
					add(
						bits,
						x + v * 0.38 + 0.11 * Math.sin(j * 4 + t * 18),
						v,
						z - v * 0.15,
						size,
						size * 1.8,
						size,
						j < 6 ? 3 : j < 18 ? 2 : 1,
						t * 4,
						j,
						j * 0.2,
					);
				}
				if (dt >= 0)
					particles.forEach(([a, b, c, d], j) => {
						const age = dt - c * 0.17;
						if (age < 0) return;
						const r = age * (2 + b * 5),
							h = age * (3 + 8 * d) - 9 * age * age;
						if (h < -0.4) return;
						const size = (0.045 + c * 0.16) * fade;
						add(
							bits,
							x + r * Math.cos(a * TAU),
							h,
							z + r * Math.sin(a * TAU),
							size,
							size * 1.5,
							size,
							j % 4,
							age * 4,
							j,
							age * 8,
						);
					});
			});
		} else {
			halos[0].position.copy(center);
			halos[0].scale.setScalar(6 + 5 * Math.sin(Math.min(1, t / 2) * Math.PI));
			if (quake) {
				const shock = Math.sin(Math.PI * Math.min(1, t / 1.9)) * fade;
				if (!cut)
					land.position
						.copy(base)
						.add(
							V(
								Math.sin(51 * t) * 0.34,
								Math.cos(39 * t) * 0.25,
								Math.cos(45 * t) * 0.28,
							).multiplyScalar(shock),
						);
				if (bridge) {
					const [p, q] = bridge,
						dir = q.clone().sub(p),
						yaw = -Math.atan2(dir.z, dir.x);
					const count = Math.min(48, deck.boards);
					for (let i = 0; i < count; i++) {
						const f = (i + 0.5) / count;
						const pos = deck.point(f).sub(center);
						const [u, v, w] = particles[i];
						const flight = Math.max(0, t - 0.13 - u * 0.22);
						add(
							boards,
							pos.x + flight * (w - 0.5) * 5,
							pos.y - 0.059 + flight * (3 + v * 6) - 12 * flight * flight,
							pos.z + flight * (u - 0.5) * 5,
							deck.length / count,
							0.118,
							0.814,
							i % 2 ? 5 : 6,
							flight * 5,
							yaw,
							flight * 4,
						);
					}
				}
			}
			particles.forEach(([a, b, c, d], j) => {
				const u = (t * (rain ? 1.36 : 0.72) + b) % 1;
				const angle = TAU * a + (quake || rain ? 0 : 4 * u);
				const r = quake ? 1 + c * 4 : rain ? 0.2 + c * 4 : 3.9 - 3.1 * u;
				const h = quake
					? Math.sin(u * Math.PI) * d * 4.8 * fade
					: rain
						? (1 - u) * 10
						: u * 6;
				const size =
					(quake ? 0.12 + 0.3 * d : rain ? 0.038 : 0.055 + 0.09 * c) *
					fade *
					Math.sin(u * Math.PI);
				add(
					bits,
					r * Math.cos(angle),
					h,
					r * Math.sin(angle),
					size,
					size * (rain ? 12 : quake ? 1 : 2.1),
					size,
					quake ? 4 + (j % 3) : 7 + (j % 3),
					quake ? t * 4 : 0,
					angle,
					quake ? t * 7 : rain ? 0.15 : 0.6,
				);
			});
		}
		for (const m of [bits, boards])
			if (m.count) {
				m.instanceMatrix.needsUpdate = true;
				m.instanceColor.needsUpdate = true;
			}
		return true;
	}
	function end() {
		land.position.copy(base);
		root.removeFromParent();
		bits.dispose();
		boards.dispose();
		ringMat.dispose();
		glow.dispose();
	}
	update(start);
	return { update, end };
}
