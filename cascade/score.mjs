// Each entry is a tuning, pulse, lead instrument and four original tunes.
// Digits in the melody are scale degrees, dots are rests. The bass part
// supplies the eight-bar harmonic progression underlying each tune.
const dorian = [0, 2, 3, 5, 7, 9, 10],
	minor = [0, 2, 3, 5, 7, 8, 10],
	major = [0, 2, 4, 5, 7, 9, 11],
	mixed = [0, 2, 4, 5, 7, 9, 10],
	open = [0, 2, 4, 7, 9],
	hollow = [0, 3, 5, 7, 10];
export const books = [
	[
		50,
		dorian,
		6,
		0.4,
		"horn",
		[
			["Coal Road", "0.224.5.4.210.1.", "03650340"],
			["Cinderwatch", "42.074.5.3201.0.", "02435030"],
			["Red Banners", "01.344.6.7542.10", "05362140"],
			["Afterglow", "7.6542.3.410.2.0", "06530340"],
		],
	],
	[
		48,
		open,
		8,
		0.43,
		"flute",
		[
			["Blue Narrows", "3.5.634.210.123.", "03120310"],
			["Reed Boats", "0.121.3.5.423.10", "02310430"],
			["Drifting East", "6.531.2.30.2.1.0", "04320310"],
			["River Glass", "2.35.6.843.51.20", "01430230"],
		],
	],
	[
		53,
		mixed,
		6,
		0.36,
		"lute",
		[
			["Sun Dial", "024.567.4352.10.", "03460340"],
			["High Market", "4.42.10.254.312.", "02350640"],
			["Saffron", "7564.3.2.3.40120", "06430530"],
			["Golden Wheel", "0.34.65.4264.3.0", "03264030"],
		],
	],
	[
		49,
		minor,
		8,
		0.42,
		"glass",
		[
			["Violet Hours", "7..8.42.5.437.2.", "05630240"],
			["Wax Moon", "2.041.2.7.8.6420", "02563450"],
			["Orbits", "45.748.7.421.320", "04230540"],
			["Midnight Court", "0.273.24.6.5.420", "03650340"],
		],
	],
	[
		45,
		hollow,
		6,
		0.32,
		"hammer",
		[
			["Copper Works", "03.013.5.3421.30", "03140320"],
			["Molten Bell", "5.34.21.3.012.30", "04302130"],
			["Flywheel", "1.31.056.435.210", "02130430"],
			["Sparks at Dusk", "30.54.31.205.1.0", "03412030"],
		],
	],
	[
		55,
		major,
		6,
		0.46,
		"harp",
		[
			["Green Ladder", "2.470.524.313.20", "03250430"],
			["Old Canopy", "5.3.210.245.4320", "05310240"],
			["Fern Dance", "0.123.5.72.45420", "03605340"],
			["Leaf and Dew", "7.4542.1.3.20120", "02510340"],
		],
	],
	[
		51,
		open,
		6,
		0.34,
		"bells",
		[
			["Rose Lanterns", "5312.31.6453.2.0", "04130230"],
			["Kite Parade", "02.35.687.531.20", "02341030"],
			["Wind Chimes", "3.10.236.54.3010", "03214320"],
			["Orchard Walk", "1.235.432.53.010", "01302430"],
		],
	],
	[
		52,
		[0, 2, 3, 7, 9],
		8,
		0.51,
		"choir",
		[
			["Ice Arch", "0...3.5.6.31.2.0", "03140310"],
			["Pale Sun", "5.6.8..531.2.0..", "02431030"],
			["Snow Line", "3.2.03.1.5.6.430", "03240130"],
			["Quiet Bells", "2.5..13.0.34.1.0", "01430320"],
		],
	],
	[
		50,
		[0, 2, 4, 6, 7, 9, 11],
		8,
		0.33,
		"pipe",
		[
			["Clockvine", "04.36.54.231.20.", "03245140"],
			["Hill Fair", "2.124.545.74.6.0", "02530430"],
			["Little Sails", "76.4.231.454.320", "06530240"],
			["Brass Finch", "01.32.45.4.20310", "04250340"],
		],
	],
	[
		47,
		[0, 1, 3, 5, 7, 8, 10],
		6,
		0.48,
		"viol",
		[
			["Last Ferry", "01.4.32.51.042.0", "01430510"],
			["Night Signal", "4.5.7.6.410.2.30", "05610340"],
			["West Gate", "2.314.012.765.40", "03261410"],
			["Indigo", "7.821.034.31.20.", "02130510"],
		],
	],
];
// Shuffle by match and color. Reopening a save resumes the same tune and
// neither the turn order nor the battle random stream affects the sequence.
export function playlist(color, seed, length = 10) {
	let x = (seed ^ Math.imul(color + 1, 0x9e3779b9)) >>> 0;
	const pick = (n) => {
		x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
		return Math.floor((x / 4294967296) * n);
	};
	const tracks = [];
	while (tracks.length < length) {
		const bag = books[color][5].map((_, i) => i);
		for (let i = bag.length - 1; i > 0; i--) {
			const j = pick(i + 1);
			[bag[i], bag[j]] = [bag[j], bag[i]];
		}
		if (tracks.at(-1) === bag[0]) [bag[0], bag[1]] = [bag[1], bag[0]];
		tracks.push(...bag);
	}
	return tracks.slice(0, length);
}
export function arrangement(color, track, bar) {
	const [key, scale, meter, tempo, lead, tunes] = books[color];
	const [title, melody, bass] = tunes[track];
	const note = (d) =>
		key +
		12 * Math.floor(d / scale.length) +
		scale[((d % scale.length) + scale.length) % scale.length];
	const phrase = Math.floor(bar / 4) % 8,
		i = bar % 8;
	const degree = Number(bass[i]),
		root = note(degree);
	const pulse = tempo * [1, 0.94, 1.07, 0.98][track];
	const beat = meter === 6 ? [0, 1, 3, 4] : [0, 2, 4, 6];
	const events = [];
	const add = (instrument, at, pitch, amp, beats) =>
		events.push({
			instrument,
			t: at * pulse,
			pitch,
			amp,
			duration: pulse * beats,
		});
	add("bow", 0, root - 12, 0.037, meter + 1);
	add("bow", 0.12, root - 5, 0.016, meter);
	const pluck = [
		"lute",
		"harp",
		"lute",
		"glass",
		"hammer",
		"harp",
		"lute",
		"glass",
		"lute",
		"harp",
	][color];
	const pattern = [
		[0, 3, 1, 2],
		[2, 0, 1, 3],
		[0, 1, 3, 2],
		[1, 2, 0, 3],
	][track];
	const moving = [root, root + 7, root + 12, note(degree + 2) + 12];
	for (let j = 0; j < 4; j++) {
		if (
			(i === 7 && j > 1) ||
			(phrase === 5 && j % 2) ||
			(j === 3 && phrase % 3 === 0)
		)
			continue;
		add(
			pluck,
			beat[j] + 0.025 * (j % 2),
			moving[pattern[(j + phrase) % 4]],
			j === 0 ? 0.022 : 0.015,
			3.8,
		);
	}
	// Alternate the main strain, a higher answer and an instrumental break.
	const offset = [0, 8, 4, 12, 0, 8, 4, 12][phrase];
	for (let j = 0; j < 4; j++) {
		const d = melody[(offset + (bar % 4) * 4 + j) % melody.length];
		if (d === "." || phrase === 5 || (i === 7 && j > 1)) continue;
		const degree = Number(d) + (phrase === 2 || phrase === 6 ? 2 : 0);
		const length =
			melody[(offset + (bar % 4) * 4 + j + 1) % melody.length] === "."
				? 4
				: 2.2;
		const pitch = note(degree) + 12;
		add(lead, beat[j] + 0.08, pitch, 0.027, length);
		if (phrase === 3 || phrase === 6)
			add("bow", beat[j] + 0.16, pitch - 12, 0.009, length);
	}
	if ([0, 2, 4, 8, 9].includes(color) && phrase !== 5) {
		for (const at of lead === "hammer" ? [0, 2, 3, 5] : [0, meter / 2])
			add("drum", at, at === 0 ? 39 : 46, at === 0 ? 0.038 : 0.019, 0.85);
	}
	return { events, title, seconds: pulse * (meter + (i === 7 ? 2 : 0)) };
}
