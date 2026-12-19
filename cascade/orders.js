// The guide and the board use the same order sequence.
import { donationCosts, bridgeCosts } from "./routes.mjs";
export const commands = [
	["move", "Send troops", ""],
	["recruit", "Recruit 3", "2 ore"],
	["build", "Build", "X"],
	["learn", "Crafts", "Ore only"],
	["map", "Island map", "Y"],
	["repair", "Build bridge", bridgeCosts.repair + " ore"],
	["cut", "Break bridge", bridgeCosts.cut + " ore"],
	["donate", "Extra action", donationCosts[0] + " ore"],
	["revive", "Revive", "1 action"],
	["end", "End turn", ""],
];
export function orderList(selected, choices, ore, units, input) {
	return commands
		.filter(
			([t]) =>
				!["revive", "donate", "cut", "repair"].includes(t) ||
				choices.some((o) => o.type === t),
		)
		.map(([type, label, tag]) => {
			const present = choices.find((o) => o.type === type);
			if (type === "donate" && present?.cost) tag = present.cost + " ore";
			const dim =
				!present ||
				(type === "donate" && ore < present.cost) ||
				ore < bridgeCosts[type] ||
				(type === "move" && units < 2) ||
				(type === "recruit" && ore < 2) ||
				(type === "build" && !ore);
			return (
				'<div class="' +
				(selected === type ? "chosen" : dim ? "dim" : "") +
				'"><b>' +
				label +
				"</b><span>" +
				(present
					? type === "build"
						? input.build
						: type === "map"
							? input.map
							: tag
					: "—") +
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

// Preview exactly where a D-pad press will land, even with missing routes.
export function orderPicker(choices, index, names = {}) {
	const row = (key, i) => {
		const { type } = choices[i];
		const label = names[type] ?? commands.find(([t]) => t === type)[1];
		return `<button data-key="${key}" class="${key === "tour" ? "chosen" : key}">${label}</button>`;
	};
	return (
		row("up", navigate(choices, index, "up")) +
		row("tour", index) +
		row("down", navigate(choices, index, "down"))
	);
}
