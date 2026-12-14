const fs = require("node:fs");
for (const [entry, template, out] of [
	["main.js", "page.html", "Cascades.html"],
	["campaign.js", "campaign.html", "Kingdoms.html"],
]) {
	const bundle = require("esbuild").buildSync({
		entryPoints: [entry],
		bundle: true,
		loader: { ".mp3": "base64" },
		write: false,
		minify: true,
		legalComments: "inline",
		target: "es2021",
	});
	const html = fs
		.readFileSync(template, "utf8")
		.replace(
			"<!--bundle-->",
			() =>
				"<!--\n" +
				fs.readFileSync("vendor/LICENSE", "utf8") +
				"\n-->\n<script>" +
				bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") +
				"</script>",
		);
	fs.writeFileSync(out, html);
}

// Publish the standalone campaign at the project root on revision.studio.
fs.mkdirSync("../site", { recursive: true });
fs.writeFileSync(
	"../site/index.html",
	fs
		.readFileSync("Kingdoms.html", "utf8")
		.replace(
			/<title>[^<]*<\/title>/,
			'<meta name="app-update" content="manual">\n<title>Shattered Skies · The Cascades</title>',
		),
);
fs.copyFileSync("balance/Results.html", "../site/balance.html");
