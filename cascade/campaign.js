import { upset } from "./tales.mjs";
import { percent } from "./routes.mjs";
import { captains, decide } from "./captain.mjs";
import {
	versus,
	allied,
	teamPoints,
	cpu,
	newMatch,
	canAid,
	fixed,
	dissolve,
} from "./routes.mjs";
import { setting, toggle, unlock, sound } from "./music.js";
import { chapters, guide } from "./guide.js";
import { orderList, navigate } from "./orders.js";
import { aimOrder, controls, stepper } from "./sticks.mjs";
import { cells, fit, conflict, structures, plans, total } from "./plots.mjs";
import {
	generateMap,
	bands,
	owned,
	points,
	choices,
	preview,
	bonus,
	names,
	issue,
	winners,
} from "./routes.mjs";
import { landscape, ink, atlasPoint } from "./crossing.js";
const $ = (id) => document.getElementById(id),
	params = new URLSearchParams(location.search),
	tv = params.has("tv");
let g = generateMap(724),
	id = 3,
	index = 0,
	wide = false,
	mood = 0,
	band = -1;
const saveKey = "cascades-match-v1";
const persist = !params.has("test");
let demo = params.has("demo"),
	returnMatch = null,
	previous = null;
function restore() {
	if (!persist) return;
	try {
		const data = JSON.parse(localStorage.getItem(saveKey));
		if (data && data.g.nodes.length === 33) {
			g = data.g;
			for (const n of g.nodes) n.angle ??= 0;
			id = data.id;
			index = data.index;
			mood = data.mood;
		}
	} catch {}
}
function save() {
	if (persist && !demo)
		try {
			localStorage.setItem(saveKey, JSON.stringify({ g, id, index, mood }));
		} catch {}
}
if (!demo) restore();
const view = landscape(tv);
view.load(g);
view.lighting(mood);
const source = () => g.nodes[id],
	actions = () => choices(g, id),
	current = () => actions()[index];
function token(n, cls, text) {
	return (
		'<div class="token ' +
		cls +
		'" data-id="' +
		n.id +
		'" style="--color:' +
		ink(n.owner) +
		'"><strong>' +
		n.units +
		"</strong>" +
		text +
		"</div>"
	);
}
let mode = g.done ? "done" : "select",
	count = 0,
	report = "",
	row = 0,
	playerCount = g.players;
wide = g.done;
let page = 0,
	intro = false;
const welcomeKey = "cascades-guide-v1";
try {
	intro = persist && !demo && !localStorage.getItem(welcomeKey);
} catch {}
if (intro) mode = "help";
function closeGuide() {
	if (intro) {
		try {
			localStorage.setItem(welcomeKey, "seen");
		} catch {}
		intro = false;
		mode = g.done ? "done" : "select";
	} else mode = "menu";
}
const wrap = (n, len) => (n + len) % len;
const keys = (items) =>
	items
		.map(
			([key, text]) => '<button data-key="' + key + '">' + text + "</button>",
		)
		.join("");
const cell = (title, text) =>
	"<div><small>" + title + "</small><b>" + text + "</b></div>";
const label = (n) => n.name + " · " + n.units;
const kind = (n) => bands[n.tier] + " · " + n.kind;
const menu = () => [
	"Resume",
	"How to play",
	"Play with CPUs",
	"Light · " + ["Sunrise", "Lagoon", "Dusk"][mood],
	"Local players · " + playerCount,
	"New local game · " + (g.seed + 1),
	"Restart map",
	"Combat · " + (g.chance ? "High Chance" : "Predictable") + "　◀ ▶",
	"Music · " + setting("music"),
	"Sound effects · " + setting("effects"),
	"Watch river demo",
	"Watch building demo",
];
let setup = 0,
	captainRow = 0,
	draft = [],
	draftChance = false;
const styles = Object.keys(captains);
const combatName = (chance) => (chance ? "High Chance" : "Predictable");
const captainNames = (preset) =>
	Array.from(
		{ length: versus[preset].players - versus[preset].humans },
		(_, i) => names[i + versus[preset].humans],
	);
function randomBattleSeed() {
	return Math.floor(Math.random() * 4294967296);
}
function chooseCaptains() {
	const roster = captainNames(presets()[setup]);
	const options = roster.map((name, i) => [
		name,
		captains[draft[i]][0],
		captains[draft[i]][1],
	]);
	options.push([
		"Combat",
		combatName(draftChance),
		draftChance
			? "Either side can win. Check the odds before you send troops."
			: "Each defender cancels one attacker. Ties stay with the defender.",
	]);
	return (
		"<small>New match · " +
		versus[presets()[setup]].title +
		"</small><h1>Choose your rivals</h1>" +
		options
			.map(
				([name, style], i) =>
					'<button data-captain="' +
					i +
					'" class="' +
					(captainRow === i ? "selected" : "") +
					'">' +
					name +
					"<strong>◀　" +
					style +
					"　▶</strong></button>",
			)
			.join("") +
		"<p>" +
		options[captainRow][2] +
		"</p><small>▲ ▼ Select　 ◀ ▶ Change　 " +
		(pad ? "A" : "OK") +
		" Done</small>"
	);
}
let surprise, noticeTimer;
function dismiss(event) {
	if (event !== surprise) return;
	surprise = null;
	$("battle").hidden = true;
	drawUI();
}
function announce(r, a, b) {
	if (r.chance === undefined) return;
	const attacker = names[a.owner],
		defender = names[b.owner] || "the island guard";
	surprise = upset(g, r, attacker, defender, b.name);
	const panel = $("battle");
	clearTimeout(noticeTimer);
	panel.hidden = false;
	panel.classList.toggle("story", !!surprise);
	if (surprise) {
		const e = surprise;
		panel.innerHTML =
			"<small>High Chance　·　" +
			attacker +
			" had " +
			e.attackOdds +
			" to capture</small><h1>" +
			e.title +
			"</h1><b>" +
			e.winner +
			" " +
			e.outcome +
			" " +
			e.place +
			(r.wins ? " against the odds" : " with just a " + e.odds + " chance") +
			"</b><p><strong>Report from " +
			e.loser +
			"</strong>　" +
			e.story +
			'</p><button data-key="tour">' +
			(pad ? "A" : "OK") +
			"　Continue</button>";
		noticeTimer = setTimeout(() => dismiss(e), 8000);
	} else {
		panel.textContent =
			(r.wins
				? attacker + " took "
				: (defender === "the island guard" ? "Island guard" : defender) +
					" held ") +
			b.name +
			"　·　" +
			r.after +
			" remain";
		noticeTimer = setTimeout(() => (panel.hidden = true), 2400);
	}
}

