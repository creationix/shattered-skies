import {
	keyboard,
	gamepad,
	touchscreen,
	remote as tvRemote,
} from "./control-guide.js";
import { bridgeCosts, donationCosts } from "./routes.mjs";
import { cells, plans } from "./plots.mjs";
import { crafts } from "./crafts.mjs";
import { branches } from "./craft-menu.js";
import { corps } from "./corps.mjs";
import { peoples } from "./peoples.mjs";
const gold = "#ffda89",
	ice = "#9be8ed",
	red = "#ff6464",
	blue = "#43d4eb";
const svg = (body) =>
	'<svg viewBox="0 0 520 340" aria-hidden="true">' + body + "</svg>";
const at = (x, y, s, body) =>
	'<g transform="translate(' +
	x +
	" " +
	y +
	") scale(" +
	s +
	')">' +
	body +
	"</g>";
const text = (x, y, label, c = gold, size = 21) =>
	'<text text-anchor="middle" x="' +
	x +
	'" y="' +
	y +
	'" fill="' +
	c +
	'" font-size="' +
	size +
	'" font-weight="700">' +
	label +
	"</text>";
const line = (points, c = gold, width = 3) =>
	'<polyline points="' +
	points +
	'" stroke="' +
	c +
	'" stroke-width="' +
	width +
	'" fill="none" stroke-linejoin="round" stroke-linecap="round"/>';
const disc = (x, y, r, c) =>
	'<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const badge = (x, y, label, c, r = 19) =>
	disc(x, y, r, c) + text(x, y + 7, label, "#132b3c", 19);
const arrow = (x, y, w, c = gold) =>
	at(
		x,
		y,
		1,
		line("0,0 " + w + ",0", c, 4) +
			line(w - 12 + ",-9 " + w + ",0 " + (w - 12) + ",9", c, 4),
	);
