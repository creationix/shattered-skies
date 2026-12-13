import {
	keyboard,
	gamepad,
	touchscreen,
	remote as tvRemote,
} from "./control-guide.js";
import { donationCosts } from "./routes.mjs";
import { plans } from "./plots.mjs";
import { commands, orderList } from "./orders.js";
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
function island(x, y, s, color) {
	return at(
		x,
		y,
		s,
		`<path fill="#514c61" d="M-94 0L-74 44L-44 51L-22 96L-6 66L23 80L43 41L72 36L96 0Z"/>
 <path fill="#302f4e" d="M-25 8L-22 96L-6 66L23 80L43 41L72 36L96 0Z"/>
 <path fill="#746775" d="M-74 44L-53 15L-44 51ZM0 21L23 80L33 17Z"/>
 <path fill="#8ab965" stroke="${color}" stroke-width="6" d="M-94 0L-68 -18L-8 -27L56 -18L96 0L46 21L-38 22Z"/>
 <path fill="#23685c" d="M-68 0l13 -38l14 38ZM43 0l12 -32l12 32Z"/>
 <path fill="#e1bd8a" d="M-34 6v-40h13v-33h38v35h17V6Z"/>
 <path fill="#ad805e" d="M17 -32h17V6H17Z"/>
 <path fill="${color}" d="M-30 -65l28 -33l27 33ZM-43 -33l17 -23l18 23ZM7 -31l20 -22l17 22ZM-1 -95v-27l31 7l-29 8v12Z"/>
 <path fill="#342c42" d="M-8 6v-13q8 -15 16 0V6ZM-12 -48v-11h6v11ZM3 -48v-11h6v11Z"/>`,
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
	const ring = (x, y, dx, dy, c, label) =>
		at(
			x,
			y,
			1,
			text(0, -71, label, c, 23) +
				disc(0, 0, 54, c) +
				disc(0, 0, 51, "#142a40") +
				disc(0, 0, 23, c + "36") +
				line("0,0 " + dx + "," + dy, c, 3) +
				disc(dx, dy, 21, c),
		);
	return svg(
		'<rect x="7" y="12" width="506" height="316" rx="27" fill="#132f48" stroke="#809bad" stroke-width="4"/>' +
			island(260, 121, 0.76, red) +
			ring(105, 128, 32, -25, gold, "Aim") +
			ring(415, 128, -29, 24, ice, "Orbit") +
			at(
				75,
				260,
				0.95,
				'<path fill="#11263b" stroke="#ffda89" stroke-width="3" d="M-14 -44H14V-14H44V14H14V44H-14V14H-44V-14H-14Z"/>',
			) +
			badge(444, 224, "Y", gold, 16) +
			badge(444, 296, "A", gold, 16) +
			badge(408, 260, "X", ice, 16) +
			badge(480, 260, "B", "#ff9286", 16) +
			disc(234, 242, 14, ice) +
			disc(286, 242, 14, ice) +
			arrow(311, 242, 44, ice) +
			'<g transform="translate(209 242) rotate(180)">' +
			arrow(0, 0, 44, ice) +
			"</g>" +
			text(260, 291, "Pinch to zoom", ice, 21),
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
		text(115, 33, "Order", ice) +
			key(84, 48, 62, "▲") +
			key(12, 116, 62, "◀") +
			key(84, 116, 62, "▼") +
			key(156, 116, 62, "▶") +
			text(115, 207, "Route", ice) +
			key(266, 48, 115, "Enter", gold) +
			text(448, 82, "Select", gold) +
			key(266, 116, 115, "Esc", gold) +
			text(448, 150, "Back", gold) +
			line("13,226 500,226", "#466279", 2) +
			key(10, 250, 58, "M") +
			text(109, 284, "Map", ice) +
			key(173, 250, 58, "B") +
			text(279, 284, "Build", ice) +
			key(346, 250, 58, "R") +
			text(459, 284, "Rotate", ice),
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
			text(260, 65, "Island", gold, 18) +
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
			text(35, 111, "Aim", ice) +
			line("205,238 205,274 171,294", gold, 2) +
			text(166, 323, "D-pad", gold) +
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
			text(94, 52, "Order") +
			line("139,49 182,49 214,57") +
			text(423, 102, "Route") +
			line("317,92 370,92") +
			text(99, 211, "Back", ice) +
			line("145,204 223,204", ice) +
			text(423, 228, "Hold OK") +
			text(423, 254, "for map", ice),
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
		row(103, "Send 5", 8, 2, blue) +
			row(269, "Take the island", 3, 3, red) +
			text(99, 319, "3 stay", ice) +
			text(419, 319, "3 arrive", ice),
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
			line("90,120 397,258", "#e1b587", 4) +
			at(
				220,
				178,
				1,
				'<rect x="-23" y="0" width="46" height="39" rx="8" fill="#ffb94f"/><rect x="-18" y="7" width="36" height="15" rx="3" fill="#335076"/>',
			) +
			text(175, 262, "Lift · 3 ore") +
			text(175, 289, "Both ways", ice),
	);
}
function shapes() {
	return svg(
		Object.entries(plans)
			.map(([name, p], i) => {
				const x0 = Math.min(...p.tiles.map((c) => c[0])),
					y0 = Math.min(...p.tiles.map((c) => c[1]));
				return at(
					10,
					1 + 56 * i,
					1,
					p.tiles
						.map(
							([x, y]) =>
								'<rect x="' +
								(x - x0) * 19 +
								'" y="' +
								(y - y0) * 19 +
								'" width="17" height="17" rx="3" fill="#7be2bb"/>',
						)
						.join("") +
						text(128, 32, name, "#fff2db", 19) +
						text(235, 32, p.cost + " ore", gold, 20) +
						text(391, 32, p.benefit, ice, 20),
				);
			})
			.join(""),
	);
}
function points() {
	return svg(
		[
			["Foundry", 3],
			["Keep", 2],
			["Farm", 1],
		]
			.map(([name, value], i) => {
				const x = 92 + i * 168;
				return (
					island(x, 152, 0.78, red) +
					text(x, 267, name, "#fff2db") +
					badge(x, 149, value, gold, 23)
				);
			})
			.join("") + text(260, 319, "3 + 2 + 1 = 6 points"),
	);
}
export const chapters = [
	"The Cascades",
	"Meet the controls",
	"Choose an order",
	"Take an island",
	"Travel between heights",
	"Fit a building",
	"Win the sky",
	"Weather & revival",
];
const lessons = new Map([
	[
		keyboard,
		[
			keyboardDiagram,
			[
				"Arrow keys · Orders and routes",
				"Use ↑ and ↓ to choose an order. Use ← and → to pick a route or change the troop count.",
			],
			[
				"Enter · Select     Esc · Back",
				"Press Enter to review and again to confirm. Esc cancels or opens the menu. You can also click the buttons.",
			],
			[
				"M · Map     B · Build     R · Rotate",
				"Press M to open the map. Use the arrows to choose an island and Enter to go there. Press B for plans and R to rotate a building.",
			],
		],
	],
	[
		touchscreen,
		[
			touchScreen,
			[
				"Tap an island · Select",
				"Tap land or its label to select your island or inspect a rival. Drag on the left to aim and tap Y to select.",
			],
			[
				"Right side · Camera",
				"Drag on the right to orbit. Pinch to zoom or drag two fingers together to pan. Double-tap empty sky to reset.",
			],
			[
				"A · Select     B · Back",
				"Use the arrows for orders. X builds. Y opens the map. Space your thumbs apart to use both sticks.",
			],
		],
	],
	[
		gamepad,
		[
			controller,
			[
				"Left stick · Aim",
				"Aim and press Y to select your island or inspect a rival. LB and RB cycle your islands. The D-pad picks orders.",
			],
			[
				"A · Select     B · Back",
				"X builds. Center the stick and press Y for the map. Press B at handoff or during CPU play for Menu → Player controls.",
			],
			[
				"Right stick · Camera",
				"Orbit the board or pan the map. LT zooms out, RT zooms in. Click the right stick to reset.",
			],
		],
	],
	[
		tvRemote,
		[
			remote,
			[
				"Left and right",
				"Choose a route or recipient. Up and down select an order.",
			],
			[
				"OK · Select",
				"OK reviews and confirms. Use Back → Player controls at handoff or during CPU play.",
			],
			[
				"Hold OK · Map",
				"Select Island map or hold OK. Pick your island with arrows and press OK. Back cancels.",
			],
		],
	],
]);
export function guide(page, input, atTitle, limit) {
	const { confirm, cancel, pad } = input;
	const touch = input === touchscreen;
	const keys = input === keyboard;

	const pages = [
		[
			art,
			[
				"The old engines still turn",
				"When the earth broke apart, the great engines lifted whole cities into the sky. The rivers kept flowing. Now the engines are running low on ore.",
			],
			[
				limit
					? limit + " rounds until the last bell"
					: "The race to the last bell",
				"Each of you rules a sky kingdom. Take the mines, raise keeps and race for the foundries. When the last bell rings, the kingdom with the most points takes the crown.",
			],
		],
		lessons.get(input),
		[
			() =>
				'<div class="sample"><small>' +
				"▲ ▼　" +
				(input === gamepad ? "D-pad" : "Orders") +
				"</small>" +
				orderList(
					"recruit",
					commands
						.filter(([type]) => type !== "revive")
						.map(([type]) => ({ type })),
					3,
					8,
					input,
				) +
				"</div>",
			[
				"Start with two orders",
				`The gold row is your order. Press up or down to change it. Press left or right to pick a route, then ${confirm} to review.`,
			],
			[
				"Spend ore or expand",
				`Recruit adds three troops for two ore. Check your last order, then press ${confirm} to end your turn. The next player presses ${confirm} to start.`,
			],
			[
				"Extra order",
				"Donate " +
					donationCosts[0] +
					" ore to the lowest-scoring rival for another order this turn. A second costs " +
					donationCosts[1] +
					". You spend ore only. One order becomes two.",
			],
		],
		[
			attack,
			[
				"Pick a target",
				(touch
					? "Aim on the left and tap A."
					: pad
						? "Aim with the left stick and press A."
						: "Choose a route and press " + confirm + ".") +
					" Use left and right to choose how many troops to send. Leave at least one behind.",
			],
			[
				"Predictable combat",
				"Five against two leaves three attackers in control. Ties favor the defender.",
			],
			[
				"High Chance",
				"Choose Settings → Combat. Either side can win. Check your odds, then press " +
					confirm +
					" to roll or " +
					cancel +
					" to cancel.",
			],
		],
		[
			crossing,
			[
				"Bridges go both ways",
				"Cross to attack or reinforce. Starting keeps are safe for the first two rounds.",
			],
			[
				"Waterfalls go down only",
				"You can ride a waterfall to a lower island. Leave enough troops above to hold the high ground.",
			],
			[
				"A lift opens both directions",
				"Spend three ore for a two-way lift. Weather creates updrafts that only carry you uphill. " +
					"Select Build lift and use left and right to pick the route.",
			],
		],
		[
			shapes,
			[
				"Choose a plan",
				(input.build
					? `Press ${input.build}, then left or right.`
					: "Find Build and press OK.") +
					" Gold squares fit this plan in at least one rotation. Press " +
					confirm +
					" to position it.",
			],
			[
				"Turn it to fit",
				(touch
					? "Drag on the left to move. Tap ↶ or ↷ to rotate."
					: pad
						? "Move with the stick or D-pad. Rotate with LB or RB."
						: keys
							? "Move with the arrow keys. Press R to rotate."
							: "Move with arrows. Hold OK to rotate.") +
					" Red squares are blocked. Press " +
					confirm +
					" to build for one order.",
			],
			[
				"Invest or score",
				"Armories add four defense. A watchtower adds one on a single square. Keeps and depots score immediately.",
			],
		],
		[
			points,
			[
				"Hold valuable land",
				"Foundries score three points and produce no ore. Starting keeps score two points and other islands one.",
			],
			[
				"Grow your supply",
				"From round two, gain one ore plus one per Mine and built Factory. Open the island map for the breakdown. Farms and keeps grow troops.",
			],
			[
				"Count the flags",
				(limit
					? "The highest score after round " + limit + " wins."
					: "Set the round limit in New match. The highest score at the end wins.") +
					" Tied leaders share victory. Capture the last rival island to win early.",
			],
		],
		[
			() =>
				svg(
					island(122, 157, 0.84, red) +
						island(396, 157, 0.84, blue) +
						text(260, 68, "Give an island · 1 order") +
						text(260, 150, "→", gold, 60) +
						text(122, 249, "Ember", red) +
						text(396, 249, "Tide", blue) +
						text(260, 307, "Troops and buildings stay"),
				),
			[
				"Lost your last island?",
				"In free-for-all with 3–10 players, pick weather first. Press " +
					confirm +
					" to lock it in. Move to a marked island, review, then cast.",
			],
			[
				"A way out",
				"From round three, trail the leader with one island and less than a one-in-three chance to capture. Choose weather before both orders.",
			],
			[
				"Bring someone back",
				"Keep at least one island. Choose Revive on another. The recipient can decline or return on their next turn. Each player can return once.",
			],
		],
	];
	const [picture, ...steps] = pages[page];
	const last = page === chapters.length - 1;
	const button = (k, t) => '<button data-key="' + k + '">' + t + "</button>";
	return (
		'<section class="guide"><div class="guideTitle"><div><small>' +
		(page
			? input.name.toUpperCase() +
				"　 /　 " +
				page +
				" OF " +
				(chapters.length - 1)
			: "A TALE OF THE SKY KINGDOMS") +
		"</small><h1>" +
		chapters[page] +
		'</h1></div><div class="pips">' +
		chapters
			.map((_, i) => '<i class="' + (i === page ? "lit" : "") + '"></i>')
			.join("") +
		'</div></div><div class="lesson"><div class="diagram">' +
		picture() +
		'</div><div class="notes">' +
		steps
			.map(
				([title, copy]) => "<div><b>" + title + "</b><p>" + copy + "</p></div>",
			)
			.join("") +
		'</div></div><div class="guideNav">' +
		(page ? button("left", "◀　Previous") : "") +
		(!atTitle && (page === 4 || page === 5)
			? button("seed", (input.build || "Hold OK") + "　Watch demo")
			: "") +
		button("back", cancel + "　Menu") +
		button(
			"tour",
			confirm + "　" + (last ? "Menu" : page ? "Next　▶" : "How to play　▶"),
		) +
		"</div></section>"
	);
}
