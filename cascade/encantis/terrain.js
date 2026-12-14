import { instantiate } from "./module.js";
import binary from "./terrain.wasm.js";
import { V } from "../mesh.js";
const core = instantiate(binary);
let active;
// Rebind the field when a waterfall or a camera path samples a different island.
// Only generation writes the scratch mesh. Batch.mesh copies it before returning.
export function field(seed, [id, x, y, z, rx, rz, river], spring) {
	function bind() {
		active = bind;
		return core.setup(
			seed * 151 + id * 617,
			id,
			x,
			y,
			z,
			rx,
			rz,
			+river,
			spring,
		);
	}
	const phase = bind();
	function use() {
		if (active !== bind) bind();
	}
	return {
		phase,
		stream(a) {
			use();
			return core.stream(a);
		},
		width(a) {
			use();
			return core.width(a);
		},
		hills(a, b) {
			use();
			return core.hills(a, b);
		},
		frac(a, b) {
			use();
			return core.frac(a, b);
		},
		h(a, b) {
			use();
			return core.height(a, b);
		},
		generate(n, layers) {
			// Reset the random stream even on a second build of this island.
			bind();
			const state = core.generate(n, layers);
			const buffer = core.memory.buffer;
			const rim = new Float64Array(buffer, core.edge(), 3 * n);
			const edge = Array.from({ length: n }, (_, i) =>
				V(x + rim[i * 3], y + rim[i * 3 + 1], z + rim[i * 3 + 2]),
			);
			const count = core.main_size(),
				tail = core.tail(),
				extra = core.detail_size();
			function range(offset) {
				return [
					new Float32Array(buffer, offset, count),
					new Float32Array(buffer, offset + tail * 4, extra),
				];
			}
			return {
				state,
				edge,
				positions: range(core.positions()),
				colors: range(core.colors()),
			};
		},
	};
}
