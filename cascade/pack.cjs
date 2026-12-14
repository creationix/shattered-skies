const fs = require("node:fs");
// Keep the title screen in sync with the version installed by each OS.
const manifest = fs.readFileSync("tv/AndroidManifest.xml", "utf8");
const [, version] = manifest.match(/android:versionName="([\d.]+)"/);
const [, build] = manifest.match(/android:versionCode="(\d+)"/);
for (const target of ["mac", "ipad"]) {
	const plist = fs.readFileSync(target + "/Info.plist", "utf8");
	if (
		!plist.includes(`<key>CFBundleShortVersionString</key><string>${version}</string>`) ||
		!plist.includes(`<key>CFBundleVersion</key><string>${build}</string>`)
	) throw new Error(`Version mismatch in ${target}/Info.plist`);
}
for (const [entry, template, out] of [
	["main.js", "page.html", "Cascades.html"],
	["campaign.js", "campaign.html", "Kingdoms.html"],
]) {
	const bundle = require("esbuild").buildSync({
		entryPoints: [entry],
		define: { SKIES_VERSION: JSON.stringify(`v${version} · Build ${build}`) },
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
