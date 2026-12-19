export const maxPlayers = 10;
// Palette identity travels with a kingdom, independent of turn order. There are
// more colors than players. The dark ones carry a lighter shade for text.
export const cultures = [
	["Ember", "Crimson", 0xff4056],
	["Tide", "Cyan", 0x16e1ed],
	["Sol", "Gold", 0xffd02c],
	["Iris", "Violet", 0xb77aff],
	["Forge", "Orange", 0xff811b],
	["Grove", "Jade", 0x23e485],
	["Bloom", "Pink", 0xff6ac5],
	["Frost", "Ice", 0xf1fbff],
	["Vale", "Lime", 0xb2f138],
	["Dusk", "Blue", 0x538cff],
	["Pine", "Forest green", 0x0f7a5a, 0x45b891],
	["Cedar", "Brown", 0xa8663a, 0xd79566],
	["Thorn", "Berry", 0xa8246e, 0xe765ac],
	["Storm", "Indigo", 0x3a45c4, 0x8b94ff],
];
export const identity = (g, p) => g.palette?.[p] ?? p;
export const kingdom = (g, p) =>
	p < g.players ? cultures[identity(g, p)]?.[0] : undefined;
const hex = (c) => "#" + c.toString(16).padStart(6, "0");
export const paint = (i) => hex(cultures[i][2]);
export const lettering = (i) => hex(cultures[i][3] ?? cultures[i][2]);
// Black or white text, whichever reads better on the paint itself.
export function onPaint(i) {
	const c = cultures[i][2];
	const light = 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
	return light > 125 ? "#0b1c29" : "#fff";
}
