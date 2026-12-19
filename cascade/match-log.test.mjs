import assert from "node:assert/strict";
import { surveyIsland } from "./crossing.js";
import { newMatch, issue, owned, winners } from "./routes.mjs";
import { decide } from "./captain.mjs";
import { resolveStorm, stormChoices } from "./storms.mjs";
import { newLog, turn, record, orderEvent, finishLog } from "./match-log.mjs";

// A complete JSON round trip must contain enough information to reproduce
// the result without running the bots a second time.
function board(players, length, preset) {
	const game = newMatch(724, players, preset, length);
	game.computers = Array(players).fill(true);
	game.captains = Array(players).fill("adaptive");
	game.secondChances = game.chance = true;
	game.rollState = 123;
	game.weatherState = 456;
	for (const n of game.nodes) surveyIsland(game, n);
	return game;
}
for (const [players, length, preset, passOnly] of [
	[4, 20, null],
	[4, 10, "alliance"],
	[10, 50, null],
	[10, 50, null, true],
]) {
	const g = board(players, length, preset);
	const log = newLog(g, "test");
	while (!g.done) {
		const before = turn(g);
		const choice = stormChoices(g)[0];
		if (choice) {
			resolveStorm(g, choice);
			record(log, before, { type: "weather", ...choice });
		} else {
			const { id, order, count } = passOnly
				? { id: owned(g)[0].id, order: { type: "end" } }
				: decide(g);
			const defender = g.nodes[order.to]?.owner;
			const result = issue(g, id, order, count);
			assert.equal(result.error, undefined);
			record(log, before, orderEvent(id, order, result, defender));
		}
		if (g.wildWeather) {
			log.turns.at(-1).wild = g.wildWeather;
			delete g.wildWeather;
		}
		assert.ok(log.turns.length <= players * length);
	}
	finishLog(log, g);
	const text = JSON.stringify(log);
	assert.ok(text.length < 524288);
	if (passOnly) assert.equal(log.turns.length, 500);
	const copy = JSON.parse(text);
	const replay = board(copy.players, copy.roundLimit, copy.preset);
	replay.rollState = copy.rollState;
	replay.weatherState = copy.weatherState;
	for (const row of copy.turns) {
		const { actions, wild, ...before } = row;
		assert.deepEqual(turn(replay), before);
		for (const action of actions) {
			if (action.type === "weather") resolveStorm(replay, action);
			else {
				const r = issue(replay, action.from, action, action.count);
				assert.equal(r.error, undefined);
				assert.equal(r.wins, action.wins);
				assert.equal(r.after, action.after);
			}
		}
		assert.deepEqual(replay.wildWeather, wild);
		delete replay.wildWeather;
	}
	assert.deepEqual(winners(replay), copy.finish.winners);
	assert.deepEqual(replay, g);
	console.log(
		players,
		"players",
		log.turns.length,
		"turns replayed",
		text.length,
		"bytes",
	);
}

// Finished games stay on the device, newest first and at most archiveSize.
{
	const store = new Map();
	globalThis.localStorage = {
		getItem: (k) => store.get(k) ?? null,
		setItem: (k, v) => {
			if (v.length > 4000) throw Error("Quota");
			store.set(k, String(v));
		},
	};
	const { keep, kept, archiveSize } = await import("./match-log.mjs");
	for (let i = 0; i < archiveSize + 3; i++) keep({ id: "g" + i, turns: [] });
	assert.equal(kept().length, archiveSize);
	assert.equal(kept()[0].id, "g" + (archiveSize + 2));
	keep({ id: "g5", turns: [] });
	assert.equal(kept().filter((game) => game.id === "g5").length, 1);
	keep({ id: "big", turns: Array(40).fill("x".repeat(90)) });
	assert.equal(kept()[0].id, "big"); // Older games make room for the newest.
	delete globalThis.localStorage;
	console.log("Finished games are kept on the device");
}
