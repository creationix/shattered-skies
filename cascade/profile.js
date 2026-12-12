import { standardMaterial as original, tvMaterial as faceted } from "./mesh.js";
import * as T from "./vendor/three.module.js";

// Each case changes one feature relative to the same seeded scene and camera.
export function profile({ renderer, scene, camera, bg, world, draw, zoom }) {
	const gl = renderer.getContext();
	const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
	console.log("PROF timerQuery=" + !!ext);
	const ratio = renderer.getPixelRatio();
	const solid = world.flatMap((w) => [w.mesh, w.decor]);
	const effects = world.flatMap((w) =>
		w.group.children.filter(
			(o) => o !== w.mesh && o !== w.decor && o !== w.grid && o !== w.border,
		),
	);
	const restore = solid[0].material === faceted ? "combined" : "full";
	const basic = new T.MeshBasicMaterial({
		vertexColors: true,
		side: T.DoubleSide,
	});
	const diffuse = new T.MeshLambertMaterial({
		vertexColors: true,
		side: T.DoubleSide,
		flatShading: true,
	});

	const compare = new URLSearchParams(location.search).has("compare");
	const cases = compare
		? [
				"full",
				"encoded",
				"encodedLast",
				"lambert",
				"combined",
				"fullAgain",
				"close",
				"closeEncoded",
				"closeLambert",
				"closeCombined",
				"closeAgain",
			]
		: [
				"full",
				"noSky",
				"skyLast",
				"noEffects",
				"noShadow",
				"diffuse",
				"unlit",
				"noDecor",
				"skyOnly",
				"clear",
				"720p",
				"fullAgain",
				"close",
				"closeDiffuse",
				"closeUnlit",
				"closeNoShadow",
				"close720p",
				"closeAgain",
			];
	let index = 0,
		start,
		prev,
		cpu = [],
		dt = [],
		warm = 0,
		queries = [],
		gpu = [];
	function setup(name) {
		const close = name.startsWith("close");
		const variant = name.replace("close", "").toLowerCase();
		zoom(close ? 0.48 : 1);
		if (
			renderer.getPixelRatio() !==
			(variant === "720p" ? (ratio * 2) / 3 : ratio)
		)
			renderer.setPixelRatio(variant === "720p" ? (ratio * 2) / 3 : ratio);
		bg.visible = !["nosky", "clear"].includes(variant);
		for (const w of world)
			if (w.border) w.border.visible = !["skyonly", "clear"].includes(variant);
		bg.encodeSky(["encoded", "encodedlast", "combined"].includes(variant));
		const last = ["skylast", "encodedlast", "combined"].includes(variant);
		bg.renderOrder = last ? 500 : -500;
		bg.material.depthTest = last;
		for (const obj of solid) {
			obj.visible = !["skyonly", "clear"].includes(variant);
			obj.receiveShadow = variant !== "noshadow";
			obj.material = ["lambert", "combined"].includes(variant)
				? faceted
				: variant === "unlit"
					? basic
					: variant === "diffuse"
						? diffuse
						: original;
		}
		if (variant === "nodecor") world.forEach((w) => (w.decor.visible = false));
		effects.forEach(
			(m) => (m.visible = !["noeffects", "skyonly", "clear"].includes(variant)),
		);
		start = prev = 0;
		warm = 10;
		dt = [];
		cpu = [];
		gpu = [];
	}
	const avg = (a) =>
		a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null;
	const percentile = (a, f) =>
		+a
			.slice()
			.sort((x, y) => x - y)
			[Math.floor(a.length * f)].toFixed(2);
	function tick(t) {
		const now = performance.now();
		if (warm > 0) {
			warm--;
			draw(t);
			return;
		}
		if (!start) start = prev = now;
		else {
			dt.push(now - prev);
			prev = now;
		}
		if (ext) {
			while (
				queries.length &&
				gl.getQueryParameter(queries[0][0], gl.QUERY_RESULT_AVAILABLE)
			) {
				const [q, which] = queries.shift();
				if (which === index && !gl.getParameter(ext.GPU_DISJOINT_EXT))
					gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
				gl.deleteQuery(q);
			}
			const q = gl.createQuery();
			queries.push([q, index]);
			gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
		}
		const before = performance.now();
		draw(t);
		cpu.push(performance.now() - before);
		if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT);
		if (now - start < 1850 || dt.length < 25) return;
		const { triangles, calls } = renderer.info.render;
		console.log(
			"PROF " +
				JSON.stringify({
					name: cases[index],
					n: dt.length,
					hz: +(1000 / avg(dt)).toFixed(1),
					ms: avg(dt),
					p95: percentile(dt, 0.95),
					js: avg(cpu),
					gpu: avg(gpu),
					calls,
					triangles,
				}),
		);
		if (++index < cases.length) setup(cases[index]);
		else {
			setup(restore);
			basic.dispose();
			diffuse.dispose();

			for (const [q] of queries) gl.deleteQuery(q);
			renderer.setAnimationLoop(draw);
			console.log("PROF done");
		}
	}
	setup(cases[0]);
	renderer.setAnimationLoop(tick);
}
