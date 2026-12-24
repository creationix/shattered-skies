import assert from "node:assert/strict";
import { hop, deeds, senders } from "./pointing.mjs";
import { newMatch, neutral, owned, preview } from "./routes.mjs";

// The board's camera: any heading, from the close view up to the map.
const view = (from, angle, pitch) => (to) => {
	const x = to.x - from.x, y = to.y - from.y, z = to.z - from.z;
	return [
		x * Math.cos(angle) - z * Math.sin(angle),
		(x * Math.sin(angle) + z * Math.cos(angle)) * Math.sin(pitch) - y * Math.cos(pitch),
	];
};
const arrows = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let worst = 0, total = 0, trips = 0;
for (let players = 2; players <= 10; players++)
	for (const seed of [724, 725, 733, 901])
		for (const angle of [0.81, 0, 2.2, 4.1])
			for (const pitch of [1.2, 1.42]) {
				const g = newMatch(seed, players);
				const next = g.nodes.map((n) =>
					arrows.map(([x, y]) => hop(g.nodes, n, view(n, angle, pitch), x, y).id));
				// With nothing but four arrows, every island leads to every other.
				for (const start of owned(g, 0).slice(0, 1)) {
					for (const back of [false, true]) {
						const seen = new Map([[start.id, 0]]), queue = [start.id];
						while (queue.length) {
							const i = queue.shift();
							const out = back
								? g.nodes.map((n) => n.id).filter((j) => next[j].includes(i))
								: next[i];
							for (const j of out)
								if (!seen.has(j)) seen.set(j, seen.get(i) + 1), queue.push(j);
						}
						assert.equal(seen.size, g.nodes.length, `${players} players, world ${seed}, ${angle}`);
						worst = Math.max(worst, ...seen.values());
						for (const d of seen.values()) total += d, trips++;
					}
				}
			}
console.log(`Arrows reach every island: ${(total / trips).toFixed(1)} presses on average, ${worst} at most`);

const g = newMatch(724, 4);
const home = owned(g, 0).find((n) => n.home);
const kinds = (n) => deeds(g, n).map((d) => d.kind);
assert.ok(kinds(home).includes("recruit") && kinds(home).includes("build"));
const target = g.nodes.find((n) => n.owner === neutral && senders(g, n).length);
assert.equal(kinds(target)[0], "attack");
assert.ok(!kinds(target).includes("recruit") && !kinds(target).includes("aid"));
// Nothing to do on land no road reaches. It can still be looked at.
const far = g.nodes.find((n) => n.owner !== 0 && !g.edges.some((e) =>
	[e.a, e.b].includes(n.id) && [e.a, e.b].some((i) => g.nodes[i].owner === 0)));
assert.deepEqual(deeds(g, far), []);
// Every deed on offer is a real order, and a dead end gives its reason.
for (const n of g.nodes)
	for (const d of deeds(g, n))
		if (d.kind !== "build" && !d.error)
			assert.ok(!preview(g, d.from, d.order).error, n.name + " " + d.kind);
g.ore[0] = 0;
for (const d of deeds(g, home).filter((d) => ["recruit", "build", "cut"].includes(d.kind)))
	assert.ok(d.error, d.kind);
// A rival next door can be attacked or given troops. A neighbor of one's own
// brings them in, and so does an ally.
target.owner = 1;
assert.ok(kinds(target).includes("attack") && kinds(target).includes("aid"));
// With one troop left to send, the attack stays listed and says why. Its
// empty text once froze the island list on every press.
for (const a of senders(g, target)) a.units = 1;
assert.equal(deeds(g, target).find((d) => d.kind === "attack").text, "");
target.owner = 0;
assert.ok(kinds(target).includes("bring") && !kinds(target).includes("attack"));
const team = newMatch(724, 4, "alliance");
const ally = team.nodes.find((n) => n.owner === neutral && senders(team, n).length);
ally.owner = 1;
assert.equal(deeds(team, ally)[0].kind, "bring");
console.log("Deeds for own, neutral, rival and allied islands passed");
