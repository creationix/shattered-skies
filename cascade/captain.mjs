import { instantiate } from "./encantis/module.js";
import tacticsBinary from "./encantis/tactics.wasm.js";
import { kingdom } from "./cultures.mjs";
import { people } from "./peoples.mjs";
import { crafts, locked, price, recruits, unready } from "./crafts.mjs";
import { breach, corps, draft, lift, enough, holding, power, squad, stand, strike } from "./corps.mjs";
import { has, level, rising, steps } from "./levels.mjs";
import {
	owned,
	travelKind,
	skyways,
	buildCost,
	freeMarch,
	donation,
	giftCost,
	protectedKeep,
	team,
	teamPoints,
	outlook,
	overWalls,
	troopIncome,
	choices,
	preview,
	value,
	allied,
	neutral,
	roundLimit,
} from "./routes.mjs";
import {
	fit,
	holdsClock,
	total,
	plans,
	armorBonus,
	armoryDefense,
	watchtowerDefense,
	strength as defense,
} from "./plots.mjs";

const tactics = instantiate(tacticsBinary);

// Reuse the first valid plan until an island changes. Surveyed plots are
// immutable during play and the only change to a town is appending a building.
const sites = new WeakMap();
function site(n, kind) {
	const key = n.built?.length ? n : n.lots;
	let row = sites.get(key);
	if (!row || row.reserved !== n.reserved || row.count !== n.built?.length) {
		row = { reserved: n.reserved, count: n.built?.length, plans: {} };
		sites.set(key, row);
	}
	if (!(kind in row.plans)) row.plans[kind] = fit(n, kind);
	const plan = row.plans[kind];
	return plan && { ...plan };
}

