// Slow 6/8, with two alternating strains. Each chord has a bass, an open
// fifth and two upper voices. A dash in the melody leaves the strings alone.
const chords = {
	d: [38, 45, 53, 57],
	c: [36, 43, 52, 55],
	b: [34, 41, 50, 53],
	a: [33, 40, 48, 55],
	f: [41, 48, 53, 57],
	g: [31, 38, 47, 55],
	h: [36, 43, 50, 55],
	s: [38, 45, 52, 57],
};
const phrases = [
	["ddcf", "62 - 65 64", "60 62 - -"],
	["bgad", "58 - 59 62", "60 57 - -"],
	["fdch", "- 60 62 -", "64 - 62 60"],
	["bgds", "58 62 - 59", "57 - - -"],
	["dcga", "57 62 - 60", "59 - 60 -"],
	["bfhd", "- 58 60 -", "62 - 57 -"],
	["fcbd", "65 - 64 60", "62 58 - 57"],
	["ghsd", "59 62 60 -", "57 - 62 -"],
].map(([harmony, a, b]) => [harmony, ...(a + " " + b).split(" ").map(Number)]);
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
function lute(t, n, volume) {
	voice(bus, t, n, volume, 3.9, 0.034);
	voice(bus, t + 0.002, n + 12.02, volume * 0.21, 1.51, 0.025);
	voice(bus, t + 0.003, n + 19, volume * 0.048, 0.82, 0.018);
}
function schedule() {
	if (!ctx || ctx.state !== "running") return;
	if (next < ctx.currentTime) next = ctx.currentTime + 0.06;
	while (next < ctx.currentTime + 0.55) {
		const phrase = Math.floor(bar / 4),
			i = bar % 4;
		const variation = phrase % 3;
		const [harmony, ...melody] = phrases[phrase % phrases.length];
		const [root, fifth, third, high] = chords[harmony[i]];
		const beat = [0.496, 0.508, 0.498, 0.534][i];
		const t = next;
		if (enabled.music) {
			// Long, low bow swells overlap over rests in the picked line.
			voice(bus, t, root, 0.021, 6.8, 0.88);
			voice(bus, t + 0.08, fifth - 0.035, 0.011, 6.1, 1.03);
			voice(bus, t + 0.18, third, 0.009, 5.6, 0.92);
			const pattern =
				variation === 0
					? [
							[0, root + 12],
							[2, fifth + 12],
							[3.4, third],
						]
					: variation === 1
						? [
								[0.1, third],
								[3, high],
							]
						: [
								[1, fifth],
								[2.6, third],
								[4, high],
							];
			if (i !== 3)
				for (const [offset, n] of pattern)
					lute(t + offset * beat, n, offset < 1 ? 0.019 : 0.012);
			for (let j = 0; j < 2; j++) {
				const note = melody[i * 2 + j];
				if (!note || (variation === 2 && j === 1)) continue;
				const start = t + beat * (j * 3 + 0.24);
				voice(bus, start, note, 0.013, 3.7, 0.35);
				voice(bus, start + 0.028, note + 0.047, 0.004, 3.3, 0.5);
			}
		}
		next += 6 * beat;
		if (i === 3) next += phrase % 2 === 1 ? 7 : 1.35;
		bar++;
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
		next = ctx.currentTime + 0.08;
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
	const notes = {
		open: [57],
		back: [50],
		build: [50, 62, 69],
		lift: [50, 57, 62, 69],
		recruit: [57, 62],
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
