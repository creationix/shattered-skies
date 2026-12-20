import { captains } from "./captain.mjs";
import { cultures, paint, onPaint, identity } from "./cultures.mjs";
import { corps } from "./corps.mjs";
import { crafts } from "./crafts.mjs";
import { hasEngine } from "./engine.mjs";
import { deal, people, peoples } from "./peoples.mjs";
import {
	cpu,
	fixed,
	maxPlayers,
	newMatch,
	owned,
	roundLimit,
	rounds,
} from "./routes.mjs";
const wrap = (i, n) => (i + n) % n;
const suggested = (count) => Math.max(rounds, count * 2);
// Who plays a seat: a person, or one of the captains.
const drivers = [null, ...Object.keys(captains)];
const driver = (s) => (s.cpu ? captains[s.style][0] : "Human");
const sign = (d) =>
	'<svg class="sign" viewBox="0 0 10 10" aria-label="' + (d ? "CPU" : "Human") + '"><path d="' +
	(d
		? "M3 0h1v1.5h2V0h1v1.5h1.5V3H10v1H8.5v2H10v1H8.5v1.5H7V10H6V8.5H4V10H3V8.5H1.5V7H0V6h1.5V4H0V3h1.5V1.5H3zM3.5 3.5v3h3v-3z"
		: "M5 .5a2 2 0 1 1 0 4a2 2 0 1 1 0-4zM1.2 9.6c0-2.7 1.7-4.3 3.8-4.3s3.8 1.6 3.8 4.3z") +
	'"/></svg>';
const about = (d) => captains[d][0] + ", a CPU captain. " + captains[d][1];
const tribes = Object.keys(peoples);
const describe = (id) => {
	const { name, craft, power, troop } = peoples[id],
		{ name: unit, benefit } = corps[troop];
	return (
		"<b>" + name + "</b> start with " + crafts[craft].name + ". " + power + ". " +
		unit + ": " + benefit[0].toLowerCase() + benefit.slice(1) + "."
	);
};
// These are the two fixed-team layouts supported by the map generator.
const teamPreset = (count) =>
	count === 3 ? "practice" : count === 4 ? "alliance" : null;

// New match starts from the last match: its players, colors, length and teams.
export function lobby(g, seed = g.seed) {
	const colors = Array.from({ length: g.players }, (_, i) => identity(g, i));
	for (let c = 0; c < cultures.length; c++) if (!colors.includes(c)) colors.push(c);
	const known = (i) => i < g.players && !!g.captains?.length;
	const dealt = deal(seed, maxPlayers);
	return {
		seed,
		seats: Array.from({ length: maxPlayers }, (_, i) => ({
			color: colors[i],
			cpu: known(i) ? !!g.captains[i] : i > 0,
			style: g.captains?.[i] || "adaptive",
			people: people(g, i) ?? dealt[i],
		})),
		count: g.players,
		roundLimit: roundLimit(g),
		manualLength: roundLimit(g) !== suggested(g.players),
		chance: !!g.chance,
		teams: fixed(g) && g.preset === teamPreset(g.players),
		// The seat whose color and driver are on show, and what has the focus.
		seat: 0,
		focus: ["seats", 0],
	};
}
const lengths = (l) =>
	[...new Set([5, 10, 15, 20, 30, 50, suggested(l.count), l.roundLimit])].sort(
		(a, b) => a - b,
	);
