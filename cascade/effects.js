import instruments from "./sound/instruments.js";
import { islands } from "./sound/islands.js";
import score from "./sound/victory.mp3";
let enabled = true,
	ambience = false,
	anthem = true,
	background,
	music,
	request = 0;
try {
	enabled = localStorage.getItem("sky-effects") !== "off";
	ambience = localStorage.getItem("sky-ambience") === "on";
	const pref = localStorage.getItem("sky-anthem");
	anthem = pref === null ? enabled : pref === "on";
} catch {}
let ctx, fx, noise, stage, master;
const buffers = new Map();
export const effectsSetting = () => (enabled ? "On" : "Off");
export function toggleEffects() {
	enabled = !enabled;
	try {
		localStorage.setItem("sky-effects", enabled ? "on" : "off");
		localStorage.setItem("sky-anthem", anthem ? "on" : "off");
	} catch {}
	if (ctx) fx.gain.setTargetAtTime(+enabled, ctx.currentTime, 0.06);
}
function steam(t, level, duration, freq) {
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
	s.connect(filter).connect(env).connect(fx);
	s.start(t);
	s.stop(t + duration);
}
export function unlock() {
	if (!window.AudioContext || document.hidden) return;
	if (!ctx) {
		try {
			ctx = new AudioContext();
		} catch {
			return;
		}
		fx = ctx.createGain();
		fx.gain.value = +enabled;
		// Keep UI ticks quiet and control peaks when several event cues overlap.
		const limiter = ctx.createDynamicsCompressor();
		limiter.threshold.value = -8;
		limiter.knee.value = 5;
		limiter.ratio.value = 12;
		limiter.attack.value = 0.002;
		limiter.release.value = 0.14;
		master = limiter;
		fx.connect(limiter).connect(ctx.destination);
		if (ambience) background = islands(ctx, master);
		// Dry attacks stay centered. Two dark reflections give large events a
		// sense of space without running a convolver or looping a reverb tail.
		stage = ctx.createGain();
		stage.connect(fx);
		const walls = ctx.createBiquadFilter();
		walls.frequency.value = 3400;
		stage.connect(walls);
		for (const [seconds, level, side] of [
			[0.043, 0.14, -0.72],
			[0.079, 0.1, 0.67],
		]) {
			const delay = ctx.createDelay(0.1),
				gain = ctx.createGain(),
				pan = ctx.createStereoPanner();
			delay.delayTime.value = seconds;
			gain.gain.value = level;
			pan.pan.value = side;
			walls.connect(delay).connect(gain).connect(pan).connect(fx);
		}
		noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const samples = noise.getChannelData(0);
		for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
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
		stopAnthem();
		background?.stop();
		background = null;
		ctx.close();
		ctx = null;
		buffers.clear();
	}
});
// Decode on first use. Synchronous PCM also works on the first button press
// offline and doesn't require a particular WebView audio codec.
function instrument(name) {
	if (!buffers.has(name)) {
		const pcm = atob(instruments[name]);
		const buf = ctx.createBuffer(1, pcm.length / 2, 24000);
		const data = buf.getChannelData(0);
		for (let i = 0; i < data.length; i++) {
			const sample = pcm.charCodeAt(i * 2) | (pcm.charCodeAt(i * 2 + 1) << 8);
			data[i] = ((sample << 16) >> 16) / 32768;
		}
		buffers.set(name, buf);
	}
	return buffers.get(name);
}

