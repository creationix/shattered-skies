// Offline stereo orchestra. Run node sound/victory.mjs on macOS to rebuild.
// No DSP, score scheduler or source recordings needed during the flyover.
import { recording } from "./recording.mjs";
import { writeFileSync } from "node:fs";
import { Mp3Encoder } from "@breezystack/lamejs";
import { fileURLToPath } from "node:url";
const hz = 44100;
const orchestra = {};
function section(id, position, folder, file, pitches, transpose = 0) {
	orchestra[id] = pitches.split(" ").map((note) => {
		const name = file.replace("@", note);
		const samples = recording(name, folder + "/" + name + ".wav", true);
		const midi =
			24 +
			12 * +note.at(-1) +
			["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(
				note.slice(0, -1),
			) +
			transpose;
		const peak = samples.reduce((v, x) => Math.max(v, Math.abs(x)), 0);
		const transient = ["harp", "drum", "bell", "crash", "frame"].includes(id);
		const onset =
			samples.findIndex(
				(x) => Math.abs(x) > peak * (transient ? 0.02 : 0.11),
			) >> 1;
		let rms = 0;
		const size = hz;
		for (let i = 0; i < size; i++)
			rms += (samples[2 * onset + i] || 0) ** 2 / size;
		return {
			samples,
			midi,
			position,
			transient,
			onset,
			scale:
				1 / (transient ? peak * 0.24 : Math.max(peak * 0.14, Math.sqrt(rms))),
		};
	});
}
section(
	"violin",
	-0.47,
	"Strings/Violin Section/susVib",
	"VlnEns_susVib_@_v2",
	"A2 D3 F#3 A3 C4 E4 G4",
);
section(
	"viola",
	0.14,
	"Strings/Viola Section/susvib",
	"ViolaEns_susvib_@_v1_1",
	"G2 D3 A3",
);
section(
	"cello",
	0.36,
	"Strings/Cello Section/susvib",
	"susvib_@_v1_1",
	"C1 G1 D2 A2",
);
section(
	"bass",
	0.07,
	"Strings/Solo Contrabass/SusNV",
	"BKCtbss_SusNV_@_v1_rr1",
	"E0 A#0 D1",
);
section("horn", -0.21, "Brass/F Horn/sus", "MOHorn_sus_@_v2_1", "D2 A2 C3");
section(
	"brass",
	0.25,
	"Brass/Tenor Trombone/sus",
	"tenortbn_sus_@_v2_1",
	"D2 F2",
);
section(
	"flute",
	-0.12,
	"Woodwinds/Flute/susvib",
	"LDFlute_susvib_@_v1_1",
	"C3 E3 A3 C4 E4 A4",
);
section(
	"reed",
	0.19,
	"Woodwinds/Oboe/Vib",
	"Oboe_Vib_@_v1_Main",
	"D3 F3 A#3 D4",
);
section("harp", -0.31, "Strings/Harp", "KSHarp_@_mf", "D2 A2 G3 B3 D4 A4", -12);
section("bell", 0.42, "Percussion/Glock", "glock_medium_@", "G4");
section("drum", 0, "VSCO 1 Percussion/drums/bass", "bdrum3_fff_1", "C3");
section(
	"frame",
	0.17,
	"VSCO 1 Percussion/drums/other/ethnic/giant/sticks",
	"EthnicLargeSticks_hit_f_2",
	"C3",
);
section(
	"crash",
	-0.27,
	"VSCO 1 Percussion/varMetal/Cymbals/susp",
	"susp_hit_hardmall_f",
	"C3",
);
let seed = 724;
function dice() {
	seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
	return seed / 4294967296;
}
const left = new Float32Array(hz * 96),
	right = new Float32Array(left.length);