const presets = () =>
	fixed(g) && !g.done ? ["split", ...Object.keys(versus)] : Object.keys(versus);
let aid = false;
let pad = params.has("pad"),
	cursor = null;
function selectOnMap(k, ax = 0, ay = 0) {
	const candidates = owned(g).filter((n) => band < 0 || n.tier === band);
	if (!candidates.includes(cursor))
		cursor = candidates.includes(source()) ? source() : candidates[0];
	if (!cursor || (!k && !ax && !ay)) return;
	const [x, y] = atlasPoint(cursor);
	let best = Infinity;
	for (const n of candidates) {
		const [u, v] = atlasPoint(n),
			dx = u - x,
			dy = v - y;
		const forward = k
			? { left: -dx, right: dx, up: -dy, down: dy }[k]
			: ax * dx + ay * dy;
		if (forward <= 0) continue;
		const score = (dx * dx + dy * dy) / forward;
		if (score < best) {
			best = score;
			cursor = n;
		}
	}
}
let piece = 0,
	placement;
function choosePlan(i) {
	piece = wrap(i, structures.length);
	const kind = structures[piece],
		a = source();
	placement = fit(a, kind, true) || { kind, x: 0, z: 0, turn: 0 };
	mode = "catalog";
}
function footprint(p) {
	const lots = cells(p);
	const left = Math.min(...lots.map(([x]) => x)),
		top = Math.min(...lots.map(([, z]) => z));
	return (
		'<span class="shape">' +
		lots
			.map(
				([x, z]) =>
					'<i style="grid-column:' +
					(x - left + 1) +
					";grid-row:" +
					(z - top + 1) +
					'"></i>',
			)
			.join("") +
		"</span>"
	);
}
function buildPanel(a) {
	const p = placement,
		spec = plans[p.kind],
		issue = conflict(a, p),
		price = g.ore[g.player] < spec.cost,
		select = mode === "catalog";
	const status =
		select && issue
			? "No room"
			: issue || (price ? "Need more ore" : "Fits here");
	$("labels").innerHTML = "";
	$("order").innerHTML =
		footprint(p) +
		cell(
			a.name + " · " + spec.tiles.length + " tiles",
			(select ? "◀ " : "") + p.kind + (select ? " ▶" : ""),
		) +
		cell(spec.cost + " ore · 1 order", spec.benefit) +
		cell(
			select
				? "Plan " + (piece + 1) + " / " + structures.length
				: "Rotation " + p.turn * 90 + "°",
			status,
		);
	$("keys").hidden = false;
	const move = pad
		? [
				["", "LS  Move"],
				["", "RS  Pan"],
				["", "LT / RT  Zoom"],
				["lb", "LB  ↶"],
				["rb", "RB  ↷"],
			]
		: [
				["left", "◀"],
				["right", "▶"],
				["up", "▲"],
				["down", "▼"],
				["capture", tv ? "Hold OK  Rotate" : "R  Rotate"],
			];
	const buttons = select
		? [
				["left", "◀"],
				["right", "Plan ▶"],
				["tour", pad ? "A  Position" : "OK  Position"],
				["back", pad ? "B  Cancel" : "Back  Cancel"],
			]
		: [
				...move,
				["tour", pad ? "A  Build" : "OK  Build"],
				["back", pad ? "B  Plans" : "Back  Plans"],
			];
	$("keys").innerHTML = demo
		? "Construction demo　 ·　 Press any key to play"
		: keys(buttons);
	$("modal").hidden = true;
	view.plan(a, p, select);
}

let decision = null,
	fast = false;