function landmarkArt(kind, color) {
	if (kind === "Foundry")
		return `<path fill="#283950" d="M-48 6v-19h96V6Z"/>
	<path fill="#ba6336" d="M-54 -64h71L4 -13h-42Z"/>
	<path stroke="#3f2d39" stroke-width="7" fill="#ffb13b" d="M-55 -65h72q-34 -23 -72 0Z"/>
	<ellipse cx="-19" cy="-62" rx="32" ry="7" fill="#fff397"/>
	<circle cx="32" cy="-28" r="22" fill="#35475b" stroke="#ffbb46" stroke-width="13" stroke-dasharray="10 6"/>
	<circle cx="32" cy="-28" r="15" fill="none" stroke="#ffbb46" stroke-width="9"/>`;
	if (kind === "Farm")
		return `<path fill="#f7d9a1" d="M-26 6l10 -73h32L26 6Z"/>
	<path fill="${color}" d="M-25 -65L0 -97L25 -65Z"/>
	<path fill="#593338" d="M-6 6v-16q6 -10 12 0V6Z"/>
	<g transform="translate(0 -53) rotate(38)">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a})" stroke="#6b3934" stroke-width="3" fill="#fff0ae" d="M0 0v-45h14l-6 33h-8"/>`).join("")}</g>`;
	return `<path fill="#e1bd8a" d="M-34 6v-40h13v-33h38v35h17V6Z"/>
 <path fill="#ad805e" d="M17 -32h17V6H17Z"/>
 <path fill="${color}" d="M-30 -65l28 -33l27 33ZM-43 -33l17 -23l18 23ZM7 -31l20 -22l17 22ZM-1 -95v-27l31 7l-29 8v12Z"/>
 <path fill="#342c42" d="M-8 6v-13q8 -15 16 0V6ZM-12 -48v-11h6v11ZM3 -48v-11h6v11Z"/>`;
}
function island(x, y, s, color, kind) {
	return at(
		x,
		y,
		s,
		`<path fill="#514c61" d="M-94 0L-74 44L-44 51L-22 96L-6 66L23 80L43 41L72 36L96 0Z"/>
 <path fill="#302f4e" d="M-25 8L-22 96L-6 66L23 80L43 41L72 36L96 0Z"/>
 <path fill="#746775" d="M-74 44L-53 15L-44 51ZM0 21L23 80L33 17Z"/>
 <path fill="#8ab965" stroke="${color}" stroke-width="6" d="M-94 0L-68 -18L-8 -27L56 -18L96 0L46 21L-38 22Z"/>
 <path fill="#23685c" d="M-68 0l13 -38l14 38ZM43 0l12 -32l12 32Z"/>
 ${landmarkArt(kind, color)}`,
	);
}
function art() {
	const sparks = Array.from({ length: 46 }, (_, i) =>
		disc(
			(i * 239) % 520,
			(i * i * 7 + 17) % 317,
			(i % 3) * 0.6 + 0.5,
			"#ffe3af91",
		),
	).join("");
	return svg(
		sparks +
			disc(357, 128, 104, "#ffe6a210") +
			disc(357, 128, 86, "#ffca862a") +
			disc(357, 128, 74, "#ffd690") +
			'<path d="M0 243L95 184L176 222L252 142L330 217L405 152L520 208V340H0Z" fill="#4b526c"/><path d="M0 281L91 238L201 279L300 227L410 272L520 209V340H0Z" fill="#223d56"/>' +
			island(433, 155, 0.53, blue) +
			line("175,133 227,154 273,164 330,166 394,154", "#b38b62", 6) +
			line("175,119 227,141 273,151 330,153 394,141", "#ffd79a", 2) +
			island(140, 135, 1.02, red) +
			island(307, 256, 0.79, gold) +
			'<path d="M185 156 Q218 156 219 247L260 255Q231 143 212 143Z" fill="#57c9d5"/><path d="M202 150Q228 154 234 250" fill="none" stroke="#b9fff6" stroke-width="7"/>' +
			'<path d="M335 274Q364 267 364 340H395Q389 263 367 263Z" fill="#52becd"/>' +
			disc(229, 251, 9, ice) +
			disc(250, 254, 6, ice),
	);
}
function touchScreen() {
	const finger = (x, y) => disc(x, y, 25, ice + "40") + disc(x, y, 14, ice);
	return svg(
		'<rect x="7" y="12" width="506" height="316" rx="27" fill="#132f48" stroke="#809bad" stroke-width="4"/>' +
			island(135, 98, 0.72, red) +
			finger(135, 92) +
			text(135, 182, "Tap · Select", gold, 21) +
			finger(345, 100) +
			arrow(375, 100, 60, ice) +
			text(380, 182, "Drag · Move", ice, 21) +
			finger(205, 248) +
			finger(315, 248) +
			arrow(340, 248, 44, ice) +
			'<g transform="translate(180 248) rotate(180)">' +
			arrow(0, 0, 44, ice) +
			"</g>" +
			text(260, 307, "Pinch and twist · Zoom and turn", ice, 21),
	);
}
function keyboardDiagram() {
	const key = (x, y, w, label, color = ice) =>
		at(
			x,
			y,
			1,
			`<rect width="${w}" height="54" y="5" rx="9" fill="#081720"/><rect width="${w}" height="54" rx="9" fill="#233f56" stroke="${color}" stroke-width="2"/>` +
				text(w / 2, 35, label, color, 23),
		);
	return svg(
		text(115, 33, "Move", gold) +
			key(84, 48, 62, "▲") +
			key(12, 116, 62, "◀") +
			key(84, 116, 62, "▼") +
			key(156, 116, 62, "▶") +
			text(115, 207, "to any island", ice, 18) +
			key(266, 48, 115, "Enter", gold) +
			text(448, 82, "Choose", gold) +
			key(266, 116, 115, "Esc", gold) +
			text(448, 150, "Back", gold) +
			line("13,226 500,226", "#466279", 2) +
			key(10, 250, 58, "M") +
			text(124, 274, "Turn", ice) +
			text(124, 298, "menu", ice) +
			key(185, 250, 58, "B") +
			text(285, 284, "Build", ice) +
			key(340, 250, 74, "Tab") +
			text(466, 274, "Next", ice) +
			text(466, 298, "of yours", ice, 18),
	);
}
function controller() {
	const stick = (x, y, name) =>
		disc(x, y, 35, "#0b1c2d") +
		disc(x, y, 28, "#456279") +
		disc(x, y, 24, "#293e52") +
		text(x, y + 7, name, ice, 20);
	return svg(
		'<path fill="#395369" stroke="#86a6b7" stroke-width="3" d="M82 120Q99 62 153 66H367Q421 62 438 120L472 258Q470 313 426 299L364 244H156L94 299Q49 311 48 258Z"/>' +
			[133, 387]
				.map((x, i) =>
					at(
						x,
						0,
						1,
						'<rect x="-32" y="7" rx="9" width="64" height="35" fill="#adc2cb"/><rect x="-39" y="47" rx="9" width="78" height="31" fill="#efc888"/>' +
							text(0, 32, i ? "RT" : "LT", "#12273c", 20) +
							text(0, 70, i ? "RB" : "LB", "#12273c", 19),
					),
				)
				.join("") +
			text(260, 32, "Zoom − / +", ice, 19) +
			text(260, 65, "Your islands", gold, 16) +
			stick(145, 133, "LS") +
			stick(313, 201, "RS") +
			at(
				205,
				202,
				1,
				'<path fill="#11263b" stroke="#ffda89" stroke-width="2" d="M-10 -33H10V-10H33V10H10V33H-10V10H-33V-10H-10Z"/>',
			) +
			badge(382, 162, "A", "#8fe4a2", 16) +
			badge(415, 130, "B", "#ff9286", 16) +
			badge(349, 130, "X", "#79cbfc", 16) +
			badge(382, 98, "Y", gold, 16) +
			line("111,133 75,133 60,120", ice, 2) +
			text(38, 111, "Move", gold) +
			line("205,238 205,274 171,294", gold, 2) +
			text(166, 323, "Move", gold) +
			line("313,237 313,277 349,294", ice, 2) +
			text(350, 323, "Camera", ice),
	);
}
function remote() {
	return svg(
		'<rect x="195" y="10" width="130" height="317" rx="52" fill="#385369" stroke="#759cae" stroke-width="3"/>' +
			disc(260, 91, 55, "#0f2739") +
			badge(260, 91, "OK", gold, 26) +
			text(260, 56, "▲", ice, 16) +
			text(260, 136, "▼", ice, 16) +
			text(219, 97, "◀", ice, 16) +
			text(301, 97, "▶", ice, 16) +
			badge(260, 207, "↶", ice, 25) +
			text(94, 52, "Arrows") +
			text(94, 78, "Move", ice) +
			line("139,49 182,49 214,57") +
			text(423, 82, "OK") +
			text(423, 108, "Choose", ice) +
			line("288,91 375,91") +
			text(99, 211, "Go back", ice) +
			line("150,204 223,204", ice) +
			text(423, 198, "Hold OK") +
			text(423, 224, "Turn menu", ice),
	);
}
function attack() {
	const row = (y, n, left, right, c) =>
		island(99, y, 0.7, red) +
		island(419, y, 0.7, c) +
		badge(99, y, left, red, 23) +
		badge(419, y, right, c, 23) +
		text(260, y - 16, n) +
		arrow(190, y + 6, 140);
	return svg(
		row(103, "Send 7", 8, 2, blue) +
			row(269, "It’s yours", 1, 5, red) +
			text(99, 319, "1 stays", ice) +
			text(419, 319, "5 remain", ice),
	);
}
function crossing() {
	return svg(
		line("128,105 194,119 274,105", "#e8ab68", 8) +
			island(75, 104, 0.62, red) +
			island(310, 104, 0.62, blue) +
			arrow(143, 59, 106) +
			line("155,49 143,59 155,69") +
			text(196, 34, "Bridge") +
			island(428, 272, 0.72, gold) +
			'<path d="M332 117Q357 114 364 268L392 275Q384 94 358 107Z" fill="#48bfd5"/>' +
			line("349,115 362,140 371,195 378,266", ice, 5) +
			line("317,164 322,238", ice, 4) +
			line("310,227 322,238 332,225", ice, 4) +
			text(265, 165, "Falls", ice) +
			'<g fill="none" stroke="#72efeb" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M375 275 C270 276 257 205 162 200 S128 158 95 148 M111 144 L95 148 L101 164"/><path d="M350 282 Q298 282 265 246 M213 202 Q185 187 144 189" stroke-width="2.5"/></g>' +
			text(145, 258, "Updraft", ice) +
			text(145, 288, "Uphill only", ice),
	);
}
function shapes() {
	return svg(
		Object.entries(plans)
			.map(([name, p], i) => {
				// Turn the rig sideways. The Clock needs all three rows.
				const tiles = cells({
					kind: name,
					x: 0,
					z: 0,
					turn: name === "Factory" ? 1 : 0,
				});
				const x0 = Math.min(...tiles.map((c) => c[0])),
					y0 = Math.min(...tiles.map((c) => c[1]));
				return at(
					10,
					1 + 48 * i,
					1,
					tiles
						.map(
							([x, y]) =>
								'<rect x="' +
								(x - x0) * 15 +
								'" y="' +
								(y - y0) * 15 +
								(name === "Clock" ? 0 : 8) +
								'" width="13" height="13" rx="2" fill="#7be2bb"/>',
						)
						.join("") +
						text(119, 30, p.name, "#fff2db", 18) +
						text(235, 30, p.cost + " ore", gold, 20) +
						text(391, 30, p.benefit, ice, 20),
				);
			})
			.join(""),
	);
}
// What an island pays, every turn it is held.
function pays() {
	const rows = [
		["Foundry", "Foundry", "3 points"],
		["Capital", "Capital", "2 points", "+1 troop"],
		["Farm", "Farm", "1 point", "+1 troop"],
	];
	return svg(
		rows
			.map(([name, kind, pts, extra], i) => {
				const x = 92 + i * 168;
				return (
					island(x, 140, 0.8, [gold, red, blue][i], kind) +
					text(x, 248, name, "#fff2db", 23) +
					text(x, 279, pts, gold) +
					(extra ? text(x, 307, extra, ice, 19) : "")
				);
			})
			.join(""),
	);
}
// Three things to do with an action.
function turns() {
	const card = (x, title, detail, body) =>
		at(
			x,
			34,
			1,
			'<rect width="156" height="262" rx="14" fill="#0f2b41" stroke="#5f8296" stroke-width="2"/>' +
				body +
				text(78, 205, title, gold, 25) +
				text(78, 238, detail, ice, 17),
		);
	const people = (x, y, n, c) =>
		Array.from({ length: n }, (_, i) =>
			at(x + i * 30, y, 1, disc(0, -19, 9, c) + `<path fill="${c}" d="M-13 10q0 -22 13 -22t13 22z"/>`),
		).join("");
	return svg(
		card(
			14,
			"Attack",
			"Take an island",
			island(44, 130, 0.33, red) + island(112, 70, 0.33, blue) + line("62,104 94,82", gold, 4) + line("82,80 95,81 91,94", gold, 4),
		) +
			card(182, "Recruit", "2 ore, 3 troops", people(48, 112, 3, red)) +
			card(350, "Build", "From 1 ore", at(78, 118, 1.15, landmarkArt("Farm", red))),
	);
}
function branchesArt() {
	return svg(
		branches
			.map((b, i) => {
				const x = 92 + i * 168;
				const column = Object.values(crafts).filter((c) => c.branch === b),
					step = 264 / column.length;
				return (
					text(x, 40, b, gold, 26) +
					column
						.map(
							(c, k) =>
								(k ? text(x, 66 + (k - 0.25) * step, "↓", gold, 18) : "") +
								text(x, 84 + k * step, c.name, "#fff2db", 19) +
								text(x, 105 + k * step, c.cost + " ore", ice, 15),
						)
						.join("")
				);
			})
			.join(""),
	);
}
// Every people and the troop only they can train.
function peoplesArt() {
	return svg(
		Object.values(peoples)
			.map(({ name, troop }, i) =>
				at(
					14 + (i % 3) * 168,
					38 + Math.floor(i / 3) * 140,
					1,
					'<rect width="156" height="122" rx="14" fill="#0f2b41" stroke="#5f8296" stroke-width="2"/>' +
						text(78, 54, name, gold, 24) +
						text(78, 88, corps[troop].name, ice, 18),
				),
			)
			.join(""),
	);
}
function gift() {
	return svg(
		island(122, 157, 0.84, red) +
			island(396, 157, 0.84, blue) +
			text(260, 68, "Give an island", gold, 24) +
			text(260, 150, "→", gold, 60) +
			text(122, 249, "Ember", red) +
			text(396, 249, "Tide", blue) +
			text(260, 307, "Tide is back in the game", ice),
	);
}
const pictures = new Map([
	[keyboard, keyboardDiagram],
	[touchscreen, touchScreen],
	[gamepad, controller],
	[tvRemote, remote],
]);
// One idea a page: a picture, a sentence and a few short facts. The first
// match teaches the rest, so a page never needs more than a glance.
function pages(input, limit) {
	const { confirm, pad } = input,
		touch = input === touchscreen,
		keys = input === keyboard;
	return [
		{
			title: "Hold the sky",
			art,
			lead: "The world broke, and its cities float on failing engines. Hold the best islands until the last bell.",
			facts: [
				["Every turn", "you bank points for each island you hold."],
				["Most points wins", limit ? "after round " + limit + "." : "after the last round."],
				["Or win early", "by taking the last rival island."],
			],
		},
		{
			title: "Point, then choose",
			art: pictures.get(input),
			lead: touch
				? "Tap an island, bridge or waterfall. Buttons show what you can do there."
				: "Move to any island and press " + confirm + ". A list shows what you can do there.",
			facts: touch
				? [
						["Drag", "with one finger to move the world."],
						["Pinch and twist", "to zoom and turn it."],
						["Whole world", "shows every island at once."],
					]
				: pad
					? [
							["Y", "opens the turn menu: End turn, Crafts and Whole world."],
							["B", "goes back one step."],
							["Right stick and triggers", "turn and zoom the view. Click the stick to reset."],
						]
					: keys
						? [
								["M", "opens the turn menu: End turn, Crafts and Whole world."],
								["Click", "an island to choose it. Drag to move, scroll to zoom."],
								["Right-drag", "turns the view. 0 resets it."],
							]
						: [
								["Hold OK", "for the turn menu: End turn, Crafts and Whole world."],
								["Back", "goes back one step."],
							],
		},
		{
			title: "Three actions a turn",
			art: turns,
			lead: "Attack, recruit or build, in any order. Then the next player goes.",
			facts: [
				["Crafts open more.", "Learning one costs ore, not an action. Each adds buildings or moves."],
				["One more?", "With Muster, give " + donationCosts[0] + " ore to the player in last place for an extra action."],
			],
		},
		{
			title: "What islands give",
			art: pays,
			lead: "The badges on each island show what it pays every turn.",
			facts: [
				["Mines", "add 1 ore. Everyone gets 1 ore to start with."],
				["The Great Engine", "in the middle pays more each turn you hold it, up to 4 points."],
				["✦ Ruins", "hold a prize for whoever takes them first."],
			],
		},
		{
			title: "Attack",
			art: attack,
			lead: "Choose the island you want. Bring more troops than its defense. Each defender stops one attacker.",
			facts: [
				["Ties", "go to the defender."],
				["Islands next door", "can join the same attack. One troop always stays home."],
				["High Chance", "in Settings rolls dice instead."],
			],
		},
		{
			title: "Roads in the sky",
			art: crossing,
			lead: "Bridges go both ways. Waterfalls only go down. Rising wind also goes back up.",
			facts: [
				["With Blasting, break a bridge", "for " + bridgeCosts.cut + " ore to block an attack. Building one costs " + bridgeCosts.repair + "."],
				["Capitals", "start safe from rivals for two rounds."],
			],
		},
		{
			title: "Build",
			art: shapes,
			lead: "Pick a plan and fit it on open ground.",
			facts: [
				[
					touch ? "Tap the ground" : pad ? "LB or RB" : keys ? "Press R" : "Hold OK",
					touch ? "to turn it. Drag to move it." : "to turn it.",
				],
				["Two buildings", "raise an island to level 2, and four to level 3. Each level brings a reward."],
				["Whoever takes the island", "gets its buildings too."],
			],
		},
		{
			title: "Crafts",
			art: branchesArt,
			lead: "Spend ore to learn a craft, one each turn. Each one opens the next in its branch.",
			facts: [
				["Rim", "digs ore, rides rivers and flies."],
				["Valley", "raises armies and builds roads."],
				["Hold", "defends its land and earns points."],
			],
		},
		{
			title: "Your people",
			art: peoplesArt,
			lead: "Every kingdom has a people. Pick yours on the New match screen. Open Crafts to see what they do.",
			facts: [
				["A head start:", "they already know one craft."],
				["A power:", "nobody else has it."],
				["Their own troops:", "train them from your first turn."],
			],
		},
		{
			title: "Nobody is out for good",
			art: gift,
			lead: "With three or more players, a kingdom without land can still change the game.",
			facts: [
				["Lost everything?", "Choose the weather each turn."],
				["Bring someone back", "with one of your islands. Choose Give to in its list."],
			],
		},
	];
}
export const chapters = pages(keyboard).map((p) => p.title);
export function guide(page, input, atTitle, limit) {
	const { title, art, lead, facts } = pages(input, limit)[page];
	const last = page === chapters.length - 1;
	const button = (k, t) => '<button data-key="' + k + '">' + t + "</button>";
	return (
		'<section class="guide"><div class="guideTitle"><div><small>' +
		input.name.toUpperCase() +
		"　 /　 " +
		(page + 1) +
		" OF " +
		chapters.length +
		"</small><h1>" +
		title +
		'</h1></div><div class="pips">' +
		chapters
			.map((_, i) => '<i class="' + (i === page ? "lit" : "") + '"></i>')
			.join("") +
		'</div></div><div class="lesson"><div class="diagram">' +
		art() +
		'</div><div class="notes"><p class="lead">' +
		lead +
		"</p>" +
		facts.map(([name, copy]) => "<p><b>" + name + "</b> " + copy + "</p>").join("") +
		'</div></div><div class="guideNav">' +
		(page ? button("left", "◀　Previous") : "") +
		button("back", input.cancel + "　Close") +
		button("tour", input.confirm + "　" + (last ? "Done" : "Next　▶")) +
		"</div></section>"
	);
}