export function play(id, n, at, length, gain) {
	const { samples, midi, position, transient, onset, scale } = orchestra[
		id
	].reduce((a, b) => (Math.abs(a.midi - n) <= Math.abs(b.midi - n) ? a : b));
	const rate = 2 ** ((n - midi + dice() * 0.05) / 12);
	const attack = transient ? 0.002 : Math.min(0.17, length * 0.36),
		release = transient ? 0.28 : Math.min(0.34, length * 0.47);
	const start = Math.floor(hz * (at + (dice() - 0.5) * 0.026 - attack * 0.56));
	const first = Math.max(
		0,
		onset - Math.floor((transient ? 0.004 : attack * 0.68) * hz * rate),
	);
	const count = Math.min(
		Math.floor((length + release * 0.72) * hz),
		Math.floor((samples.length / 2 - first - 2) / rate),
	);
	const vol = gain * scale * (1 + 0.1 * dice()),
		l = vol * Math.sqrt(1 - position),
		r = vol * Math.sqrt(1 + position);
	for (let i = 0; i < count; i++) {
		const f = i * rate + first,
			j = Math.floor(f) * 2,
			t = f - j * 0.5;
		const e = Math.min(1, i / (attack * hz), (count - i) / (release * hz));
		const env =
			e *
			e *
			(3 - 2 * e) *
			(transient ? 1 : 0.81 + 0.19 * Math.sin((Math.PI * i) / count));
		left[start + i] +=
			l * env * (samples[j] + t * (samples[j + 2] - samples[j]));
		right[start + i] +=
			r * env * (samples[j + 1] + t * (samples[j + 3] - samples[j + 1]));
	}
}
// Eight diffuse paths with a Householder feedback matrix and treble damping.
export function finish(duration) {
	const frames = Math.ceil(hz * duration);
	const paths = [1499, 1709, 2141, 2557, 2833, 3229, 3623, 3929].map(
		(n) => new Float32Array(n),
	);
	const h = new Float64Array(8);
	let peak = 0,
		energy = 0,
		loL = 0,
		loR = 0;
	for (let i = 0; i < frames; i++) {
		let sum = 0;
		for (let j = 0; j < 8; j++) {
			const p = paths[j];
			h[j] += 0.56 * (p[i % p.length] - h[j]);
			sum += h[j];
		}
		for (let j = 0; j < 8; j++) {
			const p = paths[j];
			p[i % p.length] =
				(j % 2 ? left[i] : right[i]) + 0.84 * (h[j] - 0.25 * sum);
		}
		left[i] += 0.17 * (h[0] + h[3] - h[5] + h[6]);
		right[i] += 0.17 * (h[1] + h[2] - h[4] + h[7]);
		loL += 0.003 * (left[i] - loL);
		loR += 0.003 * (right[i] - loR);
		left[i] -= loL;
		right[i] -= loR;
		peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
		energy += (left[i] ** 2 + right[i] ** 2) / 2 / frames;
	}
	const wave = Buffer.alloc(frames * 4 + 44);
	wave.write("RIFF");
	wave.writeUInt32LE(wave.length - 8, 4);
	wave.write("WAVEfmt ", 8);
	wave.writeUInt32LE(16, 16);
	wave.writeUInt16LE(1, 20);
	wave.writeUInt16LE(2, 22);
	wave.writeUInt32LE(hz, 24);
	wave.writeUInt32LE(hz * 4, 28);
	wave.writeUInt16LE(4, 32);
	wave.writeUInt16LE(16, 34);
	wave.write("data", 36);
	wave.writeUInt32LE(frames * 4, 40);
	console.log({ duration, peak, rms: Math.sqrt(energy) });
	const scale = Math.min(1.55 / peak, 0.138 / Math.sqrt(energy));
	for (let i = 0; i < frames; i++) {
		const g = 31500 * Math.min(1, (frames - i) / hz);
		wave.writeInt16LE(Math.round(g * Math.tanh(left[i] * scale)), 44 + i * 4);
		wave.writeInt16LE(Math.round(g * Math.tanh(right[i] * scale)), 46 + i * 4);
	}
	const out = fileURLToPath(
		new URL("../balance/runs/audio/Above the Isles", import.meta.url),
	);
	writeFileSync(out + ".wav", wave);
	const encoder = new Mp3Encoder(2, hz, 160),
		chunks = [];
	for (let i = 0; i < frames; i += 1152) {
		const l = new Int16Array(Math.min(1152, frames - i)),
			r = new Int16Array(l.length);
		for (let j = 0; j < l.length; j++) {
			l[j] = wave.readInt16LE(44 + 4 * (i + j));
			r[j] = wave.readInt16LE(46 + 4 * (i + j));
		}
		chunks.push(Buffer.from(encoder.encodeBuffer(l, r)));
	}
	chunks.push(Buffer.from(encoder.flush()));
	writeFileSync(new URL("victory.mp3", import.meta.url), Buffer.concat(chunks));
}