function resultLabel() {
	const winning = winners(g);
	if (!fixed(g))
		return (
			winning.map((i) => names[i]).join(" & ") +
			(winning.length > 1 ? " tie" : " wins")
		);
	if (winning.length === g.players) return "The teams tie";
	return cpu(g, winning[0])
		? "Brass Fleet wins"
		: g.preset === "duel"
			? "You win"
			: "You win together";
}
function scoreboard() {
	if (fixed(g)) {
		return [0, versus[g.preset].humans]
			.map((i) => {
				const crew = g.ore.map((_, j) => j).filter((j) => allied(g, i, j));
				const flags = crew
					.map((j) => '<i style="background:' + ink(j) + '"></i>')
					.join("");
				return (
					'<span class="box ' +
					(allied(g, i, g.player) ? "active" : "") +
					'" style="--color:' +
					ink(i) +
					'">' +
					flags +
					(i ? "Brass Fleet" : "Alliance") +
					" <b>" +
					teamPoints(g, i) +
					"</b></span>"
				);
			})
			.join("");
	}
	return g.ore
		.map(
			(_, i) =>
				'<span style="--color:' +
				ink(i) +
				'" class="box ' +
				(i === g.player ? "active" : "") +
				'">' +
				(cpu(g, i) ? "CPU" : "P") +
				(i + 1) +
				" <b>" +
				points(g, i) +
				"</b></span>",
		)
		.join("");
}
function prepareCPU() {
	decision = decide(g);
	id = decision.id;
	const o = decision.order;
	index = actions().findIndex((a) => a.type === o.type && a.edge === o.edge);
	count = decision.count || 0;
	mode = "cpu";
	const state = g;
	const choice = decision;
	// Let the camera settle on the acting kingdom before moving its pieces.
	setTimeout(
		() => {
			if (g !== state || decision !== choice) return;
			const move = o.type === "move" && !fast;
			if (move) view.travel(count, g.player);
			setTimeout(
				() => {
					if (g !== state || decision !== choice) return;
					decision = null;
					commit(o);
					save();
					if (!cpu(g) || g.done) fast = false;
					drawUI();
				},
				move ? 1250 : fast ? 75 : 450,
			);
		},
		fast ? 100 : 900,
	);
}
function cpuCaption(a, b) {
	const o = decision.order;
	if (o.type === "move")
		return (
			(o.aid
				? "Aid "
				: allied(g, b.owner, g.player)
					? "Reinforce "
					: "Attack ") +
			b.name +
			" · " +
			count +
			" troops"
		);
	if (o.type === "lift") return "Open lift to " + b.name;
	if (o.type === "build")
		return "Build " + o.plan.kind + " · " + plans[o.plan.kind].cost + " ore";
	if (o.type === "recruit") return "Recruit 3 troops · 2 ore";
	return "End turn";
}
function drawUI(snap = false) {
	if (surprise) {
		$("keys").hidden = $("orders").hidden = $("order").hidden = true;
		$("scores").innerHTML = scoreboard();
		return;
	}
	$("order").hidden = false;
	if (!demo && !g.done && cpu(g) && (mode === "select" || mode === "pass"))
		prepareCPU();
	const a = source(),
		o = current() || { type: "end" },
		b = g.nodes[o.to],
		res = preview(
			g,
			id,
			mode === "review" && aid ? { ...o, aid: true } : o,
			count || undefined,
		);
	document.body.style.setProperty("--player", ink(g.player));
	$("title").innerHTML =
		"<small>" +
		(g.chance ? "High Chance" : "The Cascades") +
		"</small><h1>Round " +
		g.round +
		" / 10</h1>";
	$("scores").innerHTML = scoreboard();
	$("stock").innerHTML =
		'<small style="color:var(--player)">' +
		(cpu(g) ? "CPU" : "P" + (g.player + 1)) +
		" · " +
		names[g.player] +
		"</small><h2>" +
		g.ore[g.player] +
		" ore · " +
		g.orders +
		" order" +
		(g.orders === 1 ? "" : "s") +
		"</h2>";
	const passing = mode === "pass" && previous;
	document.body.classList.toggle("wide", wide);
	view.filter(wide ? band : -1);
	const grid = mode === "catalog" || mode === "place";
	const board = pad && !demo && !wide && mode === "select";
	$("orders").hidden = !board;
	if (board)
		$("orders").innerHTML =
			"<small>▲ ▼　D-pad</small>" +
			orderList(o.type, actions(), g.ore[g.player], a.units);
	const neighbors = board
		? [
				...new Set(
					actions()
						.map((o) => g.nodes[o.to])
						.filter(Boolean),
				),
			]
		: null;
	view.cameraMode(
		wide
			? "map"
			: grid
				? "grid"
				: pad && !demo && ["select", "review"].includes(mode)
					? "board"
					: "auto",
	);
	if (mode !== "select" || wide) $("indicator").hidden = true;
	if (grid) return buildPanel(a);
	$("labels").innerHTML = passing
		? token(previous.a, "source", previous.a.name) +
			(previous.b ? token(previous.b, "dest", previous.b.name) : "")
		: wide
			? g.nodes
					.filter((n) => band < 0 || band === n.tier)
					.map((n) =>
						token(
							n,
							n === (pad && !g.done ? cursor : a) ? "dest" : "",
							band < 0 ? "" : n.kind,
						),
					)
					.join("")
			: token(a, "source", a.name) + (b ? token(b, "dest", b.name) : "");
	if (neighbors)
		$("labels").insertAdjacentHTML(
			"beforeend",
			neighbors
				.filter((n) => n !== b)
				.map((n) => token(n, "neighbor", ""))
				.join(""),
		);
	const type =
		o.type === "build"
			? "Construct"
			: o.type === "lift"
				? "Build lift · 3 ore"
				: o.type === "recruit"
					? "Recruit · 2 ore"
					: o.type === "end"
						? "End turn"
						: o.kind === "falls"
							? "Waterfall · one way"
							: o.kind === "lift"
								? "Lift · two ways"
								: "Bridge · two ways";
	const next = "Review";
	let bar =
		cell(kind(a), label(a)) +
		cell("Order " + (index + 1) + " / " + actions().length, type) +
		cell(
			b ? kind(b) : "Effect",
			b
				? label(b)
				: o.type === "build"
					? "Choose a footprint"
					: res.text || res.error,
		);
	let buttons = [
		["left", "◀"],
		["right", "Island ▶"],
		["up", "▲"],
		["down", "Order ▼"],
		["tour", "OK  " + next],
		["capture", tv ? "Hold OK  Map" : "M  Map"],
		["back", "Back  Menu"],
	];
	if (mode === "select" && b)
		bar += cell(
			b.owner === 4 ? "Neutral" : names[b.owner],
			o.type === "lift" ? "Public crossing" : bonus[b.kind],
		);
	if (mode === "select" && index === 0) buttons[2] = ["up", "▲ Build"];
	if (o.type === "build" && mode === "select")
		buttons[4] = ["tour", "OK  Plans"];
	if (mode === "select" && o.type === "move" && total(b, "Armory"))
		bar += cell("Armor", "+" + 2 * total(b, "Armory"));
	if (mode === "travel") {
		bar = cell(aid ? "Giving aid" : type, count + " troops to " + b.name);
		buttons = [];
	} else if (mode === "review") {
		bar =
			cell(
				type,
				o.type === "move"
					? "◀ Send " + count + " of " + a.units + " ▶"
					: label(a),
			) + cell(b ? b.name + " · " + b.units + " troops" : a.name, res.text);
		if (o.type === "move")
			bar += cell("At " + a.name, a.units - count + " stay behind");
		buttons = [
			["back", "Back  Cancel"],
			["tour", "OK  Confirm"],
		];
	} else if (mode === "pass") {
		bar = cell(report, "Pass to P" + (g.player + 1) + " · " + names[g.player]);
		buttons = [["tour", "OK  Start turn"]];
	} else if (mode === "done") {
		bar = cell("Final score", resultLabel());
		buttons = [
			["tour", "OK  Next world"],
			["back", "Back  Menu"],
		];
	}
	if (wide && !g.done) {
		bar =
			cell(
				"World " + g.seed + " · " + (band < 0 ? "33 islands" : bands[band]),
				band < 0
					? "Highlands  ↓  Midlands  ↓  Lowlands"
					: ["Mines supply ore", "Farms grow troops", "Foundries score 3"][
							band
						],
			) + cell("Victory", "Most points after round 10");
		buttons = [
			["up", "▲"],
			["down", "Height ▼"],
			["capture", "OK  Return"],
		];
	}
	if (o.type !== "build" && res.error && mode === "select" && !wide)
		bar =
			cell(kind(a), label(a)) +
			cell(type, b?.name || "Recruit") +
			cell("Unavailable", res.error);
	if (pad && !demo) {
		if (["menu", "help", "setup", "captains"].includes(mode))
			buttons = [
				["tour", "A  Select"],
				["back", "B  Back"],
			];
		else if (wide && !g.done) {
			bar =
				cell(
					band < 0 ? "All heights" : bands[band],
					cursor ? label(cursor) : "No holdings here",
				) + cell("Your islands", owned(g).length + " held");
			buttons = [
				["lb", "LB"],
				["rb", "RB  Height"],
				["tour", cursor ? "A  Go to island" : "A  Return"],
				["back", "B  Cancel"],
			];
			if (cursor)
				buttons.unshift(
					["", "LS  Choose island"],
					["", "RS  Pan"],
					["", "LT / RT  Zoom"],
				);
		} else if (mode === "select") {
			const blocked = o.type !== "build" && res.error;
			let verb = "Review";
			if (o.type === "move") {
				const defense = b.units + total(b, "Armory") * 2;
				const friendly = allied(g, b.owner, g.player);
				const goal = friendly
					? "Reinforce "
					: b.owner === 4
						? "Claim "
						: "Attack ";
				bar =
					cell("From " + a.name, a.units + " troops") +
					cell(type, goal + b.name) +
					cell(
						friendly
							? b.owner === g.player
								? "Friendly"
								: "Ally · P" + (b.owner + 1)
							: defense + " defense",
						blocked
							? blocked === "Leave one troop behind"
								? "Recruit first"
								: blocked
							: friendly
								? b.units + " stationed"
								: res.chance !== undefined
									? res.text
									: defense + 1 + " to capture",
					);
				verb = "Choose troops";
			} else if (o.type === "lift") {
				bar =
					cell("Lift from " + a.name, "To " + b.name) +
					cell("3 ore · 1 order", blocked || "Both sides can travel");
			} else if (o.type === "recruit") {
				bar =
					cell(
						"Recruit at " + a.name,
						a.units + " → " + (a.units + 3) + " troops",
					) + cell("2 ore · 1 order", blocked || "Ready this turn");
			} else if (o.type === "end") {
				bar =
					cell("End turn", "Pass the controller") +
					cell("Unused orders", g.orders + " left");
			} else {
				bar =
					cell("Build on " + a.name, "Choose a building") +
					cell("Cost", "1–3 ore · 1 order");
				verb = "Plans";
			}
			buttons = [
				["", "LS  Aim"],
				["", "RS  Orbit"],
				["", "LT / RT  Zoom"],
				["rb", "LB / RB  Island"],
				...(b ? [["right", "◀ ▶  Route"]] : []),
				...(blocked ? [] : [["tour", "A  " + verb]]),
				["map", "Y  Map"],
				["back", "B  Menu"],
			];
		} else if (mode === "review") {
			const title =
				o.type === "move"
					? "Send " + count
					: o.type === "lift"
						? "Spend 3 ore"
						: o.type === "recruit"
							? "Spend 2 ore"
							: "End turn";
			if (o.type === "end")
				bar =
					cell("End turn", "Pass the controller") +
					cell(
						"Forfeit",
						g.orders + " unused order" + (g.orders === 1 ? "" : "s"),
					);
			buttons = [
				...(count ? [["", "◀ ▶  Change troops"]] : []),
				["tour", "A  " + title],
				["back", "B  Cancel"],
			];
		} else
			buttons = buttons.map(([key, text]) => [
				key,
				text.replace(/^OK /, "A ").replace(/^Back /, "B "),
			]);
	}
	if (mode === "review" && canAid(g, o)) {
		const other = names[b.owner];
		bar =
			cell(
				(aid ? "Aid " : "Attack ") + other,
				"◀ Send " + count + " of " + a.units + " ▶",
			) +
			cell(b.name + " · " + b.units + " troops", res.text) +
			cell("At " + a.name, a.units - count + " stay behind");
		buttons = [
			[
				"seed",
				(pad ? "X" : tv ? "Hold OK" : "B") +
					(aid ? "  Switch to attack" : "  Send aid instead"),
			],
			[
				"tour",
				(pad ? "A" : "OK") + (aid ? "  Give " : "  Attack with ") + count,
			],
			["back", pad ? "B  Cancel" : "Back  Cancel"],
		];
	}
	if (mode === "cpu") {
		bar =
			cell(
				names[g.player] +
					" · " +
					captains[g.captains?.[g.player] || "adaptive"][0],
				a.name,
			) + cell(decision.stance || "Classic", cpuCaption(a, b));
		buttons = fast
			? []
			: [["tour", pad ? "A  Fast forward" : "OK  Fast forward"]];
	}
	$("order").innerHTML = bar;
	$("keys").innerHTML = demo
		? (buildingDemo ? "Construction" : "River crossing") +
			" demo　 ·　 Press any key to play"
		: keys(buttons);
	$("keys").hidden = !demo && !buttons.length;
	const modal = $("modal");
	modal.classList.toggle("manual", mode === "help");
	document.body.classList.toggle("reading", mode === "help");
	modal.hidden = !["menu", "help", "setup", "captains"].includes(mode);
	$("order").hidden = !modal.hidden;
	if (mode === "captains") modal.innerHTML = chooseCaptains();
	if (mode === "menu")
		modal.innerHTML =
			"<small>World " +
			g.seed +
			" · New games replace this match</small>" +
			menu()
				.map(
					(s, i) =>
						'<button class="' +
						(row === i ? "selected" : "") +
						'" data-row="' +
						i +
						'">' +
						s +
						"</button>",
				)
				.join("");
	if (mode === "setup") {
		const selected = presets()[setup];
		const split = selected === "split";
		const description = split
			? "Everyone keeps their islands, troops and ore. Scores separate now."
			: versus[selected].free
				? "Each color scores separately. To help a rival, " +
					(pad ? "press X" : tv ? "hold OK" : "press B") +
					" during review. You can attack later."
				: "Allies share victory points and reinforce each other. You each control your own islands, ore and two orders per turn.";
		modal.innerHTML =
			"<small>" +
			(split ? "Keep this match" : "New match · World " + (g.seed + 1)) +
			"</small><h1>Play with CPUs</h1><p>" +
			description +
			(selected === "alliance" || selected === "duel"
				? " First side starts with one extra ore."
				: "") +
			"</p>" +
			presets()
				.map(
					(preset, i) =>
						'<button data-setup="' +
						i +
						'" class="' +
						(i === setup ? "selected" : "") +
						'">' +
						(preset === "split"
							? "Switch this match to free-for-all"
							: versus[preset].title) +
						"</button>",
				)
				.join("") +
			(split
				? ""
				: '<button data-key="right" class="custom">▶ Customize　' +
					captainNames(selected)
						.map((n, i) => captains[draft[i]][0])
						.join(" · ") +
					"　/　" +
					combatName(draftChance) +
					"</button>") +
			"<p>" +
			(split
				? "Your turn continues. No orders spent."
				: "Starting a game replaces the current match.") +
			"</p>";
	}
	if (mode === "help") modal.innerHTML = guide(page, pad, intro);
	if (mode === "travel") return;
	if (mode === "pass") view.recenter();
	if (passing) view.focus(previous.a, previous.b, null, false, snap);
	else
		view.focus(
			a,
			b,
			o.type === "lift" ? "lift" : o.kind,
			wide,
			snap,
			false,
			neighbors,
		);
}
function start(seed, preset = g.preset, options = g) {
	g = newMatch(seed, playerCount, preset);
	g.chance = !!options.chance;
	g.rollState = randomBattleSeed();
	if (preset) g.captains = options.captains || [];
	$("battle").hidden = true;
	playerCount = g.players;
	fast = false;
	decision = null;
	band = -1;
	cursor = null;
	view.load(g);
	id = owned(g)[0].id;
	index = 0;
	mode = "select";
	count = 0;
	wide = false;
	save();
	drawUI(true);
}
function commit(build = null) {
	const a = source(),
		o = build || current(),
		b = g.nodes[o.to],
		p = g.player;
	const owner = b?.owner;
	const r = issue(g, id, o, count || undefined);
	if (r.error) return;
	if (!demo && r.chance !== undefined) announce(r, a, { name: b.name, owner });
	aid = false;
	if (!demo) sound(g.done || r.wins ? "win" : r.passed ? "pass" : o.type);
	report =
		names[p] +
		" · " +
		(r.wins
			? "Took " + b.name
			: o.type === "lift"
				? "Lift opened"
				: o.type === "move"
					? (r.friendly ? "Reinforced " : "Repelled at ") + b.name
					: o.type === "recruit"
						? "Recruited at " + a.name
						: "Passed");
	if (o.type === "build") report = names[p] + " · Built " + o.plan.kind;
	if (r.wins || o.type === "lift" || o.type === "build") view.sync();
	count = 0;
	index = 0;
	if (g.done) {
		mode = "done";
		wide = true;
		return;
	}
	if (r.passed) {
		previous = { a, b };
		mode = "pass";
		id = owned(g)[0].id;
		return;
	}
	mode = "select";
	if (o.type === "move" && b.owner === p) {
		id = b.id;
		if (o.kind === "falls")
			index = Math.max(
				0,
				actions().findIndex((x) => x.type === "lift" && x.to === a.id),
			);
	} else if (o.type === "lift")
		index = Math.max(
			0,
			actions().findIndex((x) => x.type === "move" && x.to === b.id),
		);
}
function moveBuilding(dx, dy) {
	const n = source();
	const clamp = (v, r) =>
		Math.max(-Math.ceil(r * 1.3), Math.min(Math.ceil(r * 1.3), v));
	placement.x = clamp(placement.x + dx, n.rx);
	placement.z = clamp(placement.z + dy, n.rz);
}
function key(k, auto = false) {
	if (surprise) {
		if (k === "tour" || k === "back") dismiss(surprise);
		return true;
	}
	if (demo && !auto) {
		demo = false;
		band = -1;
		if (returnMatch) {
			({ g, id, index, mood } = returnMatch);
			returnMatch = null;
		} else {
			g = generateMap(724);
			id = 3;
			index = 0;
			mood = 0;
			restore();
		}
		playerCount = g.players;
		mode = g.done ? "done" : "select";
		wide = g.done;
		count = 0;
		view.load(g);
		view.lighting(mood);
		drawUI(true);
		return true;
	}
	if (mode === "cpu") {
		if (k === "tour") {
			fast = true;
			$("keys").hidden = true;
		}
		return true;
	}
	if (mode === "travel") return true;
	if (!auto && !demo) {
		unlock();
		if (k === "back" || k === "menu") sound("back");
		else if (k === "tour") {
			if (
				(mode === "select" &&
					!wide &&
					current().type !== "build" &&
					preview(g, id, current()).error) ||
				(mode === "place" &&
					preview(g, id, { type: "build", plan: placement }).error)
			)
				sound("error");
			else if (mode === "review" && current().type === "move") sound("move");
			else if (mode !== "review" && mode !== "place") sound("open");
		} else if (mode !== "place") sound("step");
	}
	if (
		pad &&
		!auto &&
		!wide &&
		mode === "select" &&
		["left", "right", "up", "down"].includes(k)
	) {
		index = navigate(actions(), index, k);
		drawUI();
		return true;
	}
	if (k === "menu") k = "back";
	if (k === "lb" || k === "rb") {
		if (wide) k = k === "lb" ? "layerPrev" : "layerNext";
		else if (mode === "place") k = k === "lb" ? "counter" : "capture";
		else if (mode === "select" || mode === "catalog")
			k = k === "lb" ? "left" : "right";
	}
	const ok = k === "tour",
		step = k === "left" || k === "up" ? -1 : 1,
		arrow = ["left", "right", "up", "down"].includes(k);
	if (mode === "catalog") {
		if (k === "back") mode = "select";
		else if (arrow) choosePlan(piece + step);
		else if (ok) mode = "place";
	} else if (mode === "place") {
		if (k === "back") choosePlan(piece);
		else if (k === "capture" || k === "counter")
			placement.turn = wrap(placement.turn + (k === "capture" ? 1 : -1), 4);
		else if (arrow)
			moveBuilding(
				k === "left" || k === "right" ? step : 0,
				k === "up" || k === "down" ? step : 0,
			);
		else if (ok) {
			const build = { type: "build", plan: { ...placement } };
			if (!preview(g, id, build).error) {
				commit(build);
				save();
			}
		}
	} else if (mode === "captains") {
		const rows = captainNames(presets()[setup]).length;
		if (k === "up" || k === "down")
			captainRow = wrap(captainRow + step, rows + 1);
		else if (arrow) {
			if (captainRow === rows) draftChance = !draftChance;
			else
				draft[captainRow] =
					styles[wrap(styles.indexOf(draft[captainRow]) + step, styles.length)];
		} else if (ok || k === "back") mode = "setup";
	} else if (mode === "setup") {
		if (
			["right", "seed", "capture", "build"].includes(k) &&
			presets()[setup] !== "split"
		) {
			captainRow = 0;
			mode = "captains";
		} else if (arrow) setup = wrap(setup + step, presets().length);
		else if (ok) {
			const selected = presets()[setup];
			if (selected === "split") {
				dissolve(g);
				mode = "select";
				save();
			} else {
				const lineup = Array(versus[selected].humans)
					.fill(null)
					.concat(draft.slice(0, captainNames(selected).length));
				start(g.seed + 1, selected, { captains: lineup, chance: draftChance });
				return true;
			}
		} else if (k === "back") mode = "menu";
	} else if (mode === "menu") {
		if (row === 7 && (k === "left" || k === "right" || ok)) {
			g.chance = !g.chance;
			g.rollState ??= randomBattleSeed();
			save();
			drawUI();
			return true;
		}
		if (arrow) row = wrap(row + step, menu().length);
		if (k === "back" || (ok && row === 0)) mode = g.done ? "done" : "select";
		else if (ok) {
			if (row === 1) {
				page = 0;
				mode = "help";
			}
			if (row === 2) {
				setup = 0;
				draft = ["adaptive", "adaptive", "adaptive"];
				draftChance = !!g.chance;
				mode = "setup";
			}
			if (row === 3) {
				mood = (mood + 1) % 3;
				view.lighting(mood);
				save();
			}
			if (row === 4) playerCount = 2 + ((playerCount - 1) % 3);
			if (row === 8 || row === 9) toggle(row === 8 ? "music" : "effects");
			if (row === 10 || row === 11) {
				runDemo(row === 11);
				return true;
			}
			if (row === 5 || row === 6) {
				if (row === 5) start(g.seed + 1, null);
				else start(g.seed);
				return true;
			}
		}
	} else if (mode === "help") {
		if (k === "back" || (ok && page === chapters.length - 1)) closeGuide();
		else if (arrow || ok)
			page = Math.min(chapters.length - 1, Math.max(0, page + step));
	} else if (mode === "done") {
		if (ok) start(g.seed + 1);
		else if (k === "back") {
			mode = "menu";
			row = 0;
		}
	} else if (mode === "pass") {
		if (ok) mode = "select";
	} else if (wide) {
		if (pad && arrow) {
			selectOnMap(k);
			view.followMap(cursor);
		} else if (k === "layerPrev" || k === "layerNext") {
			band = wrap(band + 1 + (k === "layerPrev" ? -1 : 1), 4) - 1;
			selectOnMap();
			view.followMap(cursor);
		} else if (k === "up" || k === "down") band = wrap(band + 1 + step, 4) - 1;
		else {
			if (pad && ok && cursor && cursor !== source()) {
				id = cursor.id;
				index = 0;
			}
			cursor = null;
			wide = false;
			band = -1;
		}
	} else if (mode === "review") {
		if (
			(k === "seed" || k === "build" || k === "capture") &&
			canAid(g, current())
		)
			aid = !aid;
		else if (k === "back") {
			mode = "select";
			count = 0;
		} else if (arrow && count)
			count = Math.max(1, Math.min(source().units - 1, count + step));
		else if (ok) {
			if (current().type === "move") {
				const move = aid ? { ...current(), aid: true } : current();
				mode = "travel";
				view.travel(count, g.player);
				const playingDemo = demo,
					travelRun = runNumber;
				setTimeout(() => {
					if (
						travelRun !== runNumber ||
						playingDemo !== demo ||
						mode !== "travel"
					)
						return;
					commit(move);
					save();
					drawUI();
				}, 1250);
			} else {
				commit();
				save();
			}
		}
	} else if (k === "back") {
		mode = "menu";
		row = 0;
	} else if (
		k === "seed" ||
		k === "build" ||
		(ok && current().type === "build")
	) {
		if (!pad || auto) index = actions().length - 1;
		choosePlan(0);
	} else if (k === "capture" || k === "map") {
		wide = true;
		cursor = source();
	} else if (k === "left" || k === "right") {
		const list = owned(g);
		id = list[wrap(list.indexOf(source()) + step, list.length)].id;
		index = 0;
	} else if (k === "up" || k === "down")
		index = wrap(index + step, actions().length);
	else if (ok) {
		const p = preview(g, id, current());
		if (!p.error) {
			mode = "review";
			aid = false;
			count = p.count || 0;
		}
	}
	drawUI();
	return true;
}
window.onkeydown = (e) => {
	const k = {
		ArrowLeft: "left",
		ArrowRight: "right",
		ArrowUp: "up",
		ArrowDown: "down",
		Enter: "tour",
		" ": "tour",
		Escape: "back",
		b: "build",
		B: "build",
		r: "capture",
		R: "capture",
		m: "capture",
		M: "capture",
	}[e.key];
	if (k) {
		e.preventDefault();
		if (!e.repeat || k !== "tour") window.tvAction(k);
	}
};
document.onclick = (e) => {
	const item = e.target.closest("[data-captain]");
	if (item) {
		captainRow = +item.dataset.captain;
		key("right");
	} else if (e.target.dataset.setup != null) {
		setup = +e.target.dataset.setup;
		key("tour");
	} else if (e.target.dataset.row != null) {
		row = +e.target.dataset.row;
		key("tour");
	} else if (e.target.dataset.key) key(e.target.dataset.key);
};
if (params.has("test"))
	window.inspectMatch = () => ({
		g,
		id,
		index,
		mode,
		count,
		placement,
		camera: view.cameraState(),
		wide,
		cursor: cursor?.id,
	});
