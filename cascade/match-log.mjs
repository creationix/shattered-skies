import { people } from "./peoples.mjs";
import { cpu, points, score, teamScore, winners } from "./routes.mjs";

const drivers = (g) => g.ore.map((_, i) => cpu(g, i));
export function newLog(g, version, partial = false) {
	return {
		id: crypto.randomUUID(),
		format: 1,
		version,
		seed: g.seed,
		variant: g.variant,
		players: g.players,
		roundLimit: g.roundLimit,
		preset: g.preset ?? null,
		chance: g.chance,
		computers: drivers(g),
		captains: g.captains,
		palette: g.palette,
		peoples: g.crafts && g.ore.map((_, p) => people(g, p) ?? null),
		rollState: g.rollState,
		weatherState: g.weatherState,
		// Older saves have no record of the moves that led to this position.
		partial,
		turns: [],
	};
}

// Take this snapshot before the engine can advance to the next seat.
export function turn(g) {
	return {
		round: g.round,
		player: g.player,
		cpu: cpu(g),
		orders: g.orders,
		ore: g.ore[g.player],
	};
}

export function record(log, before, action) {
	if (!log || log.finish) return;
	let row = log.turns.at(-1);
	if (!row || row.player !== before.player || row.round !== before.round) {
		row = { ...before, actions: [] };
		log.turns.push(row);
	}
	row.actions.push(action);
}

export function orderEvent(from, order, result, defender) {
	const { type, to, edge, recipient, aid, plan, joined, craft, reward, unit } = order;
	const { cost, count, friendly, wins, after, defense, chance } = result;
	return {
		type,
		from,
		to,
		edge,
		recipient,
		aid,
		plan: plan && { ...plan },
		craft,
		reward,
		unit,
		joined: joined?.length ? joined.map((j) => ({ ...j })) : undefined,
		cost,
		count,
		friendly,
		defender,
		defense,
		chance,
		wins,
		after,
	};
}

export function finishLog(log, g) {
	log.finish = {
		round: g.round,
		preset: g.preset ?? null,
		scores: g.ore.map((_, i) => score(g, i)),
		teamScores: g.ore.map((_, i) => teamScore(g, i)),
		held: g.ore.map((_, i) => points(g, i)),
		winners: winners(g),
	};
}

// Finished games stay on this device, newest first, for feedback and training.
export const archiveKey = "skies-games-v1",
	archiveSize = 20;
export function kept() {
	try {
		return JSON.parse(localStorage.getItem(archiveKey)) || [];
	} catch {
		return [];
	}
}
export function keep(log) {
	const games = [
		{ ...log, kept: Date.now() },
		...kept().filter((game) => game.id !== log.id),
	];
	// Drop the oldest games until the archive fits in storage.
	while (games.length) {
		try {
			localStorage.setItem(archiveKey, JSON.stringify(games.slice(0, archiveSize)));
			return;
		} catch {
			games.pop();
		}
	}
}
// One durable entry per finished game, independent of the active match save.
// A vote can replace the queued packet while its first request is in flight.
const prefix = "skies-pending-v1-";
// may() asks the player's choice just before anything is kept or sent.
export function reports(may) {
	const pending = new Map();
	let sending = false,
		retry,
		delay = 5000;
	try {
		for (const key of Object.keys(localStorage)) {
			if (key.startsWith(prefix)) pending.set(key, localStorage.getItem(key));
		}
	} catch {}
	async function flush() {
		if (sending || !may() || !navigator.onLine || !pending.size) return;
		sending = true;
		clearTimeout(retry);
		for (const [key, body] of [...pending]) {
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 15000);
			try {
				const response = await fetch("/_revision/sql/submit-match", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body,
					signal: controller.signal,
					keepalive: body.length < 60000,
				});
				const reply = await response.json();
				if (!response.ok || !reply.rows?.[0]?.ok) continue;
				if (pending.get(key) !== body) continue;
				pending.delete(key);
				if (localStorage.getItem(key) === body) localStorage.removeItem(key);
				delay = 5000;
			} catch {
				// Leave it queued across a lost connection, timeout or page close.
			} finally {
				clearTimeout(timeout);
			}
		}
		sending = false;
		if (pending.size) {
			retry = setTimeout(flush, delay);
			delay = Math.min(delay * 2, 300000);
		}
	}
	window.addEventListener("online", flush);
	window.addEventListener("pageshow", flush);
	flush();
	return (game) => {
		if (!may()) return;
		const body = JSON.stringify({ game, rating: null });
		const key = prefix + game.id;
		pending.set(key, body);
		try {
			localStorage.setItem(key, body);
		} catch {}
		void flush();
	};
}
