// Compare two captain versions on identical worlds. Swap all seats in the
// second game so turn order, terrain and starting resources balance out.
import { pathToFileURL } from "node:url";
import { decide as next } from "../captain.mjs";
import {
	newMatch,
	maxActions,
	issue,
	winners,
	points,
	roundLimit,
} from "../routes.mjs";
import { surveyIsland } from "../crossing.js";
import { stormChoices, resolveStorm } from "../storms.mjs";
const [, , reference, first = "6500", sample] = process.argv;
const start = Number(first);
if (
	!reference ||
	!Number.isSafeInteger(start) ||
	(sample && (!Number.isSafeInteger(+sample) || +sample < 1))
)
	throw Error(
		"Usage: node balance/faceoff.mjs path/to/previous/captain.mjs [firstSeed] [seedsPerSize]",
	);
const { decide: before } = await import(pathToFileURL(reference));
for (const [players, N] of [
	[2, 200],
	[4, 120],
	[10, 40],
]) {
	const tally = [false, true].map(() => ({
		share: 0,
		margin: 0,
		chains: 0,
		ends: [0, 0],
		games: 0,
	}));
	for (let seed = start; seed < start + (sample ? +sample : N); seed++) {
		const world = newMatch(seed, players, null, players === 10 ? 20 : 10);
		for (const n of world.nodes) surveyIsland(world, n);
		for (let chance = 0; chance <= 1; chance++)
			for (let flip = 0; flip <= 1; flip++) {
				const g = structuredClone(world),
					t = tally[chance];
				Object.assign(g, {
					secondChances: true,
					chance: !!chance,
					captains: Array(players).fill("adaptive"),
					rollState: (seed * 971) >>> 0,
				});
				const modern = (p) => p % 2 === flip;
				let steps = 0;
				while (!g.done) {
					if (++steps > players * roundLimit(g) * (maxActions + 1))
						throw Error("loop");
					// Both versions use the same weather policy.
					const storms = stormChoices(g);
					if (storms.length) {
						resolveStorm(g, storms[0]);
						continue;
					}
					const use = modern(g.player);
					const { id, order, count, stance } = (use ? next : before)(g);
					if (stance === "Chain captures") t.chains++;
					if (order.type === "end") t.ends[+use]++;
					const r = issue(g, id, order, count);
					if (r.error) throw Error(r.error);
				}
				const w = winners(g);
				t.share += w.filter(modern).length / w.length;
				t.games++;
				for (let p = 0; p < players; p++)
					t.margin += ((modern(p) ? 1 : -1) * points(g, p)) / (players / 2);
			}
	}
	for (const [chance, t] of tally.entries())
		console.log(
			JSON.stringify({
				players,
				chance,
				games: t.games,
				winPct: (t.share * 100) / t.games,
				margin: t.margin / t.games,
				chains: t.chains,
				ends: t.ends,
			}),
		);
}