// Every choice is a button in one of these groups. Each knows its row length,
// how many buttons it has and which one is in force. The focus enters a group
// at the one in force.
const groups = {
	count: { cols: 9, size: () => maxPlayers - 1, at: (l) => l.count - 2 },
	seats: { cols: 5, size: (l) => l.count, at: (l) => l.seat },
	color: { cols: 7, size: () => cultures.length, at: (l) => l.seats[l.seat].color },
	who: {
		cols: 4,
		size: () => drivers.length,
		at: ({ seats, seat }) => (seats[seat].cpu ? drivers.indexOf(seats[seat].style) : 0),
	},
	people: {
		cols: 6,
		size: () => tribes.length,
		at: (l) => tribes.indexOf(l.seats[l.seat].people),
	},
	world: { cols: 1, size: () => 1, at: () => 0 },
	rounds: {
		cols: 9,
		size: (l) => lengths(l).length,
		at: (l) => lengths(l).indexOf(l.roundLimit),
	},
	combat: { cols: 2, size: () => 2, at: (l) => +l.chance },
	teams: { cols: 2, size: (l) => (teamPreset(l.count) ? 2 : 0), at: (l) => +l.teams },
	start: { cols: 1, size: () => 1, at: () => 0 },
};
const left = ["count", "seats", "people", "color", "who"],
	right = ["world", "rounds", "combat", "teams", "start"];
