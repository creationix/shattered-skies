// The first match teaches itself. One tip at a time sits under the board and
// goes away for good once someone has done what it says.
const tips = [
	{
		id: "look",
		text: (c) => (c.touch ? "Tap any island to see what it offers." : c.move + " to any island to see what it offers."),
	},
	{
		id: "attack",
		text: (c) =>
			c.touch
				? "Tap Attack on an island next to yours with fewer troops."
				: "Find an island next to yours with fewer troops. " + c.act + ", then Attack.",
	},
	{
		id: "recruit",
		ready: (s) => s.ore >= 2,
		text: (c) => "Go to an island of yours. " + c.act + ", then Recruit for 3 more troops.",
	},
	{
		id: "build",
		ready: (s) => s.ore >= 2,
		text: () => "Try Build on your land. A Farm adds a troop every turn.",
	},
	{
		id: "end",
		text: (c) => "Your turn ends after your last action. To stop early, " + c.end + ".",
	},
];
export const lessons = tips.map((t) => t.id);
export function nextTip(learned, state, controls) {
	const tip = tips.find((t) => !learned.includes(t.id) && (t.ready?.(state) ?? true));
	return tip && { id: tip.id, text: tip.text(controls) };
}
