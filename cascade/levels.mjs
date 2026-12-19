// Islands grow as you build on them. Each new level offers a choice of two
// rewards, and they stay with the island if someone else takes it.
export const rewards = {
	market: { name: "Market", level: 2, benefit: "+1 ore per turn" },
	militia: { name: "Militia", level: 2, benefit: "+4 troops now" },
	gardens: { name: "Gardens", level: 3, benefit: "+3 points" },
	citadel: { name: "Citadel", level: 3, benefit: "+5 defense" },
};
// Buildings it takes to reach level 2, then level 3.
export const steps = [2, 4];
export const has = (n, reward) => !!n.rewards?.includes(reward);
export const level = (n) => 1 + (n.rewards?.length ?? 0);
// The level the next building brings, or nothing. Islands built up before
// levels existed gain one for each building they add.
export const rising = (n) =>
	(n.built?.length ?? 0) + 1 >= steps[level(n) - 1] ? level(n) + 1 : 0;
export const offers = (n) =>
	Object.keys(rewards).filter((id) => rewards[id].level === rising(n));
// Buildings still to add before the next level.
export const toGo = (n) =>
	level(n) > steps.length
		? 0
		: Math.max(1, steps[level(n) - 1] - (n.built?.length ?? 0));
