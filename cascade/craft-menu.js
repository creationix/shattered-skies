import { crafts, price, unready } from "./crafts.mjs";
import { corps } from "./corps.mjs";
import { people, peoples } from "./peoples.mjs";
import { ink } from "./crossing.js";
// One column for each branch, every craft above the one it opens.
export const branches = ["Rim", "Valley", "Hold"];
const mottos = {
	Rim: "Mines and rivers",
	Valley: "Farms and armies",
	Hold: "Walls and crowns",
};
const column = (branch) =>
	Object.keys(crafts).filter((id) => crafts[id].branch === branch);
// Arrows move around the grid of cards.
export function stroll(craft, key) {
	const x = branches.indexOf(crafts[craft].branch),
		y = column(branches[x]).indexOf(craft);
	const rows = column(branches[x]).length;
	if (key === "up" || key === "down")
		return column(branches[x])[(y + (key === "up" ? rows - 1 : 1)) % rows];
	const next = (x + (key === "left" ? 2 : 1)) % 3;
	return column(branches[next])[y];
}
// Start on something the player can learn now.
export const firstCraft = (g) =>
	Object.keys(crafts).find((id) => !unready(g, id)) ??
	Object.keys(crafts).find((id) => !g.crafts[g.player].includes(id)) ??
	"prospecting";
export function craftPanel(g, chosen, input, touch) {
	const ready = !unready(g, chosen);
	const known = g.crafts[g.player];
	const card = (id) => {
		const why = unready(g, id),
			have = known.includes(id);
		// Dots show which rivals already know it.
		const rivals = g.crafts
			.map((list, p) =>
				p !== g.player && list.includes(id)
					? '<i style="background:' + ink(p) + '"></i>'
					: "",
			)
			.join("");
		return (
			'<button data-craft="' + id + '" class="craft' +
			(have ? " known" : why ? " locked" : "") +
			(id === chosen ? " selected" : "") +
			'"><b>' +
			crafts[id].name +
			"<u>" + rivals + "</u><em>" + (have ? "✓" : price(g, id) + " ore") +
			"</em></b><span>" + crafts[id].benefit + "</span></button>"
		);
	};
	const own = peoples[people(g, g.player)];
	return (
		'<div class="craftTitle"><h1>Crafts</h1><p><b>' + g.ore[g.player] +
		" ore</b> · Learn one each turn. It takes no action.</p></div>" +
		(own
			? '<p class="folk"><span><b>' + own.name + "</b> " + own.power + "</span><span><b>" +
				corps[own.troop].name + "</b> " + corps[own.troop].benefit + "</span></p>"
			: "") +
		'<div class="crafts">' +
		branches
			.map(
				(b) =>
					"<section><h2>" + b + "<small>" + mottos[b] + "</small></h2>" +
					column(b).map(card).join("<hr>") + "</section>",
			)
			.join("") +
		'</div><div class="craftKeys">' +
		(touch ? "" : "<span>" + (input.pad ? "D-pad" : "Arrows") + "　Choose</span>") +
		'<button data-key="back">' + (touch ? "" : input.cancel + "　") + "Close</button>" +
		'<button data-key="tour" class="learn' + (ready ? "" : " off") + '">' +
		(touch ? "" : input.confirm + "　") +
		(ready
			? "Learn " + crafts[chosen].name + " · " + price(g, chosen) + " ore"
			: unready(g, chosen)) +
		"</button>" +
		"</div>"
	);
}
