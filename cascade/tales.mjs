import { percent } from "./routes.mjs";

// Each line describes the losing side. No extra combat modifier or roll.
export const tales = [
	[
		"Whiteout",
		"Cloud rolled over the ridge. By the time we saw their colors, they had the high ground.",
	],
	[
		"Two bells",
		"An echo sounded like the recall bell. We turned back at the worst possible moment.",
	],
	[
		"Camp fever",
		"Half the watch woke up shivering. The rest of us had been on our feet all night.",
	],
	[
		"Black frost",
		"The rocks looked dry. The first rank slid down the slope and took the rest of us along.",
	],
	[
		"Borrowed colors",
		"Their scouts wore our colors. We followed them down a dead end.",
	],
	[
		"A loose buckle",
		"A pack burst open on the steps. We lost the path in a scramble of rolling kettles.",
	],
	[
		"The rookery",
		"A thousand cliff swifts rose from the rocks. Our lookout missed the signal.",
	],
	[
		"Fool’s north",
		"A vein of lodestone fooled our compass. We came out on the wrong side of the hill.",
	],
	[
		"A cold breakfast",
		"Sparks lit the grain sacks. We spent the first hour saving what we could of our food.",
	],
	[
		"One beat late",
		"A brass tooth snapped off the signal drum. We marched when we should have stopped.",
	],
	[
		"The empty watch",
		"The town clock stopped before dawn. Nobody woke the second watch.",
	],
	[
		"Mirage",
		"We counted their shadows in the mist as a second column and fell back.",
	],
	[
		"The long lunch",
		"The pickled eels smelled fine. Half our company was sick by noon.",
	],
	[
		"Bramble lane",
		"A thicket of hookthorn caught our cloaks. We emerged one at a time.",
	],
	[
		"The skyquake",
		"A tremor knocked our signal lantern off its perch. Nobody saw the call for help.",
	],
	[
		"Market day",
		"A flock of woolly goats filled the road. Our reserves got there just in time to see us retreat.",
	],
	[
		"An old map",
		"Our map showed a path where the hillside had fallen away last winter.",
	],
	[
		"The mill",
		"The mill whistles drowned out our orders. The front rank went left and the rest went right.",
	],
	[
		"Gilded glare",
		"Sunlight flashed off the brass rooftops. We lost sight of their advance.",
	],
	[
		"The wrong crate",
		"We asked for dry boots. The quartermaster sent a hundred left feet.",
	],
	[
		"Blue lightning",
		"A flash lit every signal mirror on the ridge. We mistook it for the retreat code.",
	],
	[
		"The night shift",
		"We marched all night to get ahead of them. They were already there, rested and waiting.",
	],
	[
		"The silk moths",
		"A cloud of silk moths covered our lanterns. We lost the trail in the dark.",
	],
	[
		"The broken seal",
		"Rain blurred the captain’s note. We read ‘wait’ where it said ‘west’.",
	],
];
// A crossing story depends on which side lost. Only attackers travel.
const crossings = {
	bridge: [
		[
			"Loose planks",
			"A plank tipped beneath the front rank. We bunched up halfway across the bridge.",
		],
		[
			"The far bank",
			"We watched the main road. They crossed the bridge under cover of mist and got behind us.",
		],
	],
	falls: [
		[
			"Undertow",
			"The current pulled our swimmers past the landing. We reached the bank in scattered groups.",
		],
		[
			"Behind the spray",
			"We watched the shallows. They swam down the falls and climbed out behind the spray.",
		],
	],
	updraft: [
		[
			"Crosswind",
			"A gust split our group as we rode the updraft. We had to climb back to the trail.",
		],
		[
			"A fresh wind",
			"We thought the cliff was safe. A sudden updraft carried them straight to the rim.",
		],
	],
};
export function upset(g, r, attacker, defender, place, route) {
	if (r.chance == null || r.chance === 0.5 || r.wins === r.chance > 0.5)
		return null;
	const crossing = crossings[route];
	const key = route + "-" + Number(r.wins);
	const useRoute =
		crossing && !g.crossingTales?.[key] && (g.upsets || 0) % 3 === 0;
	if (useRoute) (g.crossingTales ??= {})[key] = true;
	const [title, story] = useRoute
		? crossing[Number(r.wins)]
		: tales[
				((g.seed >>> 0) +
					13 * ((g.upsets || 0) - Object.keys(g.crossingTales || {}).length)) %
					tales.length
			];
	g.upsets = (g.upsets || 0) + 1;
	return {
		title,
		story,
		place,
		winner: r.wins ? attacker : defender,
		loser: r.wins ? defender : attacker,
		outcome: r.wins ? "captured" : "held",
		odds: percent(r.wins ? r.chance : 1 - r.chance),
		attackOdds: percent(r.chance),
	};
}
