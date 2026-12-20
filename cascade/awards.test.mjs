import assert from "node:assert/strict";
import { awards } from "./awards.mjs";
import { decide } from "./captain.mjs";
import { deal, found } from "./peoples.mjs";
import { finishOrder, issue, newMatch, score } from "./routes.mjs";
// Whole games: everyone gets a different award with something to say.
for (const [seed, players, chance] of [[3, 2], [4, 3, true], [5, 4], [6, 4, true], [7, 10]]) {
	const g = found(newMatch(seed, players, null, players === 10 ? 12 : 8), deal(seed, players));
	Object.assign(g, { chance: !!chance, rollState: seed });
	assert.deepEqual(awards(g, []), []);
	while (!g.done) {
		const { id, order, count } = decide(g, "adaptive");
		assert.equal(issue(g, id, order, count).error, undefined);
		finishOrder(g);
	}
	const list = awards(g, g.ore.map((_, p) => score(g, p)));
	assert.equal(list.length, players);
	const titles = list.map((a) => a.title);
	assert.equal(new Set(titles).size, players, titles.join());
	for (const { text } of list) assert.ok(text.length < 44 && !/undefined|NaN|\b0 /.test(text), text);
	if (process.env.SHOW) console.log(list.map((a) => a.title + ": " + a.text).join("\n") + "\n");
}
// The last-placed player chooses first, and ties go to them.
const g = { done: true, tally: [{ taken: 5, built: 4 }, { taken: 5 }, {}] };
assert.deepEqual(awards(g, [9, 4, 1]).map((a) => a.title), ["Master builder", "Trailblazer", "Good sport"]);
assert.deepEqual(awards({ done: true }, []), []);
console.log("Awards for everyone passed");
