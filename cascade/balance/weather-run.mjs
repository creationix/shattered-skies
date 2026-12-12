import {
	Worker,
	isMainThread,
	parentPort,
	workerData,
} from "node:worker_threads";
import { availableParallelism } from "node:os";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { world } from "./match.mjs";
import { play, rules } from "./weather.mjs";
import { strict as assert } from "node:assert";
const sum = (out, obj) => {
	for (const k in obj) out[k] = (out[k] || 0) + obj[k];
	return out;
};
const credit = (result, p) =>
	result.win.includes(p) ? 1 / result.win.length : 0;
function experiment(seed, front) {
	const map = world(seed);
	const stats = {};
	const roster = ["raider", "builder", "adaptive", "warden"];
	// Shuffle on each map, then rotate the roster through all four seats.
	let x = seed;
	for (let i = 3; i > 0; i--) {
		x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
		const j = Math.floor((x / 4294967296) * (i + 1));
		[roster[i], roster[j]] = [roster[j], roster[i]];
	}
	for (const combat of ["fixed", "chance"])
		for (let shift = 0; shift < 4; shift++) {
			const lineup = roster.slice(shift).concat(roster.slice(0, shift));
			const paired = {};
			for (const rule of front
				? ["narrow", "harbor", "farewell"]
				: Object.keys(rules)) {
				const key = combat + "-" + rule,
					group = (stats[key] ??= {});
				const a = (paired[rule] = play(
					map,
					lineup,
					combat,
					rule === "farewell" ? "harbor" : rule,
					{ front, farewell: rule === "farewell" },
				));
				sum(group, a.results);
				group.games = (group.games || 0) + 1;
				for (const i of a.win) sum(group, { [lineup[i]]: 1 / a.win.length });
				const original = paired.base ?? paired.narrow;
				sum(group, {
					different: +(original.win.join() !== a.win.join()),
					earlyDiff: a.results.early - original.results.early,
					closeDiff: a.results.close - original.results.close,
				});
				if (["cheap", "harbor", "farewell"].includes(rule)) {
					const reference = paired.narrow;
					assert.deepEqual(a.firstOffer, reference.firstOffer);
					if (a.firstOffer) {
						const { p, recipient, leaders } = a.firstOffer;
						const leaderWin = (result) =>
							leaders.reduce((sum, i) => sum + credit(result, i), 0);
						if (rule === "farewell")
							sum(group, {
								finalStormLeaderDiff: leaderWin(a) - leaderWin(paired.harbor),
								finalStormDonorDiff: credit(a, p) - credit(paired.harbor, p),
							});
						sum(group, {
							leaderWin: leaderWin(a),
							leaderControl: leaderWin(reference),
							leaderDiff: leaderWin(a) - leaderWin(reference),
						});
						sum(group, {
							offerGames: 1,
							donorWin: credit(a, p),
							noGiftWin: credit(reference, p),
							donorDiff: credit(a, p) - credit(reference, p),
							firstRevivalWin: credit(a, recipient),
							giftWinnerChange: +(a.win.join() !== reference.win.join()),
						});
					}
				}
				if (!front && ["base", "dead", "narrow", "harbor"].includes(rule)) {
					const seat = seed % 4;
					const alt = play(map, lineup, combat, rule, { cage: seat });
					sum(group, {
						cage: credit(alt, seat),
						normal: credit(a, seat),
						cageDiff: credit(alt, seat) - credit(a, seat),
						avoid: +(alt.results.overrides > 0),
						cageEarly: alt.results.early,
					});
				}
			}
		}
	return stats;
}
if (!isMainThread) {
	const rows = [];
	for (let i = workerData.id; i < workerData.count; i += workerData.jobs) {
		const seed = workerData.start + i;
		rows.push([seed, experiment(seed, workerData.front)]);
		if (rows.length % 50 === 0 && workerData.id === 0)
			parentPort.postMessage(rows.length * workerData.jobs);
	}
	parentPort.postMessage(rows);
} else {
	const start = Number(process.argv[2] || 20000),
		count = Number(process.argv[3] || 2000);
	const front = process.argv.includes("--front");
	const path =
		(process.argv[4] !== "--front" && process.argv[4]) ||
		"balance/runs/weather-" + start + "-" + Date.now() + ".json";
	mkdirSync(dirname(path), { recursive: true });
	assert.ok(
		Number.isSafeInteger(count) && count > 0 && Number.isSafeInteger(start),
	);
	const jobs = Math.min(count, 4, availableParallelism());
	const chunks = await Promise.all(
		Array.from(
			{ length: jobs },
			(_, id) =>
				new Promise((resolve, reject) => {
					const w = new Worker(new URL(import.meta.url), {
						workerData: { id, start, count, jobs, front },
					});
					w.on("message", (r) =>
						typeof r === "number" ? console.log(r, "maps") : resolve(r),
					);
					w.on("error", reject);
				}),
		),
	);
	const rows = chunks.flat().sort(([a], [b]) => a - b);
	const totals = {};
	for (const [, stats] of rows)
		for (const [k, s] of Object.entries(stats)) sum((totals[k] ??= {}), s);
	for (const [k, t] of Object.entries(totals)) {
		t.uncertainty = {};
		for (const metric of [
			"cageDiff",
			"donorDiff",
			"leaderDiff",
			"finalStormLeaderDiff",
			"finalStormDonorDiff",
			"earlyDiff",
			"closeDiff",
		]) {
			if (!(metric in t)) continue;
			const denominator = [
				"donorDiff",
				"leaderDiff",
				"finalStormLeaderDiff",
				"finalStormDonorDiff",
			].includes(metric)
				? "offerGames"
				: "games";
			const avg = t[metric] / t[denominator];
			const ss = rows.reduce(
				(acc, [, s]) =>
					acc + ((s[k][metric] || 0) - avg * (s[k][denominator] || 0)) ** 2,
				0,
			);
			if (count > 1)
				t.uncertainty[metric] =
					(1.96 * Math.sqrt((ss * count) / (count - 1))) / t[denominator];
		}
	}
	const games = Object.values(totals).reduce(
		(s, r) => s + r.games * (r.cage === undefined ? 1 : 2),
		0,
	);
	writeFileSync(
		path,
		JSON.stringify({ start, count, front, games, totals, rows }),
		{ flag: "wx" },
	);
	console.log(path, games, "games");
}
