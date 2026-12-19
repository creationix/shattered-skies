// The soldiers must walk everywhere they go, whatever the player changes.
import assert from "node:assert/strict";
import * as T from "./vendor/three.module.js";
import { V } from "./mesh.js";
const pen = new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
globalThis.innerHeight = 800;
const { battlefield } = await import("./battle.js");
const at = (n) => V(n.x, 0, n.z);
const target = { id: 0, x: 0, z: 0 },
	west = { id: 1, x: -9, z: 0 },
	north = { id: 2, x: 0, z: -9 };
const land = {
	heart: at,
	open: (n) =>
		Array.from({ length: 36 }, (_, i) =>
			at(n).add(V((i % 6) * 0.5 - 1.25, 0, floor(i / 6) * 0.5 - 1.25)),
		),
	road(n) {
		const from = at(n).multiplyScalar(7 / 9),
			to = at(n).multiplyScalar(2 / 9);
		return {
			at: (d) => from.clone().lerp(to, d / 5),
			length: 5,
			across: n === west ? V(0, 0, 1) : V(1, 0, 0),
		};
	},
};
const { floor } = Math;
const scene = new T.Scene(),
	camera = new T.OrthographicCamera();
camera.position.set(0, 20, 20);
camera.lookAt(0, 0, 0);
const army = battlefield(scene, false, land);
let cloth;
scene.traverse((o) => (cloth ??= o.isInstancedMesh ? o : undefined));
// Every soldier of the attackers, as places on the ground.
const places = () => {
	const m = new T.Matrix4(),
		list = [];
	for (let i = 0; i < cloth.count; i++) {
		cloth.getMatrixAt(i, m);
		const p = V().setFromMatrixPosition(m);
		list.push(p.setY(0));
	}
	return list;
};
const side = (node, units, count) => ({ node, edge: {}, units, count, color: "#f00" });
const view = (sides, lost = 2) => ({
	target,
	friendly: false,
	sides,
	guard: { units: 4, armor: 0, color: "#00f" },
	outcome: { wins: true, lost, killed: 4, upset: false },
});
let t = 1000;
const draw = (n = 1) => {
	for (let i = 0; i < n; i++) army.draw((t += 16), camera, 40);
};
const jump = (before) =>
	Math.max(...places().map((p) => Math.min(...before.map((q) => p.distanceTo(q)))));
// The big island sends nobody after all: it goes last, then leaves the fight.
army.show(view([side(north, 40, 30), side(west, 8, 7)]));
draw(200);
let before = places();
army.show(view([side(west, 8, 7), side(north, 40, 0)]));
draw();
assert(jump(before) < 0.5, "soldiers jumped when the sides changed order");
assert.equal(places().length, before.length, "the figures were dealt again");
draw(200);
before = places();
t = performance.now();
army.play(view([side(west, 8, 7)]));
draw();
assert(jump(before) < 0.5, "soldiers jumped when the fight began");
army.clear();
draw();
assert(!army.active());
console.log("Soldiers keep their places passed");
