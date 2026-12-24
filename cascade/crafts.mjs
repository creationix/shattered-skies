// Crafts a kingdom can learn with ore. Each branch follows one way to play:
// out along the rim, down in the valleys, or holding what you have. The last
// craft of each is the prize for staying with it.
export const crafts = {
	prospecting: {
		name: "Prospecting",
		branch: "Rim",
		cost: 4,
		benefit: "+1 ore from each Mine and Capital. Build Ore Rigs",
	},
	windriding: {
		name: "Windriding",
		branch: "Rim",
		needs: "prospecting",
		cost: 3,
		benefit: "Ride rivers up and past armor. Train Windriders",
	},
	blasting: {
		name: "Blasting",
		branch: "Rim",
		needs: "windriding",
		cost: 4,
		benefit: "Train Sappers, who break down walls. Break and build bridges",
	},
	skyships: {
		name: "Skyships",
		branch: "Rim",
		needs: "blasting",
		cost: 5,
		benefit: "Train Airships, which fly troops two crossings away",
	},
	harvest: {
		name: "Harvest",
		branch: "Valley",
		cost: 3,
		benefit: "+1 troop from each Farm",
	},
	muster: {
		name: "Muster",
		branch: "Valley",
		needs: "harvest",
		cost: 3,
		benefit: "Recruit 5 troops instead of 3. Buy extra actions",
	},
	chivalry: {
		name: "Chivalry",
		branch: "Valley",
		needs: "muster",
		cost: 4,
		benefit: "Train Champions, who fight as three",
	},
	roads: {
		name: "Roads",
		branch: "Valley",
		needs: "chivalry",
		cost: 4,
		benefit: "March between any of your islands your land joins",
	},
	ramparts: {
		name: "Ramparts",
		branch: "Hold",
		cost: 3,
		benefit: "+1 guard on every island. Train Archers. Build Armories and Keeps",
	},
	coronation: {
		name: "Coronation",
		branch: "Hold",
		needs: "ramparts",
		cost: 5,
		benefit: "+2 points from each Capital. Build Guildhalls and Grand Clocks",
	},
	monuments: {
		name: "Monuments",
		branch: "Hold",
		needs: "coronation",
		cost: 5,
		benefit: "+1 point for each level your islands have gained",
	},
	anchors: {
		name: "Anchors",
		branch: "Hold",
		needs: "monuments",
		cost: 5,
		benefit: "+2 guard on every island. Airships can't land there",
	},
};
// A match opens with a few things to do, and crafts bring the rest. Matches
// begun before this (no g.gated) keep everything open.
export const gates = {
	Factory: "prospecting",
	cut: "blasting",
	repair: "blasting",
	donate: "muster",
	Armory: "ramparts",
	Keep: "ramparts",
	Clock: "coronation",
	Depot: "coronation",
};
// The craft the player to move still needs for this, or nothing.
export const locked = (g, what) =>
	g.gated && gates[what] && !g.crafts[g.player].includes(gates[what]) ? gates[what] : "";
// Every island carries what its owner knows, so any rule about an island can
// answer without the rest of the game.
export const skilled = (n, craft) => !!n.crafts?.includes(craft);
export function spread(g) {
	for (const n of g.nodes) {
		const known = g.crafts?.[n.owner];
		if (known?.length) n.crafts = known;
		else delete n.crafts;
	}
}
export const recruits = (n) => (skilled(n, "muster") ? 5 : 3);
// A wide kingdom takes longer to teach, so small ones can catch up.
export function price(g, craft) {
	const lands = g.nodes.filter((n) => n.owner === g.player).length;
	return crafts[craft].cost + Math.floor(lands / 4);
}
// Why a kingdom can't learn a craft now, or nothing if it can.
export function unready(g, craft) {
	const known = g.crafts?.[g.player],
		{ needs } = crafts[craft] ?? {};
	if (!known || !crafts[craft]) return "Unknown craft";
	const cost = price(g, craft);
	if (known.includes(craft)) return "Already known";
	if (needs && !known.includes(needs)) return "Learn " + crafts[needs].name + " first";
	if (g.learned) return "One craft a turn";
	if (g.ore[g.player] < cost)
		return "Need " + (cost - g.ore[g.player]) + " more ore";
	return "";
}
