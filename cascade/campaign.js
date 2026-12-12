import {
	deviceControls,
	keyboard,
	remote,
	gamepad,
	touchscreen,
} from "./control-guide.js";
import { browserPads } from "./browser-pad.js";
import { installTouch } from "./ipad/touch.js";
import { forecast, weatherName } from "./weather-menu.js";
import {
	lobby,
	setupKey,
	setupPanel,
	settings,
	roster,
	rosterPanel,
	rosterKey,
} from "./lobby.mjs";
import { kingdom, identity } from "./cultures.mjs";
import { neutral, maxPlayers, islandCount, roundLimit } from "./routes.mjs";
let draftLobby,
	draftRoster,
	pausedHandoff = null;
import { stormChoices, resolveStorm } from "./storms.mjs";
import { value } from "./routes.mjs";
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
import { setting, toggle, unlock, sound, theme } from "./music.js";
import { chapters, guide } from "./guide.js";
import { orderPicker, navigate } from "./orders.js";
import { aimOrder, controls, stepper, spatial } from "./sticks.mjs";
import {
	cells,
	fit,
	conflict,
	structures,
	plans,
	armorBonus,
	total,
	strength,
} from "./plots.mjs";
import {
	generateMap,
	bands,
	owned,
	oreIncome,
	points,
	choices,
	preview,
	bonus,
	names,
	issue,
	finishOrder,
	winners,
} from "./routes.mjs";
import { landscape, ink, atlasPoint } from "./crossing.js";
const $ = (id) => document.getElementById(id),
	params = new URLSearchParams(location.search),
	tv = params.has("tv"),
	device = deviceControls(params),
	keysInput = tv ? remote : keyboard;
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
	previous = null,
	handoff = null,
	resultPad = false;
function restore() {
	if (!persist) return;
	try {
		const data = JSON.parse(localStorage.getItem(saveKey));
		if (
			data &&
			data.g.nodes.length === islandCount(data.g.players) &&
			(!data.version || data.version <= 3)
		) {
			g = data.g;
			g.roundLimit = roundLimit(g);
			// v1.3 saved paused battles using a dedicated field.
			if (g.battle) {
				g.lastOrder = { type: "battle", ...g.battle };
				delete g.battle;
			}
			handoff = data.handoff ?? null;
			resultPad = !!g.lastOrder && !!data.resultPad;
			if (handoff)
				previous = { a: g.nodes[handoff.from], b: g.nodes[handoff.to] };
			// Previous formats used the next unused player ID for neutral land.
			if (data.version !== 3) {
				const oldNeutral = data.version === 2 ? 6 : 4;
				for (const n of g.nodes) if (n.owner === oldNeutral) n.owner = neutral;
			}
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
			localStorage.setItem(
				saveKey,
				JSON.stringify({
					version: 3,
					g,
					id,
					index,
					mood,
					resultPad: g.lastOrder ? input.pad : undefined,
					handoff:
						(mode === "pass" || pausedHandoff) && !cpu(g)
							? {
									from: previous.a.id,
									to: previous.b?.id,
									report,
									pad: pausedHandoff?.pad ?? input.pad,
								}
							: undefined,
				}),
			);
		} catch {}
}
if (!demo) restore();
g.secondChances = !demo;
const view = landscape(tv);
view.load(g);
view.lighting(mood);
const source = () => g.nodes[id],
	actions = () => {
		const list = choices(g, id);
		if (!demo && list.length && !cpu(g)) list.push({ type: "map" });
		return list;
	},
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
let mode = g.lastOrder
		? "result"
		: g.done
			? "done"
			: handoff
				? "pass"
				: "select",
	count = 0,
	report = handoff?.report ?? "",
	row = 0,
	playerCount = g.players;
wide = g.done;
let page = 0,
	intro = false;
const welcomeKey = "cascades-guide-v1";
try {
	intro =
		persist &&
		!demo &&
		!g.lastOrder &&
		!handoff &&
		!localStorage.getItem(welcomeKey);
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
const touchHints = {
	"LS  Aim": "Left · Aim",
	"RS  Orbit": "Right · Orbit",
	"LT / RT  Zoom": "Pinch · Zoom",
	"LS  Move": "Left · Move",
	"RS  Pan": "Right · Pan",
	"LB / RB  Island": "Next island",
	"LB  ↶": "↶ Rotate",
	"RB  ↷": "Rotate ↷",
	LB: "◀",
	"RB  Height": "Height ▶",
	"LS  Choose island": "Left · Island",
};
const keys = (items) =>
	items
		.map(
			([key, text]) =>
				'<button data-key="' +
				key +
				'">' +
				((input === touchscreen && touchHints[text]) || text) +
				"</button>",
		)
		.join("");
const cell = (title, text) =>
	"<div><small>" + title + "</small><b>" + text + "</b></div>";
function incomeCell(lands) {
	if (!lands.length) return "";
	const { base, mines, factories, income } = oreIncome(lands);
	return cell(
		"+" + income + " ore per turn",
		base +
			" base · " +
			mines +
			(mines === 1 ? " mine" : " mines") +
			" · " +
			factories +
			(factories === 1 ? " factory" : " factories"),
	);
}
function islandYield(n) {
	const factories = total(n, "Factory");
	return (
		(factories && n.kind === "Foundry" ? "3 points" : bonus[n.kind]) +
		(factories ? " · +" + factories + " factory ore" : "")
	);
}
const troops = (n) => n + (n === 1 ? " troop" : " troops");
const garrison = (n) => n.name + " · " + troops(n.units);
const label = (n) => n.name + " · " + n.units;
const kind = (n) => bands[n.tier] + " · " + n.kind;
const menu = () => [
	["resume", "Resume"],
	...(!g.done ? [["players", "Player controls · Human / CPU"]] : []),
	["help", "How to play"],
	["new", "New match · 2–" + maxPlayers + " players"],
	["light", "Light · " + ["Sunrise", "Lagoon", "Dusk"][mood]],
	["quick", "Quick matches & teams"],
	["next", "Next world · " + (g.seed + 1)],
	["restart", "Restart map"],
	[
		"combat",
		"Combat · " + (g.chance ? "High Chance" : "Predictable") + "　◀ ▶",
	],
	["music", "Music · " + setting("music")],
	["effects", "Sound effects · " + setting("effects")],
	["demo", "Watch river demo"],
	["construction", "Watch building demo"],
];
function openMenu() {
	pausedHandoff = mode === "pass" ? input : null;
	// Invalidate every pending preview, including a move already in flight.
	if (cpu(g)) {
		decision = null;
		weatherList = [];
		fast = false;
		count = index = 0;
	}
	resetAxes();
	mode = "menu";
	row = 0;
}
function resumeMatch() {
	if (pausedHandoff) input = pausedHandoff;
	mode = g.done ? "done" : pausedHandoff ? "pass" : "select";
	pausedHandoff = null;
}
function applyRoster() {
	const wasCPU = cpu(g);
	g.computers = draftRoster.computers.slice();
	if (wasCPU !== cpu(g)) {
		index = count = 0;
		id = owned(g)[0]?.id ?? id;
		pausedHandoff = cpu(g) ? null : (pausedHandoff ?? input);
		if (!cpu(g)) {
			previous = { a: source() };
			report = "Human control · " + g.orders + " orders left";
		}
	}
	resumeMatch();
	save();
}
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
		input.confirm +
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
	const attacker = kingdom(g, a.owner),
		defender = kingdom(g, b.owner) || "the island guard";
	const story = upset(g, r, attacker, defender, b.name);
	if (g.lastOrder && !story) return;
	// Fast-forward applies only to CPUs. Do not suppress a human's last attack.
	surprise = fast && cpu(g, a.owner) ? null : story;
	if (g.lastOrder && story)
		g.lastOrder.story = story.title + " · " + story.story;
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
			input.confirm +
			"　Continue</button>";
		if (cpu(g, a.owner)) noticeTimer = setTimeout(() => dismiss(e), 8000);
	} else {
		panel.textContent =
			(r.wins
				? attacker + " took "
				: (defender === "the island guard" ? "Island guard" : defender) +
					" held ") +
			b.name +
			"　·　" +
			r.after +
			" remain" +
			(story ? "　·　" + story.title : "");
		noticeTimer = setTimeout(() => (panel.hidden = true), 2400);
	}
}

