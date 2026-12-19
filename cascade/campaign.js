import {
	newLog,
	turn,
	record,
	orderEvent,
	finishLog,
	keep,
	reports,
} from "./match-log.mjs";
import { lockPageZoom } from "./web-app.js";
import { mapBenchmark } from "./map-benchmark.js";
import {
	deviceControls,
	keyboard,
	remote,
	gamepad,
	touchscreen,
} from "./control-guide.js";
import { browserPads } from "./browser-pad.js";
import { installMouse } from "./mouse.js";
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
import { kingdom } from "./cultures.mjs";
import {
	aftermath, neutral, maxPlayers, islandCount, roundLimit } from "./routes.mjs";
let draftLobby,
	draftRoster,
	pausedHandoff = null;
import {
	stormChoices,
	resolveStorm,
	commitWeather,
	weatherDelta,
} from "./storms.mjs";
import { value, bridgeCosts } from "./routes.mjs";
import { upset } from "./tales.mjs";
import { percent } from "./routes.mjs";
import { captains, decide } from "./captain.mjs";
import {
	versus,
	allied,
	teamScore,
	score,
	migrate,
	baseOrders,
	oreYield,
	troopIncome,
	cpu,
	newMatch,
	canAid,
	fixed,
	dissolve,
} from "./routes.mjs";
import {
	effectsSetting,
	toggleEffects,
	unlock,
	sound,
	ambienceSetting,
	toggleAmbience,
	anthemSetting,
	toggleAnthem,
	playAnthem,
	stopAnthem,
	soundscape,
} from "./effects.js";
import { chapters, guide } from "./guide.js";
import { crafts, recruits, unready } from "./crafts.mjs";
import { engineName, hasEngine } from "./engine.mjs";
import { corps, draft, enough, squad, stand, strike, trains } from "./corps.mjs";
import { craftPanel, firstCraft, stroll } from "./craft-menu.js";
import { growth, numeral, rewardPanel } from "./level-menu.js";
import { level, offers, rewards, rising } from "./levels.mjs";
import { orderPicker, navigate } from "./orders.js";
import { aimOrder, controls, stepper, spatial } from "./sticks.mjs";
import {
	cells,
	fit,
	conflict,
	structures,
	holdsClock,
	plans,
	armorBonus,
	guard,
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
	landmarkName,
	islandYield,
	ruins,
	issue,
	finishOrder,
	winners,
	linked,
	approaches,
	overWalls,
	banksLeft,
	projected,
} from "./routes.mjs";
import { finale } from "./finale.mjs";
import { landscape, ink, atlasPoint } from "./crossing.js";
const $ = (id) => document.getElementById(id),
	params = new URLSearchParams(location.search),
	tv = params.has("tv"),
	keysInput = tv ? remote : keyboard;
let device = deviceControls(params);
lockPageZoom();
// The launch scene is scenery until a player starts or resumes a match.
let g = generateMap(724),
	id = owned(g, 0)[0].id,
	index = 0,
	wide = false,
	band = -1;
const saveKey = "cascades-match-v1";
const persist = !params.has("test");
let demo = params.has("demo"),
	atTitle = persist && !demo,
	hasSave = false,
	returnMatch = null,
	previous = null,
	handoff = null,
	resultPad = false;
const updates = persist && !demo ? window.appUpdate : null;
const website =
	/^https?:$/.test(location.protocol) && location.pathname.startsWith("/play/");
// Every saved game keeps a journal of its turns and actions, on every device,
// and finished games stay on the device for feedback and training.
const recording = persist && !params.has("benchmark"),
	appVersion = updates?.current ?? SKIES_VERSION;
// The desktop, TV and tablet packages, demos and test boards never send games.
const submit =
	website && updates && !params.has("native") && !params.has("benchmark")
		? reports()
		: null;
let journal,
	rating = null,
	vote = -1;
const resumeKey = "skies-update-v1";
let updating = false,
	updateError = "",
	offlineReady = false;
