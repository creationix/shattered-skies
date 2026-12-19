import { settle } from "./corps.mjs";
export function weatherDelta(kind, n) {
	switch (kind) {
		case "quake":
			return -Math.min(2, Math.max(0, n.units - 1));
		case "squall":
			return -Math.min(4, Math.max(0, n.units - 1));
		case "rain":
			return 4;
		case "tailwind":
			return 3;
		default:
			return 0;
	}
}

export function applyWeather(g, pick, when, wild = false) {
	const n = g.nodes[pick.id];
	// Random troop swings are half strength, rounded up. Route changes are permanent.
	const delta = weatherDelta(pick.kind, n);
	n.units += wild ? Math.sign(delta) * Math.ceil(Math.abs(delta) / 2) : delta;
	settle(n);
	if (pick.kind === "quake") g.edges[pick.edge].broken = true;
	if (pick.kind === "updraft") g.edges[pick.edge].updraft = true;
	(g.stormLocks ??= [])[pick.id] = when + g.players;
}

// Nature has no owner. Keep both ends of a protected home crossing safe.
export function weatherOptions(g, t, p = null, ghost = false) {
	const wild = p === null,
		locks = g.stormLocks || [];
	const protectedHome = (n) => wild && n.home && g.round <= g.truce;
	const choices = [];

	for (const n of g.nodes) {
		if (n.owner >= g.players || (locks[n.id] ?? -1) > t) continue;
		if (n.owner === p || wild) choices.unshift({ kind: "rain", id: n.id });
		if (n.owner === p) continue;

		if (!protectedHome(n)) {
			if (n.units > 1) choices.push({ kind: "squall", id: n.id });
			g.edges.forEach((e, edge) => {
				if (e.kind !== "bridge" || e.broken || (e.a !== n.id && e.b !== n.id))
					return;
				const to = e.a === n.id ? e.b : e.a;
				if (!protectedHome(g.nodes[to]))
					choices.push({ kind: "quake", id: n.id, edge, to });
			});
		}
		if (ghost || wild) choices.push({ kind: "tailwind", id: n.id });
	}
	// A waterfall still flows downhill. Wind starts at the lower bank and
	// never supplies a downhill trip on an otherwise closed pass.
	g.edges.forEach((e, edge) => {
		if (e.kind === "bridge" || e.updraft) return;
		const top = g.nodes[e.a],
			base = g.nodes[e.b];
		if (
			(locks[base.id] ?? -1) > t ||
			(top.owner >= g.players && base.owner >= g.players)
		)
			return;
		choices.push({ kind: "updraft", id: base.id, to: top.id, edge });
	});

	return choices;
}

// Draw a kind first so a map with many bridges doesn't favor earthquakes.
export function naturalWeather(g, random) {
	const when = g.round * g.players - 1;
	const list = weatherOptions(g, when);
	if (!list.length) return;
	const pick = (items) => items[Math.floor(random() * items.length)];
	const kind = pick([...new Set(list.map((c) => c.kind))]);
	const choice = pick(list.filter((c) => c.kind === kind));
	const n = g.nodes[choice.id],
		before = n.units;
	applyWeather(g, choice, when, !g.fullWildWeather);
	return { ...choice, before, after: n.units, round: g.round };
}
