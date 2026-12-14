// One group of Adaptive players can invest in a clock. Both groups may
// capture and use one. Swap the seats and repeat with the same roll streams.
import { newMatch, issue, winners, maxActions } from "../routes.mjs";
import { surveyIsland } from "../crossing.js";
import { decide } from "../captain.mjs";
import { plans, total } from "../plots.mjs";
import { stormChoices, resolveStorm } from "../storms.mjs";
const [cost = plans.Clock.cost, samples = 80, first = 8300] = process.argv
	.slice(2)
	.map(Number);
const original = plans.Clock.cost;
for (const [players, rounds] of [
	[4, 10],
	[4, 20],
	[10, 20],
]) {
	let games = 0,
		built = 0,
		changed = 0,
		share = 0,
		firstWon = 0,
		firstRound = 0,
		bonus = 0,
		complete = 0;
	for (
		let seed = first;
		seed < first + (players === 10 ? Math.ceil(samples / 3) : samples);
		seed++
	) {
		const start = newMatch(seed, players, null, rounds);
		for (const n of start.nodes) surveyIsland(start, n);
		for (let flip = 0; flip < 2; flip++)
			for (const chance of [true, false]) {
				const enabled = (p) => p % 2 === flip;
				const g = structuredClone(start);
				Object.assign(g, {
					chance,
					rollState: seed * 971,
					secondChances: true,
					captains: Array(players).fill("adaptive"),
				});
				let builder = null,
					steps = 0;
				while (!g.done) {
					if (++steps > players * rounds * (maxActions + 1))
						throw Error("loop");
					const storms = stormChoices(g);
					if (storms.length) {
						resolveStorm(g, storms[0]);
						continue;
					}
					plans.Clock.cost = enabled(g.player) ? cost : Infinity;
					const { id, order, count } = decide(g);
					plans.Clock.cost = cost;
					const p = g.player,
						target = g.nodes[order.to],
						clock = target && total(target, "Clock");
					const result = issue(g, id, order, count);
					if (result.error) throw Error(result.error);
					if (order.plan?.kind === "Clock") {
						built++;
						if (builder === null) {
							builder = p;
							firstRound += g.round - Number(p > g.player);
						}
					}
					if (clock && result.wins && !result.friendly) changed++;
					if (g.player !== p && g.orders === 3) bonus++;
				}
				const w = winners(g);
				share += w.filter(enabled).length / w.length;
				games++;
				if (builder !== null) {
					complete++;
					if (w.includes(builder)) firstWon += 1 / w.length;
				}
			}
	}
	plans.Clock.cost = original;
	console.log(
		JSON.stringify({
			players,
			rounds,
			cost,
			games,
			complete,
			built,
			changed,
			bonus,
			firstRound: firstRound / complete,
			firstWon: firstWon / complete,
			share: share / games,
		}),
	);
}
