// Reach only. No changes to combat, movement or the world in play.
import { newMatch, owned } from "../routes.mjs";
function range(g, home) {
	const targets = new Set();
	function visit(id, sideways, vertical) {
		if (id !== home.id) targets.add(id);
		for (const e of g.edges) {
			if (e.a !== id && e.b !== id) continue;
			const x = Number(e.kind === "bridge"),
				h = 1 - x;
			if (vertical + h > 1 || sideways + x > (vertical + h ? 1 : 3)) continue;
			visit(e.a === id ? e.b : e.a, sideways + x, vertical + h);
		}
	}
	visit(home.id, 0, 0);
	return [...targets].map((id) => g.nodes[id]);
}
for (const size of [4, 6, 10]) {
	let total = 0,
		reach = 0,
		enemy = 0,
		multiple = 0,
		down = 0;
	for (let seed = 26000; seed < 26250; seed++) {
		const g = newMatch(seed, size);
		for (let p = 0; p < size; p++) {
			const targets = range(g, owned(g, p)[0]);
			const rivals = targets.filter((n) => n.home).length;
			total++;
			reach += targets.length;
			enemy += Number(rivals > 0);
			multiple += Number(rivals > 1);
			down += Number(targets.some((n) => n.kind === "Foundry"));
		}
	}
	console.log({ size, total, reach, enemy, multiple, down });
}
