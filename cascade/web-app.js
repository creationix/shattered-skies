// Cancel the browser's interpretation of a gesture without stopping the event.
// The camera still receives WebKit gestures, Ctrl+wheel and both pointers.
export function lockPageZoom() {
	const listen = (type, listener) =>
		document.addEventListener(type, listener, { capture: true, passive: false });
	const cancel = (e) => e.preventDefault();
	for (const type of [
		"gesturestart", "gesturechange", "gestureend", "dblclick",
		"dragstart", "selectstart", "contextmenu",
	]) listen(type, cancel);
	listen("wheel", (e) => {
		if (e.ctrlKey || e.metaKey) cancel(e);
	});
	listen("keydown", (e) => {
		if ((e.ctrlKey || e.metaKey) && ["+", "=", "-", "_", "0"].includes(e.key))
			cancel(e);
	});
	listen("touchmove", (e) => {
		if (e.touches.length > 1 || (e.scale != null && e.scale !== 1)) cancel(e);
	});
	let lastTap = -Infinity;
	listen("touchend", (e) => {
		if (e.timeStamp - lastTap < 350 && !e.target.closest("button, [role=button]"))
			cancel(e);
		lastTap = e.timeStamp;
	});
}
