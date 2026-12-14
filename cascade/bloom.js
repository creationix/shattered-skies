import * as T from "./vendor/three.module.js";

import { lensVertex, lensFragment, sunDirection } from "./lens.js";

// Work in display RGB after the canvas MSAA resolve. This keeps the custom
// water, sky and terrain shaders on exactly the same path as the plain game.
// The DOM (text, orders and island labels) never enters this pass.
export function bloom(renderer, forced = false) {
	const origin = new T.Vector2();
	const camera = new T.Camera();
	const quad = new T.PlaneGeometry(2, 2);
	function pass(uniforms, fragmentShader) {
		const mesh = new T.Mesh(
			quad,
			new T.ShaderMaterial({
				uniforms,
				depthTest: false,
				depthWrite: false,
				vertexShader: `
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
				fragmentShader: "varying vec2 v;\n" + fragmentShader,
			}),
		);
		mesh.frustumCulled = false;
		return mesh;
	}

	const hasDepth = { value: false },
		depthMap = { value: null },
		sunUV = { value: new T.Vector2() },
		aspect = { value: 1 };
	const projected = new T.Vector3();
	const lens = new URLSearchParams(location.search).get("lens");
	let target = null,
		copy = null;
	const source = { value: null },
		texel = { value: new T.Vector2() };
	// Threshold each bilinear sample before averaging so a small glint still
	// lights its surroundings. A second threshold picks up vivid island rims.
	const highlights = pass(
		{ source, texel, hasDepth },
		`
uniform sampler2D source;
uniform vec2 texel;
uniform bool hasDepth;
vec3 bright(vec2 p){
	vec3 c=texture2D(source,p).rgb;
 if(hasDepth)c=sRGBTransferOETF(vec4(c,1.)).rgb;
	float l=dot(c,vec3(.25,.60,.15));
	float peak=max(c.r,max(c.g,c.b));
	float chroma=peak-min(c.r,min(c.g,c.b));
	// Keep pastel sky out of the glow while retaining saturated player colors.
	float rim=smoothstep(.76,.96,peak)*smoothstep(.43,.54,chroma);
	float specular=smoothstep(.89,.987,l);
	return c*c*max(rim,specular);
}
void main(){
	vec2 d=texel;
	gl_FragColor=vec4(.25*(bright(v-d)+bright(v+d)+bright(v+vec2(d.x,-d.y))+bright(v+vec2(-d.x,d.y))),1.);
}`,
	);

	const a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
	const b = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
	const wide = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
	const scratch = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
	const input = { value: null },
		axis = { value: new T.Vector2() };
	const blur = pass(
		{ image: input, axis },
		`
uniform sampler2D image;
uniform vec2 axis;
void main(){
	vec3 c=texture2D(image,v).rgb*.227027;
	c+=(texture2D(image,v+axis*1.384615).rgb+texture2D(image,v-axis*1.384615).rgb)*.316216;
	c+=(texture2D(image,v+axis*3.230769).rgb+texture2D(image,v-axis*3.230769).rgb)*.070270;
	gl_FragColor=vec4(c,1.);
}`,
	);

	const amount = { value: 1 };
	function composite(flying) {
		const mesh = pass(
			{
				source,
				hasDepth,
				depthMap,
				sunUV,
				aspect,
				glow: { value: a.texture },
				halo: { value: wide.texture },
				amount,
			},
			`
uniform sampler2D source,glow,halo;
uniform float amount;
${flying ? lensFragment : ""}
void main(){
	vec3 c=${flying ? "focus(v)" : "texture2D(source,v).rgb"};
	// Combine a tight core with a wider halo in approximate linear light.
	vec3 core=texture2D(glow,v).rgb;
	vec3 farGlow=texture2D(halo,v).rgb;
	vec3 light=1.55*core+1.45*farGlow;
	float hot=max(core.r,max(core.g,core.b));
	light+=.30*hot*hot*hot;
	${flying ? "light+=flare(v);" : ""}
 vec3 base=c*c;
	gl_FragColor=vec4(sqrt(base+(1.-base)*amount*light/(1.+light)),1.);
}`,
		);

		if (flying) mesh.material.vertexShader = lensVertex;
		return mesh;
	}
	const finish = composite(false),
		flight = composite(true);
	function dropDepth() {
		if (!target) return;
		target.dispose();
		target = null;
		hasDepth.value = false;
		depthMap.value = null;
	}
	function resize(w, h) {
		copy?.dispose();
		dropDepth();
		copy = null;
		aspect.value = w / h;
		const scale = Math.min(0.25, 512 / Math.max(w, h));
		const width = Math.max(1, Math.round(w * scale));
		const height = Math.max(1, Math.round(h * scale));
		texel.value.set(0.25 / width, 0.25 / height);
		a.setSize(width, height);
		b.setSize(width, height);
		wide.setSize(Math.ceil(width / 4), Math.ceil(height / 4));
		scratch.setSize(wide.width, wide.height);
	}
	function spread(texture, temp, out) {
		input.value = texture;
		axis.value.set(1 / out.width, 0);
		renderer.setRenderTarget(temp);
		renderer.render(blur, camera);
		input.value = temp.texture;
		axis.value.set(0, 1 / out.height);
		renderer.setRenderTarget(out);
		renderer.render(blur, camera);
	}
	function release() {
		copy?.dispose();
		dropDepth();
		a.dispose();
		b.dispose();
		wide.dispose();
		scratch.dispose();
		quad.dispose();
		for (const mesh of [highlights, blur, finish, flight])
			mesh.material.dispose();
	}

	let previous = 0,
		fast = 0,
		slow = 0,
		disabled = false,
		retiredDepth = false;
	if (!forced) amount.value = 0;
	function filter(t, scene, drone) {
		if (disabled) return;
		const { width, height } = renderer.domElement;
		if (!width || !height) return;
		// Wait for a smooth baseline before allocating the full-size copy.
		// Sustained misses retire the filter for the session without oscillation.
		if (!forced) {
			const dt = t - previous;
			previous = t;
			if (width * height > 9000000) {
				disabled = true;
				release();
				return;
			}
			if (!document.hidden && dt > 0 && dt < 500) {
				if (fast < 36) {
					fast = Math.max(0, fast + (dt < 21 ? 1 : -3));
					return;
				}
				slow = Math.max(0, slow + (dt > 24 ? 2 : -1));
				// Drop the depth buffer first if the flight alone is too expensive.
				if (drone && target && slow >= 44) {
					retiredDepth = true;
					slow = 0;
				}
				amount.value = Math.min(1, amount.value + dt / 750, (120 - slow) / 40);
				if (slow >= 120) {
					disabled = true;
					release();
					return;
				}
			}
			if (!amount.value) return;
		}
		if (
			source.value?.image.width !== width ||
			source.value.image.height !== height
		)
			resize(width, height);
		const flying = drone && lens !== "0";
		const depth =
			flying &&
			lens !== "flare" &&
			!retiredDepth &&
			renderer.capabilities.isWebGL2 &&
			width * height <= 4400000;
		if (depth) {
			if (!target) {
				copy?.dispose();
				copy = null;
				target = new T.WebGLRenderTarget(width, height, {
					samples: width * height > 2400000 ? 2 : 4,
					depthTexture: new T.DepthTexture(width, height),
					colorSpace: T.SRGBColorSpace,
				});
			}
			hasDepth.value = true;
			depthMap.value = target.depthTexture;
			source.value = target.texture;
			renderer.setRenderTarget(target);
			renderer.render(scene, drone);
		} else {
			dropDepth();
			if (drone) renderer.render(scene, drone);
			if (!copy) {
				copy = new T.FramebufferTexture(width, height);
				copy.minFilter = copy.magFilter = T.LinearFilter;
			}
			source.value = copy;
			renderer.copyFramebufferToTexture(origin, copy);
		}
		if (flying) {
			projected.copy(sunDirection).transformDirection(drone.matrixWorldInverse);
			if (projected.z >= 0) sunUV.value.set(-1, -1);
			else {
				projected.applyMatrix4(drone.projectionMatrix);
				sunUV.value.set(0.5 + 0.5 * projected.x, 0.5 + 0.5 * projected.y);
			}
		}

		renderer.setRenderTarget(a);
		renderer.render(highlights, camera);
		spread(a.texture, b, a);
		spread(a.texture, scratch, wide);
		renderer.setRenderTarget(null);
		renderer.render(flying ? flight : finish, camera);
		return true;
	}
	return filter;
}
