// Palette identity travels with a kingdom, independent of turn order.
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
];
export const identity = (g, p) => g.palette?.[p] ?? p;
export const kingdom = (g, p) =>
	p < g.players ? cultures[identity(g, p)]?.[0] : undefined;
export const paint = (i) => "#" + cultures[i][2].toString(16).padStart(6, "0");
