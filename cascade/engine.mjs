// The Great Engine stands on one island in the basin. It pays whoever holds
// it, and it pays more each turn it stays in the same hands.
export const engineName = "Great Engine";
const idle = 1,
	full = 4;
export const hasEngine = (n) => n.engine !== undefined;
export const enginePoints = (n) =>
	hasEngine(n) ? Math.min(full, idle + n.engine) : 0;
export const running = (n) => enginePoints(n) === full;
export const engineNote = (n) =>
	"Engine " + (running(n) ? "at full speed" : "+1 a turn");
// What the Engine adds over the next turns beyond its points today.
export function speedup(n, turns) {
	let sum = 0;
	for (let i = 1; hasEngine(n) && i < turns; i++)
		sum += enginePoints({ engine: n.engine + i }) - enginePoints(n);
	return sum;
}
// Pick the lowland island that every capital can reach in about as many
// marches. The middle of the map breaks ties.
export function placeEngine(g, routes, neutral) {
	const homes = g.nodes.filter((n) => n.home);
	const marches = homes.map((home) => {
		const far = new Map([[home.id, 0]]);
		for (const id of far.keys())
			for (const r of routes(g, id))
				if (r.kind !== "blocked" && !far.has(r.to)) far.set(r.to, far.get(id) + 1);
		return far;
	});
	const unfair = (n) => {
		const all = marches.map((far) => far.get(n.id) ?? 99);
		return 10 * (Math.max(...all) - Math.min(...all)) + Math.hypot(n.x, n.z) / 4;
	};
	const spots = g.nodes.filter((n) => n.tier === 2 && n.owner === neutral && !n.ruin);
	if (!spots.length) return;
	const best = spots.reduce((a, b) => (unfair(b) < unfair(a) ? b : a));
	best.engine = 0;
	best.units = 3;
}
// After a kingdom banks, its Engine turns a little faster.
export function wind(lands) {
	for (const n of lands) if (hasEngine(n) && !running(n)) n.engine++;
}
