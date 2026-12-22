// Notes and ratings for Tim, through revision's one feedback inbox.
// The website uses revision's own /_revision/feedback.js. A native shell says
// where the game lives and which build it is: Apple's set
// globalThis.revisionOrigin and revisionChannel before the page's scripts run,
// and Android names its channel in the address. Without one there's no inbox.
const home = "https://shattered-skies.revision.site";
// A variable keeps the bundler from looking for revision's modules on disk.
export const revision = (name) => import("/_revision/" + name + ".js");
export function inbox(website, said) {
	const origin = said ? home : globalThis.revisionOrigin;
	if (!website && typeof origin !== "string") return null;
	// "store" builds send only from Send. A shell that doesn't say is a store's.
	const channel = website
		? "web"
		: (said ?? globalThis.revisionChannel) === "test" ? "test" : "store";
	async function post(text, options) {
		const response = await fetch(origin + "/_revision/feedback", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ text, ...options, channel }),
		});
		const reply = await response.json().catch(() => ({}));
		return response.ok
			? { ok: true, id: reply.id }
			: { ok: false, error: reply.error ?? "The server answered " + response.status + "." };
	}
	return {
		channel,
		// { ok: true, id } or { ok: false, error }, never a throw.
		async send(text, options) {
			try {
				if (!website) return await post(text, options);
				return await (await revision("feedback")).feedback.send(text, options);
			} catch {
				return { ok: false, error: "Couldn’t reach the server. Try again later." };
			}
		},
	};
}
