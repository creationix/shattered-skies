// Sum the balance-lab.sh results in a folder: node tools/lab-sum.mjs <folder>
import { readFileSync, readdirSync } from "node:fs";
const dir = process.argv[2],
	groups = {};
const merge = (a, b) => {
	for (const k in b) {
		if (typeof b[k] === "number") a[k] = (a[k] ?? 0) + b[k];
		else if (b[k] && typeof b[k] === "object") merge((a[k] ??= Array.isArray(b[k]) ? [] : {}), b[k]);
		else a[k] = b[k];
	}
	return a;
};
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
	const s = readFileSync(dir + "/" + f, "utf8").trim();
	if (!s) {
		console.log("EMPTY", f);
		continue;
	}
	merge((groups[f.split("_")[0]] ??= {}), JSON.parse(s));
}
const pc = (x) => (100 * x).toFixed(1);
for (const k of Object.keys(groups).sort()) {
	const t = groups[k],
		G = t.games,
		P = t.seat.length,
		fair = 1 / P;
	console.log(
		`\n== ${k}: ${G} games, close ${pc(t.close / G)}%, lead changes ${(t.changes / G).toFixed(2)}, margin ${(t.margin / G).toFixed(1)}, out ${(t.outs / G).toFixed(2)}, conquest ${pc(t.conquest / G)}%, crafts/seat ${(t.total / G / P).toFixed(2)}, seats ${t.seat.map((x) => pc(x / G)).join(" ")}`,
	);
	console.log(
		" people (win vs fair=100): " +
			Object.entries(t.peoples ?? {})
				.map(([id, r]) => `${id} ${((100 * r.wins) / r.games / fair).toFixed(0)}±${((100 * Math.sqrt((fair * (1 - fair)) / r.games)) / fair).toFixed(0)}`)
				.join(", "),
	);
	console.log(" learned: " + Object.entries(t.learned).map(([id, n]) => `${id} ${pc(n / G / P)}%@${(t.when[id] / n).toFixed(1)}`).join(", "));
	console.log(
		" trained/seat: " +
			Object.entries(t.trained)
				.sort((a, b) => b[1] - a[1])
				.map(([id, n]) => `${id} ${(n / G / P).toFixed(2)}`)
				.join(", "),
	);
	const first = {};
	for (const [s, n] of Object.entries(t.openings)) first[s.split(">")[0]] = (first[s.split(">")[0]] ?? 0) + n;
	console.log(
		" first move: " +
			Object.entries(first)
				.sort((a, b) => b[1] - a[1])
				.slice(0, 8)
				.map(([s, n]) => `${s} ${pc(n / G / P)}%`)
				.join(", "),
	);
}
