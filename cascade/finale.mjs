import { allied, points, value, winners, teamScore, neutral } from "./routes.mjs";

// How the last round settled a match: who led before it, what the top two
// sides banked in it, and the winner's captures if those made the difference.
export function finale(g) {
	const { banks, taken } = g.finale ?? {};
	const held = new Set(g.nodes.map((n) => n.owner).filter((p) => p !== neutral));
	const [win] = winners(g);
	if ([...held].every((p) => allied(g, p, win))) return { conquest: g.round };
	if (!banks) return null;
	const sides = g.ore.map((_, p) => p).filter((p) => !g.ore.some((_, q) => q < p && allied(g, p, q)));
	const table = sides
		.map((p) => {
			const bank = g.ore.reduce((sum, _, q) => sum + (allied(g, p, q) ? banks[q] ?? 0 : 0), 0);
			return { p, total: teamScore(g, p), bank, before: teamScore(g, p) - bank };
		})
		.sort((a, b) => b.total - a.total || b.bank - a.bank);
	const early = table.slice().sort((a, b) => b.before - a.before);
	const [first, second] = table;
	const captures = taken.filter(([p]) => allied(g, p, win));
	// Land taken from the runner-up before their own last bank counts twice.
	const swing = captures.reduce(
		(sum, [p, from, id]) =>
			sum + value(g.nodes[id]) * (from !== neutral && allied(g, from, second.p) && from > p ? 2 : 1),
		0,
	);
	return {
		leader: early[0].before > early[1].before ? early[0].p : null,
		lead: early[0].before - early[1].before,
		first,
		second,
		decisive: first.total > second.total && swing >= first.total - second.total
			? [...new Set(captures.map(([, , id]) => id))]
			: [],
	};
}
