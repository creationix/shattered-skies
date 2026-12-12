import { playlist, arrangement, books } from "./score.mjs";
let layer,
	color = 0,
	track = 0,
	signature = "";
export function theme(c, seed, round) {
	const token = [c, seed, round].join("/");
	if (signature !== token) {
		signature = token;
		color = c;
		track = playlist(c, seed, round)[round - 1];
		if (ctx) changeSong();
	}
	return books[color][5][track][0];
}
const enabled = { music: true, effects: true };
try {
	for (const k of Object.keys(enabled))
		enabled[k] = localStorage.getItem("sky-" + k) !== "off";
} catch {}
let master,
	ctx,
	bus,
	fx,
	noise,
	clock,
	next,
	bar = 0;
export const setting = (k) => (enabled[k] ? "On" : "Off");
export function toggle(k) {
	enabled[k] = !enabled[k];
	try {
		localStorage.setItem("sky-" + k, enabled[k] ? "on" : "off");
	} catch {}
	if (ctx)
		(k === "music" ? master : fx).gain.setTargetAtTime(
			+enabled[k],
			ctx.currentTime,
			0.06,
		);
	if (k === "music" && ctx && enabled.music) changeSong();
}
function voice(out, t, midi, level, length, attack = 0.012, type = "sine") {
	const osc = ctx.createOscillator(),
		env = ctx.createGain();
	osc.type = type;
	osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
	env.gain.setValueAtTime(0, t);
	env.gain.linearRampToValueAtTime(level, t + attack);
	env.gain.exponentialRampToValueAtTime(0.00001, t + length);
	osc.connect(env).connect(out);
	osc.start(t);
	osc.stop(t + length + 0.02);
}
function steam(out, t, level, duration, freq) {
	const s = ctx.createBufferSource(),
		filter = ctx.createBiquadFilter(),
		env = ctx.createGain();
	s.buffer = noise;
	filter.type = "bandpass";
	filter.frequency.setValueAtTime(freq, t);
	filter.frequency.exponentialRampToValueAtTime(freq * 0.57, t + duration);
	env.gain.setValueAtTime(0, t);
	env.gain.linearRampToValueAtTime(level, t + duration * 0.09);
	env.gain.exponentialRampToValueAtTime(0.00001, t + duration);
	s.connect(filter).connect(env).connect(out);
	s.start(t);
	s.stop(t + duration);
}
// Partials, envelopes and a little detuning distinguish each kingdom's ensemble.
const instruments = {
	bow: [
		0.42,
		"sine",
		[
			[7, 0.16],
			[12.03, 0.15],
		],
	],
	horn: [
		0.14,
		"triangle",
		[
			[7, 0.22],
			[12, 0.12],
		],
	],
	flute: [
		0.11,
		"sine",
		[
			[12.02, 0.14],
			[19, 0.07],
		],
	],
	lute: [
		0.012,
		"triangle",
		[
			[12, 0.24],
			[19, 0.09],
		],
	],
	glass: [
		0.045,
		"sine",
		[
			[12, 0.23],
			[24.15, 0.11],
		],
	],
	hammer: [
		0.008,
		"triangle",
		[
			[12.14, 0.26],
			[18.91, 0.13],
			[27.71, 0.07],
		],
	],
	harp: [
		0.023,
		"sine",
		[
			[12, 0.36],
			[19, 0.19],
		],
	],
	bells: [
		0.009,
		"sine",
		[
			[12, 0.35],
			[24.22, 0.14],
		],
	],
	choir: [
		0.32,
		"sine",
		[
			[0.08, 0.52],
			[-12, 0.25],
		],
	],
	pipe: [
		0.055,
		"triangle",
		[
			[12, 0.12],
			[24, 0.14],
		],
	],
	viol: [
		0.21,
		"triangle",
		[
			[-0.08, 0.32],
			[7, 0.16],
		],
	],
	drum: [0.008, "sine", [[12, 0.25]]],
};
function playNote({ instrument, t, pitch, amp, duration }) {
	const [rise, wave, partials] = instruments[instrument];
	const attack = Math.min(rise, duration * 0.45);
	voice(layer, next + t, pitch, amp, duration, attack, wave);
	for (const [n, level] of partials)
		voice(
			layer,
			next + t + 0.006,
			pitch + n,
			amp * level,
			duration * 0.83,
			attack,
		);
	if (instrument === "hammer" || instrument === "drum")
		steam(layer, next + t, 0.02, 0.098, 750);
}
function changeSong() {
	const now = ctx.currentTime;
	if (layer) {
		const old = layer;
		old.gain.cancelScheduledValues(now);
		old.gain.setTargetAtTime(0, now, 0.18);
		setTimeout(() => old.disconnect(), 1250);
	}
	layer = ctx.createGain();
	layer.gain.value = 0.08;
	layer.gain.setTargetAtTime(1, now, 0.22);
	layer.connect(bus);
	bar = 0;
	next = now + 0.06;
	schedule();
}
function schedule() {
	if (!ctx || ctx.state !== "running" || !layer) return;
	if (next < ctx.currentTime) next = ctx.currentTime + 0.04;
	while (next < ctx.currentTime + 0.5) {
		const song = arrangement(color, track, bar++);
		if (enabled.music) for (const note of song.events) playNote(note);
		next += song.seconds;
	}
}
export function unlock() {
	if (!window.AudioContext || document.hidden) return;
	if (!ctx) {
		try {
			ctx = new AudioContext();
		} catch {
			return;
		}
		bus = ctx.createGain();
		fx = ctx.createGain();
		master = ctx.createGain();
		master.gain.value = +enabled.music;
		fx.gain.value = +enabled.effects;
		const warmth = ctx.createBiquadFilter();
		warmth.type = "lowpass";
		warmth.frequency.value = 1150;
		warmth.Q.value = 0.4;
		bus.connect(warmth);
		warmth.connect(master).connect(ctx.destination);
		const echo = ctx.createDelay();
		echo.delayTime.value = 0.294;
		const wet = ctx.createGain();
		wet.gain.value = 0.145;
		warmth.connect(echo).connect(wet).connect(warmth);
		fx.connect(ctx.destination);
		noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const samples = noise.getChannelData(0);
		for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
		clock = setInterval(schedule, 180);
		changeSong();
		ctx.onstatechange = schedule;
		schedule();
	}
	if (ctx.state === "suspended") ctx.resume().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
	if (!ctx) return;
	if (document.hidden) ctx.suspend().catch(() => {});
	else unlock();
});
window.addEventListener("pagehide", () => {
	if (ctx) {
		clearInterval(clock);
		ctx.close();
		ctx = null;
		layer = null;
	}
});
export function sound(k) {
	if (!enabled.effects || !ctx || ctx.state !== "running") return;
	const t = ctx.currentTime + 0.006;
	if (k === "step") {
		steam(fx, t, 0.023, 0.075, 1030);
		voice(fx, t, 50, 0.009, 0.09);
		return;
	}
	if (k === "move" || k === "lift") steam(fx, t, 0.095, 0.8, 1300);
	if (k === "build" || k === "lift") {
		steam(fx, t, 0.12, 0.11, 750);
		steam(fx, t + 0.13, 0.065, 0.075, 1800);
	}
	if (k === "squall" || k === "quake") {
		for (const hit of k === "squall"
			? [0.44, 0.66, 0.89]
			: [0.15, 0.4, 0.68, 0.95, 1.34]) {
			steam(fx, t + hit, 0.18, 0.68, k === "squall" ? 690 : 235);
			voice(fx, t + hit, 38, 0.082, 0.63, 0.012, "triangle");
		}
	} else if (["rain", "updraft", "tailwind"].includes(k))
		steam(fx, t, 0.11, 1.8, 1300);
	const notes = {
		updraft: [55, 62, 67, 74, 79],
		rain: [74, 71, 67, 62],
		tailwind: [62, 69, 74],
		revive: [57, 62, 65, 69],
		open: [57],
		back: [50],
		build: [50, 62, 69],
		lift: [50, 57, 62, 69],
		recruit: [57, 62],
		donate: [62, 69, 74],
		move: [45],
		win: [62, 65, 69, 74],
		pass: [69, 62, 65],
		error: [46, 45],
	}[k];
	notes?.forEach((n, i) => {
		const start = t + i * (k === "pass" ? 0.19 : 0.104);
		voice(fx, start, n, 0.024, 0.87, 0.024);
		voice(fx, start, n + 12.02, 0.003, 0.62);
	});
}
