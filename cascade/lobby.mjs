import { captains } from "./captain.mjs";
import { cultures, paint, identity } from "./cultures.mjs";
import {
	cpu,
	islandCount,
	maxPlayers,
	roundLimit,
	rounds,
	minRounds,
	maxRounds,
} from "./routes.mjs";
const wrap = (i, n) => (i + n) % n;
const suggested = (count) => Math.max(rounds, count * 2);
const styles = Object.keys(captains);
const title = (s) => (s.cpu ? captains[s.style][0] : "Human");
export function lobby(g) {
	const colors = Array.from({ length: g.players }, (_, i) => identity(g, i));
	for (let c = 0; c < maxPlayers; c++) if (!colors.includes(c)) colors.push(c);
	const seats = Array.from({ length: maxPlayers }, (_, i) => ({
		color: colors[i],
		cpu: i < g.players ? cpu(g, i) : false,
		style: g.captains?.[i] || "adaptive",
	}));
	return {
		seats,
		count: g.players,
		roundLimit: roundLimit(g),
		manualLength: roundLimit(g) !== suggested(g.players),
		chance: !!g.chance,
		row: 0,
		edit: null,
		field: 0,
	};
}
export function setupKey(l, key) {
	const step = key === "left" || key === "up" ? -1 : 1,
		vertical = key === "up" || key === "down",
		horizontal = key === "left" || key === "right",
		ok = key === "tour",
		back = key === "back";
	const s = l.edit;
	if (s) {
		if (back || ok) {
			if (ok) {
				const taken = l.seats.find((a) => a.color === s.color);
				if (taken) taken.color = l.seats[l.row - 2].color;
				l.seats[l.row - 2] = s;
			}
			l.edit = null;
		} else if (vertical) l.field = wrap(l.field + step, s.cpu ? 3 : 2);
		else if (horizontal) {
			if (l.field === 0) {
				s.color = wrap(s.color + step, cultures.length);
			} else if (l.field === 1) s.cpu = !s.cpu;
			else
				s.style = styles[wrap(styles.indexOf(s.style) + step, styles.length)];
		}
		return;
	}
	if (back) return "back";
	if (vertical) {
		l.row = wrap(l.row + step, l.count + 4);
		return;
	}
	if (!horizontal && !ok) return;
	if (l.row === 0) {
		if (ok) {
			l.row = 1;
			return;
		}
		l.count = Math.max(2, Math.min(maxPlayers, l.count + step));
		if (!l.manualLength) l.roundLimit = suggested(l.count);
	} else if (l.row === 1) {
		l.manualLength = true;
		if (ok)
			l.roundLimit =
				l.roundLimit === maxRounds
					? minRounds
					: 5 * (Math.floor(l.roundLimit / 5) + 1);
		else
			l.roundLimit = Math.max(
				minRounds,
				Math.min(maxRounds, l.roundLimit + step),
			);
	} else if (l.row === l.count + 2) l.chance = !l.chance;
	else if (l.row === l.count + 3) {
		if (ok) return "start";
	} else {
		l.edit = { ...l.seats[l.row - 2] };
		l.field = 0;
	}
}
export function settings(l) {
	const seats = l.seats.slice(0, l.count);
	return {
		players: l.count,
		roundLimit: l.roundLimit,
		palette: seats.map((s) => s.color),
		captains: seats.map((s) => (s.cpu ? s.style : null)),
		chance: l.chance,
	};
}
export function setupPanel(l, seed, pad) {
	const active =
		l.edit || (l.row <= l.count + 1 && l.seats[l.row - 2]) || l.seats[0];
	const [name, hue] = cultures[active.color];
	const on = (i) => (l.row === i ? "selected" : "");
	const row = (i, left, right, style = "") =>
		'<button class="' +
		on(i) +
		'" data-seat="' +
		i +
		'" ' +
		style +
		"><span>" +
		left +
		"</span><b>" +
		right +
		"</b></button>";
	const lines = l.seats
		.slice(0, l.count)
		.map((s, i) => {
			if (l.edit && l.row === i + 2) s = l.edit;
			return row(
				i + 2,
				'<i style="background:' +
					paint(s.color) +
					'"></i>P' +
					(i + 1) +
					"　" +
					cultures[s.color][0],
				(s.cpu ? "CPU · " : "") + title(s),
			);
		})
		.join("");
	const options = [
		["Color", hue],
		["Controls", active.cpu ? "CPU" : "Human"],
		...(active.cpu ? [["Strategy", title(active)]] : []),
	];
	const shortcuts = pad ? ["A", "B"] : ["OK", "Back"];
	const detail = l.edit
		? options
				.map(
					([label, v], i) =>
						'<button data-field="' +
						i +
						'" class="' +
						(l.field === i ? "selected" : "") +
						'"><span>' +
						label +
						"</span><b>◀　" +
						v +
						"　▶</b></button>",
				)
				.join("")
		: '<div class="swatches">' +
			cultures
				.map(
					(c, i) =>
						'<i style="background:' +
						paint(i) +
						'" class="' +
						(i === active.color ? "lit" : "") +
						'"></i>',
				)
				.join("") +
			"</div>";
	const swap = l.seats
		.slice(0, l.count)
		.findIndex((s, i) => i !== l.row - 2 && s.color === active.color);
	const hint =
		l.edit && l.field === 0 && swap >= 0
			? "Save to swap colors with P" + (swap + 1) + "."
			: l.edit
				? active.cpu
					? captains[active.style][1]
					: "Pass the controller to this player on their turn."
				: l.row === 0
					? "Choose two to ten players. Select a row to edit its color and controls."
					: l.row <= l.count + 1
						? "Choose a color, a human or CPU, and a captain’s strategy."
						: l.row === l.count + 2
							? l.chance
								? "Even a smaller force can win. Review the odds before committing."
								: "Each defender stops one attacker. Ties stay with the defender."
							: "Starting this world replaces the current match.";
	return (
		'<div class="lobby ' +
		(l.count > 6 ? "large" : "") +
		'" style="--accent:' +
		paint(active.color) +
		'"><section><small>Free-for-all　 /　 World ' +
		seed +
		"　/　" +
		islandCount(l.count) +
		" islands" +
		"</small><h1>Gather the kingdoms</h1>" +
		row(0, "Players", "◀　" + l.count + "　▶") +
		row(1, "Rounds", "◀　" + l.roundLimit + "　▶") +
		lines +
		row(
			l.count + 2,
			"Combat",
			"◀　" + (l.chance ? "High Chance" : "Predictable") + "　▶",
		) +
		row(l.count + 3, "Start match", "▶") +
		'</section><section class="banner"><small>' +
		(l.row === 1
			? "Match length</small><h1>" +
				l.roundLimit +
				" rounds</h1><p>Each kingdom gets one turn per round. The highest score after round " +
				l.roundLimit +
				" wins.</p><p>Try " +
				suggested(l.count) +
				" rounds for " +
				islandCount(l.count) +
				" islands.</p><p>◀ ▶ Adjust one round<br>" +
				shortcuts[0] +
				" Jump to the next five"
			: (l.edit ? "Editing P" + (l.row - 1) : "Kingdom colors") +
				'</small><svg viewBox="0 0 130 100" aria-hidden="true"><path d="M24 10H106V62L65 94L24 62Z" fill="var(--accent)"/><path fill="#122738" d="M32 21L52 39L65 16L78 39L98 21L88 53H42ZM44 60H86L65 78Z"/></svg><h1>' +
				name +
				"</h1>" +
				detail +
				"<p>" +
				hint) +
		'</p></section></div><div class="lobbyKeys">▲ ▼ Select　　 ◀ ▶ Change　　 <button data-key="tour">' +
		shortcuts[0] +
		(l.edit ? " Save" : l.row === 1 ? " Next five" : " Select") +
		'</button>　<button data-key="back">' +
		shortcuts[1] +
		(l.edit ? " Cancel" : " Back") +
		"</button></div>"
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
export function rosterPanel(g, r, pad) {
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
		: "Pass the controller to this player on their turn.";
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
		"</small><p>Keep all islands, troops, ore, teams and remaining orders.</p></section></div>" +
		'<div class="lobbyKeys">▲ ▼ Player　　 ◀ ▶ Switch　　 <button data-key="tour">' +
		(pad ? "A" : "OK") +
		' Apply &amp; resume</button>　<button data-key="back">' +
		(pad ? "B" : "Back") +
		" Cancel</button></div>"
	);
}
