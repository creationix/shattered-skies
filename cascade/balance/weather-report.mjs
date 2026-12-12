import { readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { world } from "./match.mjs";
import { play } from "./weather.mjs";

function load(path, front) {
	const {
		start,
		count,
		games,
		totals,
		front: isFront,
	} = JSON.parse(readFileSync(path));
	assert.equal(front, isFront);
	assert.equal(games, count * (front ? 24 : 112));
	const keep =
		"games gifts acted expanded lasting returned relost offerGames donorWin noGiftWin leaderControl leaderWin cageDiff early close swing skipped spentStuck storms deadStorms afterLowOdds raider adaptive warden builder proofGames byEight stuckByEight firstProof uncertainty".split(
			" ",
		);
	for (const key in totals)
		for (const prop in totals[key])
			if (!keep.includes(prop)) delete totals[key][prop];
	return { start, count, games, totals };
}
const main = load(process.argv[2], false),
	front = load(process.argv[3], true);
const story = {};
for (const rule of ["narrow", "cheap", "harbor"]) {
	const history = [];
	const a = play(
		world(11027),
		["adaptive", "raider", "builder", "warden"],
		"fixed",
		rule,
		{
			trace: (e) => {
				if (e.scores) history.push(e.scores);
			},
		},
	);
	assert.deepEqual(history.at(-1), a.final);
	story[rule] = history;
}
const data = JSON.stringify({ main, front, story }).replaceAll("<", "\\u003c");
writeFileSync(
	"balance/Weather.html",
	readFileSync("balance/weather-template.html", "utf8").replace(
		"/*DATA*/",
		() => data,
	),
);