// Rank only legal, visible orders. Re-evaluate after every action, including
// captures, so the second order can use a new bridgehead or reinforcements.
export const captains = {
	adaptive: [
		"Adaptive",
		"Expands early, protects a lead and takes risks when behind.",
	],
	raider: [
		"Raider",
		"Pushes across bridges and goes after valuable enemy islands.",
	],
	builder: ["Builder", "Invests in farms and ore rigs, then races for points."],
	warden: ["Warden", "Protects border towns and reinforces islands in danger."],
	opportunist: [
		"Opportunist",
		"Waits for rivals to overextend, then takes exposed land.",
	],
	patient: [
		"Patient",
		"Builds in peace for up to five rounds, then attacks weakened rivals.",
	],
	classic: [
		"Classic",
		"The original captain. Favors quick captures and saving ore.",
	],
};
export function decide(g, style = g.captains?.[g.player] || "adaptive") {
	game = g;
	const player = g.player,
		ore = g.ore[player],
		remaining = roundLimit(g) - g.round;
	const holdings = owned(g);
	// Spend a surplus just before the last order. Keep enough for a useful follow-up.
	const canInvest =
		style !== "classic" && remaining >= 4 && !holdsClock(holdings);
	const saving =
		canInvest &&
		ore >= plans.Clock.cost - 3 &&
		!locked(g, "Clock") &&
		holdings.some((n) => n.lots && site(n, "Clock"));
	const cost = !locked(g, "donate") && giftCost(g);
	if (
		!saving &&
		g.orders === 1 &&
		cost &&
		ore >= cost + (remaining === 0 ? 1 : cost < 4 ? 2 : 3)
	) {
		const order = donation(g);
		if (order)
			return {
				id: holdings[0].id,
				order,
				stance: "Buy an extra action",
				score: 0,
			};
	}
	const friend = (n) => allied(g, n.owner, player);
	const rival = (n) => !friend(n) && n.owner !== neutral;
	const exits = g.nodes.map(() => []),
		threat = g.nodes.map(() => 0);
	function link(from, to, most = Infinity) {
		const x = g.nodes[from];
		exits[from].push(g.nodes[to]);
		if (rival(x)) threat[to] = Math.max(threat[to], Math.min(most, x.units - 1));
	}
	for (const e of g.edges) {
		for (const [x, y] of [[e.a, e.b], [e.b, e.a]])
			if (travelKind(e, x, g.nodes[x]) !== "blocked") link(x, y);
	}
	// Airships and Roads go where no crossing does.
	for (const x of g.nodes)
		if (x.airships || x.crafts?.includes("roads"))
			for (const r of skyways(g, x.id)) link(x.id, r.to, r.kind === "flight" ? lift(x) : Infinity);
	if (style !== "classic")
		return strategy(g, style, {
			player,
			ore,
			remaining,
			holdings,
			friend,
			rival,
			defense,
			exits,
			threat,
		});
	let best = { id: holdings[0].id, order: { type: "end" }, score: 0 };
	for (const a of holdings) {
		const exposed = threat[a.id];
		const danger = exposed > defense(a);
		const frontier = exits[a.id].filter((n) => !friend(n));
		const consider = (order, score, count) => {
			if (score <= best.score || preview(g, a.id, order, count).error) return;
			best = { id: a.id, order, score, count };
		};
		for (const o of choices(g, a.id, false)) {
			const b = g.nodes[o.to];
			if (
				o.type === "repair" &&
				!friend(b) &&
				g.orders > 1 &&
				a.units > defense(b) + 1 &&
				!protectedKeep(g, b)
			)
				consider(o, 8 + value(b));
			else if (o.type === "move" && !friend(b)) {
				const need = defense(b) + 1;
				if (a.units <= need) continue;
				const reserve = Math.max(1, exposed - armorBonus(a));
				const count = Math.max(need, a.units - reserve);
				const risk = a.units - count < reserve ? value(a) * 2 : 0;
				const pressure = rival(b)
					? Math.min(
							6,
							Math.max(0, teamPoints(g, b.owner) - teamPoints(g, player)) *
								0.65,
						)
					: 0;
				const reward = (rival(b) ? 2 : 1) * value(b);
				const income =
					remaining > 2 && ["Mine", "Farm", "Keep"].includes(b.kind) ? 2 : 0;
				const follow = exits[b.id].some(
					(n) => !friend(n) && count - defense(b) > defense(n) + 1,
				);
				consider(
					o,
					10 +
						reward * 3 +
						pressure +
						income +
						(follow ? 2 : 0) -
						risk -
						need * 0.23,
					count,
				);
			} else if (o.type === "move" && friend(b)) {
				const spare = a.units - Math.max(1, exposed);
				if (spare < 1) continue;
				const save =
					threat[b.id] > defense(b) && defense(b) + spare >= threat[b.id];
				const opens = exits[b.id].some(
					(n) =>
						!friend(n) &&
						b.units <= defense(n) + 1 &&
						b.units + spare > defense(n) + 1,
				);
				if (save || (opens && b.owner === player))
					consider(o, save ? 8 + value(b) : 7, spare);
			} else if (o.type === "recruit") {
				const opens = frontier.some(
					(n) => a.units <= defense(n) + 1 && a.units + 3 > defense(n) + 1,
				);
				consider(
					o,
					danger ? 10 + value(a) : opens ? 9 : frontier.length ? 4 : 1,
				);
			}
		}
		if (!a.lots?.length) continue;
		const build = (kind, score) => {
			if (ore < buildCost(g, kind) || score <= best.score || locked(g, kind)) return;
			const plan = site(a, kind);
			if (plan)
				consider({ type: "build", plan, reward: pick(a, remaining, danger, exposed > 0) }, score);
		};
		if (remaining >= 4 && frontier.length && !total(a, "Farm"))
			build("Farm", 6.8);
		if (remaining >= 5 && !exposed && !total(a, "Factory")) build("Factory", 6);
		if (
			exposed &&
			remaining &&
			exposed >= defense(a) - 2 &&
			!total(a, "Armory")
		)
			build("Armory", 8);
		if (danger && exposed <= defense(a) + watchtowerDefense)
			build("Watchtower", 7.9);
		const safe = danger ? -4 : 0;
		build("Keep", (remaining <= 1 ? 12 : remaining <= 3 ? 7 : 3) + safe);
		build("Depot", (remaining <= 1 ? 8 : remaining <= 3 ? 5 : 1.5) + safe);
	}
	return best;
}

