import assert from "node:assert/strict";
import { crafts, price, recruits, unready } from "./crafts.mjs";
import { choices, generateMap, issue, migrate, newMatch, oreIncome, owned, points, preview, routes, seatMap, troopIncome } from "./routes.mjs";
import { armorBonus } from "./plots.mjs";
import { stroll } from "./craft-menu.js";
const learn = (craft) => ({ type: "learn", craft });
const g = newMatch(42, 4);
const home = owned(g)[0];
// The first craft is within reach on turn one. It takes ore and no action.
assert.equal(preview(g, home.id, learn("muster")).error, "Learn Harvest first");
assert.equal(preview(g, home.id, learn("juggling")).error, "Unknown craft");
assert.equal(preview(g, home.id, learn("prospecting")).error, "Need 1 more ore");
assert.equal(armorBonus(home), 1);
assert.equal(issue(g, home.id, learn("ramparts")).error, undefined);
assert.deepEqual([g.ore[0], g.orders, g.player], [0, 3, 0]);
assert.equal(armorBonus(home), 2);
g.ore[0] = 50;
assert.equal(preview(g, home.id, learn("harvest")).error, "One craft a turn");
// Rivals are unaffected, and a captured island changes its ways.
const rival = owned(g, 1)[0];
assert.equal(armorBonus(rival), 1);
const next = () => {
	delete g.learned;
	g.ore[0] = 50;
};
next();
const held = points(g, 0);
assert.equal(issue(g, home.id, learn("coronation")).error, undefined);
assert.equal(points(g, 0), held + 2);
next();
const { income } = oreIncome(owned(g));
issue(g, home.id, learn("prospecting"));
assert.equal(oreIncome(owned(g)).income, income + 1);
next();
issue(g, home.id, learn("harvest"));
assert.equal(troopIncome(home), 1); // A Capital is not a Farm.
assert.equal(troopIncome({ ...home, kind: "Farm" }), 2);
next();
issue(g, home.id, learn("muster"));
assert.equal(recruits(home), 5);
const before = home.units;
issue(g, home.id, { type: "recruit" });
assert.equal(home.units, before + 5);
// Wide kingdoms pay more.
g.crafts[0] = ["prospecting"];
delete g.learned;
assert.equal(price(g, "windriding"), crafts.windriding.cost);
for (const n of g.nodes.filter((n) => n.owner === 4 || n.owner > 3).slice(0, 4)) n.owner = 0;
assert.equal(price(g, "windriding"), crafts.windriding.cost + 1);
// Windriders climb, and walls don't stop them on a river.
const fall = g.edges.find((e) => e.kind === "falls");
const [top, base] = [g.nodes[fall.a], g.nodes[fall.b]];
Object.assign(top, { owner: 1, units: 5, guard: 1, home: false, built: [{ kind: "Armory", x: 0, z: 0, turn: 0 }] });
Object.assign(base, { owner: 0, units: 20 });
const up = () => routes(g, base.id).find((r) => r.to === top.id).kind;
assert.equal(up(), "blocked");
issue(g, home.id, learn("windriding"));
assert.equal(up(), "updraft");
const climb = choices(g, base.id).find((o) => o.type === "move" && o.to === top.id);
assert.equal(armorBonus(top), 5);
assert.equal(preview(g, base.id, climb, 6).wins, true);
assert.equal(preview(g, base.id, climb, 5).wins, false);
g.chance = true;
assert.equal(preview(g, base.id, climb, 5).defense, 5);
// Saves from before crafts pick them up, and play goes on.
const old = newMatch(7, 3);
delete old.crafts;
assert.ok(!choices(old, owned(old)[0].id).some((o) => o.type === "learn"));
assert.deepEqual(migrate(old).crafts, [[], [], []]);
assert.equal(unready(old, "harvest"), "");
// The duel's extra ore goes to the second player.
assert.deepEqual(newMatch(7, 2).ore, [3, 4]);
assert.deepEqual(seatMap(generateMap(7), 2, null, true, "v4").ore, [4, 3]);
// Arrows reach every card.
for (const id of Object.keys(crafts)) {
	assert.equal(stroll(stroll(id, "left"), "right"), id);
	assert.equal(stroll(stroll(id, "up"), "down"), id);
	assert.notEqual(stroll(id, "down"), id);
}
console.log("Crafts, prices, climbs and saves passed");
