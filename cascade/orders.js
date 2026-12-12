// Each command gets one row, even on islands with many bridges.
export const commands = [
	["move", "Send troops", ""],
	["recruit", "Recruit 3", "2 ore"],
	["build", "Build", "X"],
	["lift", "Build lift", "3 ore"],
	["end", "End turn", ""],
];
export function orderList(selected, choices, ore, units) {
	return commands
		.map(([type, label, tag]) => {
			const present = choices.some((o) => o.type === type);
			const dim =
				!present ||
				(type === "move" && units < 2) ||
				(type === "lift" && ore < 3) ||
				(type === "recruit" && ore < 2) ||
				(type === "build" && !ore);
			return (
				'<div class="' +
				(selected === type ? "chosen" : dim ? "dim" : "") +
				'"><b>' +
				label +
				"</b><span>" +
				(present ? tag : "—") +
				"</span></div>"
			);
		})
		.join("");
}
export function navigate(choices, index, key) {
	const old = choices[index];
	const step = key === "up" || key === "left" ? -1 : 1;
	const cycle = (list, i) => list[(i + list.length + step) % list.length];
	if (key === "up" || key === "down") {
		const types = commands
			.map((c) => c[0])
			.filter((t) => choices.some((o) => o.type === t));
		const target = cycle(types, types.indexOf(old.type));
		const same = choices.findIndex((o) => o.type === target && o.to === old.to);
		return same >= 0 ? same : choices.findIndex((o) => o.type === target);
	}
	const routes = choices.filter((o) => o.type === old.type);
	return choices.indexOf(cycle(routes, routes.indexOf(old)));
}
