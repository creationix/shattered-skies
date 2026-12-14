export function instantiate(binary) {
	const bytes = Uint8Array.from(atob(binary), (c) => c.charCodeAt(0));
	return new WebAssembly.Instance(new WebAssembly.Module(bytes), { math: Math })
		.exports;
}
