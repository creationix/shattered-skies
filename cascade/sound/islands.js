// Two uncorrelated mono loops. Generate shaped PCM only when enabled.
// Incommensurate durations keep the rustle moving against the wind.
const rate = 16000;
function air(ctx, leaves) {
	const length = leaves ? 149213 : 119071;
	const buf = ctx.createBuffer(1, length, rate),
		out = buf.getChannelData(0);
	const swell = Array.from({ length: leaves ? 32 : 7 }, () => Math.random());
	let low = 0,
		high = 0,
		rumble = 0;
	for (let i = 0; i < length; i++) {
		const x = (i / length) * swell.length,
			j = Math.floor(x),
			t = (x - j) ** 2 * (3 - 2 * (x - j));
		const gust = swell[j] * (1 - t) + swell[(j + 1) % swell.length] * t;
		const noise = Math.random() - 0.5;
		low += 0.085 * (noise - low);
		high += 0.57 * (noise - high);
		rumble += 0.027 * (low - rumble);
		const breeze = (low - rumble) * (0.18 + 0.7 * gust);
		const leaf = (noise - high) * (0.09 + gust * gust) * (0.36 + Math.random());
		out[i] =
			(leaves ? leaf * 0.075 : breeze * 0.37) *
			Math.min(1, i / 600, (length - 1 - i) / 600);
	}
	return buf;
}
// A loaded joint slips in little bursts, exciting two timber resonances.
// Vary slip rate and pitch with each crossing.
function timber(ctx) {
	const buf = ctx.createBuffer(1, rate, rate),
		a = buf.getChannelData(0);
	let next = 0.06;
	while (next < 0.77) {
		const envelope = Math.sin((Math.PI * next) / 0.77);
		const pitch = 176 + envelope * 66 + Math.random() * 12;
		const power = (0.013 + Math.random() * 0.024) * envelope;
		for (let j = 0; j < 1100; j++) {
			const t = j / rate,
				w = 2 * Math.PI * t * pitch;
			a[Math.floor(next * rate) + j] +=
				power *
				(Math.sin(w) + 0.45 * Math.sin(2.68 * w) + 0.17 * Math.sin(5.3 * w)) *
				Math.exp(-82 * t);
		}
		next += (0.012 + 0.04 * Math.random()) * (1.32 - envelope);
	}
	return buf;
}
export function islands(ctx, destination) {
	const mix = ctx.createGain(),
		sources = [];
	mix.gain.value = 0;
	mix.connect(destination);
	function source(buffer, pan, loop = false) {
		const node = ctx.createBufferSource(),
			balance = ctx.createStereoPanner();
		balance.pan.value = pan;
		node.buffer = buffer;
		node.loop = loop;
		node.connect(balance).connect(mix);
		return node;
	}
	for (const leaves of [false, true]) {
		const bed = source(air(ctx, leaves), leaves ? 0.39 : -0.24, true);
		bed.start();
		sources.push(bed);
	}
	const wood = timber(ctx);
	let active = true,
		flying = false,
		creak;
	function sway(delay) {
		creak = source(wood, Math.random() - 0.5);
		creak.playbackRate.value = 0.68 + Math.random() * 0.46;
		creak.onended = () => {
			if (active && !flying) sway(10 + Math.random() * 19);
		};
		creak.start(ctx.currentTime + delay);
	}
	sway(3 + Math.random() * 5);
	mix.gain.setTargetAtTime(1, ctx.currentTime, 0.48);
	return {
		// On the board, a distant creak now and then. In flight, time it
		// to the deck and let the falls and updrafts pass quietly.
		crossing(kind) {
			flying = !!kind;
			creak.onended = null;
			creak.stop(ctx.currentTime + 0.12);
			if (!flying) sway(6 + Math.random() * 14);
			else if (kind === "bridge") sway(0.7 + Math.random() * 1.2);
		},
		duck(quiet) {
			mix.gain.setTargetAtTime(quiet ? 0.2 : 1, ctx.currentTime, 0.65);
		},
		stop() {
			active = false;
			mix.gain.setTargetAtTime(0, ctx.currentTime, 0.055);
			for (const node of [...sources, creak]) node.stop(ctx.currentTime + 0.36);
		},
	};
}
