// Only the TV host maps a long press of OK to a game action.
export const keyboard = {
	name: "Keyboard",
	confirm: "Enter",
	cancel: "Esc",
	build: "B",
	map: "M",
	pad: false,
};
export const remote = {
	name: "TV remote",
	confirm: "OK",
	cancel: "Back",
	build: "",
	map: "Hold OK",
	pad: false,
};
export const gamepad = {
	name: "Gamepad",
	confirm: "A",
	cancel: "B",
	build: "X",
	map: "Y",
	pad: true,
};
// Touch has no buttons to name. Every action is drawn on the screen.
export const touchscreen = {
	name: "Touch",
	confirm: "",
	cancel: "",
	build: "",
	map: "",
	pad: false,
};

export function deviceControls(params) {
	if (params.has("tv")) return remote;
	if (window.skiesNative) return keyboard;
	// iPadOS can advertise a Mac and a fine pointer with a trackpad attached.
	if (
		window.skiesTouch ||
		params.has("touch") ||
		matchMedia("(pointer: coarse)").matches ||
		(navigator.maxTouchPoints > 1 && navigator.platform === "MacIntel") ||
		/iPad|iPhone|iPod/.test(navigator.userAgent)
	)
		return touchscreen;
	return keyboard;
}