// Recorded pitches in concert MIDI. Untuned percussion uses playback rate.
// A single pluck or wooden catch suffices for repeated inputs. Reserve the
// full ensemble and its wide, ringing finish for an actual win.
const notes = { cello: 50, harp: 55, treble: 62, horn: 60, bell: 79 };
const cues = {
	// [seconds, instrument, pitch or rate, gain, optional damp time]
	step: [[0, "wood", 0.94, 0.047]],
	open: [
		[0, "wood", 1.1, 0.07],
		[0.009, "cello", 59, 0.054, 0.21],
	],
	back: [
		[0, "block", 0.96, 0.085],
		[0.012, "cello", 52, 0.05, 0.19],
	],
	error: [
		[0, "block", 0.8, 0.13],
		[0.093, "block", 0.7, 0.12],
	],
	pass: [
		[0, "harp", 57, 0.105, 0.42],
		[0.12, "treble", 62, 0.08, 0.54],
	],
	move: [
		[0, "shake", 0.94, 0.14],
		[0.03, "frame", 1.28, 0.18],
		[0.16, "frame", 1.1, 0.24],
	],
	clash: [
		[0, "crash", 1.7, 0.05, 0.12],
		[0.004, "block", 1.5, 0.16],
	],
	build: [
		[0, "block", 0.86, 0.34],
		[0.135, "wood", 0.89, 0.28],
		[0.27, "frame", 0.86, 0.44],
		[0.275, "cello", 50, 0.32],
		[0.31, "treble", 69, 0.19],
		[0.328, "chime", 0.8, 0.1],
	],
	repair: [
		[0, "wood", 0.74, 0.32],
		[0.09, "block", 0.75, 0.28],
		[0.22, "block", 0.91, 0.39],
		[0.24, "harp", 57, 0.22, 0.69],
		[0.256, "treble", 64, 0.17],
	],
	learn: [
		[0, "wood", 1.2, 0.18],
		[0.08, "harp", 62, 0.26, 0.9],
		[0.2, "harp", 66, 0.24, 0.9],
		[0.32, "harp", 69, 0.26, 1.2],
		[0.34, "chime", 1.1, 0.12],
	],
	clock: [
		[0, "block", 0.62, 0.32],
		[0.12, "wood", 0.83, 0.21],
		[0.25, "bass", 0.78, 0.36],
		[0.25, "bell", 62, 0.36, 2.3],
		[0.28, "cello", 50, 0.31],
		[0.73, "bell", 69, 0.34, 1.95],
		[0.75, "chime", 0.61, 0.1],
	],
	recruit: [
		[0, "frame", 1.14, 0.23],
		[0.09, "frame", 1.11, 0.16],
		[0.23, "frame", 0.89, 0.46],
		[0.237, "cello", 50, 0.29],
	],
	donate: [
		[0, "wood", 1.5, 0.18],
		[0.06, "chime", 1.41, 0.11],
		[0.13, "treble", 69, 0.22, 0.68],
	],
	capture: [
		[0, "bass", 0.84, 0.49],
		[0.008, "crash", 1.19, 0.15],
		[0.019, "cello", 50, 0.31],
		[0.055, "horn", 57, 0.18],
		[0.251, "frame", 0.84, 0.36],
		[0.245, "horn", 62, 0.26],
		[0.26, "treble", 66, 0.19],
		[0.275, "bell", 74, 0.17],
	],
	repelled: [
		[0, "frame", 0.82, 0.49],
		[0.025, "crash", 0.58, 0.14],
		[0.033, "horn", 58, 0.18],
		[0.24, "bass", 0.69, 0.49],
		[0.25, "cello", 43, 0.44],
		[0.25, "horn", 55, 0.16],
	],
	revive: [
		[0, "harp", 50, 0.25],
		[0.09, "harp", 57, 0.19],
		[0.18, "treble", 62, 0.24],
		[0.27, "treble", 65, 0.18],
		[0.46, "bell", 69, 0.19],
		[0.47, "chime", 0.75, 0.12],
	],
	win: [
		[0, "bass", 0.81, 0.5],
		[0.01, "horn", 50, 0.26],
		[0.03, "harp", 54, 0.23],
		[0.155, "frame", 1.14, 0.32],
		[0.222, "horn", 57, 0.23],
		[0.395, "frame", 1.04, 0.21],
		[0.438, "horn", 62, 0.23],
		[0.6, "frame", 0.91, 0.28],
		[0.65, "treble", 64, 0.25],
		[0.86, "bass", 0.74, 0.52],
		[0.88, "crash", 0.94, 0.22],
		[0.88, "horn", 62, 0.27],
		[0.9, "horn", 57, 0.19],
		[0.92, "harp", 54, 0.24],
		[0.96, "treble", 69, 0.2],
		[1.02, "bell", 74, 0.22],
	],
	cut: [
		[0, "wood", 0.7, 0.29],
		[0.095, "block", 0.64, 0.42],
		[0.162, "wood", 0.52, 0.28],
		[0.25, "crash", 0.52, 0.21],
		[0.29, "bass", 0.65, 0.55],
	],
	quake: [
		[0, "bass", 0.72, 0.57],
		[0.21, "frame", 0.65, 0.27],
		[0.35, "bass", 0.65, 0.45],
		[0.53, "block", 0.44, 0.23],
		[0.68, "bass", 0.85, 0.37],
		[0.87, "frame", 0.52, 0.23],
		[1.06, "bass", 0.57, 0.45],
	],
	squall: [
		[0.16, "crash", 0.6, 0.23],
		[0.24, "bass", 0.83, 0.51],
		[0.46, "frame", 0.67, 0.31],
		[0.77, "bass", 0.65, 0.39],
	],
	rain: [
		[0.01, "shake", 0.66, 0.26],
		[0.23, "treble", 67, 0.23],
		[0.49, "treble", 62, 0.2],
		[0.67, "harp", 57, 0.19],
	],
	tailwind: [
		[0, "shake", 0.76, 0.25],
		[0.15, "harp", 55, 0.23],
		[0.31, "treble", 62, 0.21],
		[0.47, "chime", 1.2, 0.14],
	],
	updraft: [
		[0, "frame", 0.77, 0.29],
		[0.04, "harp", 50, 0.2],
		[0.14, "harp", 57, 0.16],
		[0.25, "treble", 62, 0.19],
		[0.35, "treble", 69, 0.19],
		[0.51, "bell", 76, 0.18],
	],
};
export function sound(k) {
	if (!enabled || !ctx || ctx.state !== "running" || !cues[k]) return;
	const t = ctx.currentTime + 0.006;
	if (["rain", "squall", "tailwind", "updraft"].includes(k))
		steam(t, 0.28, 1.7, k === "rain" ? 4100 : 1100);
	if (k === "quake" || k === "cut")
		steam(t, 0.36, 1.35, k === "quake" ? 360 : 1300);
	for (const [delay, name, pitch, gain, length] of cues[k]) {
		const hit = ctx.createBufferSource(),
			amp = ctx.createGain();
		hit.buffer = instrument(name);
		hit.playbackRate.value = notes[name]
			? 2 ** ((pitch - notes[name]) / 12)
			: pitch * (0.96 + Math.random() * 0.08);
		const at = t + delay;
		amp.gain.setValueAtTime(gain, at);
		hit
			.connect(amp)
			.connect(k === "step" || k === "open" || k === "back" ? fx : stage);
		hit.start(at);
		if (length) {
			amp.gain.setValueAtTime(gain, at + length * 0.53);
			amp.gain.exponentialRampToValueAtTime(0.00001, at + length);
			hit.stop(at + length);
		}
	}
}