let runNumber = 0,
	buildingDemo = false;
function runDemo(construction = false) {
	buildingDemo = construction;
	if (!demo) {
		returnMatch = { g, id, index, mood };
		demo = true;
		g = generateMap(724);
		id = 3;
		index = 0;
		count = 0;
		mode = "select";
		band = -1;
		view.load(g);
	}
	wide = true;
	drawUI(true);
	const run = ++runNumber;
	const steps = construction
		? [
				"capture",
				"build",
				"right",
				"right",
				"right",
				"right",
				"right",
				"tour",
				"capture",
				"capture",
				"back",
				"tour",
				"down",
				"tour",
				"build",
				"left",
				"tour",
				"tour",
			]
		: [
				"capture",
				"down",
				"up",
				"tour",
				"left",
				"tour",
				"tour",
				"tour",
				"return",
				"tour",
				"tour",
				"capture",
				"down",
				"down",
				"down",
				"down",
			];
	let i = 0;
	const tick = () => {
		if (!demo || run !== runNumber) return;
		if (i === steps.length) {
			key("back");
			return;
		}
		const next = steps[i++];
		if (next === "return") {
			// Skip the other players' turns in the demo, using the same income rules.
			while (g.player !== 0) issue(g, owned(g)[0].id, { type: "end" });
			mode = "select";
			id = 4;
			index = actions().findIndex((o) => o.type === "move" && o.to === 3);
			drawUI();
		} else key(next, true);
		setTimeout(tick, 2400);
	};
	setTimeout(tick, 3600);
}
if (demo) runDemo(params.has("construction"));
const steps = stepper();
let axes = controls([]),
	until = 0,
	lastFrame = 0,
	aimLocked = false,
	aiming = false;