// Lasting rewards pay while there are turns left to collect them. Troops go
// to the front.
function pick(n, remaining, danger, front) {
	const next = rising(n);
	if (!next) return;
	if (next === 2) return danger || front || remaining < 4 ? "militia" : "market";
	return danger && remaining ? "citadel" : "gardens";
}
function raise(n, reward, remaining) {
	if (reward === "market") return Math.min(6, remaining) * 1.6;
	if (reward === "militia") return remaining ? 6.4 : 0;
	if (reward === "gardens") return Math.min(5, remaining + 1) * 3.6;
	if (reward === "citadel") return 7;
	// One building short of the next level, with time left to add it.
	const short = steps.includes((n.built?.length ?? 0) + 2);
	return short && remaining >= 3 ? 3 : 0;
}

// What each craft should return over the rest of the game, in ore. Three
// troops cost two ore, and a Keep sets the price of points.
const troop = 2 / 3,
	point = 0.5;
// Places Airships here could strike that troops on foot can't reach.
function flights(n, fly = n.airships) {
	return skyways(game, n.id, undefined, fly).filter((r) => {
		const b = game.nodes[r.to];
		return r.kind === "flight" && b.owner !== n.owner && value(b) > 0;
	}).length;
}
let game;
// Each captain leans toward one branch.
const tastes = { raider: "Rim", opportunist: "Rim", builder: "Valley", patient: "Valley", warden: "Hold" };
function study(g, style, { remaining, holdings, exits, friend, defense, threatened, calm }) {
	if (!g.crafts || g.learned) return;
	const count = (kind, built) =>
		holdings.reduce((sum, n) => sum + Number(n.kind === kind) + total(n, built), 0);
	const mines = holdings.filter((n) => ["Mine", "Keep"].includes(n.kind)).length;
	// Islands that only a climb would reach.
	const climbs = g.edges.filter(
		(e) =>
			e.kind !== "bridge" &&
			g.nodes[e.b].owner === g.player &&
			!friend(g.nodes[e.a]) &&
			!exits[e.b].includes(g.nodes[e.a]),
	);
	const rivers = g.edges.filter(
		(e) =>
			e.kind !== "bridge" &&
			friend(g.nodes[e.a]) !== friend(g.nodes[e.b]),
	);
	const worth = {
		prospecting: mines * remaining,
		// Both also train troops that fight as two.
		windriding:
			Math.min(remaining, 5) * troop * 1.2 +
			(climbs.reduce(
				(sum, e) =>
					sum + (g.nodes[e.b].units > g.nodes[e.a].units ? value(g.nodes[e.a]) : 0.5) * 2,
				0,
			) +
				rivers.reduce(
					(sum, e) =>
						sum + troop * armorBonus(g.nodes[friend(g.nodes[e.a]) ? e.b : e.a]),
					0,
				)) *
			Math.min(1, remaining / 3),
		harvest: count("Farm", "Farm") * remaining * troop,
		muster: Math.min(remaining, 6) * 2 * troop * 0.8,
		ramparts:
			(threatened * 2 * troop + (threatened ? 2 : 0)) * Math.min(1, remaining / 3),
		coronation:
			holdings.filter((n) => n.kind === "Keep").length * 2 * (remaining + 1) * point,
		blasting:
			Math.min(
				12,
				g.nodes
					.filter((n) => !friend(n) && n.owner !== neutral && exits[n.id].some(friend))
					.reduce((sum, n) => sum + Math.min(6, armorBonus(n)), 0),
			) *
			troop *
			Math.min(1, remaining / 3),
		// Only a rich kingdom can keep paying for Champions.
		chivalry: Math.min(remaining, 5) * troop * (g.ore[g.player] >= 10 ? 4 : 2),
		monuments:
			holdings.reduce((sum, n) => sum + level(n) - 0.8, 0) * (remaining + 1) * point,
		// Somewhere new to strike, or a long way round to bring help.
		skyships:
			Math.min(6, holdings.reduce((sum, n) => sum + flights(n, 1), 0)) *
			troop * 3 * Math.min(1, remaining / 3),
		roads: Math.max(0, holdings.length - 3) * troop * Math.min(remaining, 5) * 0.6,
		anchors:
			(threatened * 2 * troop + (g.nodes.some((n) => n.airships && !friend(n)) ? 4 : 0)) *
			Math.min(1, remaining / 3),
	};
	// A craft also opens the one behind it.
	for (const [id, { needs }] of Object.entries(crafts).reverse())
		if (needs) worth[needs] += 0.25 * worth[id];
	// An adaptive captain has no favorite. Each seat and world differ a little.
	const taste =
		tastes[style] ?? ["Rim", "Valley", "Hold"][(g.seed + g.player * 7) % 3];
	let best,
		most = 1.2;
	for (const id of Object.keys(crafts)) {
		if (unready(g, id)) continue;
		if (!calm && g.ore[g.player] - price(g, id) < 2) continue;
		const lean = crafts[id].branch === taste ? 1.5 : 1;
		const ratio = (lean * worth[id]) / price(g, id);
		if (ratio > most) [best, most] = [id, ratio];
	}
	return best;
}

