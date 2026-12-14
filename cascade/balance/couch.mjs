// Run this same file against each checkout to compare paired maps, seats and rolls.
import {
	newMatch,
	seatMap,
	issue,
	winners,
	points,
	maxActions,
	neutral,
} from "../routes.mjs";
import { stormChoices, resolveStorm } from "../storms.mjs";
import { decide } from "../captain.mjs";
import { surveyIsland } from "../crossing.js";
const count = Number(process.argv[2] || 250),
	size = Number(process.argv[3] || 4),
	length = Number(process.argv[4]) || 10;
const styles = [
	"adaptive",
	"raider",
	"builder",
	"warden",
	"opportunist",
	"patient",
	"adaptive",
	"raider",
	"builder",
	"warden",
].slice(0, size);
const reports = new Map();
for (let seed = 26000; seed < 26000 + count; seed++) {
	const world = newMatch(seed, size, null, length);
	for (const n of world.nodes) surveyIsland(world, n);
	for (const chance of [false, true])
		for (let rotation = 0; rotation < size; rotation++) {
			const g = seatMap(world, size, null, true, "v4");
			if (process.argv.includes("--open"))
				for (const e of g.edges) delete e.broken;
			Object.assign(g, {
				chance,
				secondChances: true,
				autoWeather: !process.argv.includes("--calm"),
				fullWildWeather: process.argv.includes("--full-weather"),
				rollState: Math.imul(seed, 773) + rotation,
				captains: styles.map((_, i) => styles[(i + rotation) % size]),
			});
			const key = chance ? "high" : "predictable";
			if (!reports.has(key))
				reports.set(key, {
					games: 0,
					adjacent: 0,
					early: 0,
					anyOut: 0,
					close: 0,
					comeback: 0,
					changed: 0,
					attacks: 0,
					events: 0,
					between: 0,
					lowerTurns: 0,
					noReturn: 0,
					isolated: 0,
					automatic: 0,
					weatherKinds: {},
					donate: 0,
					cut: 0,
					repair: 0,
					blended: Array(size).fill(0),
					banked: Array(size).fill(0),
					bySeat: Array(size).fill(0),
					byStyle: {},
				});
			const r = reports.get(key);
			r.games++;
			r.adjacent += Number(
				g.edges.some(
					(e) => e.kind === "bridge" && g.nodes[e.a].home && g.nodes[e.b].home,
				),
			);
			const bank = Array(size).fill(0);
			let n = 0,
				early = false,
				half,
				leader,
				changed = false;
			while (!g.done) {
				if (++n > size * g.roundLimit * (maxActions + 1))
					throw Error("Stalled");
				const round = g.round,
					player = g.player;
				const w = stormChoices(g)[0];
				if (w) {
					resolveStorm(g, w);
					if (w.kind !== "skip") r.events++;
				} else {
					// Every tier connects horizontally, counting repairable bridges.
					// Downhill falls connect consecutive tiers. Can this army ever get back up
					// on the current map, ignoring resistance and costs?
					if (g.orders === 2 && !g.donations) {
						let top = 3,
							enemy = -1;
						for (const land of g.nodes)
							if (land.owner === player) top = Math.min(top, land.tier);
							else if (land.owner !== neutral)
								enemy = Math.max(enemy, land.tier);
						if (top > 0) {
							r.lowerTurns++;
							while (
								top > 0 &&
								g.edges.some((e) => e.updraft && g.nodes[e.b].tier === top)
							)
								top--;
							if (top > 0) r.noReturn++;
							if (top > enemy) r.isolated++;
						}
					}
					// An optional last-round spending cap, applied only after relief eligibility.
					if (process.argv.includes("--cap") && round === g.roundLimit)
						g.donations = 2;
					const { id, order, count } = decide(g);
					const attack =
						order.type === "move" &&
						!order.aid &&
						g.nodes[order.to].owner !== neutral &&
						g.nodes[order.to].owner !== g.player;
					if (attack) r.attacks++;
					if (["cut", "repair", "donate"].includes(order.type)) r[order.type]++;
					const result = issue(g, id, order, count);
					if (result.error) throw Error(result.error);
				}
				if (round === g.roundLimit && (player !== g.player || g.done))
					bank[player] = points(g, player);
				if (round !== g.round) {
					r.between++;
					if (g.wildWeather) {
						r.automatic++;
						const k = g.wildWeather.kind;
						r.weatherKinds[k] = (r.weatherKinds[k] || 0) + 1;
					}
				}
				if (round !== g.round || g.done) {
					const scores = g.ore.map((_, i) => points(g, i)),
						max = Math.max(...scores),
						top = scores.indexOf(max);
					if (round <= 5 && scores.includes(0)) early = true;
					if (round === 5 && !g.done) half = scores;
					if (scores.lastIndexOf(max) === top) {
						if (leader != null && leader !== top) changed = true;
						leader = top;
					}
				}
			}
			const win = winners(g),
				scores = g.ore.map((_, i) => points(g, i)).sort((a, b) => b - a);
			r.early += Number(early);
			r.anyOut += Number(scores.includes(0));
			r.close += Number(scores[0] - scores[1] <= 3);
			r.changed += Number(changed);
			r.comeback += Number(
				!!half && win.some((i) => Math.max(...half) - half[i] >= 3),
			);
			// Rescore identical moves. The captains still optimize for the live rules.
			for (const k of ["banked", "blended"]) {
				const blend = g.ore.map((_, i) =>
					g.round < g.roundLimit
						? points(g, i)
						: bank[i] + (k === "banked" ? 0 : points(g, i)),
				);
				const winners2 = blend.flatMap((n, i) =>
					n === Math.max(...blend) ? [i] : [],
				);
				for (const i of winners2) r[k][i] += 1 / winners2.length;
			}
			for (const i of win) {
				r.bySeat[i] += 1 / win.length;
				const s = g.captains[i];
				r.byStyle[s] = (r.byStyle[s] || 0) + 1 / win.length;
			}
		}
}
for (const [k, r] of reports)
	console.log(
		k,
		JSON.stringify(r, (_, v) => (typeof v === "number" ? +v.toFixed(3) : v)),
	);
