import { createGzip } from "node:zlib";
import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";
import {
	createWriteStream,
	mkdirSync,
	writeFileSync,
	readFileSync,
} from "node:fs";
import {
	Worker,
	isMainThread,
	parentPort,
	workerData,
} from "node:worker_threads";
import { modes, world, simulate } from "./match.mjs";
import { createHash } from "node:crypto";

import { fileURLToPath } from "node:url";
const opts = {
	variant: "v4",
	combat: "fixed",
	trial: "0",
	seating: "balanced",
	truce: "2",
	bonus: "",
	offset: "0",
	start: "10000",
	seeds: "2000",
	jobs: String(Math.min(4, availableParallelism())),
	schedule: "mirror",
	modes: Object.keys(modes).join(","),
	bots: "classic,adaptive",
	out: "balance/runs/" + Date.now(),
};
import { captains } from "../captain.mjs";
const allowed = [...Object.keys(captains), "independent"];
function configurations(args, mode, seed) {
	const n = modes[mode].players,
		b = args.bots;
	if (args.schedule === "mirror") return b.map((bot) => Array(n).fill(bot));
	if (args.schedule === "replay") return [b];
	const all = [];
	function fill(a) {
		if (a.length === n) {
			all.push(a);
			return;
		}
		for (const x of b)
			if (args.schedule === "all" || !a.includes(x)) fill([...a, x]);
	}
	fill([]);
	if (!all.length) throw Error("Need at least as many strategies as seats");
	if (args.schedule === "rotate") {
		// Draw a reproducible roster without replacement. Rotate it so everyone
		// on that roster gets precisely one turn as each color on this map.
		const v = mix(seed + n * 2347);
		const row = all[v % all.length];
		return row.map((_, i) => row.slice(i).concat(row.slice(0, i)));
	}
	return all;
}
function mix(x) {
	x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
	x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
	return (x ^ (x >>> 16)) >>> 0;
}
if (isMainThread) {
	const { values } = parseArgs({
		options: Object.fromEntries(
			Object.entries(opts).map(([key, d]) => [
				key,
				{ type: "string", default: d },
			]),
		),
	});
	if (!["fixed", "chance"].includes(values.combat))
		throw Error("Unknown combat");
	if (!["original", "balanced"].includes(values.seating))
		throw Error("Unknown seating");
	if (!["v1", "v2", "v3", "v4", "v5"].includes(values.variant))
		throw Error("Choose v1, v2, v3 or v4");
	const args = { ...values, balanced: values.seating === "balanced" };
	for (const k of ["start", "seeds", "jobs", "truce", "trial"]) {
		args[k] = Number(args[k]);
		if (
			!Number.isSafeInteger(args[k]) ||
			args[k] < (k === "seeds" || k === "jobs" ? 1 : 0)
		)
			throw Error("Invalid " + k);
	}
	for (const [key, valid] of [
		["modes", Object.keys(modes)],
		["bots", allowed],
	]) {
		args[key] = args[key].split(",");
		if (
			args.schedule !== "replay" &&
			new Set(args[key]).size !== args[key].length
		)
			throw Error("Duplicate " + key);
		for (const item of args[key])
			if (!valid.includes(item)) throw Error("Unknown " + key + ": " + item);
	}
	if (
		!["mirror", "rotate", "permutations", "all", "replay"].includes(
			args.schedule,
		)
	)
		throw Error("Unknown schedule");
	if (!/^[0-9]{0,4}$/.test(args.bonus) || !/^([0-3]|cycle)$/.test(args.offset))
		throw Error("Invalid bonus or offset");
	if (args.schedule === "replay") {
		if (args.offset === "cycle") throw Error("Choose one offset for replay");
		if (args.modes.length !== 1) throw Error("Specify one mode");
		const game = simulate(
			world(args.start),
			args.modes[0],
			args.bots,
			(step) => console.log(JSON.stringify(step)),
			{ ...args, offset: Number(args.offset) },
		);
		console.log(JSON.stringify(game));
		process.exitCode = 0;
	} else {
		const dir = args.out;
		mkdirSync(dir, { recursive: true });
		const hashes = {};
		for (const file of [
			"balance/run.mjs",
			"balance/match.mjs",
			"captain.mjs",
			"encantis/module.js",
			"encantis/terrain.js",
			"encantis/terrain.wasm.js",
			"encantis/tactics.wasm.js",
			"routes.mjs",
			"plots.mjs",
			"world.js",
			"town.js",
			"mesh.js",
			"crossing.js",
		]) {
			hashes[file] = createHash("sha256")
				.update(readFileSync(new URL("../" + file, import.meta.url)))
				.digest("hex");
		}
		const meta = { ...args, hashes, node: process.version };
		writeFileSync(dir + "/config.json", JSON.stringify(meta, null, 2), {
			flag: "wx",
		});
		const log = createGzip({ level: 1 }),
			file = createWriteStream(dir + "/games.ndjson.gz", { flags: "wx" });
		log.pipe(file);
		file.on("finish", () =>
			writeFileSync(
				dir + "/complete.json",
				JSON.stringify({ total, seeds: done, simulations }),
			),
		);
		const start = performance.now();
		let cursor = 0,
			done = 0,
			total = 0,
			next = 0,
			simulations = 0;
		const pending = new Map();
		for (let j = 0; j < Math.min(args.jobs, args.seeds); j++) {
			const w = new Worker(fileURLToPath(import.meta.url), {
				workerData: args,
			});
			const send = () =>
				cursor < args.seeds
					? w.postMessage(args.start + cursor++)
					: w.postMessage(null);
			w.on("message", ({ index, rows, played }) => {
				simulations += played;
				pending.set(index, rows);
				while (pending.has(next)) {
					const batch = pending.get(next);
					pending.delete(next++);
					total += batch.length;
					log.write(batch.join("\n") + "\n");
				}
				if (++done % 200 === 0 || done === args.seeds)
					console.log(
						done,
						"maps",
						total,
						"games",
						Math.round((performance.now() - start) / 100) / 10,
						"s",
					);
				if (cursor < args.seeds && log.writableNeedDrain)
					log.once("drain", send);
				else send();
				if (done === args.seeds) log.end();
			});
			send();
		}
	}
} else {
	const args = workerData;
	parentPort.on("message", (seed) => {
		if (seed == null) {
			parentPort.close();
			return;
		}
		const map = world(seed),
			rows = [],
			cache = new Map();
		for (const mode of args.modes) {
			for (const lineup of configurations(args, mode, seed)) {
				// Free modes with identical seats only change which controller is human.
				for (const offset of args.offset === "cycle"
					? lineup.map((_, i) => i)
					: [Number(args.offset)]) {
					const k =
						offset +
						(["practice", "alliance"].includes(mode) ? mode : "free") +
						":" +
						lineup.join();
					if (!cache.has(k))
						cache.set(
							k,
							simulate(map, mode, lineup, null, {
								offset,
								bonus: args.bonus,
								truce: args.truce,
								balanced: args.balanced,
								combat: args.combat,
								trial: args.trial,
								variant: args.variant,
							}),
						);
					rows.push(JSON.stringify({ ...cache.get(k), mode }));
				}
			}
		}
		parentPort.postMessage({
			index: seed - args.start,
			rows,
			played: cache.size,
		});
	});
}
