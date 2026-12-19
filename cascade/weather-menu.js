// The effect is locked before the map accepts any input.
const cards = {
	squall: [
		"Skyfire",
		"#ff9b68",
		"M27 4L12 19a8 8 0 1 0 11 1L30 9M19 4L4 19M8 8L3 13M16 21a3 3 0 1 0 .1 0",
		"Strike a garrison from above. Up to four troops are lost. One always stays.",
	],
	quake: [
		"Quake",
		"#ffd170",
		"M2 12L10 5L15 11M18 8L23 5L30 12M2 18H11L15 14L18 23L22 17H30M3 26H12M21 27H29",
		"Break one bridge until rebuilt. Scatter up to two troops on the chosen bank.",
	],
	rain: [
		"Spring rain",
		"#8af4c8",
		"M6 18a5 5 0 0 1 0-10a8 8 0 0 1 15-1a6 6 0 1 1 4 11H6M11 21L8 28M18 21L15 28M25 21L22 28",
		"Bring four new troops to your last island. Keep all your actions.",
	],
	tailwind: [
		"Tailwind",
		"#8edfff",
		"M2 12H21a4 4 0 1 0-4-4M1 17H26a3 3 0 1 0-3-3M5 22H17a3 3 0 1 1-3 3",
		"Send three troops to another kingdom. Choose who gets the advantage.",
	],
	updraft: [
		"Updraft",
		"#6bf0ed",
		"M16 26V3M9 10L16 3L23 10M10 24V14L5 19M22 24V14L27 19M4 28H28",
		"Open a permanent uphill route at a dry pass or waterfall. Anyone can ride it.",
	],
	skip: [
		"Pass",
		"#c7d8e0",
		"M7 6L21 16L7 26ZM25 6V26",
		"Let the skies clear. Unused weather does not carry over.",
	],
};
export const weatherName = (kind) => cards[kind][0];
export function forecast(kinds, pick, input, ghost) {
	return (
		"<small>" +
		(ghost
			? "Fallen kingdom　/　One event this turn"
			: "Last island　/　Before your actions") +
		"</small><h1>Choose once, then aim</h1>" +
		kinds
			.map((k) => {
				const [name, tint, path, info] = cards[k];
				return (
					'<button data-weather="' +
					k +
					'" class="' +
					(k === pick ? "selected" : "") +
					'"><svg viewBox="0 0 32 32" fill="none" stroke="' +
					(k === pick ? "currentColor" : tint) +
					'" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.3"><path d="' +
					path +
					'"/></svg><b>' +
					name +
					"</b><span>" +
					info +
					"</span></button>"
				);
			})
			.join("") +
		'<div class="forecastKeys">' +
		(input.confirm
			? "▲ ▼　Weather　　　 " +
				input.confirm +
				(pick === "skip" ? "　Pass" : "　Lock in weather") +
				"　　　 " +
				input.cancel +
				"　Menu"
			: "Tap a card") +
		"</div>"
	);
}
