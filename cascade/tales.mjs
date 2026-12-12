import { percent } from "./routes.mjs";

// Each line describes the losing side. No extra combat modifier or roll.
export const tales = [
	[
		"Whiteout",
		"A bank of cloud swallowed the signal flags. Two wings of the losing fleet never saw the order to turn.",
	],
	[
		"The bell that rang twice",
		"An echo off the cliffs sounded like the recall bell. Half the crew turned for home.",
	],
	[
		"Boiler fever",
		"A fever swept through the engine rooms overnight. The relief crews had never flown together.",
	],
	[
		"Black frost",
		"Ice sealed the steering cables. The lead ship could only turn to port.",
	],
	[
		"The borrowed colors",
		"A courier flew the wrong pennant. The reserve followed it straight out of the battle.",
	],
	[
		"An ill wind",
		"The wind shifted just as the sails went up. A whole squadron drifted below the cliffs.",
	],
	[
		"The rookery",
		"Thousands of cliff swifts took flight at once. The lookouts lost sight of the flagship.",
	],
	[
		"Fool’s north",
		"A seam of lodestone turned every compass toward the island. The navigators argued until it was over.",
	],
	[
		"Cold start",
		"Rain got into the coal bunkers. By the time the boilers caught, the fight was decided.",
	],
	[
		"A missing tooth",
		"A single brass tooth snapped off the signal drum. Every order came out one beat late.",
	],
	[
		"The empty watch",
		"The tower clock stopped at dawn. Nobody woke the second watch.",
	],
	[
		"The false skyline",
		"Sunlight on the cloud deck cast a second island in the mist. The scouts reported the wrong approach.",
	],
	[
		"The long lunch",
		"A spoiled barrel of pickled eels kept the best pilots below decks.",
	],
	[
		"Tangled lines",
		"Two mooring cables caught on the same hook. The biggest ships spent the battle tied together.",
	],
	[
		"The skyquake",
		"A tremor rocked the floating island. The signal tower tilted until its lantern pointed at the ground.",
	],
	[
		"The narrow way",
		"A cargo barge broke loose and blocked the landing. Reinforcements circled helplessly above it.",
	],
	[
		"A page out of date",
		"The admiral’s chart predated the last landslide. The sheltered passage was solid rock.",
	],
	[
		"Silent running",
		"A steam leak drowned out the speaking tubes. Nobody on deck heard the change of plan.",
	],
	[
		"Gilded glare",
		"The sun flashed off a thousand brass roof tiles. For a crucial minute the lookouts were blind.",
	],
	[
		"The wrong crate",
		"The quartermaster sent spare teacups instead of spare drive belts.",
	],
	[
		"Blue lightning",
		"Static leapt between the signal masts. Every lamp flashed the retreat code at once.",
	],
	[
		"High tide in the sky",
		"A rising river tore the landing stage from its chains. The relief flight had nowhere to land.",
	],
	[
		"A captain short",
		"The command lift jammed between decks. Its passengers included the captain and both deputies.",
	],
	[
		"The silk moths",
		"A swarm of silk moths clogged the intakes. The engines overheated one by one.",
	],
	[
		"Stowaways",
		"Sky rats chewed through the lantern wicks. The formation scattered in the dark.",
	],
	[
		"A costly shortcut",
		"The vanguard took a shortcut under the island. A downdraft pinned it there until dusk.",
	],
	[
		"The brass choir",
		"A valve stuck open and every whistle sounded at once. The pilots mistook it for the all-clear.",
	],
	[
		"The broken seal",
		"Ink ran across a rain-soaked dispatch. The reserve read ‘wait’ where the captain had written ‘west’.",
	],
	[
		"False dawn",
		"A lantern festival lit the clouds before sunrise. The scouts signaled too early.",
	],
	[
		"An unexpected eclipse",
		"A passing island cast the harbor into shadow. The lead pilot missed the landing lights.",
	],
	[
		"Sparks on the wind",
		"A shower of sparks set the signal kites alight. The fleet lost its eyes above the clouds.",
	],
	[
		"One loose knot",
		"A ballast sack broke free and the flagship shot skyward. The rest of the fleet lost its bearings.",
	],
];
export function upset(g, r, attacker, defender, place) {
	if (r.chance == null || r.chance === 0.5 || r.wins === r.chance > 0.5)
		return null;
	// An odd stride visits every entry in this 32-story collection before repeating.
	const [title, story] =
		tales[((g.seed >>> 0) + 13 * (g.upsets || 0)) % tales.length];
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
