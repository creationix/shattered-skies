import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const revision = "440300901dfe9275fd84e0b7763af1f8443ae62e";
const cache = fileURLToPath(
	new URL("../balance/runs/audio/" + revision + "/", import.meta.url),
);
mkdirSync(cache, { recursive: true });
export function recording(name, path, stereo = false) {
	const src = cache + name + ".wav",
		mono = cache + name + (stereo ? "-st.wav" : "-24.wav");
	if (!existsSync(src))
		execFileSync("curl", [
			"-fsSL",
			"--retry",
			"2",
			"https://raw.githubusercontent.com/sgossner/VSCO-2-CE/" +
				revision +
				"/" +
				encodeURI(path).replaceAll("#", "%23"),
			"-o",
			src,
		]);
	if (!existsSync(mono))
		execFileSync("afconvert", [
			"-f",
			"WAVE",
			"-d",
			stereo ? "LEI16@44100" : "LEI16@24000",
			"-c",
			stereo ? "2" : "1",
			src,
			mono,
		]);
	const wav = readFileSync(mono);
	let i = 12;
	while (wav.toString("ascii", i, i + 4) !== "data")
		i += 8 + wav.readUInt32LE(i + 4);
	const samples = new Int16Array(
		wav.buffer,
		wav.byteOffset + i + 8,
		wav.readUInt32LE(i + 4) / 2,
	);
	return samples;
}
