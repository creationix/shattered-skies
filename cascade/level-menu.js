import { rewards, level, offers, rising, toGo } from "./levels.mjs";
export const numeral = (n) => ["", "I", "II", "III"][level(n)];
// What building here leads to, in a few words.
export function growth(n) {
	const left = toGo(n);
	if (!left) return "Level 3 · Fully grown";
	return rising(n)
		? "This building brings level " + rising(n)
		: "Level " + (level(n) + 1) + " in " + left + " buildings";
}
const now = { market: "ore", militia: "troops", gardens: "pts", citadel: "wall" };
// Two cards, side by side. The building is paid for once a reward is chosen.
export function rewardPanel(n, chosen, icons, input, touch) {
	return (
		'<div class="craftTitle"><h1>' + n.name + " grows to level " + rising(n) +
		"</h1><p>Choose a reward. It stays with the island.</p></div>" +
		'<div class="rewards">' +
		offers(n)
			.map(
				(id) =>
					'<button data-reward="' + id + '" class="craft' +
					(id === chosen ? " selected" : "") + '"><i class="' + now[id] + '">' +
					icons[now[id]] + "</i><b>" + rewards[id].name + "</b><span>" +
					rewards[id].benefit + "</span></button>",
			)
			.join("") +
		'</div><div class="craftKeys">' +
		(touch ? "" : "<span>" + (input.pad ? "D-pad" : "Arrows") + "　Choose</span>") +
		'<button data-key="back">' + (touch ? "" : input.cancel + "　") + "Cancel</button>" +
		'<button data-key="tour" class="learn">' + (touch ? "" : input.confirm + "　") +
		"Build with " + rewards[chosen].name + "</button></div>"
	);
}