// Reassess relative scores after every order. In free play two captains can
// converge on a front without a permanent pact or knowledge of future moves.
function strategy(
	g,
	style,
	{ player, ore, remaining, holdings, friend, rival, defense, exits, threat },
) {
	const mine = team(g, player);
	const hasClock = holdsClock(holdings);
	const scores = g.ore.map(() => 0);
	for (const n of g.nodes)
		if (n.owner !== neutral) scores[team(g, n.owner)] += value(n);
	// Rank sides by banked totals too, so an early lead can't hide.
	if (g.banked)
		scores.forEach((_, i) => {
			if (scores[i] && team(g, i) === i) scores[i] = outlook(g, i);
		});
	const order = scores
		.map((_, i) => i)
		.filter((i) => scores[i] > 0)
		.sort((a, b) => scores[b] - scores[a]);
	const lead = order[0],
		gap = scores[lead] - scores[order[1]];
	const prior = g.standings || scores;
	const rank = order.slice().sort((a, b) => prior[b] - prior[a]);
	const threatLeader = rank[0],
		priorGap = prior[threatLeader] - prior[rank[1]];
	const deficit = scores[lead] - scores[mine];
	const ahead = mine === lead && gap >= 2,
		behind = deficit >= 3;
	const unite =
		style !== "independent" &&
		order.length >= 3 &&
		mine !== threatLeader &&
		priorGap > 0 &&
		scores[threatLeader] >= scores[lead] - 1 &&
		(remaining <= 2 ||
			(remaining <= 4 && priorGap >= 3) ||
			(g.round >= 4 && priorGap >= 6));
	const target = (n) => unite && team(g, n.owner) === threatLeader;
	const opportunist = style === "opportunist";
	const wait =
		(style === "patient" || opportunist) &&
		g.round <= Math.min(5, Math.floor(roundLimit(g) / 2));
	const waitForOpening = (n) =>
		wait &&
		rival(n) &&
		!(
			opportunist &&
			(target(n) ||
				(defense(n) <= 2 && (value(n) > 1 || n.units === 1)) ||
				exits[n.id].some((own) => friend(own) && n.units > defense(own) + 1))
		);
	const early = g.round <= 4 && remaining > 2,
		late = remaining <= 2;
	// With only one rival side there is no third party to punish an
	// exposed front. Switch out of investment mode when the border closes.
	const contested =
		g.variant &&
		g.variant !== "v1" &&
		order.length === 2 &&
		(g.players === 2 || g.preset === "alliance") &&
		holdings.some((n) => exits[n.id].some(rival)) &&
		(g.variant === "v2" ||
			deficit >= 2 ||
			holdings.some((n) => threat[n.id] > defense(n)));
	const rush =
			(contested && !ahead && !wait) ||
			style === "raider" ||
			((style === "patient" || opportunist) && !wait),
		grow = (style === "builder" && !contested) || wait,
		guard = style === "warden" && (!contested || ahead);
	const bold = rush || (behind && !guard && g.round > 2);
	const cautious = guard || ((ahead || holdings.length === 1) && !rush);
	const stance = wait
		? "Bide time"
		: unite
			? "Stop " + kingdom(g, threatLeader)
			: late
				? ahead
					? "Hold the lead"
					: "Race for points"
				: behind
					? "Catch up"
					: ahead
						? "Hold the lead"
						: early
							? grow
								? "Invest"
								: "Expand"
							: "Contest borders";
	let best = { id: holdings[0].id, order: { type: "end" }, score: 0, stance };
	// Give the planner only public information. A rival who already took their
	// final turn cannot retaliate. Keep the personality's truce on both steps.
	tactics.begin(
		g.nodes.length,
		remaining,
		g.orders,
		+!!g.chance,
		+!!bold,
		+!!cautious,
		+!ahead,
	);
	const finalOrder =
		remaining === 0 &&
		g.orders === 1 &&
		!g.nodes.some((n) => n.owner !== neutral && n.owner > player);
	if (!remaining) {
		tactics.standings(scores.length, mine);
		scores.forEach((points, side) => tactics.score_for(side, points));
	}
	const buildFinish = (points) =>
		remaining ? 0 : tactics.finish(neutral, points, 1, 0, +finalOrder);
	const islands = new Map();
	for (const n of g.nodes) {
		const enemy = rival(n);
		// Ore buys three troops for two, so a Mine outproduces a Farm.
		const production =
			(n.kind === "Mine" ? 3 : n.kind === "Farm" || n.kind === "Keep" ? 2 : 0) +
			(has(n, "market") ? 2 : 0);
		const clock =
			total(n, "Clock") && remaining ? Math.min(17, remaining * 3) : 0;
		// Ruins pay once, so they matter most while there is time to use them.
		const find = n.ruin && remaining > 1 ? 4 : 0;
		const pressure = (target(n) ? 10 : unite && enemy ? -6 : 0) + clock + find;
		// The planner knows one number for both roles, so armor makes up the
		// difference between how a garrison strikes and how it stands.
		const tell = (units, armor = armorBonus(n)) => tactics.island(
			n.id,
			units,
			armor + stand(n) - strike(n),
			value(n),
			+enemy,
			+(!friend(n) && !protectedKeep(g, n) && !waitForOpening(n)),
			+(enemy && (remaining > 0 || n.owner > player)),
			production,
			pressure,
			+!!rush,
		);
		tell(strike(n));
		islands.set(n.id, tell);
	}
	for (const a of g.nodes)
		for (const b of exits[a.id]) tactics.link(a.id, b.id);
	// A rival can recruit twice before it attacks with its last action, and then
	// march from every island that touches the target at once.
	const reachable = (a) => {
		const forces = new Map();
		for (const x of g.nodes)
			if (rival(x) && exits[x.id].includes(a))
				forces.set(
					x.owner,
					(forces.get(x.owner) ??
						recruits(x) * Math.min(2, Math.floor(g.ore[x.owner] / 2))) +
						strike(x) - 1 + troopIncome(x) +
						// Walls are no help against windriders, and less against sappers.
						(overWalls(g, x.id, a.id) ? armorBonus(a) : Math.min(armorBonus(a), breach(x))),
				);
		return Math.max(0, ...forces.values());
	};
	const reserves = new Map();
	const exposure = (a) =>
		// After a kingdom's last bank nothing it loses counts, so its final turn
		// keeps no reserve.
		!remaining && g.banked ? 0 : Math.max(tactics.danger(a.id), reachable(a));
	for (const a of holdings)
		reserves.set(a.id, Math.max(1, exposure(a) - armorBonus(a)));
	// How many can leave an island and still let it stand.
	const spares = (n) => n.units - Math.min(n.units, Math.max(1, holding(n, reserves.get(n.id))));
	const holds = (n, count) => n.units - count >= holding(n, reserves.get(n.id));
	const craft = study(g, style, {
		remaining,
		holdings,
		exits,
		friend,
		defense,
		threatened: holdings.filter((a) => exposure(a) > 0).length,
		calm: holdings.every((a) => exposure(a) <= defense(a)),
	});
	if (craft)
		return {
			id: holdings[0].id,
			order: { type: "learn", craft },
			score: 0,
			stance: "Learn " + crafts[craft].name,
		};
	// Land banks its points every turn, so losing it costs more early on.
	const worth = (n) => value(n) * (1 + remaining / 3);
	const flock = people(g, player) === "shepherds" ? 4 : 0;
	for (const a of holdings) {
		const exposed = exposure(a);
		const danger = exposed > defense(a);
		const reserve = reserves.get(a.id);
		const frontier = exits[a.id].filter((n) => !friend(n));
		const near = frontier.some(rival);
		const dangerCost = danger ? worth(a) * (cautious ? 4 : 2) : 0;
		const consider = (order, score, count, why = stance) => {
			if (score <= best.score || preview(g, a.id, order, count).error) return;
			best = {
				id: a.id,
				order,
				score,
				count,
				stance:
					wait &&
					order.type === "move" &&
					rival(g.nodes[order.to]) &&
					!order.aid
						? "Seize opening"
						: why,
			};
		};
		for (const o of choices(g, a.id, false)) {
			const b = g.nodes[o.to];
			if (o.type === "repair") {
				if (
					g.orders >= 2 &&
					!friend(b) &&
					!protectedKeep(g, b) &&
					!waitForOpening(b) &&
					a.units > defense(b) + 1
				)
					consider(
						o,
						6 + tactics.prize(b.id) * 0.85,
						undefined,
						"Open a front",
					);
			} else if (o.type === "cut") {
				if (
					rival(b) &&
					!protectedKeep(g, a) &&
					strike(b) - 1 > defense(a) &&
					strike(b) - 1 === exposed &&
					(remaining || b.owner > player)
				)
					consider(
						o,
						5 + value(a) * (guard ? 4 : 2) + (exposed > defense(a) + 3 ? 4 : 0),
						undefined,
						"Close the border",
					);
			} else if (o.type === "move" && !friend(b)) {
				// A temporary ally can keep a valuable island out of the leader's hands.
				// Only send enough to hold, without exposing our own source or gifting
				// the lead to a near-equal opponent.
				if (
					unite &&
					rival(b) &&
					!target(b) &&
					remaining > 0 &&
					scores[b.owner] + 2 < scores[threatLeader]
				) {
					const incoming = Math.max(
						0,
						...g.nodes
							.filter((x) => target(x) && exits[x.id].includes(b))
							.map((x) => x.units - 1),
					);
					const help = incoming - defense(b);
					if (help > 0 && help <= spares(a) && value(b) >= 2)
						consider(
							{ ...o, aid: true },
							11 + value(b) * 3,
							help,
							"Aid vs " + kingdom(g, threatLeader),
						);
				}
				// Pool what the other islands around the target can spare. Plan as
				// if this island held the whole force, then share out the march.
				const helpers = holdings
					.filter((n) => n !== a && exits[n.id].includes(b))
					.map((n) => ({ from: n.id, count: spares(n) }))
					.filter((h) => h.count > 0);
				const pool = helpers.reduce((sum, h) => sum + power(g.nodes[h.from], h.count), 0);
				// Walls that stand against these islands, once their sappers are done.
				const armor = (group) =>
					group.some((n) => overWalls(g, n.id, b.id))
						? 0
						: Math.max(0, armorBonus(b) - group.reduce((sum, n) => sum + breach(n), 0));
				const open = armor([a, ...helpers.map((h) => g.nodes[h.from])]);
				const walls = stand(b) + open;
				if (open < armorBonus(b)) islands.get(b.id)(strike(b), open);
				if (pool) {
					islands.get(a.id)(strike(a) + pool);
					let score = tactics.attack(a.id, b.id);
					const force = tactics.troops();
					islands.get(a.id)(strike(a));
					let rest = force - 1;
					const joined = helpers
						.map((h) => {
							const n = g.nodes[h.from],
								count = Math.min(h.count, enough(n, Math.max(0, rest)));
							rest -= power(n, count);
							return { from: h.from, count };
						})
						.filter((h) => h.count > 0);
					const count = Math.min(a.units - 1, enough(a, Math.max(1, rest + 1)));
					if (!holds(a, count) && exposed > armorBonus(a))
						score -= 6 * worth(a);
					if (!remaining && force)
						score += tactics.finish(
							team(g, b.owner),
							value(b),
							force,
							walls,
							+finalOrder,
						);
					if (score > 0 && joined.length)
						consider({ ...o, joined }, score, count, "Join forces");
				}
				const alone = armor([a]);
				// Airships carry only so many.
				const flying = o.kind === "flight";
				if (open < armorBonus(b)) islands.get(b.id)(strike(b), alone);
				let score = tactics.attack(a.id, b.id);
				const force = tactics.troops(),
					count = Math.min(a.units - 1, enough(a, force), flying ? lift(a) : Infinity);
				if (flying && !g.chance && !preview(g, a.id, o, count).wins) score = 0;
				if (alone < armorBonus(b)) islands.get(b.id)(strike(b));
				// Don't march out and leave the island for a rival's muster.
				if (count && !holds(a, count) && exposed > armorBonus(a))
					score -= 6 * worth(a);
				if (!remaining && count)
					score += tactics.finish(
						team(g, b.owner),
						value(b),
						force,
						stand(b) + alone,
						+finalOrder,
					);
				if (score > 0)
					consider(
						o,
						score,
						count,
						tactics.has_followup() ? "Chain captures" : stance,
					);
				// Falcons wear down a rival and lose nobody.
				if (a.falcons && !a.sappers && rival(b) && !g.chance && !waitForOpening(b)) {
					const hurt = Math.min(stand(b) - 1, strike(squad(a, a.falcons)) - alone);
					if (hurt >= 2 && remaining) consider(o, 3 + hurt, a.falcons, "Wear them down");
				}
			} else if (o.type === "move") {
				const spare = spares(a);
				if (spare < 1) continue;
				const bonus = freeMarch(g, o) && g.orders === 1 ? 20 : 0;
				const save =
					tactics.danger(b.id) > defense(b) &&
					defense(b) + spare >= tactics.danger(b.id);
				if (save)
					consider(
						o,
						9 + worth(b) * (cautious ? 4 : 2) + bonus,
						spare,
						"Reinforce",
					);
				if (b.owner === player) {
					const opens = tactics.opening(b.id, strike(b) + power(a, spare));
					if (opens) consider(o, (g.orders > 1 ? 6 : 3) + opens * 0.74 + bonus, spare);
					else if (
						remaining > 0 &&
						!frontier.length &&
						exits[b.id].some((n) => !friend(n))
					)
						consider(o, 4 + bonus, spare);
				}
			} else if (o.type === "recruit" && ore >= draft(a, o.unit).cost) {
				const { count, cost, attack = 1, defense: tough = 1, free } = draft(a, o.unit);
				if (free && g.hired) continue;
				// What else a kind brings over the rest of the match.
				const perk =
					// Free of actions, so it can wait until the last one.
					(free && g.orders === 1 && ore > cost ? 15 : 0) +
					(o.unit === "rangers" ? (a.rangers ? 0 : Math.min(remaining, 6) * 0.7) : 0) +
					(o.unit === "boarders" ? 1.2 : 0) +
					(o.unit === "airships" ? Math.min(6, (a.airships ? 1 : 2.5) * flights(a, 1)) : 0) +
					(o.unit === "falcons" && near ? 1.2 : 0) +
					(o.unit === "sappers"
						? Math.min(5, Math.max(-3, ...frontier.map((n) => armorBonus(n) - breach(a) - 2)))
						: 0);
				// Weigh what each kind adds in its own role against plain troops.
				const extra = (gain) => 0.6 * (gain - recruits(a)) - 0.5 * (cost - 2);
				const hit = extra(attack * count) + perk,
					hold = extra(tough * count) + perk;
				const opens = tactics.opening(a.id, strike(a) + attack * count);
				if (g.orders >= 2 && opens)
					consider(o, 6 + opens * 0.82 + (rush ? 2 : 0) + hit);
				if (danger) {
					const saves = exposed <= defense(a) + tough * count;
					consider(
						o,
						7 + worth(a) * (cautious ? 4 : 2) + hold + (o.unit && saves ? 2 : 0),
						undefined,
						"Reinforce",
					);
				}
				if (remaining && frontier.length)
					consider(
						o,
						(opens ? 7 + opens * 0.28 : near ? 5 : 3) +
							(rush ? 2 : 0) +
							(near || opens ? Math.max(hit, hold) : Math.min(hit, 0)),
					);
			}
		}
		if (!a.lots?.length) continue;
		// A building that brings a new level is worth its reward as well.
		const reward = pick(a, remaining, danger, near),
			boon = style === "flat" ? 0 : raise(a, reward, remaining) - dangerCost;
		function build(kind, score) {
			if (boon > 0) score += boon;
			if (ore < buildCost(g, kind) || score <= best.score || locked(g, kind)) return;
			const plan = site(a, kind);
			if (plan)
				consider(
					{ type: "build", plan, reward },
					score,
					undefined,
					reward ? "Build up" : stance,
				);
		}
		if (!hasClock && remaining >= 4 && !danger)
			build(
				"Clock",
				Math.min(27, 9 + remaining * 2) + (grow ? 4 : 0) - (near ? 4 : 0),
			);
		if (remaining >= 4 && !danger) {
			if (frontier.length && !total(a, "Farm"))
				build("Farm", (near ? 10 : 8) + (grow ? 4 : 0) - (rush ? 3 : 0) + flock);
			if (remaining >= 5 && ore <= 5 && !total(a, "Factory"))
				build("Factory", (early ? 10 : 5) + (grow ? 6 : 0) - (near ? 2 : 0));
		}
		if (
			remaining > 0 &&
			near &&
			exposed >= defense(a) - 2 &&
			exposed <= defense(a) + armoryDefense &&
			!total(a, "Armory")
		)
			build("Armory", 8 + value(a) + (guard ? 6 : 0));
		if (danger && exposed <= defense(a) + watchtowerDefense)
			build("Watchtower", 7 + value(a) + (guard ? 6 : 0));
		const safe = (exposed ? 1 : 0) + dangerCost;
		build(
			"Keep",
			(remaining === 0 ? 13 : late ? 10 : grow ? 7 : 4) - safe + buildFinish(2),
		);
		build(
			"Depot",
			(remaining === 0 ? 9 : late ? 6 : grow ? 4 : 1.5) - safe + buildFinish(1),
		);
	}
	return best;
}
