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

// Publish only the campaign at /play/. The landing page is hand-authored.
fs.mkdirSync("../site/play", { recursive: true });
fs.writeFileSync(
	"../site/play/index.html",
	fs
		.readFileSync("Kingdoms.html", "utf8")
		.replace(
			/<title>[^<]*<\/title>/,
			'<meta name="app-update" content="manual">\n<title>Shattered Skies · The Cascades</title>',
		),
);
fs.copyFileSync("balance/Results.html", "../site/balance.html");
