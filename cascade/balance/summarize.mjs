// Stream complete runs. Seat rotations on one map are correlated, so form an
// estimate per seed before computing the standard error across maps.
import { createReadStream, readFileSync, writeFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
const dir = process.argv[2];
const read = (file) => JSON.parse(readFileSync(dir + "/" + file, "utf8"));
const meta = read("config.json"),
	complete = read("complete.json");
const buckets = {};
function add(obj, x) {
	for (const k in x) obj[k] = (obj[k] || 0) + Number(x[k]);
}
const sum = (a) => a.reduce((x, y) => x + y, 0);
function record(b, g) {
	const { history, lineup, winning, margin, seats } = g;
	const prev = history.at(-2),
		mid = history[4];
	const n = history[0].length;
	const win = (i) => (winning.includes(i) ? 1 / winning.length : 0);
	const lastSwing = prev && winning.every((i) => prev[i] < Math.max(...prev));
	const comeback = mid && winning.every((i) => mid[i] <= Math.max(...mid) - 3);
	add(b.totals, {
		games: 1,
		close: margin <= 3,
		margin,
		ties: !margin,
		lead: g.changes > 0,
		changes: g.changes,
		contact: g.contact > 0,
		lastSwing: !!lastSwing,
		comeback: !!comeback,
		earlyOut: seats.some((s) => s.out > 0 && s.out <= 5),
		skipped: seats.some((s) => !s.moves),
		rounds: history.length,
		pressure: g.coalitions > 0,
		aid: seats.some((s) => s.aid),
		battles: g.battles,
		surprises: g.surprises,
		underdogs: g.underdogs,
		upsets: g.upsets,
		repeat: g.repeat,
		orders: g.orders,
	});
	for (let i = 0; i < n; i++) b.shares[i] = (b.shares[i] || 0) + win(i);
	if (
		!b.example ||
		g.changes + Number(!!lastSwing) + Number(!!comeback) > b.example.rank
	) {
		b.example = {
			seed: g.seed,
			lineup,
			history,
			rank: g.changes + Number(!!lastSwing) + Number(!!comeback),
			offset: g.offset,
		};
	}
	seats.forEach((s, i) => {
		const style = lineup[i];
		const bot = (b.bots[style] ??= {
			seeds: {},
			stats: {},
			builds: {},
			openings: {},
		});
		const w = win(g.sides[i]);
		add((bot.seeds[g.seed] ??= {}), { w, n: 1 });
		add(bot.stats, {
			appearances: 1,
			w,
			takes: s.takes,
			aid: s.aid,
			builds: sum(Object.values(s.builds)),
			lifts: s.lifts,
			claims: s.claims,
			earlyOut: s.out > 0 && s.out <= 5,
			missed: s.missed,
			earlyAttacks: s.earlyAttacks || 0,
			attacks: s.attacks || 0,
			risky: s.risky || 0,
			riskyWins: s.riskyWins || 0,
		});
		add(bot.builds, s.builds);
		add(bot.openings, { [s.first || "none"]: 1 });
	});
}
function finish(b) {
	const avg = (obj, n) =>
		Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v / n]));
	for (const bot of Object.values(b.bots)) {
		const samples = Object.values(bot.seeds).map(({ w, n }) => w / n);
		const n = samples.length,
			m = sum(samples) / n;
		bot.maps = n;
		bot.ci =
			n > 1
				? 1.96 *
					Math.sqrt(sum(samples.map((x) => (x - m) ** 2)) / (n * (n - 1)))
				: null;
		bot.win = m;
		bot.avg = avg(bot.stats, bot.stats.appearances);
		delete bot.seeds;
	}
	b.avg = avg(b.totals, b.totals.games);
	b.shares = b.shares.map((x) => x / b.totals.games);
	return b;
}
let count = 0;
const lines = createInterface({
	input: createReadStream(dir + "/games.ndjson.gz").pipe(createGunzip()),
	crlfDelay: Infinity,
});
for await (const line of lines) {
	const g = JSON.parse(line);
	count++;
	const key =
		meta.schedule === "mirror"
			? g.lineup[0]
			: meta.schedule === "all"
				? g.lineup.slice().sort().join("-")
				: "mixed";
	const groups = (buckets[g.mode] ??= {});
	record((groups[key] ??= { totals: {}, bots: {}, shares: [] }), g);
}
if (complete.total !== count) throw Error("Incomplete game log");
for (const groups of Object.values(buckets))
	for (const b of Object.values(groups)) finish(b);
writeFileSync(
	dir + "/summary.json",
	JSON.stringify({ meta, complete, buckets }, null, 2),
);
console.log(dir, complete);
