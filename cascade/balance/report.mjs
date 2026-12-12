import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const root = process.argv[2] || "balance/runs/league",
	data = {};
for (const name of [
	"baseline",
	"controls",
	"fixed",
	"chance",
	...["fixed", "chance"].flatMap((x) =>
		["pair", "mixed", "flex", "roster", "front", "counter", "initiative"].map(
			(k) => k + "-" + x,
		),
	),
]) {
	const d = root + "/" + name;
	if (!existsSync(d + "/summary.json"))
		execFileSync(process.execPath, ["balance/summarize.mjs", d], {
			stdio: "inherit",
		});
	const { meta, complete, buckets } = JSON.parse(
		readFileSync(d + "/summary.json"),
	);
	data[name] = { meta, complete, buckets };
}
writeFileSync(
	"balance/Results.html",
	readFileSync("balance/report.html", "utf8").replace("/*DATA*/", () =>
		JSON.stringify(data).replaceAll("<", "\\u003c"),
	),
);
