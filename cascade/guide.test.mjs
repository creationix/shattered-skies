// The guide must stay short enough to read from a couch.
import assert from "node:assert/strict";
import { chapters, guide } from "./guide.js";
import { gamepad, keyboard, remote, touchscreen } from "./control-guide.js";
const words = (html) => html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").trim().split(/\s+/);
let most = 0;
for (const input of [gamepad, keyboard, remote, touchscreen])
	for (let page = 0; page < chapters.length; page++) {
		const html = guide(page, input, true, 10);
		const notes = words(html.match(/<div class="notes">(.*?)<\/div>/s)[1]);
		most = Math.max(most, notes.length);
		assert.ok(notes.length <= 60, `${chapters[page]} has ${notes.length} words on ${input.name}`);
		assert.ok((html.match(/<p><b>/g) ?? []).length <= 3);
		assert.doesNotMatch(html, /undefined|NaN/);
		if (input !== remote) assert.doesNotMatch(html, /\bOK\b/);
		if (input !== gamepad) assert.doesNotMatch(html, /\bL[BST]\b|\bR[BST]\b/);
	}
console.log(`Guide: ${chapters.length} pages, at most ${most} words each`);