export const ambienceSetting = () => (ambience ? "On" : "Off");
export function toggleAmbience() {
	ambience = !ambience;
	try {
		localStorage.setItem("sky-ambience", ambience ? "on" : "off");
	} catch {}
	if (!ctx) return;
	if (ambience) background = islands(ctx, master);
	else {
		background?.stop();
		background = null;
	}
}
export const anthemSetting = () => (anthem ? "On" : "Off");
export function toggleAnthem() {
	anthem = !anthem;
	try {
		localStorage.setItem("sky-anthem", anthem ? "on" : "off");
	} catch {}
	if (!anthem) stopAnthem();
}
export function stopAnthem() {
	request++;
	if (!music) return;
	const { source, volume } = music;
	music = null;
	volume.gain.setTargetAtTime(0, ctx.currentTime, 0.065);
	source.stop(ctx.currentTime + 0.45);
	background?.duck(false);
}
// Decode only at the end of a game. Leaving during decode cancels the start.
// A flight lasts forever, but the orchestra plays through just once.
export async function playAnthem() {
	if (!ctx || !anthem) return;
	stopAnthem();
	const token = request;
	try {
		const bytes = atob(score),
			data = new Uint8Array(bytes.length);
		for (let i = 0; i < bytes.length; i++) data[i] = bytes.charCodeAt(i);
		const buffer = await ctx.decodeAudioData(data.buffer);
		if (request !== token) return;
		const source = ctx.createBufferSource(),
			volume = ctx.createGain();
		source.buffer = buffer;
		volume.gain.value = 0.62;
		source.connect(volume).connect(master);
		source.onended = () => {
			if (source === music?.source) {
				music = null;
				background?.duck(false);
			}
		};
		source.start();
		music = { source, volume };
		background?.duck(true);
	} catch (error) {
		console.warn("Victory score unavailable", error);
	}
}

export function soundscape(kind) {
	background?.crossing(kind);
}
