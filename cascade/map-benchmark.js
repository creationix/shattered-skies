// Developer-only TV run. Use the normal campaign renderer and a disposable
// World 733, with the same camera and unchanged lighting for both map passes.
export function mapBenchmark(show) {
	const runs = [4, 10].flatMap((seats) =>
		["board", "full", "compact"].map((view) => ({ seats, view })),
	);
	let since,
		last,
		count = -1,
		i = 0;
	const begin = () => {
		const { seats, view } = runs[i];
		show(seats, view);
		document.getElementById("title").innerText =
			"Display test · " + seats + " players · " + view;
		count = -1;
		since = last = undefined;
	};
	begin();
	return (t) => {
		if (i === runs.length) return;
		// A new world can take several seconds to allocate on a TV. Start
		// again after a long gap so loading never counts as steady drawing.
		if (last !== undefined && t - last > 1000) {
			console.log("MapBench skipped stall " + Math.round(t - last) + " ms");
			count = -1;
			since = undefined;
		}
		last = t;
		since ??= t + 1300;
		if (t < since) return;
		if (++count === 0) since = t;
		if (t - since < 5000) return;
		const { seats, view } = runs[i];
		console.log(
			"MapBench 733 " +
				seats +
				" " +
				view +
				" " +
				((count * 1000) / (t - since)).toFixed(1) +
				" callbacks/s",
		);
		if (++i < runs.length) begin();
		else {
			// Android WebView disallows file navigation from JavaScript.
			// Have the host load the normal, save-backed page instead.
			if (new URLSearchParams(location.search).has("native")) {
				console.log("MapBench finished");
				return;
			}
			const url = new URL(location.href);
			url.searchParams.delete("benchmark");
			url.searchParams.delete("test");
			location.replace(url);
		}
	};
}