const indicator = $("indicator");
function resetAxes() {
	axes = controls([]);
	until = 0;
	steps.step(0, 0, 0);
	aiming = aimLocked = false;
	indicator.hidden = true;
}
window.tvAxes = (values) => {
	if (!values.length || values.every((v) => Math.abs(v) <= 8))
		return resetAxes();
	const prev = axes;
	axes = controls(values.map((v) => v * 0.01));
	until = performance.now() + 520;
	if ((axes.hx || axes.hy) && (axes.hx !== prev.hx || axes.hy !== prev.hy))
		analogFrame(performance.now());
};
window.addEventListener("blur", resetAxes);
function analogFrame(t) {
	if (mode === "cpu" || surprise) return;
	const dt = Math.max(0, Math.min(0.065, (t - lastFrame) / 1000));
	lastFrame = t;
	if (!until) return;
	if (t > until) return resetAxes();
	const { x, y, u, v, zoom, hx, hy } = axes,
		hat = hx || hy;
	const strength = Math.hypot(x, y);
	if (strength < 0.17) aimLocked = false;
	const active = hat || strength > 0.32 || u || v || zoom;
	if (active && !pad) {
		pad = true;
		if (wide) selectOnMap();
		drawUI();
	}
	if (demo && active) {
		key("back");
		resetAxes();
		return;
	}
	if (
		["select", "catalog", "place", "review"].includes(mode) &&
		(u || v || zoom)
	) {
		view.adjust(u, v, zoom, dt);
	}
	if (
		!hat &&
		mode === "select" &&
		!wide &&
		!aimLocked &&
		strength > (aiming ? 0.2 : 0.32)
	) {
		aiming = true;
		const candidates = actions();
		// A lift may have the same destination as a one-way descent.
		const best = aimOrder(
			current()?.type === "lift"
				? candidates.map((o) =>
						o.type === "move" &&
						candidates.some((l) => l.type === "lift" && l.to === o.to)
							? {}
							: o,
					)
				: candidates,
			(to) => view.direction(source(), g.nodes[to]),
			x,
			y,
			index,
		);
		if (best >= 0 && best !== index) {
			index = best;
			drawUI();
		}
		indicator.hidden = false;
		indicator.style.transform =
			"translate(-50%,-50%) rotate(" + Math.atan2(y, x) + "rad)";
		indicator.classList.toggle("miss", best < 0);
		return;
	}
	aiming = false;
	indicator.hidden = true;
	const step = steps.step(
		t,
		hat ? hx : x,
		hat ? hy : y,
		mode === "place" || wide,
	);
	if (!step || aimLocked) return;
	const [dx, dy] = step;
	if (mode === "place") {
		moveBuilding(dx, dy);
		drawUI();
	} else if (wide && mode === "select") {
		selectOnMap(null, hat ? hx : x, hat ? hy : y);
		view.followMap(cursor);
		drawUI();
	} else {
		key(dx ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
	}
}
window.tvAction = (action, gamepad = false) => {
	if (!gamepad) resetAxes();
	if (gamepad && !pad && wide && !g.done) selectOnMap();
	pad = gamepad;
	steps.block();
	aimLocked = Math.hypot(axes.x, axes.y) > 0.17;
	indicator.hidden = true;
	if (action === "recenter" && mode !== "travel" && mode !== "cpu") {
		view.recenter();
		drawUI();
		return true;
	}
	return key(action);
};
drawUI(true);
$("loading").hidden = true;
let t0 = performance.now(),
	frames = 0;
function frame(t) {
	analogFrame(t);
	view.render(t, $("labels").children, false, indicator);
	frames++;
	if (tv && t - t0 > 4000) {
		console.log(
			"Routes " + ((frames * 1000) / (t - t0)).toFixed(1) + " callbacks/s",
		);
		frames = 0;
		t0 = t;
	}
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.onresize = () => {
	view.resize();
	drawUI(true);
};
