// Play craft games between captains and print one JSON line of totals.
// node balance/crafts.mjs <players or team preset> <first seed> <count> <path> [rounds]
// The path is what one rotating seat must learn, in order: "free" lets it
// choose, "none" forbids crafts to that seat and "off" to everybody. Level
// rewards such as "militia+gardens" make that seat always pick them, and
// "flat" makes it ignore levels when choosing what to build.
// PEOPLES deals a people to each seat. Name one to give it to everybody.
import { issue, newMatch, winners, score, owned, maxActions, roundLimit, versus } from "../routes.mjs";
import { corps } from "../corps.mjs";
import { crafts, unready } from "../crafts.mjs";
import { rewards } from "../levels.mjs";
import { surveyIsland } from "../crossing.js";
import { stormChoices, resolveStorm } from "../storms.mjs";
import { decide } from "../captain.mjs";
import { deal, found, people } from "../peoples.mjs";
const [, , players, first, count, path = "free", rounds] = process.argv;
const preset = versus[players] ? players : null,
	P = preset ? versus[preset].players : +players;
const t = {
	path, games: 0, wins: 0, seat: Array(P).fill(0), changes: 0, margin: 0, close: 0, outs: 0,
	conquest: 0, learned: {}, learners: {}, openings: {}, holders: {}, heights: {}, trained: {}, engine: {}, when: {}, total: 0, sets: {}, peoples: {},
};
const add = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
for (let seed = +first; seed < +first + +count; seed++) {
	const g = newMatch(seed, P, preset, rounds ? +rounds : P === 10 ? 20 : 10);
	for (const n of g.nodes) surveyIsland(g, n);
	Object.assign(g, {
		secondChances: true,
		chance: false,
		captains: Array(P).fill("adaptive"),
		rollState: (seed * 971) >>> 0,
	});
	const { PEOPLES } = process.env;
	const folks = deal(seed, P);
	if (PEOPLES) found(g, /deal|start/.test(PEOPLES) ? folks : Array(P).fill(PEOPLES));
	if (process.env.NOTROOP) for (const n of Object.values(corps)) if (process.env.NOTROOP === n.craft) n.craft = "";
	// "start" keeps the first craft and leaves out the power and the troop.
	if (PEOPLES === "start") g.crafts.forEach((known) => known.pop());
	if (path === "off") delete g.crafts;
	// STILL=1 leaves the Great Engine out.
	if (process.env.STILL) for (const n of g.nodes) delete n.engine;
	// OPEN=1 plays the rules from before crafts unlocked buildings, bridges and extra actions.
	if (process.env.OPEN) delete g.gated;
	for (const [p, n] of (process.env.SEATS ?? "").split(",").entries())
		if (p < P) g.ore[p] += +n;
	const words = path.split("+"),
		picks = words.filter((id) => rewards[id]);
	const hero = seed % P,
		plan = picks.length || ["free", "off", "flat"].includes(path)
			? null
			: path === "none" ? [] : words;
	const opening = Array(P).fill("");
	let seen = false,
		steps = 0,
		top = -1;
	while (!g.done) {
		if (++steps > P * roundLimit(g) * (maxActions + 1)) throw Error("loop " + seed);
		const storms = stormChoices(g);
		if (storms.length) {
			resolveStorm(g, storms[0]);
			continue;
		}
		const p = g.player,
			round = g.round;
		let move;
		if (plan && p === hero) {
			const next = plan.find((id) => !g.crafts[p].includes(id));
			if (next && !unready(g, next))
				move = { id: owned(g)[0].id, order: { type: "learn", craft: next } };
			else {
				const was = g.learned;
				g.learned = true;
				move = decide(g);
				if (was === undefined) delete g.learned;
			}
		} else {
			move = decide(g, path === "flat" && p === hero ? "flat" : "adaptive");
		}
		const offered = move.order.reward;
		if (offered) {
			if (p === hero)
				move.order.reward =
					picks.find((id) => rewards[id].level === rewards[offered].level) ?? offered;
			add(t.learned, move.order.reward);
			add(t.when, move.order.reward, round);
		}
		const { id, order } = move;
		if (process.env.PLAIN && order.unit) delete order.unit;
		const target = g.nodes[order.to];
		if (round === 1 && opening[p].split(">").length < 3)
			opening[p] += (opening[p] && ">") + (order.craft ?? order.plan?.kind ?? (target ? target.kind : order.type));
		const r = issue(g, id, order, move.count);
		if (target?.engine !== undefined && r.wins) {
			add(t.engine, "captures");
			if (!seen) add(t.engine, "first", round);
			seen = true;
		}
		if (r.error) throw Error(r.error + JSON.stringify([seed, id, order, move.count]));
		if (order.type === "recruit") {
			const unit = order.unit ?? "troops";
			add(t.trained, unit);
		}
		if (order.craft) {
			add(t.learned, order.craft);
			add(t.when, order.craft, round);
		}
		if (g.round !== round) {
			const s = g.ore.map((_, q) => score(g, q)),
				m = Math.max(...s);
			const lead = s.indexOf(m) === s.lastIndexOf(m) ? s.indexOf(m) : -1;
			if (lead >= 0) {
				if (top >= 0 && top !== lead) t.changes++;
				top = lead;
			}
		}
	}
	const w = winners(g);
	const engine = g.nodes.find((n) => n.engine !== undefined);
	if (engine) {
		add(t.engine, "taken", Number(engine.owner < P));
		add(t.engine, "won", Number(w.includes(engine.owner)) / w.length);
	}
	for (const p of w) {
		t.seat[p] += 1 / w.length;
		if (p === hero) t.wins += 1 / w.length;
	}
	for (let p = 0; p < P; p++) {
		add(t.openings, opening[p]);
		if (!owned(g, p).length) t.outs++;
		const known = g.crafts?.[p] ?? [];
		t.total += known.length;
		const folk = PEOPLES === "start" ? folks[p] : people(g, p);
		if (folk) {
			const row = (t.peoples[folk] ??= { games: 0, wins: 0, score: 0 });
			row.games++;
			row.score += score(g, p);
			if (w.includes(p)) row.wins += 1 / w.length;
		}
		const held = owned(g, p).flatMap((n) => n.rewards ?? []);
		for (const id of new Set(held)) {
			t.learners[id] ??= 0;
			add(t.holders, id);
			if (w.includes(p)) t.learners[id] += 1 / w.length;
		}
		add(t.heights, Math.max(0, ...owned(g, p).map((n) => n.rewards?.length ?? 0)) + 1);
		const set = [...known].sort().join("+") || "nothing";
		t.sets[set] ??= [0, 0];
		t.sets[set][0]++;
		if (w.includes(p)) t.sets[set][1] += 1 / w.length;
		for (const id of Object.keys(crafts))
			if (known.includes(id)) {
				t.learners[id] ??= 0;
				if (w.includes(p)) t.learners[id] += 1 / w.length;
			}
	}
	const s = g.ore.map((_, q) => score(g, q)).sort((a, b) => b - a);
	t.margin += s[0] - s[1];
	// Within a tenth of the winner is a close game.
	if (s[1] >= 0.9 * s[0]) t.close++;
	if (g.round < roundLimit(g)) t.conquest++;
	t.games++;
}
console.log(JSON.stringify(t));