// Where left and right lead from one column to the other.
const across = {
	count: "world",
	seats: "world",
	people: "rounds",
	color: "rounds",
	who: "start",
	world: "seats",
	rounds: "color",
	combat: "who",
	teams: "who",
	start: "who",
};
function enter(l, name) {
	l.focus = [name, groups[name].at(l)];
}
function move(l, key) {
	const [name, i] = l.focus,
		{ cols, size } = groups[name],
		n = size(l);
	if (key === "left" || key === "right") {
		const step = key === "left" ? -1 : 1,
			row = Math.floor(i / cols);
		if (i + step >= 0 && i + step < n && Math.floor((i + step) / cols) === row)
			l.focus[1] += step;
		else if (left.includes(name) === (step > 0)) enter(l, across[name]);
	} else {
		const step = key === "up" ? -1 : 1,
			to = i + step * cols;
		const lastRow = Math.floor((n - 1) / cols);
		if (to >= 0 && to < n) l.focus[1] = to;
		// A short last row still catches the focus.
		else if (step > 0 && Math.floor(i / cols) < lastRow) l.focus[1] = n - 1;
		else {
			const column = (left.includes(name) ? left : right).filter(
				(k) => groups[k].size(l) > 0,
			);
			const next = column[column.indexOf(name) + step];
			if (next) enter(l, next);
			else if (name === "who" && step > 0) enter(l, "start");
		}
	}
	if (l.focus[0] === "seats") l.seat = l.focus[1];
}
// Choose a button, from a tap or with the focus on it.
export function pick(l, name, i) {
	const group = groups[name];
	if (!group || !(i >= 0 && i < group.size(l))) return;
	l.focus = [name, i];
	const s = l.seats[l.seat];
	if (name === "count") {
		l.count = i + 2;
		l.seat = Math.min(l.seat, l.count - 1);
		if (!l.manualLength) l.roundLimit = suggested(l.count);
		if (!teamPreset(l.count)) l.teams = false;
	} else if (name === "seats") l.seat = i;
	else if (name === "color") {
		// A color belongs to one seat, so taking it hands over the old one.
		const holder = l.seats.find((a) => a.color === i);
		if (holder) holder.color = s.color;
		s.color = i;
	} else if (name === "people") s.people = tribes[i];
	else if (name === "who") {
		s.cpu = i > 0;
		if (i) s.style = drivers[i];
	} else if (name === "world") l.seed++;
	else if (name === "rounds") {
		l.roundLimit = lengths(l)[i];
		l.manualLength = l.roundLimit !== suggested(l.count);
		l.focus[1] = groups.rounds.at(l);
	} else if (name === "combat") l.chance = !!i;
	else if (name === "teams") l.teams = !!i;
	else return "start";
}
export function setupKey(l, key) {
	if (key === "back") return "back";
	if (key === "map" || key === "capture") return "start";
	if (["up", "down", "left", "right"].includes(key)) move(l, key);
	else if (key === "lb" || key === "rb") {
		l.seat = wrap(l.seat + (key === "lb" ? -1 : 1), l.count);
		enter(l, ["people", "color", "who"].includes(l.focus[0]) ? l.focus[0] : "seats");
	} else if (key === "tour") {
		// A seat opens its people, the next thing to choose.
		if (l.focus[0] === "seats") enter(l, "people");
		else return pick(l, ...l.focus);
	}
}
export function settings(l) {
	const seats = l.seats.slice(0, l.count);
	const preset = l.teams ? teamPreset(l.count) : null;
	return {
		preset,
		// Fixed teams decide allies by seat, independently of who drives each seat.
		...(preset ? { computers: seats.map((s) => s.cpu) } : {}),
		players: l.count,
		roundLimit: l.roundLimit,
		palette: seats.map((s) => s.color),
		peoples: seats.map((s) => s.people),
		captains: seats.map((s) => (s.cpu ? s.style : null)),
		chance: l.chance,
	};
}
// The world that will be played. Only a new seed, size or team layout changes it.
let drawn = {};
function world(l) {
	const preset = l.teams ? teamPreset(l.count) : null,
		id = [l.seed, l.count, preset].join();
	if (drawn.id !== id) drawn = { id, g: newMatch(l.seed, l.count, preset) };
	return drawn.g;
}
function chart(l) {
	const g = world(l),
		span = (k) => {
			const all = g.nodes.map((n) => n[k]);
			return [Math.min(...all) - 4, Math.max(...all) + 4];
		};
	// Lay the longer side across the panel.
	const [x, z] = [span("x"), span("z")],
		turned = z[1] - z[0] > 1.15 * (x[1] - x[0]),
		at = (n) => (turned ? [n.z, -n.x] : [n.x, n.z]),
		box = turned ? [z, [-x[1], -x[0]]] : [x, z];
	const line = (e) => {
		const [a, b] = [at(g.nodes[e.a]), at(g.nodes[e.b])];
		const river = e.kind !== "bridge";
		return (
			'<path class="' + (river ? "river" : "span") + '" d="M' + a + "L" + b + '"/>'
		);
	};
	const dot = (n) => {
		const [cx, cy] = at(n);
		return (
			'<circle class="tier' + n.tier + '" cx="' + cx + '" cy="' + cy +
			'" r="' + (0.32 * (n.rx + n.rz)).toFixed(1) + '"/>' +
			(hasEngine(n)
				? '<circle class="engine" cx="' + cx + '" cy="' + cy + '" r="1.5"/>'
				: "")
		);
	};
	const home = (s, i) => {
		const n = owned(g, i)[0],
			[cx, cy] = at(n);
		return (
			'<g data-pick="seats:' + i + '" class="home' + (i === l.seat ? " lit" : "") +
			'"><circle cx="' + cx + '" cy="' + cy + '" r="3.5" fill="' + paint(s.color) +
			'"/><text x="' + cx + '" y="' + (cy + 1.4) + '" fill="' + onPaint(s.color) +
			'">' + (i + 1) + "</text></g>"
		);
	};
	return (
		'<svg viewBox="' +
		[box[0][0], box[1][0], box[0][1] - box[0][0], box[1][1] - box[1][0]].join(" ") +
		'" role="img" aria-label="Map of the new world">' +
		g.edges.map(line).join("") +
		g.nodes.map(dot).join("") +
		l.seats.slice(0, l.count).map(home).join("") +
		"</svg>"
	);
}
// What the focused button does, in a sentence.
function explain(l) {
	const [name, i] = l.focus,
		s = l.seats[l.seat],
		who = "P" + (l.seat + 1);
	switch (name) {
		case "count":
			return (
				i + 2 + " kingdoms. " +
				(teamPreset(i + 2) ? "You can also play this size in teams." : "Everyone plays for themselves.")
			);
		case "seats":
			return (
				who + " is " + cultures[s.color][0] + ", led by the " + peoples[s.people].name + ". " +
				(s.cpu
					? about(s.style)
					: "A person plays this kingdom on this device.")
			);
		case "color": {
			const holder = l.seats.slice(0, l.count).findIndex((a) => a.color === i);
			const [title, hue] = cultures[i];
			return holder === l.seat
				? who + " is " + title + ", " + hue.toLowerCase() + "."
				: title + ", " + hue.toLowerCase() + ". " +
						(holder < 0 ? "Free for " + who + "." : "Swaps colors with P" + (holder + 1) + ".");
		}
		case "people":
			return describe(tribes[i]);
		case "who":
			return i
				? about(drivers[i])
				: "A person plays " + who + " on this device.";
		case "world":
			return "Deals different islands. The numbers show where each player starts and the gold dot is the Great Engine.";
		case "rounds": {
			const n = lengths(l)[i];
			return (
				"Each kingdom gets " + n + " turns, then the highest score wins." +
				(n === suggested(l.count) ? " Suggested for " + l.count + " players." : "")
			);
		}
		case "combat":
			return i
				? "High Chance: even a smaller force can win. Review the odds before you commit."
				: "Predictable: each defender stops one attacker. Ties stay with the defender.";
		case "teams":
			return i
				? "P1 and P2 share points against " + (l.count === 3 ? "P3." : "P3 and P4.")
				: "Each kingdom scores for itself. Make and break alliances as you play.";
		default:
			return "Your game saves after each action.";
	}
}
export function setupPanel(l, input, replacing, note = "") {
	const s = l.seats[l.seat],
		who = "P" + (l.seat + 1),
		playing = l.seats.slice(0, l.count);
	const button = (name, i, html, cls = "", style = "") => {
		const focused = l.focus[0] === name && l.focus[1] === i;
		const on = !["world", "start"].includes(name) && groups[name].at(l) === i;
		return (
			'<button data-pick="' + name + ":" + i + '" class="' +
			[cls, on && "on", focused && input.confirm && "focus"].filter(Boolean).join(" ") +
			'" aria-pressed="' + on + '"' + (style && ' style="' + style + '"') + ">" +
			html + "</button>"
		);
	};
	const set = (name, title, items) =>
		'<div class="part"><h3>' + title + '</h3><div class="set ' + name + '" style="--cols:' +
		Math.min(groups[name].cols, items.length) + '">' + items.join("") + "</div></div>";
	const colored = (c) => "--paint:" + paint(c) + ";--on:" + onPaint(c);
	const cards = playing.map((a, i) =>
		button(
			"seats",
			i,
			"<i>" + (i + 1) + "</i><span><b>" + cultures[a.color][0] + (l.teams ? "" : sign(a.cpu)) + "</b><small>" +
				peoples[a.people].name + "</small></span>" +
				(l.teams ? "<u>" + (i < 2 ? "Alliance" : "Brass Fleet") + "</u>" : ""),
			a.cpu ? "card" : "card human",
			colored(a.color),
		),
	);
	const swatches = cultures.map(([title], i) => {
		const holder = playing.findIndex((a) => a.color === i);
		return button(
			"color",
			i,
			"<span>" + title + "</span>" + (holder < 0 ? "" : "<em>" + (holder + 1) + "</em>"),
			"",
			colored(i),
		);
	});
	const teams = teamPreset(l.count);
	return (
		'<div class="setup" style="--accent:' + paint(s.color) + '"><section>' +
		set("count", "Players", Array.from({ length: maxPlayers - 1 }, (_, i) => button("count", i, i + 2))) +
		set("seats", "Kingdoms", cards) +
		set("people", who + " people", tribes.map((id, i) => button("people", i, peoples[id].name))) +
		set("color", who + " color", swatches) +
		set("who", who + " player", drivers.map((d, i) => button("who", i, sign(d) + (d ? captains[d][0] : "Human")))) +
		"</section><section>" +
		'<div class="chart">' + chart(l) + "<small>World " + l.seed + " · " + world(l).nodes.length +
		" islands</small>" + button("world", 0, "New map") + "</div>" +
		set("rounds", "Rounds", lengths(l).map((n, i) => button("rounds", i, n, n === suggested(l.count) ? "tip" : ""))) +
		set("combat", "Combat", ["Predictable", "High Chance"].map((t, i) => button("combat", i, t))) +
		(teams
			? set("teams", "Sides", ["Free-for-all", l.count === 3 ? "2 vs 1" : "2 vs 2"].map((t, i) => button("teams", i, t)))
			: '<div class="part"><h3>Sides</h3><p class="only">Free-for-all. Teams need 3 or 4 players.</p></div>') +
		'</section><div class="foot"><button data-key="back">Back</button><div class="explain"><p>' +
		explain(l) + "</p>" +
		(replacing || note
			? "<small>" + (replacing ? "Starting replaces the current match. " : "") + note + "</small>"
			: "") +
		"</div>" + button("start", 0, "Start match") +
		(input.confirm
			? '<p class="legend">Arrows　Move　　<b>' + input.confirm + "</b>　Choose　　<b>" +
				(input.pad ? "LB RB</b>　Player　　<b>" : "") + (input.map && input.map !== "M" ? input.map + "</b>　Start　　<b>" : "") +
				input.cancel + "</b>　Menu</p>"
			: "") +
		"</div></div>"
	);
}

