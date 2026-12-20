import assert from "node:assert/strict";
import { combine, corps, enough, holding, power, settle, squad, stand, station, strike, survive, trains } from "./corps.mjs";
import { aftermath, choices, issue, migrate, newMatch, owned, preview } from "./routes.mjs";
import { strength } from "./plots.mjs";
import { spread } from "./crafts.mjs";
// The sums behind every march, checked against a battle fought blow by blow.
for (let units = 1; units <= 9; units++)
	for (let windriders = 0; windriders <= units; windriders++)
		for (let archers = 0; archers <= units - windriders; archers++) {
			const n = { units, windriders, archers };
			for (let c = 0; c <= units; c++) {
				const s = squad(n, c);
				assert.ok((s.windriders ?? 0) + (s.archers ?? 0) <= c);
				assert.equal(power(n, c), c + (s.windriders ?? 0));
				if (c) assert.ok(enough(n, power(n, c)) <= c);
			}
			for (let s = 1; s <= strike(n); s++) {
				assert.ok(power(n, enough(n, s)) >= s);
				assert.ok(power(n, enough(n, s) - 1) < s);
			}
			for (let s = 1; s <= stand(n); s++) {
				const left = holding(n, s);
				const rest = (k) => {
					return stand(combine(n, squad(n, units - k), -1));
				};
				assert.ok(rest(left) >= s && rest(left - 1) < s);
			}
			for (const [role, total, now] of [["attack", strike(n), strike], ["defense", stand(n), stand]])
				for (let blows = 0; blows <= total; blows++) {
					const left = survive(n, blows, role);
					const still = now(left);
					// The last blow can land on someone tough enough to shrug it off.
					assert.ok(still - (total - blows) === 0 || still - (total - blows) === 1);
					assert.ok(left.units >= (left.windriders ?? 0) + (left.archers ?? 0));
					assert.ok((left.windriders ?? 1) > 0 && (left.archers ?? 1) > 0);
					assert.equal(left.units > 0, blows < total);
				}
		}
// Training takes the craft, three ore and an action.
const g = newMatch(42, 4),
	home = owned(g)[0];
assert.deepEqual(trains(home), []);
assert.ok(!choices(g, home.id).some((o) => o.unit));
assert.equal(issue(g, home.id, { type: "recruit", unit: "archers" }).error, "No route");
g.crafts[0] = ["ramparts", "prospecting", "windriding"];
spread(g);
assert.deepEqual(trains(home), ["windriders", "archers"]);
g.ore[0] = corps.archers.cost + corps.windriders.cost;
g.orders = 9;
const guarded = strength(home);
issue(g, home.id, { type: "recruit", unit: "archers" });
assert.deepEqual([home.units, home.archers, strength(home)], [11, 3, guarded + 6]);
issue(g, home.id, { type: "recruit", unit: "windriders" });
assert.deepEqual([home.units, home.windriders, g.ore[0], g.orders], [14, 3, 0, 7]);
// Windriders lead the march and hit twice as hard.
const o = choices(g, home.id).find((o) => o.type === "move"),
	b = g.nodes[o.to];
Object.assign(b, { owner: 4, units: 5, guard: 0, built: [], kind: "Mine" });
delete b.ruin;
b.owner = 10;
assert.equal(preview(g, home.id, o, 3).power, 6);
assert.equal(preview(g, home.id, o, 3).wins, true);
assert.equal(preview(g, home.id, o, 2).wins, false);
const r = issue(g, home.id, o, 3);
assert.equal(r.wins, true);
assert.deepEqual([b.units, b.windriders], [1, 1]);
assert.deepEqual([home.units, home.windriders, home.archers], [11, undefined, 3]);
// Archers are the last to leave and the last to fall.
station(b, { units: 4, archers: 2 });
b.owner = 1;
assert.equal(preview(g, home.id, o, 6).wins, false);
assert.equal(preview(g, home.id, o, 6 + strength(b) - stand(b) + 1).wins, true);
issue(g, home.id, o, 4 + strength(b) - stand(b));
assert.deepEqual([b.units, b.archers], [1, 1]);
// With dice, whoever keeps the island keeps at least one troop.
for (let power = 1; power < 9; power++)
	for (const wins of [true, false]) {
		const party = { units: power, windriders: 0, archers: 0 };
		const left = aftermath({ units: 4, archers: 4 }, { wins, party, power, armor: 2, defense: 10 });
		assert.ok(left.units >= 1);
	}
// Storms spare them for last, and old saves have none.
const n = { units: 2, archers: 3, windriders: 2 };
settle(n);
assert.deepEqual(n, { units: 2, archers: 2 });
assert.ok(migrate(newMatch(3, 3)).nodes.every((n) => stand(n) === n.units && strike(n) === n.units));
console.log("Windriders, Archers, marches and losses passed");
