// Show height around the selected level. Levels below it fall into deep shade
// and thin slightly. Levels above it pale and turn partly clear. Each further
// level doubles that.
import * as T from "./vendor/three.module.js";
const shade = 0.4,
	glow = 0.045,
	clear = 0.34,
	thin = 0.09;
const opacity = (level) => 1 - (level > 0 ? clear : -thin) * level;
// Shaders that set their own color call this on the way out. They work in
// display colors, so the shade is converted to match the lit land.
export const levelShader = `
uniform float level;
vec4 atLevel(vec4 c){
	c.rgb*=pow(1.-${shade}*max(0.,-level),.4545);
	c.rgb=mix(c.rgb,vec3(1.),.11*max(0.,level));
	c.a*=1.-${clear}*max(0.,level)-${thin}*max(0.,-level);
	return c;
}`;
// A TV's graphics chip can't afford to draw the clear islands twice.
export function levels(tv) {
	// One copy of each material per tier. Tier 0 is the highest.
	const tiers = [0, 1, 2].map(() => ({ level: 0, copies: new Map(), veils: [] }));
	// Draw clear levels from the bottom up. The veil fills in only their depth,
	// so you see through an island but never into its own far side.
	const order = (tier) => (2 - tier) * 10 - 30;
	function paint({ level }, { base, skin, veil }) {
		if (base.isShaderMaterial) {
			skin.uniforms.level.value = level;
			return;
		}
		skin.color.copy(base.color).multiplyScalar(1 + shade * Math.min(0, level));
		skin.emissive?.setScalar(glow * Math.max(0, level));
		const faded = !tv && level !== 0;
		skin.opacity = faded ? opacity(level) : 1;
		if (skin.transparent !== faded) {
			skin.transparent = veil.transparent = faded;
			skin.needsUpdate = veil.needsUpdate = true;
		}
	}
	function copy(tier, base) {
		const { copies } = tiers[tier];
		if (!copies.has(base)) {
			const skin = base.clone();
			skin.forceSinglePass = true;
			// Keep sharing the clock and the colors of the daylight.
			if (base.isShaderMaterial)
				skin.uniforms = { ...base.uniforms, level: { value: 0 } };
			const veil = base.isShaderMaterial ? null : base.clone();
			if (veil) {
				veil.colorWrite = false;
				veil.forceSinglePass = true;
			}
			copies.set(base, { base, skin, veil });
			paint(tiers[tier], copies.get(base));
		}
		return copies.get(base);
	}
	// Solid islands keep the renderer's own front to back order.
	function unveil(tier, veils) {
		const faded = tiers[tier].level !== 0;
		for (const v of veils) {
			v.visible = faded;
			v.parent.renderOrder = faded ? order(tier) + 1 : 0;
		}
	}
	return {
		clear: () => tiers.forEach((t) => (t.veils = [])),
		// Dress everything in a group in its tier's materials.
		wear(group, tier) {
			const found = [],
				t = tiers[tier];
			t.veils = t.veils.filter((v) => v.parent.parent);
			group.traverse((o) => {
				if ((o.isMesh || o.isPoints) && !o.userData.level) found.push(o);
			});
			for (const o of found) {
				const base = o.material;
				if (base.isShaderMaterial && !base.uniforms.level) continue;
				const { skin, veil } = copy(tier, base);
				o.userData.level = true;
				o.material = skin;
				if (!veil) o.renderOrder = order(tier) + (o.isPoints ? 3 : 2);
				if (!veil || tv) continue;
				const under = new T.Mesh(o.geometry, veil);
				under.userData.level = true;
				under.renderOrder = order(tier);
				o.add(under);
				t.veils.push(under);
				unveil(tier, [under]);
			}
		},
		// Move toward the levels of the chosen islands. None means all alike.
		update(nodes, k) {
			const at = nodes.map((n) => n.tier),
				top = Math.min(...at),
				base = Math.max(...at);
			for (const [tier, t] of tiers.entries()) {
				const goal = !at.length
					? 0
					: tier < top
						? top - tier
						: tier > base
							? base - tier
							: 0;
				if (t.level === goal) continue;
				t.level += (goal - t.level) * k;
				if (Math.abs(goal - t.level) < 0.004) t.level = goal;
				for (const c of t.copies.values()) paint(t, c);
				unveil(tier, t.veils);
			}
		},
	};
}
