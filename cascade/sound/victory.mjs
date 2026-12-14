// Above the Isles. Tune: Holst's Thaxted (Jupiter), in D major.
// Each pair is a MIDI pitch and duration in quarter notes. A four-bar
// prelude and the closing bell recall the Grand Clock's open fifth.
import { play, finish } from "./render.mjs";
const rise = [71, 1.5, 74, 0.5, 73, 0.75, 69, 0.25];
const answer = [74, 0.5, 76, 0.5, 74, 1, 73, 1];
const crest = [74, 0.5, 76, 0.5, 78, 2];
const fall = [71, 0.5, 73, 0.5, 71, 1, 69, 1];
const pickup = [66, 2.5, 69, 0.5];
const tune = [
	rise,
	answer,
	fall,
	pickup,
	rise,
	crest,
	[78, 0.5, 76, 0.5, 74, 1, 76, 1],
	[74, 2, 69, 0.5, 66, 0.5],
	[64, 2, 62, 0.5, 66, 0.5],
	[64, 1, 69, 1, 69, 0.5, 66, 0.5],
	[64, 2, 66, 0.5, 69, 0.5],
	[71, 2.5, 73, 0.5],
	[74, 0.75, 74, 0.25, 73, 1, 71, 1],
	[69, 1, 74, 1, 66, 1],
	[64, 0.5, 62, 0.5, 64, 1, 66, 1],
	[69, 2, 66, 0.5, 69, 0.5],
	rise,
	answer,
	fall,
	pickup,
	rise,
	crest,
	[78, 0.5, 76, 0.5, 74, 1, 76, 1],
	[74, 5],
];
// Bass, two inner voices, upper strings. Pass through B minor, then
// suspend the dominant over an A pedal before the final return.
const voices = {
	D: [38, 50, 57, 66],
	G: [43, 50, 59, 67],
	A: [45, 52, 61, 69],
	B: [35, 54, 59, 66],
	F: [42, 50, 57, 66],
	E: [40, 52, 55, 62],
	S: [45, 52, 57, 62],
	C: [37, 52, 57, 64],
	H: [38, 50, 59, 67],
	L: [33, 52, 57, 64],
	J: [38, 54, 57, 69],
};
const chart = "D H B S G F B D G D S D B A F G B F E S G F B D G F A J".split(
	" ",
);
const seconds = [0.48];
for (let i = 0; i < 96; i++) {
	const bar = Math.floor(i / 3);
	const bpm =
		bar < 4
			? 78
			: bar < 10
				? 88
				: bar === 11
					? 79
					: bar < 18
						? 93
						: bar === 19
							? 76
							: bar < 25
								? 88
								: bar === 25
									? 81
									: bar === 26
										? 69
										: 61;
	seconds.push(seconds[i] + (60 / bpm) * [1.03, 0.97, 1][i % 3]);
}
const time = (b) =>
	seconds[Math.floor(b)] +
	(seconds[Math.floor(b) + 1] - seconds[Math.floor(b)]) * (b % 1);
function note(id, p, b, d, g) {
	play(id, p, time(b), time(b + d) - time(b), g);
}
for (const [bar, name] of chart.entries()) {
	const [root, low, mid, top] = voices[name],
		b = bar * 3;
	const power = [
		0.35, 0.46, 0.49, 0.54, 0.54, 0.58, 0.61, 0.51, 0.66, 0.74, 0.71, 0.54,
		0.48, 0.49, 0.54, 0.6, 0.69, 0.68, 0.64, 0.65, 0.76, 0.8, 0.78, 0.72, 0.86,
		1, 0.94, 0.88,
	][bar];
	const duration = bar === 27 ? 5.35 : 3;
	note("cello", root < 36 ? root + 12 : root, b, duration, power * 0.42);
	note("viola", mid, b, duration, power * 0.29);
	if (bar > 1) note("violin", top, b, duration, power * 0.18);
	if (bar >= 7 || bar === 0)
		note("bass", root > 40 ? root - 12 : root, b, duration, power * 0.35);
	if (bar >= 16) note("brass", low, b, duration, power * 0.23);
	if (bar >= 20) note("horn", mid, b, duration, power * 0.28);
	const arpeggio =
		bar % 2
			? [low, mid, top, mid + 12, top, mid]
			: [low, mid, low + 12, top, mid + 12, top];
	for (const [i, p] of arpeggio.entries()) {
		if (
			bar === 27 ||
			(bar === 3 && i >= 4) ||
			(bar > 4 && bar < 19 && i === 3 && bar % 2)
		)
			continue;
		note(
			"harp",
			p,
			b + i * 0.5,
			1.55,
			(bar < 4 ? 0.32 : 0.18) * [1, 0.62, 0.73, 0.8, 0.67, 0.51][i],
		);
	}
	if ([4, 8, 12, 16, 20, 24, 25, 27].includes(bar))
		note("drum", 55, b, 2.15, power * 0.56);
	if ([8, 16, 20, 24, 27].includes(bar))
		note("crash", 56, b, 3.2, power * 0.23);
	if (bar >= 15 && bar <= 26) {
		note("frame", 55, b, 0.65, power * 0.24);
		note("frame", 59, b + 2, 0.44, power * 0.13);
		if ([15, 19, 23, 26].includes(bar))
			note("frame", 62, b + 2.5, 0.41, power * 0.12);
	}
}
note("bell", 74, 0, 3.5, 0.12);
note("flute", 69, 3, 2, 0.13);
note("flute", 74, 5, 2.6, 0.16);
note("horn", 57, 8, 2, 0.22);
note("flute", 66, 11, 0.5, 0.37);
note("flute", 69, 11.5, 0.5, 0.41);
for (const [bar, line] of tune.entries()) {
	let b = 12 + bar * 3;
	for (let j = 0; j < line.length; j += 2) {
		const p = line[j],
			d = line[j + 1],
			g = (d < 0.8 ? 0.78 : 1) * (j === 0 ? 1.05 : 0.96);
		if (bar < 8) note("flute", p, b, d, g * 0.46);
		if (bar >= 4 && bar < 16)
			note("reed", p, b, d, g * (bar < 8 ? 0.25 : 0.43));
		if (bar >= 8 && bar < 16) note("cello", p - 12, b, d, g * 0.38);
		if (bar >= 4) note("violin", p, b, d, g * (bar < 16 ? 0.33 : 0.61));
		if (bar >= 12) note("horn", p - 12, b, d, g * (bar < 16 ? 0.31 : 0.56));
		if (bar >= 16) note("flute", p, b, d, g * 0.34);
		if (bar >= 20 && d >= 1) note("bell", p + 12, b, d + 0.5, g * 0.095);
		b += d;
	}
}
for (const [i, p] of [50, 57, 62, 66, 69, 74].entries())
	note("harp", p, 81 + 0.15 * i, 4, 0.23);
note("bell", 74, 85, 4, 0.14);
finish(time(87) + 4);