// The in-game roster changes only who holds the controls. Keep the original
// captain strategy even when a person takes over for several rounds.
export function roster(g) {
	return { row: g.player, computers: g.ore.map((_, i) => cpu(g, i)) };
}
export function rosterKey(r, key) {
	if (key === "up" || key === "down")
		r.row = wrap(r.row + (key === "up" ? -1 : 1), r.computers.length);
	else if (key === "left" || key === "right")
		r.computers[r.row] = !r.computers[r.row];
	else if (key === "back") return "cancel";
	else if (key === "tour") return "apply";
}
export function rosterPanel(g, r, input) {
	const { row, computers } = r;
	const color = identity(g, row);
	const driver = (i) =>
		computers[i]
			? "CPU · " + captains[g.captains?.[i] || "adaptive"][0]
			: "Human";
	const rows = computers
		.map((enabled, i) => {
			const selected = row === i;
			const c = identity(g, i);
			return (
				'<button data-driver="' +
				i +
				'" class="' +
				(selected ? "selected" : "") +
				'"><span><i style="background:' +
				paint(c) +
				'"></i>P' +
				(i + 1) +
				"　" +
				cultures[c][0] +
				(i === g.player ? "　• Now" : "") +
				"</span><b>" +
				(selected ? "◀　" : "") +
				driver(i) +
				(selected ? "　▶" : "") +
				"</b></button>"
			);
		})
		.join("");
	const changes = computers.filter(
		(enabled, i) => enabled !== cpu(g, i),
	).length;
	const hint = computers[row]
		? captains[g.captains?.[row] || "adaptive"][1]
		: "This player takes their turn on this device.";
	return (
		'<div class="lobby roster ' +
		(g.players > 8 ? "large" : "") +
		'" style="--accent:' +
		paint(color) +
		'"><section><small>Round ' +
		g.round +
		"　/　Current match</small><h1>Player controls</h1>" +
		rows +
		'</section><section class="banner"><small>P' +
		(row + 1) +
		"　/　" +
		cultures[color][0] +
		"</small><h1>" +
		driver(row) +
		"</h1><p>" +
		hint +
		"</p><small>" +
		(changes
			? changes + " change" + (changes === 1 ? "" : "s") + " pending"
			: "◀ ▶　Switch Human / CPU") +
		"</small><p>Keep all islands, troops, ore, teams and remaining actions.</p></section></div>" +
		'<div class="lobbyKeys">' +
		(input.confirm ? "▲ ▼ Player　　 ◀ ▶ Switch　　 " : "") +
		'<button data-key="tour">' +
		input.confirm +
		' Apply &amp; resume</button>　<button data-key="back">' +
		input.cancel +
		" Cancel</button></div>"
	);
}