function restore() {
	if (!persist) return;
	try {
		const data = JSON.parse(localStorage.getItem(saveKey));
		if (
			data &&
			// Three players used to share a ring of four rivers.
			[islandCount(data.g.players), islandCount(4)].includes(data.g.nodes.length) &&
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
			migrate(g);
			id = data.id;
			index = data.index ?? 0;
			hasSave = true;
			if (recording) {
				journal =
					data.journal ?? (!g.done ? newLog(g, appVersion, true) : null);
				rating = data.rating ?? null;
			}
			// Only the tab that explicitly saved for this reload should resume.
			const stamp = sessionStorage.getItem(resumeKey);
			sessionStorage.removeItem(resumeKey);
			if (
				updates &&
				stamp &&
				stamp === data.updateStamp &&
				Date.now() - Number(stamp) < 120000
			)
				atTitle = false;
		}
	} catch {}
}
function save(updateStamp) {
	if (!persist || demo || atTitle) return false;
	if (journal && !journal.finish && journal.turns.length) {
		const last = journal.turns.at(-1);
		if (g.wildWeather) last.wild = g.wildWeather;
		if (g.done) {
			finishLog(journal, g);
			keep(journal);
			submit?.(journal);
		}
	}
	try {
		localStorage.setItem(
			saveKey,
			JSON.stringify({
				version: 3,
				updateStamp,
				journal,
				rating: rating ?? undefined,
				g,
				id,
				index,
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
		if (updateStamp) sessionStorage.setItem(resumeKey, updateStamp);
		return true;
	} catch {}
	return false;
}
if (!demo) restore();
const resumeAfterUpdate = hasSave && !atTitle;
g.secondChances = !demo;
const view = landscape(tv);
view.load(g);
const battlefield = view.army;
const source = () => g.nodes[id],
	actions = () => {
		const list = choices(g, id);
		if (!demo && list.length && !cpu(g)) list.push({ type: "map" });
		return list;
	},
	current = () => actions()[index];
// What an island gives each turn: points, troops and ore, as small badges.
const icon = (path) =>
	'<svg viewBox="0 0 10 10" aria-hidden="true"><path d="' + path + '"/></svg>';
const icons = {
	pts: icon("M5 .4l1.45 3 3.25.4-2.4 2.25.62 3.25L5 7.7 2.08 9.3l.62-3.25L.3 3.8l3.25-.4z"),
	troops: icon("M5 .5a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM1.2 9.6c0-2.7 1.7-4.3 3.8-4.3s3.8 1.6 3.8 4.3z"),
	ore: icon("M2.6 1h4.8L10 4 5 9.6 0 4z"),
	windriders: icon("M5 1.2L10 7.4 6.7 6.2 5 8.8 3.3 6.2 0 7.4z"),
	archers: icon("M2.8.3C9 1.7 9 8.3 2.8 9.7L2.5 8.6C6.7 7.3 6.7 2.7 2.5 1.4zM2.3.9h.7v8.2h-.7zM0 4.6h7.4V3.3L10 5 7.4 6.7V5.4H0z"),
	engine: icon("M4 1.5L4.2 0.2L5.8 0.2L6 1.5L6.8 1.9L7.8 1L9 2.2L8.1 3.2L8.5 4L9.8 4.2L9.8 5.8L8.5 6L8.1 6.8L9 7.8L7.8 9L6.8 8.1L6 8.5L5.8 9.8L4.2 9.8L4 8.5L3.2 8.1L2.2 9L1 7.8L1.9 6.8L1.5 6L0.2 5.8L0.2 4.2L1.5 4L1.9 3.2L1 2.2L2.2 1L3.2 1.9zM5 3.3a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z"),
	wall: icon("M.6 1h2v1.4h1.5V1h1.8v1.4h1.5V1h2v4.2C9.4 7.6 7.4 9 5 9.8 2.6 9 .6 7.6.6 5.2z"),
};
function gains(n) {
	const troops = troopIncome(n),
		ore = oreYield(n);
	return (
		'<span class="gains"><b class="pts">' +
		icons.pts +
		value(n) +
		"<small> pts</small></b>" +
		(troops ? '<b class="troops">' + icons.troops + "+" + troops + "</b>" : "") +
		(ore ? '<b class="ore">' + icons.ore + "+" + ore + "</b>" : "") +
		"</span>"
	);
}
function shield(b) {
	const watch = guard(b),
		armor = armorBonus(b) - watch;
	return (
		[armor && "+" + armor + " armor", watch && "+" + watch + " guard"]
			.filter(Boolean)
			.join(" · ") || "No armor"
	);
}
// How many of the garrison fight as two, and when.
const badges = (n) =>
	Object.keys(corps)
		.filter((unit) => n[unit])
		.map((unit) => ' <span class="corps">' + icons[unit] + n[unit] + "</span>")
		.join("");
function token(n, cls, text) {
	// Mark land the player could strike from more than one island.
	const sides =
		g.done || cpu(g) || allied(g, n.owner, g.player)
			? 0
			: approaches(g, n).length;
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
		badges(n) +
		(n.ruin ? '<i class="ruin">✦</i>' : "") +
		(hasEngine(n) ? '<i class="engine">' + icons.engine + "</i>" : "") +
		(level(n) > 1 ? '<i class="level">' + numeral(n) + "</i>" : "") +
		text +
		gains(n) +
		(sides > 1 ? '<i class="reach">' + sides + " sides</i>" : "") +
		"</div>"
	);
}
function savedMode() {
	return g.lastOrder ? "result" : g.done ? "done" : handoff ? "pass" : "select";
}
let mode = atTitle ? "menu" : savedMode(),
	count = 0,
	report = handoff?.report ?? "",
	row = 0,
	page = 0;
wide = !atTitle && g.done;
const wrap = (n, len) => (n + len) % len;
const touching = () => input === touchscreen && !demo;
const keys = (items) =>
	items
		// Touch shows only things to tap. The guide teaches the gestures.
		.filter(([key]) => key || !touching())
		.map(
			([key, text]) =>
				'<button data-key="' + key + '">' + text.trim() + "</button>",
		)
		.join("");
const cell = (title, text) =>
	"<div><small>" + title + "</small><b>" + text + "</b></div>";
function incomeCell(lands) {
	if (!lands.length) return "";
	const { base, mines, rigs, extra, income } = oreIncome(lands);
	return cell(
		"+" + income + " ore per turn",
		base +
			" base · " +
			mines +
			(mines === 1 ? " mine" : " mines") +
			" · " +
			rigs +
			(rigs === 1 ? " rig" : " rigs") +
			(extra ? " · " + extra + " craft" : ""),
	);
}
const troops = (n) => n + (n === 1 ? " troop" : " troops");
const settlement = (n) =>
	landmarkName(n) + (level(n) > 1 ? " · Level " + level(n) : "");
const garrison = (n) => n.name + " · " + troops(n.units) + badges(n);
const label = (n) => n.name + " · " + n.units + badges(n);
const kind = (n) => bands[n.tier] + " · " + settlement(n);
let menuPage = "main";
// Revision can finish downloading while a player is choosing an order.
// Only the idle title or an explicit command from the pause menu may reload.
async function applyUpdate() {
	if (!updates?.waiting || updating || demo) return;
	if (!navigator.onLine) {
		updateError = "Reconnect to update";
	} else if (!atTitle && !save(String(Date.now()))) {
		updateError = "Couldn’t save · update paused";
	} else {
		updating = true;
		$("loading").textContent = "Updating Shattered Skies…";
		$("loading").hidden = false;
		try {
			await updates.reload();
			// A cached older version can make Revision decline a second reload.
			await new Promise((resolve) => setTimeout(resolve, 3000));
		} catch {}
		updating = false;
		$("loading").hidden = true;
		try { sessionStorage.removeItem(resumeKey); } catch {}
		updateError = "Update unavailable · try again later";
	}
	if (mode === "menu") drawModal();
}
function menu() {
	if (menuPage === "settings")
		return [
			...(atTitle
				? []
				: [["combat", "Combat", g.chance ? "High Chance" : "Predictable"]]),
			["effects", "Sound effects", effectsSetting()],
			["ambience", "Island ambience", ambienceSetting()],
			["anthem", "Victory music", anthemSetting()],
			...(!atTitle && fixed(g) && !g.done
				? [["split", "Switch to free-for-all"]]
				: []),
			["return", "Back"],
		];
	if (atTitle)
		return [
			...(hasSave ? [["continue", g.done ? "Final score" : "Continue"]] : []),
			["new", "New match"],
			["help", "Story &amp; how to play"],
			["fly", "Fly the Isles"],
			["settings", "Settings"],
			...(website ? [["website", "Back to website"]] : []),
		];
	if (menuPage === "restart")
		return [
			["return", "Cancel"],
			["reset", "Restart this map"],
		];
	return [
		["resume", g.done ? "Final score" : "Resume"],
		...(!g.done ? [["players", "Player controls"]] : []),
		["help", "How to play"],
		["new", "New match", "2–" + maxPlayers + " players"],
		["settings", "Settings"],
		["restart", "Restart map"],
		["title", "Title menu", hasSave ? "Match is saved" : ""],
		...(website ? [["website", "Save &amp; return to website"]] : []),
		...(updates?.waiting ? [["update", "Save &amp; update"]] : []),
	];
}
function titlePanel() {
	const details = g.done
		? "World " + g.seed
		: "Round " +
			g.round +
			" / " +
			roundLimit(g) +
			"　·　P" +
			(g.player + 1) +
			" " +
			kingdom(g, g.player);
	const actions = menu()
		.map(
			([action, name], i) =>
				'<button data-row="' +
				i +
				'" data-action="' +
				action +
				'" class="' +
				(i === row ? "selected" : "") +
				'">' +
				"<span>" +
				name +
				(action === "continue" ? "<em>" + details + "</em>" : "") +
				'</span><i aria-hidden="true"></i></button>',
		)
		.join("");
	return (
		'<div class="titleBlock"><div class="crest"><i></i>The Cascades<i></i></div>' +
		'<h1>Shattered<br><span>Skies</span></h1><nav aria-label="Main menu">' +
		actions +
		"</nav>" +
		(input === touchscreen
			? ""
			: '<div class="startKeys">▲ ▼　Choose　　 <b>' +
				input.confirm +
				"</b>　Select</div>") +
		"</div>" +
		(!website && (params.has("native") || window.skiesTouch || window.skiesNative)
			? '<span class="gameVersion">' + SKIES_VERSION + "</span>"
			: "")
	);
}
function menuPanel() {
	if (atTitle && menuPage === "main") return titlePanel();
	const title =
		menuPage === "restart"
			? "Restart this map?"
			: menuPage === "settings"
				? "Settings"
				: "World " + g.seed;
	const detail =
		menuPage === "restart"
			? "Replace this match and return to round one with the same players and map."
			: menuPage === "settings" && offlineReady
				? "Ready to play offline"
				: menuPage === "main" ? updateError : "";
	return (
		"<small>" +
		(menuPage === "main"
			? "Round " + g.round + " of " + roundLimit(g)
			: "World " + g.seed) +
		"</small><h1>" +
		title +
		"</h1>" +
		(detail ? "<p>" + detail + "</p>" : "") +
		menu()
			.map(
				([action, label, value], i) =>
					'<button class="menuItem ' +
					(i === row ? "selected" : "") +
					'" data-action="' +
					action +
					'" data-row="' +
					i +
					'">' +
					label +
					(value
						? "<span>" +
							(menuPage === "settings" ? "◀　" + value + "　▶" : value) +
							"</span>"
						: "") +
					"</button>",
			)
			.join("")
	);
}
function menuKey(k, step, arrow) {
	const options = menu(),
		action = options[row][0];
	const adjust = k === "left" || k === "right";
	if (k === "back" || (k === "tour" && action === "return")) {
		if (menuPage === "main" && atTitle) {
			row = 0;
			return;
		}
		if (menuPage === "main") resumeMatch();
		else {
			const parent = menuPage;
			menuPage = "main";
			row = menu().findIndex(([id]) => id === parent);
		}
		return;
	}
	if (arrow && !(adjust && menuPage === "settings" && options[row][2])) {
		row = wrap(row + step, options.length);
		return;
	}
	if (k !== "tour" && !adjust) return;
	switch (action) {
		case "fly":
			takeOff();
			return true;
		case "continue":
			mode = savedMode();
			wide = g.done;
			leaveTitle();
			if (device !== touchscreen && (resultPad || handoff?.pad))
				input = gamepad;
			resetAxes();
			drawUI(true);
			return true;
		case "website":
			if (k !== "tour") return true;
			if (atTitle || save()) location.assign("/");
			else {
				updateError = "Couldn’t save · still in game";
				drawModal();
			}
			return true;
		case "update":
			if (k === "tour") void applyUpdate();
			return true;
		case "title":
			if (k === "tour") toTitle();
			return true;
		case "resume":
			resumeMatch();
			break;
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
		case "settings":
		case "restart":
			menuPage = action;
			row = 0;
			break;
		case "combat":
			g.chance = !g.chance;
			g.rollState ??= randomBattleSeed();
			if (journal)
				record(journal, turn(g), {
					type: "combat",
					chance: g.chance,
					rollState: g.rollState,
				});
			save();
			break;
		case "ambience":
			toggleAmbience();
			break;
		case "anthem":
			toggleAnthem();
			break;
		case "effects":
			toggleEffects();
			break;
		case "split":
			dissolve(g);
			if (journal) record(journal, turn(g), { type: "split", preset: g.preset });
			resumeMatch();
			save();
			break;
		case "reset":
			start(g.seed);
			return true;
	}
}
function openMenu() {
	menuPage = "main";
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
// The match waits behind the title, as well as in the save. Continue returns.
function toTitle() {
	save();
	hasSave = true;
	handoff = pausedHandoff ? { report, pad: pausedHandoff.pad } : null;
	resultPad = !!g.lastOrder && input.pad;
	pausedHandoff = cursor = null;
	atTitle = true;
	wide = false;
	row = 0;
	$("battle").hidden = $("dock").hidden = true;
	stopAnthem();
	drawUI(true);
}
function resumeMatch() {
	if (pausedHandoff) input = pausedHandoff;
	mode = g.done ? "done" : pausedHandoff ? "pass" : "select";
	pausedHandoff = null;
}
function applyRoster() {
	const wasCPU = cpu(g);
	g.computers = draftRoster.computers.slice();
	if (journal) record(journal, turn(g), { type: "roster", computers: g.computers });
	if (wasCPU !== cpu(g)) {
		index = count = 0;
		id = owned(g)[0]?.id ?? id;
		pausedHandoff = cpu(g) ? null : (pausedHandoff ?? input);
		if (!cpu(g)) {
			previous = { a: source() };
			report = "Human control · " + g.orders + " actions left";
		}
	}
	resumeMatch();
	save();
}
function randomBattleSeed() {
	return Math.floor(Math.random() * 4294967296);
}
let surprise, noticeTimer;
function dismiss(event) {
	if (event !== surprise) return;
	surprise = null;
	$("battle").hidden = true;
	drawUI();
}
function announce(r, a, b, route) {
	if (r.chance === undefined) return;
	const attacker = kingdom(g, a.owner),
		defender = kingdom(g, b.owner) || "the island guard";
	const story = upset(g, r, attacker, defender, b.name, route);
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

let aid = false;
let input =
	params.has("pad") ||
	(!atTitle && device !== touchscreen && (resultPad || handoff?.pad))
		? gamepad
		: device;
let cursor = null,
	inspected = null,
	launch = null;
// The map cursor visits every island. Next jumps between the player's own.
function selectOnMap(k, ax = 0, ay = 0) {
	const candidates = g.nodes.filter((n) => band < 0 || n.tier === band),
		mine = candidates.filter((n) => n.owner === g.player);
	if (!candidates.includes(cursor))
		cursor = mine.includes(source()) ? source() : mine[0] ?? candidates[0];
	if (!k && !ax && !ay) return;
	if (k === "next") {
		if (mine.length) cursor = mine[(mine.indexOf(cursor) + 1) % mine.length];
	} else
		cursor = spatial(
			candidates,
			cursor,
			atlasPoint,
			k ? Number(k === "right") - Number(k === "left") : ax,
			k ? Number(k === "down") - Number(k === "up") : ay,
		);
}
// Change islands, keeping the same target when the new one can reach it too.
function standOn(next) {
	const to = current()?.to;
	id = next;
	index = Math.max(
		0,
		actions().findIndex((o) => o.type === "move" && o.to === to),
	);
}
// The order A would review against the inspected island, and where it starts.
function approach() {
	if (inspected.owner === g.player) return null;
	if (!wide && launch == null && current()?.to === inspected.id)
		return { from: source(), order: current() };
	const sides = approaches(g, inspected);
	const from =
		sides.find((n) => n.id === launch) ??
		sides.sort((a, b) => strike(b) - strike(a))[0];
	return (
		from && {
			from,
			order: choices(g, from.id).find(
				(o) => o.type === "move" && o.to === inspected.id,
			),
		}
	);
}
// The next of the player's islands that can also reach this target.
function otherSide(b) {
	const sides = approaches(g, b);
	return sides.length > 1
		? sides[(sides.indexOf(source()) + 1) % sides.length]
		: null;
}
function look(n) {
	inspected = n;
	launch = null;
	mode = "inspect";
}
// Step from the inspected island to the neighbor lying that way on screen.
function hop(x, y) {
	const near = linked(g, inspected);
	const i = aimOrder(
		near.map((n) => ({ to: n.id })),
		(to) => view.direction(inspected, g.nodes[to]),
		x,
		y,
	);
	sound(i < 0 ? "error" : "step");
	if (i < 0) return;
	look(near[i]);
	view.centerOnIsland();
	drawUI();
}
// Which connections to draw: the whole web on the map, the neighbors of an
// inspected island, or the other sides from which the target can be reached.
function connections() {
	if (demo || g.done || cpu(g) || ["pass", "review", "travel"].includes(mode)) return [];
	const line = (a, b, e, width) => ({
		a: e.a,
		b: e.b,
		width,
		owner:
			a.owner === b.owner && a.owner !== neutral
				? a.owner
				: width > 0.1 && (a.owner === g.player || b.owner === g.player)
					? g.player
					: null,
		oneWay: width > 0.1 && e.kind === "falls" && !e.updraft,
	});
	const near = touching() && mode === "select";
	if (near && picked?.edge != null) {
		const e = g.edges[picked.edge];
		return [line(g.nodes[e.a], g.nodes[e.b], e, 0.2)];
	}
	if (near && !picked) return [];
	const close = near || mode === "inspect",
		seen = near ? g.nodes[picked.island] : close ? inspected : wide ? cursor : null;
	if (!close && (mode !== "select" || !wide)) {
		const to = mode === "select" ? current()?.to : null;
		if (to == null || current().type !== "move") return [];
		const sides = approaches(g, g.nodes[to]).filter((n) => n.id !== id);
		return g.edges
			.filter((e) =>
				sides.some((n) =>
					(e.a === n.id && e.b === to) || (e.b === n.id && e.a === to)),
			)
			.map((e) => line(g.nodes[e.a], g.nodes[e.b], e, 0.11));
	}
	return g.edges.flatMap((e) => {
		const a = g.nodes[e.a],
			b = g.nodes[e.b],
			joined = a === seen || b === seen;
		if (e.broken || (close && !joined)) return [];
		if (wide && band >= 0 && (a.tier !== band || b.tier !== band)) return [];
		return [line(a, b, e, close ? 0.11 : joined ? 0.3 : 0.1)];
	});
}
// Tappable names of the islands a march on this one could start from.
const sideButtons = (sides, chosen) =>
	'<span class="sides">' +
	sides
		.map(
			(n) =>
				'<button data-from="' +
				n.id +
				'"' +
				(n === chosen ? ' class="chosen"' : "") +
				">" +
				label(n) +
				"</button>",
		)
		.join("") +
	"</span>";
// Touch: whatever is selected decides which buttons appear. The selection is
// an island, or a bridge or waterfall by its edge.
let picked = { island: id },
	acts = [];
const act = (title, detail, run, cls = "") =>
	'<button class="act ' +
	cls +
	(run ? "" : " off") +
	'" data-act="' +
	(acts.push(run) - 1) +
	'"><b>' +
	title +
	"</b><small>" +
	detail +
	"</small></button>";
const same = (o, x) =>
	["type", "to", "edge", "recipient", "unit"].every((k) => o[k] === x[k]);
function begin(from, order) {
	id = from;
	index = actions().findIndex((o) => same(o, order));
	key("tour");
}
// One button for an order, with its odds or the reason it can't be given.
function offer(from, order, title) {
	const p = preview(g, from, order);
	return act(title, p.error || p.text, p.error ? null : () => begin(from, order));
}
function marches(from, to) {
	return choices(g, from.id).filter((o) => o.type === "move" && o.to === to.id);
}
const verbFor = (b) => (allied(g, b.owner, g.player) ? "Reinforce" : "Attack");
// Marches live on the map. The button hangs under the label of the island at
// the far end: a target, or the island that can march on the selected one.
const facing = (a, b) => stand(b) + (overWalls(g, a.id, b.id) ? 0 : armorBonus(b));
const march = (at, from, order, title, detail) => {
	const p = preview(g, from, order);
	return {
		at,
		html: act(
			title,
			p.error || detail || p.text.replace("Capture · ", ""),
			p.error ? null : () => begin(from, order),
		),
	};
};
function islandMarches(n) {
	const routes = (a, ...types) =>
		choices(g, a.id).filter((o) => o.type === "move" || types.includes(o.type));
	// A missing bridge can't be tapped, so its far island offers to build it.
	return n.owner === g.player
		? routes(n, "repair").map((o) =>
				o.type === "repair"
					? march(o.to, n.id, o, "Build bridge", bridgeCosts.repair + " ore")
					: march(o.to, n.id, o, verbFor(g.nodes[o.to])),
			)
		: allied(g, n.owner, g.player)
			? approaches(g, n).map((a) =>
					march(a.id, a.id, marches(a, n)[0], "Reinforce from here"),
				)
			: // An attack belongs to its target. The strongest neighbor leads it.
				approaches(g, n)
					.sort((a, b) => strike(b) - strike(a))
					.slice(0, 1)
					.map((a) => march(n.id, a.id, marches(a, n)[0], "Attack", facing(a, n) + " defense"));
}
function crossingMarches(e) {
	return [e.a, e.b]
		.filter((i) => g.nodes[i].owner === g.player)
		.flatMap((i) =>
			choices(g, i)
				.filter((o) => o.type === "move" && g.edges[o.edge] === e)
				.map((o) => march(o.to, i, o, verbFor(g.nodes[o.to]))),
		);
}
// "Recruit 3", or "3 Archers".
const recruiting = (n, unit) =>
	unit ? draft(n, unit).count + " " + corps[unit].name : "Recruit " + recruits(n);
// The actions that stay put run down the side.
function islandActs(n) {
	if (n.owner !== g.player) return "";
	return choices(g, n.id)
		.map((o) => {
			const { error } = preview(g, n.id, o);
			if (o.type === "build")
				return act("Build", "From 1 ore", g.ore[g.player] ? () => begin(n.id, o) : null);
			if (o.type === "recruit")
				return act(
					recruiting(n, o.unit),
					error || draft(n, o.unit).cost + " ore" + (o.unit ? " · " + corps[o.unit].benefit : ""),
					error ? null : () => begin(n.id, o),
				);
			return o.type === "revive"
				? offer(n.id, o, "Give to " + kingdom(g, o.recipient))
				: "";
		})
		.join("");
}
function crossingActs(e) {
	for (const i of [e.a, e.b]) {
		const o =
			g.nodes[i].owner === g.player &&
			choices(g, i).find(
				(o) => g.edges[o.edge] === e && ["cut", "repair"].includes(o.type),
			);
		if (o)
			return offer(
				i,
				o,
				(o.type === "cut" ? "Break bridge" : "Build bridge") +
					" · " +
					bridgeCosts[o.type] +
					" ore",
			);
	}
	return "";
}
// Hang each march on its label: below, above or beside, wherever it covers no
// other label in play. Keep it on the screen when the island is not.
function placeSpots() {
	const spots = [...$("spots").children];
	if (!spots.length) return;
	if (mode === "review") return placeBattle();
	const within = (v, low, high) => Math.max(low, Math.min(high, v));
	const hits = (a, b) =>
		Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
	const labels = new Map();
	for (const el of $("labels").children) {
		const [x, y] = (el.dataset.last ?? "").match(/-?\d+/g) ?? [0, 0];
		labels.set(+el.dataset.id, {
			x: +x,
			y: +y,
			w: el.offsetWidth,
			h: el.offsetHeight,
		});
	}
	const taken = [picked?.island, ...spots.map((el) => +el.dataset.at)]
		.map((id) => labels.get(id))
		.filter(Boolean);
	for (const el of spots) {
		const at = labels.get(+el.dataset.at),
			w = el.offsetWidth,
			h = el.offsetHeight;
		const dx = (at.w + w) / 2 + 3,
			dy = (at.h + h) / 2 + 3;
		const choices = [
			[0, dy],
			[0, -dy],
			[dx, 0],
			[-dx, 0],
			[0, dy + h],
		].map(([x, y]) => ({
			x: within(at.x + x, w / 2 + 8, innerWidth - w / 2 - 140),
			y: within(at.y + y, h / 2 + 64, innerHeight - h / 2 - 64),
			w,
			h,
		}));
		const spot = choices.find((c) => !taken.some((t) => hits(c, t))) ?? choices[0];
		taken.push(spot);
		const to =
			"translate(" +
			Math.round(spot.x - w / 2) +
			"px," +
			Math.round(spot.y - h / 2) +
			"px)";
		if (el.style.transform !== to) el.style.transform = to;
	}
}
function drawPicked(snap) {
	acts = [];
	const n = picked && g.nodes[picked.island],
		e = picked && g.edges[picked.edge];
	$("labels").innerHTML = g.nodes
		.map((x) =>
			token(
				x,
				x === n ? "dest" : x.owner === g.player ? "candidate" : "neighbor",
				x === n ? x.name : "",
			),
		)
		.join("");
	let info, buttons;
	const marches = n ? islandMarches(n) : e ? crossingMarches(e) : [];
	$("spots").innerHTML = marches
		.map(({ at, html }) => '<div data-at="' + at + '">' + html + "</div>")
		.join("");
	if (n) {
		info =
			cell(n.owner === g.player ? "Yours" : kingdom(g, n.owner) || "Neutral", garrison(n)) +
			cell(settlement(n), islandYield(n)) +
			cell(strength(n) + " defense", shield(n));
		buttons = islandActs(n) ||
			(marches.length ? "" : "<span>No route here from your islands</span>");
	} else if (e) {
		const [a, b] = [g.nodes[e.a], g.nodes[e.b]],
			bridge = e.kind === "bridge";
		info = cell(
			e.broken
				? "Broken bridge"
				: bridge
					? "Bridge · two ways"
					: e.updraft
						? "Updraft · two ways"
						: e.kind === "falls"
							? "Waterfall · one way"
							: "Pass · one way",
			a.name + (bridge || e.updraft ? " ↔ " : " → ") + b.name,
		);
		buttons = crossingActs(e) ||
			(marches.length ? "" : "<span>You hold neither end</span>");
	} else {
		info = cell("Your turn", "Tap an island, bridge or waterfall") + incomeCell(owned(g));
		const gift = choices(g, id).find((o) => o.type === "donate");
		buttons = gift
			? offer(id, gift, "Extra action · " + gift.cost + " ore")
			: "";
	}
	$("order").innerHTML = info;
	$("keys").innerHTML = buttons;
	$("keys").hidden = !buttons;
	stackButtons();
	$("orders").hidden = $("indicator").hidden = true;
	$("dock").innerHTML =
		act("Menu", "", () => key("menu")) +
		(g.crafts
			? act(
					"Crafts",
					g.learned ? "Learned this turn" : g.ore[g.player] + " ore",
					() => openCrafts(),
				)
			: "") +
		act(view.far() ? "Zoom in" : "Whole world", "", () => {
			view.soar(subjects());
			drawUI();
		}) +
		act(
			"End turn",
			"Bank " + points(g, g.player) + " pts",
			() => begin(id, { type: "end" }),
			"end",
		);
	$("dock").hidden = false;
	view.cameraMode("board");
	if (n) view.focus(n, null, null, false, snap);
	else if (e) view.focus(g.nodes[e.a], g.nodes[e.b], null, false, snap);
	else view.focus(null, null, null, false, snap);
	drawModal();
}
// A march in the making: each island that can join, and what it sends. The
// first is where the player began. Friendly marches leave from there alone.
let squads = [],
	mover = 0;
function muster() {
	const o = current(),
		b = g.nodes[o.to];
	const squad = (n, edge, count) => ({ id: n.id, edge, count });
	squads = [squad(source(), o.edge, source().units - 1)];
	mover = 0;
	count = squads[0].count;
	if (!aid && !allied(g, b.owner, g.player))
		for (const a of approaches(g, b)) {
			if (a.id === id || a.units < 2) continue;
			const route = marches(a, b)[0];
			// Call on neighbors only until the island should fall.
			if (route) squads.push(squad(a, route.edge, likely(plan().result) ? 0 : a.units - 1));
		}
	if (touching())
		view.gather(b, squads.map((s) => [g.nodes[s.id], g.edges[s.edge]]));
}
const likely = (r) => r.wins ?? r.chance > 0.5;
// The order that the squads add up to.
function plan() {
	const [first, ...rest] = squads.filter((s) => s.count);
	const order = { type: "move", to: current().to, edge: first.edge };
	if (aid) order.aid = true;
	if (rest.length)
		order.joined = rest.map(({ id, count }) => ({ from: id, count }));
	return {
		from: first.id,
		order,
		count: first.count,
		result: preview(g, first.id, order, first.count),
	};
}
function send(i, n) {
	const others = squads.reduce((sum, s, k) => sum + (k === i ? 0 : s.count), 0);
	mover = i;
	count = Math.max(others ? 0 : 1, Math.min(g.nodes[squads[i].id].units - 1, n));
	if (squads[i].count === count) return false;
	squads[i].count = count;
	return true;
}
// Everything the soldiers need to act a march out, before or after the roll.
function skirmish({ from, order, count, result }, others = []) {
	const b = g.nodes[order.to],
		{ friendly, chance } = result,
		force = result.force ?? count;
	const side = (id, edge, count) => ({
		node: g.nodes[id],
		edge: g.edges[edge],
		units: g.nodes[id].units,
		count,
		bonus: friendly ? 0 : squad(g.nodes[id], count).windriders,
		windriders: g.nodes[id].windriders,
		archers: g.nodes[id].archers,
		color: ink(g.player),
	});
	const wins = likely(result);
	const after = result.after ?? aftermath(b, { ...result, wins }).units;
	return {
		target: b,
		friendly,
		sides: [
			side(from, order.edge, count),
			...(order.joined ?? []).map((j) =>
				side(j.from, marches(g.nodes[j.from], b)[0].edge, j.count),
			),
			...others.map((s) => side(s.id, s.edge, 0)),
		],
		guard: {
			units: b.units,
			armor: friendly ? 0 : result.armor,
			windriders: b.windriders,
			archers: b.archers,
			color: b.owner === neutral ? "#cfd6c4" : ink(b.owner),
		},
		outcome: friendly
			? null
			: {
					wins,
					lost: wins ? force - Math.min(force, after) : force,
					killed: wins ? b.units : b.units - after,
					upset: result.wins !== undefined && chance < 1 && wins !== chance > 0.5,
				},
	};
}
// Roll on a copy first, so the soldiers can show what is about to happen.
// Returns how long to wait before the real order.
function actOut(from, order, count, rate = 1) {
	const result = issue(structuredClone(g), from, order, count);
	if (result.error) return 0;
	const scene = skirmish({ from, order, count, result });
	if (touching())
		view.gather(scene.target, scene.sides.map((s) => [s.node, s.edge]));
	return battlefield.play(scene, rate, () => sound("clash"));
}
// Controllers and keys change one island at a time.
function marchBar(b, who = b.name) {
	const { result } = plan(),
		n = g.nodes[squads[mover].id];
	return (
		cell(
			(aid ? "Aid " : verbFor(b) + " ") + who,
			"◀ Send " + count + " of " + n.units + " ▶",
		) +
		cell(
			squads.length > 1 ? "▲▼ From " + n.name : "At " + n.name,
			n.units - count + " stay behind",
		) +
		cell(garrison(b), result.text)
	);
}
// Update the numbers and the soldiers while a finger is still dragging.
function drawForce() {
	const p = plan(),
		b = g.nodes[p.order.to];
	const scene = skirmish(p, squads.filter((s) => !s.count));
	scene.buttons = touching();
	scene.active = squads[mover].id;
	battlefield.show(scene);
	if (!touching()) return;
	const force = p.result.force ?? p.count;
	$("order").innerHTML =
		cell(
			(aid ? "Aid " : verbFor(b) + " ") + b.name,
			p.result.friendly
				? troops(force)
				: troops(force) +
					(p.result.power > force ? " as " + p.result.power : "") +
					" against " + (stand(b) + p.result.armor),
		) +
		cell(garrison(b), p.result.text);
	for (const el of $("spots").querySelectorAll("[data-squad]")) {
		el.setAttribute("aria-valuenow", squads[+el.dataset.squad].count);
	}
}
function drawSending() {
	acts = [];
	const b = g.nodes[current().to],
		friendly = aid || allied(g, b.owner, g.player);
	// The world draws the flags and medals. These only give fingers a target.
	const button = (cls, name, run) =>
		'<button class="grip ' + cls + '" aria-label="' + name + '" data-act="' +
		(acts.push(run) - 1) + '"></button>';
	$("spots").innerHTML =
		button("strike", friendly ? "Send" : "Attack", () => key("tour")) +
		squads
			.map(
				(s, i) =>
					'<div class="grip knob" role="slider" aria-label="Troops from ' +
					g.nodes[s.id].name +
					'" aria-valuemin="0" aria-valuemax="' +
					(g.nodes[s.id].units - 1) +
					'" data-squad="' + i + '"></div>' +
					button("cancel", "Cancel", () => key("back")),
			)
			.join("");
	$("keys").innerHTML = canAid(g, current())
		? act(aid ? "Attack instead" : "Send aid instead", "", () => key("seed"))
		: "";
	$("keys").hidden = !$("keys").innerHTML;
	stackButtons();
	drawForce();
}
// Keep the touch targets on the things they belong to.
function placeBattle() {
	const field = battlefield.layout();
	if (!field) return;
	const put = (el, [x, y]) => {
		el.style.transform =
			"translate(" + Math.round(x) + "px," + Math.round(y) + "px) translate(-50%,-50%)";
	};
	const all = (cls) => $("spots").querySelectorAll(cls);
	put(all(".strike")[0], field.order);
	// The battlefield lists idle islands last, so look each one up.
	squads.forEach((squad, i) => {
		const road = field.roads.find((r) => r.id === squad.id);
		put(all(".knob")[i], road.flag);
		put(all(".cancel")[i], road.exit);
	});
}
// Drag a flag along its crossing.
let dragging = null;
document.addEventListener("pointerdown", (e) => {
	const knob = e.target.closest?.("[data-squad]");
	dragging = knob && mode === "review" ? +knob.dataset.squad : null;
	if (dragging !== null) knob.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove", (e) => {
	if (dragging === null || mode !== "review") return;
	const squad = squads[dragging];
	const [[x, y], to] = battlefield.layout().roads.find((r) => r.id === squad.id).rail;
	const dx = to[0] - x,
		dy = to[1] - y;
	const f = ((e.clientX - x) * dx + (e.clientY - y) * dy) / (dx * dx + dy * dy || 1);
	if (!send(dragging, Math.round(f * (g.nodes[squad.id].units - 1)))) return;
	sound("step");
	drawForce();
});
for (const name of ["pointerup", "pointercancel"])
	document.addEventListener(name, () => (dragging = null));
// Every plan at once. A plan that doesn't fit says why.
function drawPlans() {
	const a = source();
	acts = [];
	$("order").innerHTML =
		cell("Build on " + a.name, g.ore[g.player] + " ore") + cell("Growth", growth(a));
	$("keys").innerHTML =
		structures
			.map((kind, i) => {
				const plan = plans[kind];
				const why = duplicateClock({ kind })
					? "Already hold one"
					: g.ore[g.player] < plan.cost
						? "Needs " + plan.cost + " ore"
						: fit(a, kind)
							? ""
							: "No room";
				return act(
					plan.name + " · " + plan.cost + " ore",
					why || plan.benefit,
					why
						? null
						: () => {
								choosePlan(i);
								mode = "place";
								drawUI();
							},
				);
			})
			.join("") + act("Cancel", "", () => key("back"));
	stackButtons();
}
// Actions run down the right edge. A short screen starts another column.
function stackButtons() {
	const fits = Math.max(2, Math.floor((innerHeight - 135) / 50));
	const count = $("keys").children.length;
	document.body.classList.add("stack");
	$("keys").style.setProperty("--rows", Math.min(count, fits));
}
// A finger slides the building over the grid, one tile at a time.
let slideFrom = null;
function slideBuilding(dx, dy) {
	if (dx == null) return void (slideFrom = null);
	slideFrom ??= { x: placement.x, z: placement.z };
	const tile = view.tile(),
		x = slideFrom.x + Math.round(dx / tile) - placement.x,
		z = slideFrom.z + Math.round(dy / (tile * 0.91)) - placement.z;
	if (!x && !z) return;
	moveBuilding(x, z);
	sound("step");
	drawUI();
}
function touchTap(x, y) {
	if (mode === "place") return key("capture");
	const label = labelAt(x, y);
	const hit = label ? { island: label.id } : view.hitAt(x, y);
	if (watching()) {
		// Look around freely while another player moves.
		if (hit) lookAt(hit);
		return;
	}
	if (mode === "review") {
		mode = "select";
		count = 0;
	}
	if (mode !== "select") return;
	if (hit) pick(hit);
	else if (picked) {
		picked = null;
		sound("back");
	}
	drawUI();
}
function lookAt(hit) {
	const e = g.edges[hit.edge];
	view.centerOnIsland();
	view.lookAt(g.nodes[hit.island] ?? g.nodes[e.a], e && g.nodes[e.b]);
}
function pick(hit) {
	picked = hit;
	if (g.nodes[hit.island]?.owner === g.player) {
		id = hit.island;
		index = 0;
	}
	view.centerOnIsland();
	sound("open");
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
function duplicateClock(p) {
	return p.kind === "Clock" && holdsClock(owned(g));
}
function buildPanel(a) {
	const p = placement,
		spec = plans[p.kind],
		issue = conflict(a, p),
		price = g.ore[g.player] < spec.cost,
		select = mode === "catalog";
	const status = duplicateClock(p)
		? "Already hold a Clock"
		: select && issue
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
			(select ? "◀ " : "") + spec.name + (select ? " ▶" : ""),
		) +
		cell(spec.cost + " ore · 1 action", spec.benefit) +
		cell("Growth", growth(a)) +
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
				[
					"capture",
					tv ? "Hold OK  Rotate" : touching() ? "↷ Rotate" : "R  Rotate",
				],
			].filter(([k]) => !touching() || k === "capture");
	const buttons = select
		? [
				["left", "◀"],
				["right", "Plan ▶"],
				...(issue || duplicateClock(p)
					? []
					: [["tour", input.confirm + "  Position"]]),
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
	if (touching()) select ? drawPlans() : stackButtons();
	view.plan(a, p, select);
	drawModal();
}

let decision = null,
	fast = false;
// The map points to whoever is playing, then to the winners once the last
// action has been shown.
const spotlight = () => (g.done && !g.lastOrder ? winners(g) : [g.player]);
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
let lastCall = null;
const finalRound = () =>
	!demo && !g.done && !!g.banked && g.round >= roundLimit(g);
const side = (p) =>
	!fixed(g) ? kingdom(g, p) : allied(g, 0, p) ? "Alliance" : "Brass Fleet";
// Banked points, then the total they are heading for. A kingdom whose last
// bank is in shows that its score can't change.
function pace(crew) {
	if (!g.banked || g.done) return "";
	if (crew.every((p) => !banksLeft(g, p))) return "<small>final</small>";
	return (
		"<small>→ " + crew.reduce((sum, p) => sum + projected(g, p), 0) + "</small>"
	);
}
function recap() {
	const end = finale(g);
	if (!end) return "";
	if (end.conquest) return cell("Last rival fell", "Round " + end.conquest);
	const { leader, lead, first, second, decisive } = end;
	return (
		cell(
			"Before the last round",
			leader == null ? "Tied" : side(leader) + " led by " + lead,
		) +
		cell(
			"Last banks",
			[first, second].map((s) => side(s.p) + " +" + s.bank).join(" · "),
		) +
		(decisive.length
			? cell(
					"Decided by taking",
					decisive.slice(0, 2).map((n) => g.nodes[n].name).join(", ") +
						(decisive.length > 2 ? " +" + (decisive.length - 2) : ""),
				)
			: "")
	);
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
					(spotlight().some((p) => allied(g, i, p)) ? "active" : "") +
					'" style="--color:' +
					ink(i) +
					'">' +
					flags +
					(i ? "Brass Fleet" : "Alliance") +
					" <b>" +
					teamScore(g, i) +
					"</b>" +
					pace(crew) +
					"</span>"
				);
			})
			.join("");
	}
	const stars = spotlight();
	return g.ore
		.map(
			(_, i) =>
				'<span style="--color:' +
				ink(i) +
				'" class="box ' +
				(stars.includes(i) ? "active" : "") +
				'">' +
				(cpu(g, i) ? "CPU" : "P") +
				(i + 1) +
				" <b>" +
				score(g, i) +
				"</b>" +
				pace([i]) +
				"</span>",
		)
		.join("");
}
function cpuButtons() {
	return [
		["", input.pad ? "RS  Orbit" : input === keyboard ? "Drag to orbit" : "◀ ▶  Orbit"],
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
			// Linger on an attack against a person.
			const rate = cpu(g, g.nodes[o.to]?.owner ?? g.player) ? 1.8 : 1.2;
			const wait = move ? actOut(id, o, count, rate) : fast ? 75 : 450;
			setTimeout(
				() => {
					if (g !== state || decision !== choice) return;
					decision = null;
					commit(o);
					save();
					if (!cpu(g) || g.done) fast = false;
					drawUI();
				},
				wait,
			);
		},
		fast
			? 100
			: g.orders === baseOrders(g, owned(g)) && !g.donations && !g.learned
				? 2100
				: 900,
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
			(o.joined ?? []).reduce((sum, j) => sum + j.count, count) +
			" troops" +
			(o.joined ? " from " + (o.joined.length + 1) + " islands" : "")
		);
	if (o.type === "donate")
		return (
			"Give " + o.cost + " ore to " + kingdom(g, o.recipient) + " · +1 action"
		);
	if (o.type === "cut") return "Break bridge to " + b.name;
	if (o.type === "repair") return "Build bridge to " + b.name;

	if (o.type === "build")
		return (
			"Build " +
			plans[o.plan.kind].name +
			" · " +
			plans[o.plan.kind].cost +
			" ore" +
			(o.reward ? " · " + rewards[o.reward].name : "")
		);
	if (o.type === "recruit") {
		const { count, name, cost } = draft(source(), o.unit);
		return "Recruit " + count + " " + (o.unit ? name : "troops") + " · " + cost + " ore";
	}
	if (o.type === "learn") return "Learn " + crafts[o.craft].name;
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
	weatherStage = cpu(g) ? "review" : g.weatherLock ? "target" : "choose";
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
		a = g.nodes[choice.id];
	const quick = fast && cpu(g);
	report =
		kingdom(g, p) +
		" · " +
		weatherName(choice.kind) +
		(choice.kind === "skip" ? "" : " at " + a.name);
	const before = journal && turn(g);
	resolveStorm(g, choice, { pauseAfterOrder: true });
	if (before)
		record(journal, before, {
			type: "weather",
			kind: choice.kind,
			id: choice.id,
			edge: choice.edge,
			to: choice.to,
		});
	if (choice.kind === "updraft" || choice.kind === "quake") view.sync();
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
	animateWeather(choice);
}
function animateWeather(choice, natural = false) {
	const a = g.nodes[choice.id],
		b = g.nodes[choice.to];
	const next = mode;
	mode = "casting";
	$("keys").hidden = $("orders").hidden = true;
	const route = b
		? a.name + (choice.kind === "quake" ? " × " : " ↑ ") + b.name
		: a.name;
	$("order").innerHTML = natural
		? cell("Wild weather · Round " + choice.round, weatherName(choice.kind)) +
			cell(kingdom(g, a.owner) || "Neutral", route) +
			(choice.kind === "updraft"
				? cell("New route", "Uphill only")
				: cell("Troops at " + a.name, choice.before + " → " + choice.after))
		: cell(weatherName(choice.kind), b ? route : garrison(a));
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
	const change = weatherDelta(choice.kind, n);
	const outcome = n.units + " → " + (n.units + change);
	const result =
		choice.kind === "quake"
			? outcome + " · Cut to " + b.name
			: b
				? "Wind ↑ " + b.name
				: skip
					? "No weather"
					: outcome + " troops";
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
							...(choice.kind === "quake" &&
							targets.filter((c) => c.id === choice.id).length > 1
								? [
										["left", "◀"],
										["right", "Bridge ▶"],
									]
								: []),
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
							["back", back + "  Menu"],
						],
			);
	if (review) {
		$("labels").innerHTML =
			token(n, "dest", n.name) + (b ? token(b, "source", b.name) : "");
		view.cameraMode("board");
		view.focus(n, b, b ? choice.kind : null, false, false);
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
		else {
			openMenu();
		}
	} else if (k === "tour") {
		if (weatherStage === "review" || current.kind === "skip")
			return castStorm();
		if (weatherStage === "choose") {
			commitWeather(g, current.kind);
			weatherList = stormTargets();
			weatherIndex = 0;
			weatherStage = "target";
			save();
		} else weatherStage = "review";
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
	} else if (
		weatherStage === "review" &&
		current.kind === "quake" &&
		["left", "right"].includes(k)
	) {
		const spans = stormTargets().filter((c) => c.id === current.id);
		weatherIndex = weatherList.indexOf(
			spans[
				wrap(spans.indexOf(current) + (k === "left" ? -1 : 1), spans.length)
			],
		);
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
				(r.ruin
					? cell(ruins[r.ruin].name + " found", ruins[r.ruin].reward)
					: r.wins && hasEngine(b)
						? cell(engineName + " taken", "+1 pt each turn you hold it")
					: cell("Attack · Defense" + odds, r.sent + " vs " + r.defense)) +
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
			return (
				cell("Recruited " + (r.unit ? corps[r.unit].name : "troops"), a.name) +
				cell("Garrison", change(a)) +
				(r.unit ? cell(corps[r.unit].name, corps[r.unit].benefit) : "")
			);
		case "move":
			return (
				cell(a.name + " · " + a.units + " left", troops(r.sent) + " sent") +
				cell(b.name + " · " + owner, change(b))
			);
		case "build":
			return (
				cell(plans[r.kind].name + " built", a.name) +
				cell("Benefit", plans[r.kind].benefit) +
				(r.reward
					? cell(
							"Level " + level(a) + " · " + rewards[r.reward].name,
							rewards[r.reward].benefit,
						)
					: "")
			);
		case "cut":
		case "repair":
			return (
				cell(
					r.type === "cut" ? "Bridge broken" : "Bridge built",
					a.name + (r.type === "cut" ? " × " : " ↔ ") + b.name,
				) +
				cell(
					"Crossing",
					r.type === "cut" ? "Closed both ways" : "Open both ways",
				)
			);
		case "revive":
			return (
				cell(owner + " revived", a.name) +
				cell("Island transferred", troops(a.units))
			);
		case "weather":
			return (
				cell(weatherName(r.kind), a.name) +
				(r.kind === "quake"
					? cell("Bridge to " + b.name + " broken", change(a))
					: b
						? cell("Uphill route", "To " + b.name)
						: cell("Garrison", change(a)))
			);
	}
}
function showOrderResult(snap) {
	const r = g.lastOrder,
		a = g.nodes[r.from],
		b = g.nodes[r.to];
	const pair =
		["cut", "repair"].includes(r.type) || (r.type === "weather" && b);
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
	view.cameraMode("board");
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
// The normal victory controls stay active until someone chooses to rate.
const ratings = ["yes", "mixed", "no"];
function ratingPanel() {
	if (rating) return cell("Match feedback", "Thanks for playing!");
	return (
		'<div class="rating"><small>Was this a good game? · Optional</small>' +
		ratings
			.map(
				(value, i) =>
					'<button data-key="rate-' +
					value +
					'" class="' +
					(vote === i ? "selected" : "") +
					'">' +
					["Yes", "So-so", "No"][i] +
					"</button>",
			)
			.join("") +
		"</div>"
	);
}
function rateMatch(k) {
	if (!submit || !journal?.finish || rating) return false;
	const choice = ratings.find((value) => k === "rate-" + value);
	if (choice || (vote >= 0 && k === "tour")) {
		rating = choice || ratings[vote];
		vote = -1;
		save();
		submit(journal, rating);
	} else if (k === "up") vote = 0;
	else if (vote < 0) return false;
	else if (k === "left" || k === "right")
		vote = wrap(vote + (k === "left" ? -1 : 1), ratings.length);
	else if (k === "back" || k === "down") vote = -1;
	return true;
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
		["back", input.cancel + (atTitle ? "  Main menu" : "  Final score")],
	]);
	$("flight").classList.add("hints");
	clearTimeout(hintTimer);
	hintTimer = setTimeout(() => $("flight").classList.remove("hints"), 5200);
}
function takeOff() {
	// A tour from the title borrows the scene already on screen. Keeping
	// atTitle set prevents the tour from writing or advancing a saved game.
	if (atTitle) {
		document.body.classList.remove("launch", "front");
		$("modal").classList.remove("front");
		$("modal").hidden = true;
	}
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
	if (!atTitle && g.done) playAnthem();
	document.body.classList.add("flying");
	$("flight").className = "";
	flightHints();
}
function flightKey(k) {
	if (k === "back" || k === "menu") {
		clearTimeout(hintTimer);
		resetAxes();
		stopAnthem();
		soundscape(null);
		view.landCamera();
		mode = atTitle ? "menu" : "done";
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
	soundscape(leg.e.kind);
	const { a, b, e } = leg;
	const crossing =
		e.kind === "falls" ? "Waterfall" : e.updraft ? "Updraft" : "Bridge";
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
function newSeed() {
	return atTitle && !hasSave ? g.seed : g.seed + 1;
}
function leaveTitle() {
	atTitle = false;
	document.body.classList.remove("launch", "front");
	$("modal").classList.remove("front", "manual", "players");
	$("modal").hidden = true;
}
const panels = ["menu", "help", "lobby", "roster", "crafts", "reward"];
function drawModal() {
	const modal = $("modal");
	modal.classList.remove("forecast");
	modal.classList.toggle("manual", mode === "help");
	modal.classList.toggle("players", mode === "lobby" || mode === "roster");
	document.body.classList.toggle("reading", mode === "help");
	modal.classList.toggle("craftBoard", mode === "crafts" || mode === "reward");
	modal.hidden = !panels.includes(mode);
	$("order").hidden = !modal.hidden;
	if (mode === "lobby") {
		modal.innerHTML = setupPanel(
			draftLobby,
			newSeed(),
			input,
			!atTitle || hasSave,
		);
		if (submit) {
			const note = document.createElement("p");
			note.className = "matchNote";
			note.textContent =
				"When the game ends, we send turns and scores to the developer for balancing. Rating the game is optional.";
			modal.querySelector(".banner").append(note);
		}
		$("keys").hidden = true;
	}
	if (mode === "roster") {
		modal.innerHTML = rosterPanel(g, draftRoster, input);
		$("keys").hidden = true;
	}
	if (mode === "crafts") {
		modal.innerHTML = craftPanel(g, craft, input, touching());
		$("keys").hidden = true;
	}
	if (mode === "reward") {
		modal.innerHTML = rewardPanel(source(), reward, icons, input, touching());
		$("keys").hidden = true;
	}
	if (mode === "menu") {
		modal.innerHTML = menuPanel();
		if (touching()) $("keys").hidden = $("order").hidden = true;
	}
	if (mode === "help")
		modal.innerHTML = guide(
			page,
			input,
			atTitle,
			atTitle && !hasSave ? null : roundLimit(g),
		);
}
let cameraSeat;
function drawUI(snap = false) {
	if (!["review", "travel", "cpu"].includes(mode)) battlefield.clear();
	document.body.classList.toggle("touch", input === touchscreen);
	document.body.classList.remove("stack");
	$("spots").textContent = "";
	view.roam(touching());
	$("dock").hidden = true;
	if (mode === "flight") return;
	if (mode === "casting") return;
	if (atTitle) {
		const front = mode === "menu" && menuPage === "main";
		document.body.classList.add("launch");
		document.body.classList.toggle("front", front);
		$("modal").classList.toggle("front", front);
		if (snap) view.showcase();
		drawModal();
		if (front && !updateError) void applyUpdate();
		return;
	}
	if (surprise) {
		$("keys").hidden = $("orders").hidden = $("order").hidden = true;
		$("scores").innerHTML = scoreboard();
		return;
	}
	// Carry a spectator's angle between computer orders, but give the next
	// human a fresh view. Redrawing a handoff must not reset their camera.
	const seat = g.done ? "score" : cpu(g) ? "cpu" : g.player;
	if (cameraSeat !== seat) {
		view.recenter();
		cameraSeat = seat;
	}
	$("order").hidden = false;
	// The engine has already applied the event. Consume the animation before
	// playing it so a reload resumes the same handoff, without another draw.
	if (!demo && g.wildWeather && (mode === "pass" || mode === "select")) {
		const event = g.wildWeather;
		delete g.wildWeather;
		const a = g.nodes[event.id],
			b = g.nodes[event.to];
		if (b) view.sync();
		save();
		if (!fast) {
			resetAxes();
			$("modal").hidden = $("indicator").hidden = $("battle").hidden = true;
			$("stock").hidden = $("title").hidden = true;
			$("scores").innerHTML = scoreboard();
			view.filter(-1);
			view.cameraMode("board");
			view.focus(a, b, null, false, snap);
			return animateWeather(event, true);
		}
	}
	$("title").hidden = false;
	// The last mover's ore means nothing once the match is over.
	$("stock").hidden = g.done && !g.lastOrder;
	if (!demo && !g.done && (mode === "select" || (cpu(g) && mode === "pass"))) {
		if (!prepareStorm() && cpu(g)) prepareCPU();
	}
	if (touching()) {
		// A map or a closer look from another device becomes a selection.
		if (mode === "inspect") {
			picked = { island: inspected.id };
			mode = "select";
		}
		if (mode === "select") wide = false;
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
	const stars = spotlight(),
		tied = stars.some((p) => !allied(g, p, stars[0]));
	document.body.style.setProperty("--player", tied ? "#ffdc96" : ink(stars[0]));
	$("title").innerHTML =
		"<small>" +
		(g.chance ? "High Chance" : "The Cascades") +
		"</small><h1" +
		(finalRound() ? ' class="last">Final round' : ">Round " + g.round + " / " + roundLimit(g)) +
		"</h1>";
	if (finalRound() && lastCall !== g) {
		lastCall = g;
		const panel = $("battle");
		clearTimeout(noticeTimer);
		panel.hidden = false;
		panel.classList.remove("story");
		panel.textContent = "Final round　·　Every kingdom banks one last time";
		noticeTimer = setTimeout(() => (panel.hidden = true), 4500);
	}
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
		" action" +
		(g.orders === 1 ? "" : "s") +
		"</h2>";
	if (mode === "result") return showOrderResult(snap);
	// Frame the new player's opening island during the handoff itself.
	// Keep that framing under the pause menu and leave route selection locked.
	const passing = mode === "pass" || (!demo && !!pausedHandoff);
	const weatherPass = passing && g.orders === 0;
	document.body.classList.toggle("wide", wide && mode !== "inspect");
	view.filter(wide ? band : -1);
	view.network(mode === "storm" ? [] : connections());
	if (touching() && mode === "select") return drawPicked(snap);
	if (mode === "storm") return drawStorm();
	if (mode === "inspect") {
		const b = inspected;
		$("orders").hidden = $("indicator").hidden = true;
		const near = linked(g, b),
			sides = approaches(g, b),
			mine = b.owner === g.player,
			plan = approach(),
			blocked = plan && preview(g, plan.from.id, plan.order).error;
		$("labels").innerHTML =
			token(b, "dest", b.name) +
			near
				.map((n) => token(n, "neighbor", sides.includes(n) ? n.name : ""))
				.join("");
		$("order").innerHTML =
			cell(kingdom(g, b.owner) || "Neutral", garrison(b)) +
			cell(settlement(b), islandYield(b)) +
			cell(strength(b) + " defense", shield(b)) +
			(mine
				? ""
				: cell(
						blocked || (sides.length ? "March from" : "Out of reach"),
						sides.length
							? sideButtons(sides, plan?.from)
							: "No route from your islands",
					));
		$("keys").hidden = false;
		$("keys").innerHTML = keys([
			["", input.pad ? "LS  Hop" : "✥  Hop to a neighbor"],
			...(sides.length > 1 && !mine ? [["rb", "LB / RB  From"]] : []),
			...(mine
				? [["tour", input.confirm + "  Select"]]
				: !plan || blocked
					? []
					: [
							[
								"tour",
								input.confirm +
									"  Review " +
									({ cut: "break", repair: "bridge" }[plan.order.type] ||
										"move"),
							],
						]),
			["capture", input.map + "  Map"],
			["back", input.cancel + "  Return"],
		]);
		view.cameraMode("board");
		view.focus(b, null, null, false, snap, false, near);
		return;
	}
	const grid = ["catalog", "place", "reward"].includes(mode);
	const board = !demo && !wide && mode === "select";
	$("orders").hidden = !board;
	if (board) $("orders").innerHTML = orderPicker(actions(), index, {
			recruit: recruiting(a, o.unit),
		});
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
		(wide && !g.done) || weatherPass ? "map" : grid ? "grid" : "board",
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
							n === cursor && !g.done
								? "dest cursor"
								: stars.includes(n.owner)
									? "candidate"
									: g.done
										? ""
										: "muted",
							n === cursor && !g.done
								? n.name
								: band < 0
									? ""
									: landmarkName(n),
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
		o.type === "learn"
			? "Crafts"
			: o.type === "build"
			? "Construct"
			: o.type === "recruit"
				? (o.unit ? corps[o.unit].name : "Recruit") + " · " + draft(a, o.unit).cost + " ore"
				: o.type === "end"
					? "End turn"
					: o.kind === "updraft"
						? "Updraft · uphill"
						: o.kind === "falls"
							? "Waterfall · one way"
							: "Bridge · two ways";
	const next = "Review",
		banking = g.banked
			? "Bank " + points(g, g.player) + " pts"
			: "Pass to the next player";
	let bar =
		cell(kind(a), label(a)) +
		cell("Action " + (index + 1) + " / " + actions().length, type) +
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
		["down", "Action ▼"],
		["tour", input.confirm + "  " + next],
		["capture", input.map + "  Map"],
		["back", input.cancel + "  Menu"],
	];
	if (mode === "select" && b)
		bar += cell(
			b.owner === neutral ? "Neutral" : kingdom(g, b.owner),
			islandYield(b),
		);

	if (o.type === "build" && mode === "select")
		buttons[4] = ["tour", input.confirm + "  Plans"];
	if (mode === "select" && o.type === "move" && armorBonus(b))
		bar += cell("Armor", "+" + armorBonus(b));
	if (mode === "travel") {
		bar = cell(aid ? "Giving aid" : verbFor(b), b.name);
		buttons = [];
	} else if (mode === "review") {
		bar =
			cell(type, label(a)) + cell(b ? garrison(b) : a.name, res.text);
		if (o.type === "move") bar = marchBar(b);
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
		const later = g.ore
			.map((_, p) => p)
			.filter((p) => p > g.player && owned(g, p).length);
		if (g.orders && finalRound())
			bar += cell(
				"Final round · your last turn",
				later.length
					? later.map((p) => (cpu(g, p) ? "CPU" : "P") + (p + 1)).join(", ") +
							(later.length > 1 ? " play" : " plays") +
							" after you"
					: "Nobody plays after you",
			);
		else if (g.orders) bar += incomeCell(owned(g));
		if (holdsClock(owned(g))) bar += cell("Grand Clock", g.orders + " starting actions");
		buttons = [
			["tour", input.confirm + "  Start turn"],
			["back", input.cancel + "  Menu"],
		];
	} else if (mode === "done") {
		bar = cell("Final score", resultLabel()) + recap();
		if (submit && journal?.finish) bar += ratingPanel();
		buttons = [
			["left", "◀"],
			[
				"tour",
				input.confirm + (nextWorld ? "  Next world" : "  Fly the isles"),
			],
			["right", "▶"],
			["back", input.cancel + "  Menu"],
		];
		if (vote >= 0)
			buttons = [
				["left", "◀"],
				["tour", input.confirm + "  Send rating"],
				["right", "▶"],
				["back", input.cancel + "  Cancel"],
			];
		else if (submit && journal?.finish && !rating)
			buttons.push(["up", "▲  Rate game"]);
	}
	if (demo && wide && !g.done) {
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
	if (!opens(o) && res.error && mode === "select" && !wide)
		bar =
			cell(kind(a), label(a)) +
			cell(type, b?.name || "Recruit") +
			cell("Unavailable", res.error);
	const other = board && o.type === "move" ? otherSide(b) : null;
	if ((input.pad || board) && !demo) {
		if (panels.includes(mode))
			buttons = [
				["tour", input.confirm + "  Select"],
				["back", input.cancel + "  Back"],
			];
		else if (board) {
			const blocked = !opens(o) && res.error;
			let verb = "Review";
			if (o.type === "move") {
				const defense = facing(a, b);
				const armor = defense - b.units;
				const friendly = allied(g, b.owner, g.player);
				bar =
					cell("From " + a.name, troops(a.units)) +
					cell(type, verbFor(b) + " " + b.name + (friendly ? "" : gains(b))) +
					cell(
						friendly
							? b.owner === g.player
								? "Friendly"
								: "Ally · P" + (b.owner + 1)
							: defense +
									" defense" +
									(armor ? " (+" + armor + ")" : ""),
						blocked
							? blocked === "Leave one troop behind"
								? "Recruit first"
								: blocked
							: friendly
								? b.units + " stationed"
								: res.chance !== undefined
									? res.text
									: enough(a, defense + 1) + " to capture",
					);
				verb = "Choose troops";
			} else if (o.type === "recruit") {
				const { count, name, cost, benefit } = draft(a, o.unit);
				bar =
					cell(
						name + " at " + a.name,
						a.units + " → " + (a.units + count) + " troops",
					) +
					cell(cost + " ore · 1 action", blocked || benefit || "Ready this turn");
			} else if (o.type === "end") {
				bar =
					cell("End turn", banking) +
					cell("Unused actions", g.orders + " left");
			} else if (o.type === "learn") {
				bar =
					cell("Crafts", g.learned ? "Learned one this turn" : "Learn a craft") +
					cell("Cost", "Ore only · No action");
				verb = "Crafts";
			} else {
				bar =
					cell("Build on " + a.name, "Choose a building") +
					cell("Cost", "1–" + plans.Clock.cost + " ore · 1 action");
				verb = "Plans";
			}
			buttons = [
				["", "LS  Aim"],
				["", "RS  Orbit"],
				["", "LT / RT  Zoom"],
				...(owned(g).length > 1 ? [["rb", "LB / RB  Island"]] : []),
				...(b ? [["right", "◀ ▶  Route"]] : []),
				...(o.type === "recruit" && trains(a).length
					? [["right", "◀ ▶  Kind"]]
					: []),
				...(other ? [["swap", "⇄  From " + label(other)]] : []),
				...(blocked ? [] : [["tour", "A  " + verb]]),
				["map", "Y  Map"],
				["back", "B  Menu"],
			];
		} else if (mode === "review") {
			const title =
				o.type === "move"
					? "Send " + (plan().result.force ?? count)
					: o.type === "recruit"
						? "Spend " + draft(a, o.unit).cost + " ore"
						: "End turn";
			if (o.type === "end")
				bar =
					cell("End turn", banking) +
					cell(
						"Forfeit",
						g.orders + " unused action" + (g.orders === 1 ? "" : "s"),
					);
			buttons = [
				...(o.type === "move" ? [["", "◀ ▶  Change troops"]] : []),
				["tour", "A  " + title],
				["back", "B  Cancel"],
			];
		}
	}
	if (board && !input.pad) {
		buttons = [
			...(input === keyboard ? [["", "Drag to orbit · Scroll to zoom"]] : []),
			...(b
				? [
						["left", "◀"],
						["right", "Route ▶"],
					]
				: o.type === "recruit" && trains(a).length
					? [
							["left", "◀"],
							["right", "Kind ▶"],
						]
					: []),
			...(input === keyboard && owned(g).length > 1
				? [["rb", "Tab  Next island"]]
				: []),
			...(other ? [["swap", "⇄  From " + label(other)]] : []),
			["tour", input.confirm + (o.type === "build" ? "  Plans" : o.type === "learn" ? "  Open" : "  Review")],
			["capture", input.map + "  Island map"],
			["back", input.cancel + "  Menu"],
		];
	}
	if (board && o.type === "map") {
		bar =
			cell("Island map", "Choose a holding") +
			cell(owned(g).length + " owned", "No action spent");
		buttons = [
			["tour", input.confirm + "  Open map"],
			["back", input.cancel + "  Menu"],
		];
	}
	if (wide && !g.done && !demo) {
		const lands = owned(g),
			mine = cursor.owner === g.player,
			sides = mine ? [] : approaches(g, cursor);
		bar =
			cell(
				(mine
					? lands.length + (lands.length === 1 ? " island" : " islands")
					: kingdom(g, cursor.owner) || "Neutral") +
					" · " +
					(band < 0 ? "All heights" : bands[band]),
				garrison(cursor),
			) +
			cell(settlement(cursor), islandYield(cursor)) +
			(mine
				? incomeCell(lands)
				: cell(
						sides.length ? "March from" : "Out of reach",
						sides.length
							? sideButtons(sides)
							: "No route from your islands",
					));
		buttons = [
			["", "✥  Move"],
			...(input.pad
				? [
						["lb", "LB"],
						["rb", "RB  Height"],
						["map", "Y  Next of yours"],
					]
				: [["capture", input.map + "  Next of yours"]]),
			["tour", input.confirm + (mine ? "  Select" : "  Look")],
			["back", input.cancel + "  Cancel"],
		];
	}
	if (mode === "review" && canAid(g, o)) {
		const other = kingdom(g, b.owner);
		bar = marchBar(b, other);
		buttons = [
			[
				"seed",
				(input.pad ? "X" : tv ? "Hold OK" : "B") +
					(aid ? "  Switch to attack" : "  Send aid instead"),
			],
			["tour", input.confirm + (aid ? "  Give " : "  Attack with ") + (plan().result.force ?? count)],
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
				score(g, who) +
					" pts · " +
					g.ore[who] +
					" → " +
					(g.ore[who] + o.cost) +
					" ore",
			) +
			cell(
				"No action spent",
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
		(o.type === "cut" || o.type === "repair") &&
		!wide &&
		["select", "review"].includes(mode)
	) {
		const cut = o.type === "cut",
			review = mode === "review",
			title = cut ? "Break bridge" : "Build bridge";
		bar =
			cell(
				title + " · " + bridgeCosts[o.type] + " ore",
				a.name + (cut ? " × " : " ↔ ") + b.name,
			) + cell("1 action", res.error || res.text);
		if (review)
			buttons = [
				["tour", input.confirm + "  " + title],
				["back", input.cancel + "  Cancel"],
			];
	}
	if (o.type === "revive" && !wide && ["select", "review"].includes(mode)) {
		const dest =
			(cpu(g, o.recipient) ? "CPU" : "P" + (o.recipient + 1)) +
			" · " +
			kingdom(g, o.recipient);
		const selecting = mode === "select";
		bar =
			cell("Revive " + dest, "Give " + a.name) +
			cell(
				a.name + " · " + value(a) + " pts",
				a.units + " troops + buildings",
			) +
			cell("1 action · Immediate", "No alliance");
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
					["tour", input.confirm + "  Review"],
					["back", input.cancel + "  Menu"],
				]
			: [
					["tour", input.confirm + "  Give island"],
					["back", input.cancel + "  Cancel"],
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
	if (touching() && mode === "review") {
		if (o.type === "move") drawSending();
		else stackButtons();
	}
	drawModal();
	if (mode === "travel") return;
	if (mode === "review" && o.type === "move") {
		drawForce();
		// Touch already gathered everyone into view. Others frame them all.
		const rest = squads.slice(1).map((s) => g.nodes[s.id]);
		if (touching()) view.focus(null, null, null, false, snap);
		else view.focus(b, null, null, false, snap, false, [g.nodes[squads[0].id], ...rest]);
		return;
	}
	if (passing) view.focus(a, null, null, weatherPass, snap, false, neighbors);
	else view.focus(a, b, o.kind, wide, snap, false, neighbors);
}
function start(seed, preset = g.preset, options = g) {
	if (atTitle) leaveTitle();
	nextWorld = false;
	g = newMatch(seed, options.players, preset, options.roundLimit);
	g.secondChances = true;
	g.chance = !!options.chance;
	g.rollState = randomBattleSeed();
	g.weatherState = randomBattleSeed();
	g.captains = options.captains || [];
	if (options.computers) g.computers = options.computers.slice();
	pausedHandoff = null;
	if (options.palette) g.palette = options.palette;
	journal = recording ? newLog(g, appVersion) : null;
	rating = null;
	vote = -1;
	$("battle").hidden = true;
	fast = false;
	decision = null;
	band = -1;
	cursor = null;
	view.load(g);
	id = owned(g)[0].id;
	picked = { island: id };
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
	const owner = b?.owner,
		before = !demo && journal && turn(g);
	const r = issue(g, id, o, count || undefined, { pauseAfterOrder: !demo });
	if (r.error) return;
	if (before) record(journal, before, orderEvent(id, o, r, owner));
	if (g.lastOrder) clearTimeout(noticeTimer);
	if (!demo && r.chance !== undefined)
		announce(r, a, { name: b.name, owner }, o.kind);
	aid = false;
	battlefield.clear();
	const quick = fast && cpu(g, p);
	if (!demo && (!quick || g.done))
		sound(
			g.done
				? "win"
				: o.type === "move" && !r.friendly
					? r.wins
						? "capture"
						: "repelled"
					: o.type === "end"
						? "pass"
						: o.plan?.kind === "Clock"
							? "clock"
							: o.type,
		);
	report =
		kingdom(g, p) +
		" · " +
		(r.wins
			? "Took " + b.name
			: o.type === "move"
				? (r.friendly ? "Reinforced " : "Repelled at ") + b.name
				: o.type === "recruit"
					? "Recruited " + (o.unit ? corps[o.unit].name + " " : "") + "at " + a.name
					: "Passed");
	if (r.ruin)
		report += " · " + ruins[r.ruin].name + " " + ruins[r.ruin].reward;
	if (r.wins && hasEngine(b)) report += " and the " + engineName;
	if (o.type === "donate")
		report =
			kingdom(g, p) + " gave " + r.cost + " ore to " + kingdom(g, o.recipient);
	if (o.type === "build")
		report =
			kingdom(g, p) + " · Built " + plans[o.plan.kind].name +
			(o.reward ? " · " + a.name + " level " + level(a) : "");
	if (o.type === "learn")
		report = kingdom(g, p) + " · Learned " + crafts[o.craft].name;
	if (o.type === "revive") {
		report =
			kingdom(g, p) + " revived " + kingdom(g, o.recipient) + " at " + a.name;
		id = owned(g)[0]?.id ?? a.id;
	}
	if (o.type === "cut" || o.type === "repair")
		report =
			kingdom(g, p) +
			(o.type === "cut" ? " broke" : " built") +
			" the bridge to " +
			b.name;
	if (r.wins || ["build", "revive", "cut", "repair"].includes(o.type))
		view.sync();
	if (o.type === "cut" && !quick)
		view.cast({ kind: "cut", id: a.id, edge: o.edge });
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
		picked = { island: id };
	} else if (["repair", "cut"].includes(o.type)) {
		const next = o.type === "cut" ? "repair" : "move";
		index = Math.max(
			0,
			actions().findIndex((x) => x.type === next && x.to === b.id),
		);
	}
}
function moveBuilding(dx, dy) {
	const n = source();
	const clamp = (v, r) =>
		Math.max(-Math.ceil(r * 1.3), Math.min(Math.ceil(r * 1.3), v));
	placement.x = clamp(placement.x + dx, n.rx);
	placement.z = clamp(placement.z + dy, n.rz);
}
// The kingdom's crafts, on one screen for every kind of control.
const opens = (o) => ["build", "learn"].includes(o.type);
let craft = "prospecting",
	reward = "market";
function openCrafts() {
	mode = "crafts";
	craft = firstCraft(g);
	index = Math.max(0, actions().findIndex((o) => o.type === "learn"));
	drawUI();
	return true;
}
function key(k, auto = false, fromPad = false) {
	if (updating) return true;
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
	if (!demo && confirmScreen()) {
		if (k !== "tour" || (input.pad && !fromPad)) return true;
		resetAxes();
		if (mode === "result") {
			continueAfterOrder();
			return true;
		}
		unlock();
		sound("open");
		mode = "select";
		picked = { island: id };
		save();
		drawUI();
		return true;
	}
	if (demo && !auto) {
		demo = false;
		band = -1;
		if (returnMatch) {
			({ g, id, index, previous, report } = returnMatch);
			returnMatch = null;
		} else {
			g = generateMap(724);
			id = owned(g, 0)[0].id;
			index = 0;
			restore();
		}
		g.secondChances = true;
		resumeMatch();
		wide = g.done;
		count = 0;
		view.load(g);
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
		if (["left", "right", "up", "down"].includes(k)) {
			hop(
				Number(k === "right") - Number(k === "left"),
				Number(k === "down") - Number(k === "up"),
			);
			return true;
		}
		const map = k === "map" || k === "capture";
		if (k === "back" || k === "menu" || map) {
			mode = "select";
			if (map) {
				wide = true;
				band = -1;
				cursor = inspected;
			}
			sound(map ? "open" : "back");
			drawUI();
			return true;
		}
		const plan = approach();
		if (k === "lb" || k === "rb") {
			const sides = approaches(g, inspected);
			if (!plan || sides.length < 2) return true;
			const at = sides.findIndex((n) => n.id === plan.from.id);
			launch = sides[wrap(at + (k === "rb" ? 1 : -1), sides.length)].id;
			sound("step");
			drawUI();
			return true;
		}
		if (k !== "tour") return true;
		if (inspected.owner === g.player) {
			selectIsland(inspected);
			return true;
		}
		if (!plan || preview(g, plan.from.id, plan.order).error) {
			sound("error");
			return true;
		}
		const { type, to, edge } = plan.order;
		id = plan.from.id;
		index = actions().findIndex(
			(o) => o.type === type && o.to === to && o.edge === edge,
		);
		wide = false;
		band = -1;
		cursor = null;
		mode = "select";
	}
	if (touching() && mode === "select") {
		if (k === "capture" || k === "map") {
			view.soar(subjects());
			drawUI();
			return true;
		}
		// The system Back gesture clears a selection before it opens the menu.
		if (k === "back" && picked) {
			picked = null;
			drawUI();
			return true;
		}
	}
	if (k === "swap") {
		const other = mode === "select" && !wide && otherSide(g.nodes[current().to]);
		if (other) {
			standOn(other.id);
			sound("step");
			drawUI();
		}
		return true;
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
					!opens(current()) &&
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
	if (mode === "crafts") {
		if (k === "back") mode = "select";
		else if (arrow) craft = stroll(craft, k);
		else if (ok) {
			if (unready(g, craft)) sound("error");
			else {
				commit({ type: "learn", craft });
				save();
			}
		}
	} else if (mode === "reward") {
		const list = offers(source());
		if (k === "back") mode = "place";
		else if (arrow) reward = list[1 - list.indexOf(reward)];
		else if (ok) {
			commit({ type: "build", plan: { ...placement }, reward });
			save();
		}
	} else if (mode === "catalog") {
		if (k === "back") mode = "select";
		else if (arrow) choosePlan(piece + step);
		else if (ok && !duplicateClock(placement) && !conflict(source(), placement))
			mode = "place";
	} else if (mode === "place") {
		if (k === "back") choosePlan(piece);
		else if (["capture", "map", "counter", "seed"].includes(k))
			placement.turn = wrap(
				placement.turn + (k === "capture" || k === "map" ? 1 : -1),
				4,
			);
		else if (arrow)
			moveBuilding(
				k === "left" || k === "right" ? step : 0,
				k === "up" || k === "down" ? step : 0,
			);
		else if (ok) {
			const build = { type: "build", plan: { ...placement } };
			if (preview(g, id, build).error) return true;
			if (rising(source())) {
				mode = "reward";
				reward = offers(source())[0];
			} else {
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
			const options = settings(draftLobby);
			start(newSeed(), options.preset, options);
			return true;
		}
	} else if (mode === "menu") {
		if (atTitle && menuPage === "main" && k === "back" && tv && !input.pad)
			return false;
		if (menuKey(k, step, arrow)) return true;
	} else if (mode === "help") {
		if (
			!atTitle &&
			(page === 4 || page === 5) &&
			["build", "capture", "seed"].includes(k)
		) {
			runDemo(page === 5);
			return true;
		}
		if (k === "back" || (ok && page === chapters.length - 1)) mode = "menu";
		else if (arrow || ok)
			page = Math.min(chapters.length - 1, Math.max(0, page + step));
	} else if (mode === "done") {
		if (rateMatch(k)) {
			drawUI();
			return true;
		}
		if (ok) {
			if (nextWorld) start(g.seed + 1);
			else takeOff();
			return true;
		}
		if (k === "left" || k === "right") nextWorld = !nextWorld;
		else if (k === "back") {
			openMenu();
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
			if (ok && cursor.owner !== g.player && !g.done) {
				look(cursor);
				drawUI();
				return true;
			}
			if (ok && cursor !== source()) standOn(cursor.id);
			cursor = null;
			wide = false;
			band = -1;
		}
	} else if (mode === "review") {
		if (
			(k === "seed" || k === "build" || k === "capture") &&
			canAid(g, current())
		) {
			aid = !aid;
			muster();
		} else if (k === "back") {
			mode = "select";
			count = 0;
		} else if (arrow && current().type === "move")
			if (squads.length > 1 && (k === "up" || k === "down")) {
				mover = wrap(mover + step, squads.length);
				count = squads[mover].count;
			} else send(mover, count + step);
		else if (ok) {
			if (current().type === "move") {
				const { from, order: move, count: sent } = plan();
				id = from;
				index = actions().findIndex((o) => o.type === "move" && o.edge === move.edge);
				count = sent;
				mode = "travel";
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
				}, actOut(from, move, sent));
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
	} else if (ok && current().type === "learn") {
		return openCrafts();
	} else if (
		k === "capture" ||
		k === "map" ||
		(ok && current().type === "map")
	) {
		wide = true;
		cursor = source();
	} else if (k === "left" || k === "right") {
		const list = owned(g);
		standOn(list[wrap(list.indexOf(source()) + step, list.length)].id);
	} else if (k === "up" || k === "down")
		index = wrap(index + step, actions().length);
	else if (ok) {
		const p = preview(g, id, current());
		if (!p.error) {
			mode = "review";
			aid = false;
			count = p.count || 0;
			if (current().type === "move") muster();
		}
	}
	drawUI();
	return true;
}
window.onkeydown = (e) => {
	if (!tv) useDevice(keyboard);
	if (
		device === keyboard &&
		e.key === "0" &&
		!e.metaKey &&
		!e.ctrlKey &&
		pointerContext()
	) {
		view.recenter();
		return;
	}
	const k = {
		ArrowLeft: "left",
		ArrowRight: "right",
		ArrowUp: "up",
		ArrowDown: "down",
		Enter: "tour",
		" ": "tour",
		Escape: "back",
		Tab: e.shiftKey ? "lb" : "rb",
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
// On hybrid screens the primary pointer says nothing about the next input.
// Listen before the canvas receives the first finger. A tap's compatibility
// mouse events never produce a second mouse pointerdown.
function useDevice(next, target) {
	if (device === next && input === next) return;
	device = next;
	if (input === gamepad && confirmScreen()) return;
	input = next;
	resetAxes();
	// Keep a pressed button in the DOM until its click draws the next screen.
	if (target?.closest?.("button,input")) return;
	// A full redraw during a computer move would interrupt troop travel.
	if (watching() && !confirmScreen()) {
		if (mode === "cpu") $("keys").innerHTML = keys(cpuButtons());
	} else drawUI();
}
if (!tv) {
	document.addEventListener("pointerdown", (e) => {
		useDevice(e.pointerType === "mouse" ? keyboard : touchscreen, e.target);
		if (mode === "flight" && !e.target.closest("#flightHints")) flightHints();
	}, true);
	window.addEventListener("touchstart", (e) => useDevice(touchscreen, e.target), {
		capture: true,
		passive: true,
	});
}
document.onpointermove = () => {
	if (mode === "flight" && !$("flight").classList.contains("hints"))
		flightHints();
};
document.onclick = (e) => {
	if (updating) return;
	const card = e.target.closest("[data-weather]");
	if (card && mode === "storm" && weatherStage === "choose") {
		weatherIndex = weatherList.findIndex(
			(o) => o.kind === card.dataset.weather,
		);
		key("tour");
		return;
	}
	const prize = e.target.closest("[data-reward]");
	if (prize && mode === "reward") {
		reward = prize.dataset.reward;
		sound("step");
		drawUI();
		return;
	}
	const lesson = e.target.closest("[data-craft]");
	if (lesson && mode === "crafts") {
		craft = lesson.dataset.craft;
		sound("step");
		drawUI();
		return;
	}
	const button = e.target.closest("[data-act]");
	if (button) {
		const run = acts[+button.dataset.act];
		if (run) run();
		else sound("error");
		return;
	}
	const from = e.target.closest("[data-from]");
	if (from && ["select", "inspect"].includes(mode)) {
		// On the map the name first frames the target from that island.
		if (mode === "select") look(cursor);
		launch = +from.dataset.from;
		sound("step");
		drawUI();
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
	const item = e.target.closest("[data-row]");
	if (item) {
		row = +item.dataset.row;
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
		picked,
		view,
	});
let runNumber = 0,
	buildingDemo = false;
function runDemo(construction = false) {
	buildingDemo = construction;
	if (!demo) {
		returnMatch = { g, id, index, previous, report };
		demo = true;
		g = generateMap(724);
		id = owned(g, 0)[0].id;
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
		: ["capture", "down", "up", "tour", "left", "tour", "wind", "tour", "tour"];
	let i = 0;
	const tick = () => {
		if (!demo || run !== runNumber) return;
		if (i === steps.length) {
			key("back");
			return;
		}
		const next = steps[i++];
		if (next === "wind") {
			// Stage an updraft on the demo board beside the falls we just descended.
			const top = owned(g, 0).find((n) => n.home) ?? g.nodes[0],
				edge = g.edges.findIndex((e) => e.a === top.id && e.kind === "falls"),
				below = g.edges[edge].b;
			g.edges[edge].updraft = true;
			view.sync();
			id = below;
			index = actions().findIndex((o) => o.type === "move" && o.to === top.id);
			drawUI();
			view.cast({ kind: "updraft", id: below, to: top.id, edge });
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
	return aimOrder(
		actions(),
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
		standOn(target.id);
		mode = "select";
		wide = false;
		band = -1;
		cursor = null;
	} else look(target);
	view.centerOnIsland();
	unlock();
	sound("open");
	drawUI();
}
function labelAt(x, y) {
	// Labels float above the terrain. Respect their stacking order, then
	// test the visible mesh, then allow a margin, wider for a fingertip.
	let hit = null,
		layer = -1,
		near = null,
		distance = device === touchscreen ? 9 : 12;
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
		const d = Math.hypot(
			Math.max(r.left - x, 0, x - r.right),
			Math.max(r.top - y, 0, y - r.bottom),
		);
		if (d < distance) {
			near = n;
			distance = d;
		}
	}
	return hit ?? (touching() ? near : view.islandAt(x, y) ?? near);
}
function tapIsland(x, y) {
	if (touching() && mode !== "storm") return touchTap(x, y);
	if (mode !== "select" && mode !== "inspect" && mode !== "storm") return;
	const target = labelAt(x, y) ?? view.islandAt(x, y);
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
		sendAction("tour", device);
		return;
	}
	if (mode === "select" && !wide && target === source()) return;
	if (mode === "inspect" && target === inspected) return;
	input = device;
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
	const dt = Math.max(0, Math.min(0.065, (t - lastFrame) / 1000));
	lastFrame = t;
	if (!until || surprise) return;
	if (t > until) return resetAxes();
	const { x, y, u, v, zoom, hx, hy } = axes,
		hat = hx || hy;
	// Camera input must not redraw an order, cancel moving troops, change
	// the handoff device or pass a left-stick command into the next turn.
	if (watching()) {
		if (u || v || zoom) view.adjust(u, v, zoom, dt);
		return;
	}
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
	if ((u || v || zoom) && pointerContext()) {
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
	} else if (mode === "inspect") {
		hop(hat ? hx : x, hat ? hy : y);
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
	if (action === "recenter" && pointerContext()) {
		view.recenter();
		return true;
	}
	if (!demo && !surprise && watching()) {
		const dx = Number(action === "right") - Number(action === "left");
		const dy = Number(action === "down") - Number(action === "up");
		if (dx || dy) {
			view.adjust(dx, dy, 0, 0.12);
			return true;
		}
	}
	if (mode === "casting") return true;
	if (!demo && !surprise && confirmScreen()) {
		if (fromPad && ["tour", "back", "menu"].includes(action)) input = source;
		return key(action, false, fromPad);
	}
	if (!fromPad) resetAxes();
	if (fromPad && !input.pad && wide && !g.done) selectOnMap();
	input = source;
	action = stickSelect(action);
	steps.block();
	aimLocked = Math.hypot(axes.x, axes.y) > 0.17;
	indicator.hidden = true;
	return key(action);
}
window.tvAction = (action, fromPad = false) =>
	sendAction(
		action,
		fromPad ? gamepad : device === touchscreen ? touchscreen : keysInput,
	);
function watching() {
	return confirmScreen() || ["cpu", "travel", "casting"].includes(mode) ||
		(mode === "storm" && cpu(g));
}
function confirmScreen() {
	return mode === "pass" || mode === "result";
}
function pointerContext() {
	if (demo || surprise) return null;
	if (watching()) return "watch";
	if (mode === "done") return "score";
	if (mode === "storm") return weatherStage === "choose" ? null : weatherStage;
	if (!["select", "inspect", "review", "catalog", "place"].includes(mode))
		return null;
	return wide && mode !== "inspect" ? "map" : mode + id;
}
if (!tv)
	installMouse({ context: pointerContext, view, tap: tapIsland });
const touch = tv ? null : installTouch({
	context: () => (mode === "place" ? "place" : pointerContext()),
	view,
	tap: tapIsland,
	place: slideBuilding,
});
if (resumeAfterUpdate) openMenu();
$("loading").hidden = true;
updates?.addEventListener("updatefound", (event) => {
	event.preventDefault();
	updateError = "";
	if (mode !== "menu" || menuPage !== "main" || demo) return;
	if (atTitle) void applyUpdate();
	else drawModal();
});
updates?.offlineReady?.then(() => {
	offlineReady = true;
	if (mode === "menu" && menuPage === "settings") drawModal();
});
drawUI(true);
let t0 = performance.now(),
	frames = 0;
// Refresh an open guide when a controller appears or the last one leaves.
// The handoff and final-order locks still require the original confirm button.
function padConnection(connected) {
	if (watching() || surprise) return;
	const next = connected ? gamepad : device;
	if (input === next || (!connected && input !== gamepad)) return;
	input = next;
	if (mode === "flight") flightHints();
	else drawUI();
}
window.skiesPadConnection = padConnection;
const pollPads = params.has("native") ? null : browserPads(padConnection);
const benchmark =
	tv && !persist && params.has("benchmark")
		? mapBenchmark((seats, stage) => {
				if (stage === "board") {
					g = newMatch(733, seats);
					g.round = roundLimit(g);
					g.player = seats - 1;
					id = owned(g)[0].id;
					view.load(g);
				}
				wide = g.done = stage !== "board";
				mode = wide ? "done" : "select";
				view.allowMapDetail(stage !== "full");
				drawUI(true);
			})
		: null;
// The islands whose height the view explains, by shading the other levels.
function subjects() {
	if (wide || atTitle || demo || cpu(g)) return [];
	const pair = (a, b) => [a, b].map((i) => g.nodes[i]).filter(Boolean);
	if (mode === "select" && touching()) {
		const e = picked && g.edges[picked.edge];
		return e ? pair(e.a, e.b) : pair(picked?.island);
	}
	if (mode === "inspect") return [inspected];
	if (mode === "review" && current().type === "move")
		return [current().to, ...squads.map((s) => s.id)].map((i) => g.nodes[i]);
	if (mode === "select" || mode === "review") return pair(id, current()?.to);
	return [];
}
function frame(t) {
	pollPads?.();
	analogFrame(t);
	const leg = view.render(
		t,
		$("labels").children,
		false,
		indicator,
		speeds[speed],
		wide || atTitle || demo || (mode !== "select" && mode !== "review")
			? undefined
			: mode === "select" && touching()
				? picked?.island
				: id,
		subjects(),
	);
	document.body.classList.toggle("far", view.far());
	// The soldiers carry their own names and numbers.
	document.body.classList.toggle("battle", battlefield.active());
	placeSpots();
	if (leg) routeTitle(leg);
	benchmark?.(t);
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