const presets = () =>
	fixed(g) && !g.done ? ["split", ...Object.keys(versus)] : Object.keys(versus);
let aid = false;
let input =
	params.has("pad") || (device !== touchscreen && (resultPad || handoff?.pad))
		? gamepad
		: device;
let cursor = null,
	inspected = null;
function selectOnMap(k, ax = 0, ay = 0) {
	const candidates = owned(g).filter((n) => band < 0 || n.tier === band);
	if (!candidates.includes(cursor))
		cursor = candidates.includes(source()) ? source() : candidates[0];
	if (!cursor || (!k && !ax && !ay)) return;
	if (k === "next" || k === "prev")
		cursor =
			candidates[
				wrap(
					candidates.indexOf(cursor) + (k === "next" ? 1 : -1),
					candidates.length,
				)
			];
	else
		cursor = spatial(
			candidates,
			cursor,
			atlasPoint,
			k ? Number(k === "right") - Number(k === "left") : ax,
			k ? Number(k === "down") - Number(k === "up") : ay,
		);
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
			? fit(a, "Watchtower")
				? "No fit · Try Watchtower"
				: "Island full"
			: issue || (price ? "Need more ore" : "Fits here");
	$("labels").innerHTML = "";
	$("order").innerHTML =
		footprint(p) +
		cell(
			a.name +
				" · " +
				spec.tiles.length +
				(spec.tiles.length === 1 ? " tile" : " tiles"),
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
	const move = input.pad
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
				...(issue ? [] : [["tour", input.confirm + "  Position"]]),
				["back", input.cancel + "  Cancel"],
			]
		: [
				...move,
				["tour", input.confirm + "  Build"],
				["back", input.cancel + "  Plans"],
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
			winning.map((i) => kingdom(g, i)).join(" & ") +
			(winning.length > 1 ? " tie" : " wins")
		);
	if (winning.length === g.players) return "The teams tie";
	return allied(g, 0, winning[0]) ? "Alliance wins" : "Brass Fleet wins";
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
function cpuButtons() {
	return [
		...(fast ? [] : [["tour", input.confirm + "  Fast forward"]]),
		["back", input.cancel + "  Menu"],
	];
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
		fast ? 100 : g.orders === 2 && !g.donations ? 2100 : 900,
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
	if (o.type === "donate")
		return (
			"Give " + o.cost + " ore to " + kingdom(g, o.recipient) + " · +1 order"
		);
	if (o.type === "lift") return "Open lift to " + b.name;
	if (o.type === "build")
		return "Build " + o.plan.kind + " · " + plans[o.plan.kind].cost + " ore";
	if (o.type === "recruit") return "Recruit 3 troops · 2 ore";
	return "End turn";
}
let weatherList = [],
	weatherIndex = 0,
	weatherStage = "choose";
const weatherChoice = () => weatherList[weatherIndex];
const stormTargets = () =>
	weatherList.filter((o) => o.kind === weatherChoice().kind);
function prepareStorm() {
	weatherList = stormChoices(g);
	if (!weatherList.length) return false;
	mode = "storm";
	weatherStage = cpu(g) ? "review" : "choose";
	weatherIndex = 0;
	if (cpu(g)) {
		const state = g,
			options = weatherList;
		setTimeout(
			() => {
				if (g === state && mode === "storm" && weatherList === options)
					castStorm();
			},
			fast ? 110 : 2100,
		);
	}
	return true;
}
function castStorm() {
	const p = g.player,
		choice = weatherChoice(),
		a = g.nodes[choice.id],
		b = g.nodes[choice.to];
	const quick = fast && cpu(g);
	report =
		kingdom(g, p) +
		" · " +
		weatherName(choice.kind) +
		(choice.kind === "skip" ? "" : " at " + a.name);
	resolveStorm(g, choice, { pauseAfterOrder: true });
	if (choice.kind === "updraft") view.sync();
	if (g.lastOrder) {
		g.lastOrder.report = report;
		mode = "result";
	} else if (g.done) {
		mode = "done";
		wide = true;
	} else if (g.player !== p) {
		previous = { a };
		mode = "pass";
		index = 0;
		id = owned(g)[0]?.id ?? a.id;
		if (!cpu(g)) fast = false;
	} else mode = "select";
	save();
	if (choice.kind === "skip" || quick) {
		drawUI();
		return;
	}
	const next = mode;
	mode = "casting";
	$("keys").hidden = $("orders").hidden = true;
	$("order").innerHTML = cell(
		weatherName(choice.kind),
		b ? a.name + " ↑ " + b.name : garrison(a),
	);
	$("labels").innerHTML = "";
	view.cast(choice);
	sound(choice.kind);
	setTimeout(() => {
		if (mode === "casting") {
			mode = next;
			drawUI();
		}
	}, 2250);
}
function drawStorm() {
	const choice = weatherChoice(),
		n = g.nodes[choice.id],
		b = g.nodes[choice.to],
		ghost = !owned(g).length;
	const kinds = [...new Set(weatherList.map((o) => o.kind))];
	const targets = stormTargets(),
		choose = weatherStage === "choose",
		review = weatherStage === "review",
		skip = choice.kind === "skip";
	const confirm = input.confirm,
		back = input.cancel;
	$("modal").hidden = $("indicator").hidden = true;
	$("stock").innerHTML =
		'<small style="color:var(--player)">' +
		(cpu(g) ? "CPU" : "P" + (g.player + 1)) +
		" · " +
		kingdom(g, g.player) +
		"</small><h2>" +
		(ghost ? "Fallen kingdom" : "Last island") +
		"</h2>";
	$("orders").hidden = true;
	$("modal").classList.toggle("forecast", choose);
	if (choose) {
		$("modal").hidden = false;
		$("modal").innerHTML = forecast(kinds, choice.kind, input, ghost);
		$("labels").innerHTML = "";
		$("keys").hidden = $("order").hidden = true;
		view.cameraMode("map");
		view.focus(n, null, null, true, false);
		return;
	}
	const change = {
		rain: 3,
		squall: -Math.min(2, n.units - 1),
		quake: -Math.min(2, n.units - 1),
		tailwind: 2,
	}[choice.kind];
	const result = b
		? "Wind ↑ " + b.name
		: skip
			? "No weather"
			: n.units + " → " + (n.units + change) + " troops";
	const target = cell(
		(kingdom(g, n.owner) || "Neutral") + " · " + n.name,
		result,
	);
	$("order").innerHTML =
		cell(
			weatherName(choice.kind),
			review ? "Confirm weather" : "Choose an island",
		) + target;
	$("keys").hidden = false;
	$("keys").innerHTML = cpu(g)
		? keys(cpuButtons())
		: keys(
				review
					? [
							["tour", confirm + "  Cast " + weatherName(choice.kind)],
							["back", back + "  Change target"],
						]
					: [
							["", "✥  Move"],
							...(input.pad
								? [
										["map", "Y  Next"],
										["", "LT / RT  Zoom"],
									]
								: [["capture", input.map + "  Next"]]),
							["tour", confirm + "  Review"],
							["back", back + "  Weather"],
						],
			);
	if (review) {
		$("labels").innerHTML =
			token(n, "dest", n.name) + (b ? token(b, "source", b.name) : "");
		view.cameraMode("auto");
		view.focus(n, b, b ? "updraft" : null, false, false);
	} else {
		const allowed = new Set(targets.map((o) => o.id));
		$("labels").innerHTML = skip
			? ""
			: g.nodes
					.filter((a) => allowed.has(a.id))
					.map((a) => token(a, a === n ? "dest cursor" : "candidate", ""))
					.join("");
		view.cameraMode("map");
		view.focus(n, null, null, true, false);
		view.followMap(n);
	}
}
function steerStorm(k, x = 0, y = 0) {
	const at = weatherChoice(),
		list = stormTargets();
	const next =
		k === "lb" || k === "rb"
			? list[wrap(list.indexOf(at) + (k === "lb" ? -1 : 1), list.length)]
			: spatial(list, at, (c) => atlasPoint(g.nodes[c.id]), x, y);
	weatherIndex = weatherList.indexOf(next);
	drawUI();
}
function stormKey(k) {
	if (cpu(g)) {
		if (k === "tour") fast = true;
		return;
	}
	const current = weatherChoice(),
		kinds = [...new Set(weatherList.map((o) => o.kind))];
	if (k === "back" || k === "menu") {
		if (weatherStage === "review") weatherStage = "target";
		else if (weatherStage === "target") weatherStage = "choose";
		else {
			mode = "menu";
			row = 0;
		}
	} else if (k === "tour") {
		if (weatherStage === "review" || current.kind === "skip")
			return castStorm();
		weatherStage = weatherStage === "choose" ? "target" : "review";
	} else if (
		weatherStage === "choose" &&
		["up", "down", "left", "right"].includes(k)
	) {
		const kind =
			kinds[
				wrap(
					kinds.indexOf(current.kind) + (["up", "left"].includes(k) ? -1 : 1),
					kinds.length,
				)
			];
		weatherIndex = weatherList.findIndex((o) => o.kind === kind);
	} else if (weatherStage === "target") {
		return steerStorm(
			k === "capture" || k === "map" ? "rb" : k,
			Number(k === "right") - Number(k === "left"),
			Number(k === "down") - Number(k === "up"),
		);
	}
	drawUI();
}
function resultSummary(r, a, b) {
	const target = b ?? a,
		owner = kingdom(g, target.owner) || "Island guard";
	const change = (n) => r.before + " → " + troops(n.units);
	switch (r.type) {
		case "battle": {
			const defender = kingdom(g, r.defender) || "Island guard";
			const odds =
				r.chance === undefined ? "" : " · " + percent(r.chance) + " odds";
			return (
				cell(r.wins ? "Captured from " + defender : "Attack repelled", b.name) +
				cell("Attack · Defense" + odds, r.sent + " vs " + r.defense) +
				cell(
					owner + " holds",
					troops(b.units) +
						" · " +
						value(b) +
						(value(b) === 1 ? " pt" : " pts"),
				)
			);
		}
		case "recruit":
			return cell("Recruited 3 troops", a.name) + cell("Garrison", change(a));
		case "move":
			return (
				cell(a.name + " · " + a.units + " left", troops(r.sent) + " sent") +
				cell(b.name + " · " + owner, change(b))
			);
		case "build":
			return (
				cell(r.kind + " built", a.name) + cell("Benefit", plans[r.kind].benefit)
			);
		case "lift":
			return (
				cell("Lift opened", a.name + " ↔ " + b.name) +
				cell("Two-way route", "Open to everyone")
			);
		case "revive":
			return (
				cell(owner + " revived", a.name) +
				cell("Island transferred", troops(a.units))
			);
		case "weather":
			return (
				cell(weatherName(r.kind), a.name) +
				(b ? cell("Uphill route", "To " + b.name) : cell("Garrison", change(a)))
			);
	}
}
function showOrderResult(snap) {
	const r = g.lastOrder,
		a = g.nodes[r.from],
		b = g.nodes[r.to];
	const pair = r.type === "lift" || (r.type === "weather" && b);
	const target = pair ? a : (b ?? a);
	$("orders").hidden = $("indicator").hidden = $("modal").hidden = true;
	$("labels").innerHTML =
		token(target, "dest", target.name) +
		(pair ? token(b, "source", b.name) : "");
	$("order").innerHTML = resultSummary(r, a, b);
	$("keys").hidden = false;
	$("keys").innerHTML = keys([["tour", input.confirm + "  End turn"]]);
	const panel = $("battle");
	panel.hidden = !r.story;
	panel.classList.remove("story");
	if (r.story) panel.textContent = r.story;
	view.cameraMode("auto");
	view.focus(target, pair ? b : null, null, false, snap);
}
function continueAfterOrder() {
	const r = g.lastOrder,
		a = g.nodes[r.from],
		b = g.nodes[r.to];
	report =
		r.report ??
		(kingdom(g, b.owner) || "Island guard") +
			(r.wins ? " took " : " held ") +
			b.name;
	finishOrder(g);
	$("battle").hidden = true;
	previous = { a, b };
	index = 0;
	id = owned(g)[0]?.id ?? a.id;
	mode = g.done ? "done" : "pass";
	wide = g.done;
	sound(g.done ? "win" : "pass");
	save();
	drawUI();
}
let nextWorld = false;
const speeds = [0.6, 1, 1.5, 2];
let speed = 1,
	showRoute = false,
	lastLeg = null,
	hintTimer;
function flightHints() {
	const el = $("flightHints");
	el.innerHTML = keys([
		["left", "◀"],
		["right", speeds[speed] + "× speed ▶"],
		["tour", input.confirm + (showRoute ? "  Hide names" : "  Show names")],
		["back", input.cancel + "  Final score"],
	]);
	$("flight").classList.add("hints");
	clearTimeout(hintTimer);
	hintTimer = setTimeout(() => $("flight").classList.remove("hints"), 5200);
}
function takeOff() {
	resetAxes();
	speed = 1;
	lastLeg = null;
	showRoute = false;
	view.fly(
		params.has("test") && params.has("flightSeed")
			? Number(params.get("flightSeed"))
			: randomBattleSeed(),
	);
	mode = "flight";
	document.body.classList.add("flying");
	$("flight").className = "";
	flightHints();
}
function flightKey(k) {
	if (k === "back" || k === "menu") {
		clearTimeout(hintTimer);
		resetAxes();
		view.landCamera();
		mode = "done";
		document.body.classList.remove("flying");
		drawUI(true);
		return true;
	}
	if (k === "tour") {
		showRoute = !showRoute;
		$("flight").classList.toggle("names", showRoute);
	} else if (k === "left" || k === "right") {
		speed = Math.max(
			0,
			Math.min(speeds.length - 1, speed + (k === "left" ? -1 : 1)),
		);
	} else return true;
	flightHints();
	return true;
}
function routeTitle(leg) {
	if (lastLeg === leg) return;
	lastLeg = leg;
	const { a, b, e } = leg;
	const crossing =
		e.kind === "falls"
			? "Waterfall"
			: e.lift
				? "Lift"
				: e.updraft
					? "Updraft"
					: "Bridge";
	$("flightRoute").innerHTML =
		"<small>" +
		bands[a.tier] +
		" · " +
		crossing +
		"</small><h1>" +
		a.name +
		" → " +
		b.name +
		"</h1>";
}
function drawUI(snap = false) {
	if (mode === "flight") return;
	if (mode === "casting") return;
	const song = theme(identity(g, g.player), g.musicSeed ?? g.seed, g.round);
	if (surprise) {
		$("keys").hidden = $("orders").hidden = $("order").hidden = true;
		$("scores").innerHTML = scoreboard();
		return;
	}
	$("order").hidden = false;
	if (!demo && !g.done && (mode === "select" || (cpu(g) && mode === "pass"))) {
		if (!prepareStorm() && cpu(g)) prepareCPU();
	}
	const a = source(),
		o = current() || { type: "end" },
		b = g.nodes[o.to],
		res = preview(
			g,
			id,
			mode === "review" && aid ? { ...o, aid: true } : o,
			count || undefined,
		);
	document.body.classList.toggle("six", g.players > 4);
	document.body.classList.toggle("large", g.players > 6);
	$("scores").style.setProperty("--columns", Math.ceil(g.players / 2));
	document.body.style.setProperty("--player", ink(g.player));
	$("title").innerHTML =
		"<small>" +
		(g.chance ? "High Chance" : "The Cascades") +
		"</small><h1>Round " +
		g.round +
		" / " +
		roundLimit(g) +
		"</h1>" +
		(setting("music") === "On"
			? '<span class="tune">♫　' + song + "</span>"
			: "");
	$("scores").innerHTML = scoreboard();
	$("stock").innerHTML =
		'<small style="color:var(--player)">' +
		(cpu(g) ? "CPU" : "P" + (g.player + 1)) +
		" · " +
		kingdom(g, g.player) +
		"</small><h2>" +
		g.ore[g.player] +
		" ore · " +
		g.orders +
		" order" +
		(g.orders === 1 ? "" : "s") +
		"</h2>";
	if (mode === "result") return showOrderResult(snap);
	// Frame the new player's opening island during the handoff itself.
	// Keep that framing under the pause menu and leave route selection locked.
	const passing = mode === "pass" || (!demo && !!pausedHandoff);
	const weatherPass = passing && g.orders === 0;
	document.body.classList.toggle("wide", wide && mode !== "inspect");
	view.filter(wide ? band : -1);
	if (mode === "storm") return drawStorm();
	if (mode === "inspect") {
		const b = inspected;
		$("orders").hidden = $("indicator").hidden = true;
		$("labels").innerHTML = token(b, "dest", b.name);
		$("order").innerHTML =
			cell(kingdom(g, b.owner) || "Neutral", garrison(b)) +
			cell(
				b.kind + " · " + value(b) + (value(b) === 1 ? " pt" : " pts"),
				islandYield(b),
			) +
			cell(
				strength(b) + " defense",
				armorBonus(b) ? "+" + armorBonus(b) + " armor" : "No armor",
			);
		$("keys").hidden = false;
		// A distant island can be inspected without a route from the source.
		$("keys").innerHTML = keys([
			...(wide || o.to !== b.id || res.error
				? []
				: [
						[
							"tour",
							input.confirm +
								"  " +
								"Review " +
								(o.type === "lift" ? "lift" : "move"),
						],
					]),
			["back", input.cancel + "  Return"],
		]);
		view.cameraMode("board");
		view.focus(b, null, null, false, snap);
		return;
	}
	const grid = mode === "catalog" || mode === "place";
	const board = !demo && !wide && mode === "select";
	$("orders").hidden = !board;
	if (board) $("orders").innerHTML = orderPicker(actions(), index);
	const neighbors =
		board || (passing && !weatherPass)
			? [
					...new Set(
						actions()
							.map((o) => g.nodes[o.to])
							.filter(Boolean),
					),
				]
			: null;
	view.cameraMode(
		wide || weatherPass
			? "map"
			: grid
				? "grid"
				: input.pad && !demo && (passing || ["select", "review"].includes(mode))
					? "board"
					: "auto",
	);
	if (mode !== "select" || wide) $("indicator").hidden = true;
	if (grid) return buildPanel(a);
	$("labels").innerHTML = passing
		? weatherPass
			? ""
			: token(a, "source", a.name)
		: wide
			? g.nodes
					.filter((n) => band < 0 || band === n.tier)
					.map((n) =>
						token(
							n,
							n === (!g.done ? cursor : a)
								? "dest cursor"
								: n.owner === g.player
									? "candidate"
									: g.done
										? ""
										: "muted",
							band < 0 ? "" : n.kind,
						),
					)
					.join("")
			: token(a, "source", a.name) + (b ? token(b, "dest", b.name) : "");
	if (neighbors)
		$("labels").insertAdjacentHTML(
			"beforeend",
			neighbors
				.filter((n) => passing || n !== b)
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
						: o.kind === "updraft"
							? "Updraft · uphill"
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
		["tour", input.confirm + "  " + next],
		["capture", input.map + "  Map"],
		["back", input.cancel + "  Menu"],
	];
	if (mode === "select" && b)
		bar += cell(
			b.owner === neutral ? "Neutral" : kingdom(g, b.owner),
			o.type === "lift" ? "Public crossing" : bonus[b.kind],
		);

	if (o.type === "build" && mode === "select")
		buttons[4] = ["tour", input.confirm + "  Plans"];
	if (mode === "select" && o.type === "move" && armorBonus(b))
		bar += cell("Armor", "+" + armorBonus(b));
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
			) + cell(b ? garrison(b) : a.name, res.text);
		if (o.type === "move")
			bar += cell("At " + a.name, a.units - count + " stay behind");
		buttons = [
			["back", input.cancel + "  Cancel"],
			["tour", input.confirm + "  Confirm"],
		];
	} else if (mode === "pass") {
		bar = cell(
			report,
			"Pass to P" +
				(g.player + 1) +
				" · " +
				kingdom(g, g.player) +
				(g.orders === 0 ? " · Weather" : ""),
		);
		if (g.orders) bar += incomeCell(owned(g));
		buttons = [
			["tour", input.confirm + "  Start turn"],
			["back", input.cancel + "  Menu"],
		];
	} else if (mode === "done") {
		bar = cell("Final score", resultLabel());
		buttons = [
			["left", "◀"],
			[
				"tour",
				input.confirm + (nextWorld ? "  Next world" : "  Fly the isles"),
			],
			["right", "▶"],
			["back", input.cancel + "  Menu"],
		];
	}
	if (wide && !g.done) {
		bar =
			cell(
				"World " +
					g.seed +
					" · " +
					(band < 0 ? g.nodes.length + " islands" : bands[band]),
				band < 0
					? "Highlands  ↓  Midlands  ↓  Lowlands"
					: ["Mines supply ore", "Farms grow troops", "Foundries score 3"][
							band
						],
			) + cell("Victory", "Most points after round " + roundLimit(g));
		buttons = [
			["up", "▲"],
			["down", "Height ▼"],
			["capture", input.confirm + "  Return"],
		];
	}
	if (o.type !== "build" && res.error && mode === "select" && !wide)
		bar =
			cell(kind(a), label(a)) +
			cell(type, b?.name || "Recruit") +
			cell("Unavailable", res.error);
	if ((input.pad || board) && !demo) {
		if (["menu", "help", "setup", "captains", "lobby", "roster"].includes(mode))
			buttons = [
				["tour", input.confirm + "  Select"],
				["back", input.cancel + "  Back"],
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
				const defense = strength(b);
				const friendly = allied(g, b.owner, g.player);
				const goal = friendly
					? "Reinforce "
					: b.owner === neutral
						? "Claim "
						: "Attack ";
				bar =
					cell("From " + a.name, troops(a.units)) +
					cell(type, goal + b.name) +
					cell(
						friendly
							? b.owner === g.player
								? "Friendly"
								: "Ally · P" + (b.owner + 1)
							: defense +
									" defense" +
									(armorBonus(b) ? " (+" + armorBonus(b) + ")" : ""),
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
					cell("End turn", "Pass to the next player") +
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
					cell("End turn", "Pass to the next player") +
					cell(
						"Forfeit",
						g.orders + " unused order" + (g.orders === 1 ? "" : "s"),
					);
			buttons = [
				...(count ? [["", "◀ ▶  Change troops"]] : []),
				["tour", "A  " + title],
				["back", "B  Cancel"],
			];
		}
	}
	if (board && !input.pad) {
		buttons = [
			...(b
				? [
						["left", "◀"],
						["right", "Route ▶"],
					]
				: []),
			["tour", input.confirm + (o.type === "build" ? "  Plans" : "  Review")],
			["capture", input.map + "  Island map"],
			["back", input.cancel + "  Menu"],
		];
	}
	if (board && o.type === "map") {
		bar =
			cell("Island map", "Choose a holding") +
			cell(owned(g).length + " owned", "No order spent");
		buttons = [
			["tour", input.confirm + "  Open map"],
			["back", input.cancel + "  Menu"],
		];
	}
	if (wide && !g.done && !demo) {
		const lands = owned(g);
		bar =
			cell(
				lands.length +
					(lands.length === 1 ? " island · " : " islands · ") +
					(band < 0 ? "All heights" : bands[band]),
				cursor ? garrison(cursor) : "No holdings here",
			) +
			cell(
				cursor ? cursor.kind : "Your islands",
				cursor ? islandYield(cursor) : "Change height",
			) +
			incomeCell(lands);
		buttons = [
			["", "✥  Move"],
			...(input.pad
				? [
						["lb", "LB"],
						["rb", "RB  Height"],
						["map", "Y  Next"],
					]
				: [["capture", input.map + "  Next"]]),
			["tour", input.confirm + "  Select"],
			["back", input.cancel + "  Cancel"],
		];
	}
	if (mode === "review" && canAid(g, o)) {
		const other = kingdom(g, b.owner);
		bar =
			cell(
				(aid ? "Aid " : "Attack ") + other,
				"◀ Send " + count + " of " + a.units + " ▶",
			) +
			cell(garrison(b), res.text) +
			cell("At " + a.name, a.units - count + " stay behind");
		buttons = [
			[
				"seed",
				(input.pad ? "X" : tv ? "Hold OK" : "B") +
					(aid ? "  Switch to attack" : "  Send aid instead"),
			],
			["tour", input.confirm + (aid ? "  Give " : "  Attack with ") + count],
			["back", input.cancel + "  Cancel"],
		];
	}
	if (o.type === "donate" && !wide && ["select", "review"].includes(mode)) {
		const who = o.recipient,
			review = mode === "review";
		bar =
			cell(
				"Give " + o.cost + " ore",
				"P" + (who + 1) + " · " + kingdom(g, who),
			) +
			cell(
				"Lowest rival score",
				points(g, who) +
					" pts · " +
					g.ore[who] +
					" → " +
					(g.ore[who] + o.cost) +
					" ore",
			) +
			cell(
				"No order spent",
				res.error || g.orders + " → " + (g.orders + 1) + " remaining",
			);
		buttons = [
			...(res.error
				? []
				: [
						[
							"tour",
							input.confirm +
								"  " +
								(review ? "Donate " + o.cost + " ore" : "Review"),
						],
					]),
			["back", input.cancel + "  " + (review ? "Cancel" : "Menu")],
		];
	}
	if (
		o.type === "revive" &&
		!wide &&
		["select", "review", "offer"].includes(mode)
	) {
		const dest =
			(cpu(g, o.recipient) ? "CPU" : "P" + (o.recipient + 1)) +
			" · " +
			kingdom(g, o.recipient);
		const accepting = mode === "offer",
			selecting = mode === "select";
		const confirm = input.confirm,
			cancel = input.cancel;
		bar =
			cell(
				accepting ? "Pass to " + dest : "Revive " + dest,
				accepting ? "Accept this island?" : "Give " + a.name,
			) +
			cell(
				a.name + " · " + value(a) + " pts",
				a.units + " troops + buildings",
			) +
			cell(
				accepting ? "Return next turn" : "Costs 1 order",
				accepting ? "Or keep weather" : "No alliance",
			);
		buttons = selecting
			? [
					...(input.pad
						? [
								["rb", "LB / RB  Island"],
								["right", "◀ ▶  Player"],
							]
						: [
								["left", "◀"],
								["right", "Player ▶"],
							]),
					["tour", confirm + "  Review"],
					["back", cancel + "  Menu"],
				]
			: [
					[
						"tour",
						confirm +
							(accepting
								? "  Accept"
								: cpu(g, o.recipient)
									? "  Give island"
									: "  Offer island"),
					],
					["back", cancel + (accepting ? "  Decline" : "  Cancel")],
				];
	}
	if (mode === "cpu") {
		bar =
			cell(
				kingdom(g, g.player) +
					" · " +
					captains[g.captains?.[g.player] || "adaptive"][0],
				a.name,
			) + cell(decision.stance || "Classic", cpuCaption(a, b));
		buttons = cpuButtons();
	}
	$("order").innerHTML = bar;
	$("keys").innerHTML = demo
		? (buildingDemo ? "Construction" : "River crossing") +
			" demo　 ·　 Press any key to play"
		: keys(buttons);
	$("keys").hidden = !demo && !buttons.length;
	const modal = $("modal");
	modal.classList.remove("forecast");
	modal.classList.toggle("manual", mode === "help");
	modal.classList.toggle("players", mode === "lobby" || mode === "roster");
	document.body.classList.toggle("reading", mode === "help");
	modal.hidden = ![
		"menu",
		"help",
		"setup",
		"captains",
		"lobby",
		"roster",
	].includes(mode);
	$("order").hidden = !modal.hidden;
	if (mode === "lobby") {
		modal.innerHTML = setupPanel(draftLobby, g.seed + 1, input);
		$("keys").hidden = true;
	}
	if (mode === "roster") {
		modal.innerHTML = rosterPanel(g, draftRoster, input);
		$("keys").hidden = true;
	}
	if (mode === "captains") modal.innerHTML = chooseCaptains();
	if (mode === "menu")
		modal.innerHTML =
			"<small>World " +
			g.seed +
			" · New games replace this match</small>" +
			menu()
				.map(
					([action, s], i) =>
						'<button class="' +
						(row === i ? "selected" : "") +
						'" data-action="' +
						action +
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
				? "Fallen players cast weather. Revive one by giving an island. To send troops, " +
					(input.pad ? "press X" : tv ? "hold OK" : "press B") +
					" during review."
				: "Allies share victory points and reinforce each other. You each control your own islands, ore and orders.";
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
	if (mode === "help")
		modal.innerHTML = guide(page, input, intro, roundLimit(g));
	if (mode === "travel") return;
	if (mode === "pass") view.recenter();
	if (passing) view.focus(a, null, null, weatherPass, snap, false, neighbors);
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
	nextWorld = false;
	g = newMatch(
		seed,
		options.players ?? playerCount,
		preset,
		options.roundLimit,
	);
	g.secondChances = true;
	g.chance = !!options.chance;
	g.rollState = randomBattleSeed();
	g.musicSeed = randomBattleSeed();
	g.captains = options.captains || [];
	if (options.computers) g.computers = options.computers.slice();
	pausedHandoff = null;
	if (options.palette) g.palette = options.palette;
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
	const r = issue(g, id, o, count || undefined, { pauseAfterOrder: !demo });
	if (r.error) return;
	if (g.lastOrder) clearTimeout(noticeTimer);
	if (!demo && r.chance !== undefined) announce(r, a, { name: b.name, owner });
	aid = false;
	if (!demo) sound(g.done || r.wins ? "win" : r.passed ? "pass" : o.type);
	report =
		kingdom(g, p) +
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
	if (o.type === "donate")
		report =
			kingdom(g, p) + " gave " + r.cost + " ore to " + kingdom(g, o.recipient);
	if (o.type === "build") report = kingdom(g, p) + " · Built " + o.plan.kind;
	if (o.type === "revive") {
		report =
			kingdom(g, p) + " revived " + kingdom(g, o.recipient) + " at " + a.name;
		id = owned(g)[0]?.id ?? a.id;
	}
	if (r.wins || o.type === "lift" || o.type === "build" || o.type === "revive")
		view.sync();
	count = 0;
	index = 0;
	if (g.lastOrder) {
		g.lastOrder.report = report;
		mode = "result";
		return;
	}
	if (g.done) {
		mode = "done";
		wide = true;
		return;
	}
	if (r.passed) {
		previous = { a, b };
		mode = "pass";
		id = owned(g)[0]?.id ?? a.id;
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
function key(k, auto = false, fromPad = false) {
	if (mode === "flight") return flightKey(k);
	if (surprise) {
		if (k === "tour" || k === "back") dismiss(surprise);
		return true;
	}

	if (
		!demo &&
		(k === "back" || k === "menu") &&
		(mode === "pass" || mode === "cpu" || (mode === "storm" && cpu(g)))
	) {
		openMenu();
		drawUI();
		return true;
	}
	// Only a new A press may unlock a gamepad handoff. Direct DOM clicks,
	// keyboard events and remote aliases cannot substitute for this input.
	if (mode === "pass" && !demo) {
		if (k !== "tour" || (input.pad && !fromPad)) return true;
		resetAxes();
		unlock();
		sound("open");
		mode = "select";
		save();
		drawUI();
		return true;
	}
	if (mode === "result") {
		if (k === "tour" && (!input.pad || fromPad)) {
			resetAxes();
			continueAfterOrder();
		}
		return true;
	}
	if (demo && !auto) {
		demo = false;
		band = -1;
		if (returnMatch) {
			({ g, id, index, mood, previous, report } = returnMatch);
			returnMatch = null;
		} else {
			g = generateMap(724);
			id = 3;
			index = 0;
			mood = 0;
			restore();
		}
		g.secondChances = true;
		playerCount = g.players;
		resumeMatch();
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
			$("keys").innerHTML = keys(cpuButtons());
		}
		return true;
	}
	if (mode === "storm") {
		unlock();
		stormKey(k);
		return true;
	}
	if (mode === "travel" || mode === "casting") return true;
	if (mode === "inspect") {
		if (k === "back" || k === "map" || k === "menu") {
			mode = "select";
			sound("back");
			drawUI();
			return true;
		}
		if (
			k !== "tour" ||
			wide ||
			current()?.to !== inspected.id ||
			preview(g, id, current()).error
		)
			return true;
		mode = "select";
	}
	if (k === "miss") {
		sound("error");
		return true;
	}
	if (k === "selectIsland") {
		selectIsland(g.nodes[current().to]);
		return true;
	}
	if (!auto && !demo) {
		unlock();
		if (k === "back" || k === "menu") sound("back");
		else if (k === "tour") {
			if (
				(mode === "select" &&
					!wide &&
					current().type !== "build" &&
					current().type !== "map" &&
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
		else if (ok && !conflict(source(), placement)) mode = "place";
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
	} else if (mode === "roster") {
		const result = rosterKey(draftRoster, k);
		if (result === "cancel") mode = "menu";
		if (result === "apply") applyRoster();
	} else if (mode === "lobby") {
		const result = setupKey(draftLobby, k);
		if (result === "back") mode = "menu";
		if (result === "start") {
			start(g.seed + 1, null, settings(draftLobby));
			return true;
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
				resumeMatch();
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
		const options = menu(),
			action = options[row][0];
		if (action === "combat" && (k === "left" || k === "right" || ok)) {
			g.chance = !g.chance;
			g.rollState ??= randomBattleSeed();
			save();
		} else if (arrow) row = wrap(row + step, options.length);
		else if (k === "back" || (ok && action === "resume")) resumeMatch();
		else if (ok)
			switch (action) {
				case "players":
					draftRoster = roster(g);
					mode = "roster";
					break;
				case "help":
					page = 0;
					mode = "help";
					break;
				case "new":
					draftLobby = lobby(g);
					mode = "lobby";
					break;
				case "quick":
					setup = 0;
					draft = ["adaptive", "adaptive", "adaptive"];
					draftChance = !!g.chance;
					mode = "setup";
					break;
				case "light":
					mood = (mood + 1) % 3;
					view.lighting(mood);
					save();
					break;
				case "music":
				case "effects":
					toggle(action);
					break;
				case "demo":
				case "construction":
					runDemo(action === "construction");
					return true;
				case "next":
				case "restart":
					start(action === "next" ? g.seed + 1 : g.seed);
					return true;
			}
	} else if (mode === "help") {
		if (k === "back" || (ok && page === chapters.length - 1)) closeGuide();
		else if (arrow || ok)
			page = Math.min(chapters.length - 1, Math.max(0, page + step));
	} else if (mode === "done") {
		if (ok) {
			if (nextWorld) start(g.seed + 1);
			else takeOff();
			return true;
		}
		if (k === "left" || k === "right") nextWorld = !nextWorld;
		else if (k === "back") {
			mode = "menu";
			row = 0;
		}
	} else if (mode === "pass") {
		if (ok) mode = "select";
	} else if (wide) {
		if (!auto && arrow) {
			selectOnMap(k);
			view.followMap(cursor);
		} else if (!auto && (k === "capture" || k === "map")) {
			selectOnMap("next");
			view.followMap(cursor);
		} else if (k === "layerPrev" || k === "layerNext") {
			band = wrap(band + 1 + (k === "layerPrev" ? -1 : 1), 4) - 1;
			selectOnMap();
			view.followMap(cursor);
		} else if (k === "up" || k === "down") band = wrap(band + 1 + step, 4) - 1;
		else {
			if (ok && cursor && cursor !== source()) {
				id = cursor.id;
				index = 0;
			}
			cursor = null;
			wide = false;
			band = -1;
		}
	} else if (mode === "offer") {
		if (k === "back") {
			mode = "select";
			index = 0;
		} else if (ok) {
			commit();
			save();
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
			if (current().type === "revive" && !cpu(g, current().recipient))
				mode = "offer";
			else if (current().type === "move") {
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
		openMenu();
	} else if (
		k === "seed" ||
		k === "build" ||
		(ok && current().type === "build")
	) {
		if (!input.pad || auto)
			index = actions().findIndex((o) => o.type === "build");
		const first = structures.findIndex((kind) => fit(source(), kind));
		choosePlan(Math.max(0, first));
	} else if (
		k === "capture" ||
		k === "map" ||
		(ok && current().type === "map")
	) {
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
document.onpointermove = () => {
	if (mode === "flight" && !$("flight").classList.contains("hints"))
		flightHints();
};
document.onclick = (e) => {
	if (mode === "help" && e.target.dataset.key) {
		if (
			device === touchscreen &&
			(e.pointerType === "touch" || e.sourceCapabilities?.firesTouchEvents)
		)
			input = touchscreen;
		else if (e.pointerType === "mouse" && device === keyboard) input = keyboard;
	}
	const card = e.target.closest("[data-weather]");
	if (card && mode === "storm" && weatherStage === "choose") {
		weatherIndex = weatherList.findIndex(
			(o) => o.kind === card.dataset.weather,
		);
		key("tour");
		return;
	}
	const driver = e.target.closest("[data-driver]");
	if (mode === "roster" && driver) {
		draftRoster.row = Number(driver.dataset.driver);
		key("right");
		return;
	}
	const seat = e.target.closest("[data-seat]"),
		field = e.target.closest("[data-field]");
	if (mode === "lobby" && seat && !draftLobby.edit) {
		draftLobby.row = +seat.dataset.seat;
		key(
			draftLobby.row <= 1
				? e.clientX <
					seat.querySelector("b").getBoundingClientRect().left +
						seat.querySelector("b").getBoundingClientRect().width / 2
					? "left"
					: "right"
				: "tour",
		);
		return;
	}
	if (mode === "lobby" && field) {
		draftLobby.field = +field.dataset.field;
		key(
			e.clientX < field.getBoundingClientRect().right - 60 ? "left" : "right",
		);
		return;
	}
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
		weatherStage,
		weather: weatherChoice(),
	});
let runNumber = 0,
	buildingDemo = false;
function runDemo(construction = false) {
	buildingDemo = construction;
	if (!demo) {
		returnMatch = { g, id, index, mood, previous, report };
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
				...structures.map(() => "right"),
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
function aimedIndex(x, y) {
	const candidates = actions();
	// A lift may have the same destination as a one-way descent.
	return aimOrder(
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
}
// Capture the stick and button together. Chrome may report both in one
// poll, before analogFrame has painted a highlight for that direction.
function stickSelect(k) {
	if (
		k !== "map" ||
		!input.pad ||
		demo ||
		performance.now() > until ||
		axes.hx ||
		axes.hy ||
		Math.hypot(axes.x, axes.y) <= (aiming ? 0.2 : 0.32)
	)
		return k;
	if (mode === "storm" && weatherStage === "target" && !cpu(g)) return "tour";
	if (mode !== "select") return k;
	if (wide) return cursor ? "tour" : "miss";
	if (aimLocked) return "miss";
	const best = aimedIndex(axes.x, axes.y);
	if (best < 0) return "miss";
	index = best;
	return "selectIsland";
}
function selectIsland(target) {
	if (target.owner === g.player) {
		id = target.id;
		index = 0;
		mode = "select";
		wide = false;
		band = -1;
		cursor = null;
	} else {
		inspected = target;
		mode = "inspect";
	}
	view.centerOnIsland();
	unlock();
	sound("open");
	drawUI();
}
function tappedIsland(x, y) {
	// Labels float above the terrain. Respect their stacking order, then
	// test the visible mesh, then allow a fingertip margin on tiny markers.
	let hit = null,
		layer = -1,
		near = null,
		distance = 22;
	for (const label of $("labels").children) {
		const r = label.getBoundingClientRect();
		const n = g.nodes[+label.dataset.id];
		if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
			const z = Number(getComputedStyle(label).zIndex) || 0;
			if (z >= layer) {
				hit = n;
				layer = z;
			}
		}
		const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
		if (d < distance) {
			near = n;
			distance = d;
		}
	}
	return hit ?? view.islandAt(x, y) ?? near;
}
function tapIsland(x, y) {
	if (mode !== "select" && mode !== "inspect" && mode !== "storm") return;
	const target = tappedIsland(x, y);
	if (!target) return;
	if (mode === "storm") {
		if (weatherStage !== "target") return;
		const choice = weatherChoice();
		const option =
			choice.id === target.id
				? choice
				: stormTargets().find((o) => o.id === target.id);
		if (!option) return;
		weatherIndex = weatherList.indexOf(option);
		sendAction("tour", touchscreen);
		return;
	}
	if (mode === "select" && !wide && target === source()) return;
	if (mode === "inspect" && target === inspected) return;
	input = touchscreen;
	resetAxes();
	if (!wide && target.owner !== g.player) {
		const options = actions();
		const preferred = options.findIndex(
			(o) => o.to === target.id && o.type === options[index]?.type,
		);
		const route =
			preferred >= 0 ? preferred : options.findIndex((o) => o.to === target.id);
		if (route >= 0) index = route;
	}
	selectIsland(target);
}
function aimHint(label) {
	const button = $("keys").querySelector('[data-key="map"]');
	if (!button) return;
	button.dataset.original ??= button.textContent;
	const text = label ? "Y  " + label : button.dataset.original;
	if (button.textContent !== text) button.textContent = text;
}
function resetAxes() {
	if (until) aimHint();

	axes = controls([]);
	until = 0;
	steps.step(0, 0, 0);
	aiming = aimLocked = false;
	indicator.hidden = true;
}
let axisInput;
function sendAxes(values, source) {
	if (mode === "pass" || mode === "result") return resetAxes();
	if (!values.length || values.every((v) => Math.abs(v) <= 8))
		return resetAxes();
	axisInput = source;
	const prev = axes;
	axes = controls(values.map((v) => v * 0.01));
	until = performance.now() + 520;
	if ((axes.hx || axes.hy) && (axes.hx !== prev.hx || axes.hy !== prev.hy))
		analogFrame(performance.now());
}
window.tvAxes = (values) => sendAxes(values, gamepad);
window.addEventListener("blur", resetAxes);
function analogFrame(t) {
	if (
		mode === "pass" ||
		mode === "result" ||
		mode === "casting" ||
		mode === "cpu" ||
		(mode === "storm" && cpu(g)) ||
		surprise
	)
		return;
	const dt = Math.max(0, Math.min(0.065, (t - lastFrame) / 1000));
	lastFrame = t;
	if (!until) return;
	if (t > until) return resetAxes();
	const { x, y, u, v, zoom, hx, hy } = axes,
		hat = hx || hy;
	const strength = Math.hypot(x, y);
	if (strength < 0.17) aimLocked = false;
	const active = hat || strength > 0.32 || u || v || zoom;
	// Ignore normal stick drift when the player switches back to the keyboard.
	if (active && input !== axisInput) {
		input = axisInput;
		if (wide && !g.done && !cursor) selectOnMap();
		drawUI();
	}
	if (demo && active) {
		key("back");
		resetAxes();
		return;
	}
	if (
		(["select", "catalog", "place", "review", "inspect"].includes(mode) ||
			(mode === "storm" && weatherStage === "target")) &&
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
		const best = aimedIndex(x, y);
		if (best >= 0 && best !== index) {
			index = best;
			drawUI();
		}
		aimHint(
			best < 0
				? "—"
				: g.nodes[current().to].owner === g.player
					? "Select"
					: "Inspect",
		);
		indicator.hidden = false;
		indicator.style.transform =
			"translate(-50%,-50%) rotate(" + Math.atan2(y, x) + "rad)";
		indicator.classList.toggle("miss", best < 0);
		return;
	}
	aiming = false;
	indicator.hidden = true;
	if (wide || (mode === "storm" && weatherStage === "target"))
		aimHint(!hat && strength > 0.32 ? "Select" : null);
	else if (mode === "select") aimHint();
	const step = steps.step(
		t,
		hat ? hx : x,
		hat ? hy : y,
		mode === "place" || wide || (mode === "storm" && weatherStage === "target"),
	);
	if (!step || aimLocked) return;
	const [dx, dy] = step;
	if (mode === "place") {
		moveBuilding(dx, dy);
		drawUI();
	} else if (mode === "storm" && weatherStage === "target") {
		steerStorm(null, hat ? hx : x, hat ? hy : y);
	} else if (wide && mode === "select") {
		selectOnMap(null, hat ? hx : x, hat ? hy : y);
		view.followMap(cursor);
		drawUI();
	} else {
		key(dx ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
	}
}
function sendAction(action, source) {
	const fromPad = source.pad;
	if (mode === "casting") return true;
	if (!demo && !surprise && (mode === "pass" || mode === "result")) {
		if (mode === "pass" && (action === "back" || action === "menu")) {
			if (fromPad) input = source;
			return key(action, false, fromPad);
		}
		if (action !== "tour" || (input.pad && !fromPad)) return true;
		input = source;
		return key(action, false, fromPad);
	}
	if (!fromPad) resetAxes();
	if (fromPad && !input.pad && wide && !g.done) selectOnMap();
	input = source;
	action = stickSelect(action);
	steps.block();
	aimLocked = Math.hypot(axes.x, axes.y) > 0.17;
	indicator.hidden = true;
	if (
		action === "recenter" &&
		mode !== "flight" &&
		mode !== "travel" &&
		mode !== "cpu"
	) {
		view.recenter();
		drawUI();
		return true;
	}
	return key(action);
}
window.tvAction = (action, fromPad = false) =>
	sendAction(action, fromPad ? gamepad : keysInput);
const pollTouch =
	device === touchscreen &&
	installTouch({
		send: (action) => sendAction(action, touchscreen),
		move: (values) => sendAxes(values, touchscreen),
		context() {
			if (demo || surprise || cpu(g)) return null;
			if (mode === "storm") return weatherStage === "target" ? "weather" : null;
			if (!["select", "inspect", "review", "catalog", "place"].includes(mode))
				return null;
			return wide ? "map" : mode + id;
		},
		gesture: view.gesture,
		tap: tapIsland,
	});
drawUI(true);
$("loading").hidden = true;
let t0 = performance.now(),
	frames = 0;
// Refresh an open guide when a controller appears or the last one leaves.
// The handoff and final-order locks still require the original confirm button.
function padConnection(connected) {
	if (["pass", "result", "casting", "travel"].includes(mode) || surprise)
		return;
	const next = connected ? gamepad : device;
	if (input === next || (!connected && input !== gamepad)) return;
	input = next;
	if (mode === "flight") flightHints();
	else drawUI();
}
window.skiesPadConnection = padConnection;
const pollPads = params.has("native") ? null : browserPads(padConnection);
function frame(t) {
	pollPads?.();
	if (pollTouch) pollTouch();
	analogFrame(t);
	const leg = view.render(
		t,
		$("labels").children,
		false,
		indicator,
		speeds[speed],
	);
	if (leg) routeTitle(leg);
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
