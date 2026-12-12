import * as T from "./vendor/three.module.js";
import { V, random } from "./mesh.js";
export const time = { value: 0 };
const sprayMaterial = new T.MeshBasicMaterial({ transparent: true });
const deep = { value: V() },
	ripple = { value: V() },
	crest = { value: V() };
export function waterLighting(dusk) {
	// The water shader writes display RGB directly. Spray uses Three's color conversion.
	if (dusk) {
		deep.value.set(0.105, 0.16, 0.32);
		ripple.value.set(0.38, 0.55, 0.69);
		crest.value.set(0.76, 0.72, 0.86);
	} else {
		deep.value.set(0.015, 0.42, 0.6);
		ripple.value.set(0.22, 0.92, 0.91);
		crest.value.set(0.9, 1, 1);
	}
	sprayMaterial.color.set(dusk ? 0xc2b8dc : 0xf0ffff);
	sprayMaterial.opacity = dusk ? 0.59 : 0.77;
}
const mat = new T.ShaderMaterial({
	side: T.DoubleSide,
	transparent: true,
	uniforms: { time, deep, ripple, crest },
	vertexShader: `
attribute float face;
varying float depthShade;
varying vec2 flow;
void main(){depthShade=face;flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`,
	fragmentShader: `
uniform float time;
uniform vec3 deep,ripple,crest;
varying float depthShade;
varying vec2 flow;
void main(){
 float s=flow.x,u=flow.y,drop=smoothstep(0.,.19,s);
 float a=s*(1.-drop*.64)-time*1.37;
 float k=u+.03*sin(s*2.+time+u*4.);
 float w=.45+.18*cos(9.*k+sin(a*3.)+sin(s*4.))+.07*cos(k*49.+a*1.5)+.17*sin(5.*k+a*4.)+.08*sin(27.*a+sin(k*6.));
 w+=.21*(1.-drop)*sin(7.*k+cos(a*3.))*cos(3.*a+u);
 float edge=1.-abs(depthShade);
 float streak=sin(22.*u+depthShade*9.+.65*sin(a*3.+u*6.));
 vec3 tint=mix(deep,ripple,clamp(w+drop*(.16+.13*depthShade+.09*streak-.18*edge),0.,1.));
 float foam=(1.-drop*.84)*smoothstep(.91,1.05,abs(u)+w*.09)+smoothstep(.82,1.03,w)+.44*exp(-abs(s)*3.);
 gl_FragColor=vec4(mix(tint,crest,min(1.,foam)),1.-smoothstep(7.,13.,s));
}`,
});
export function water(w, next) {
	const { X, Y, Z, rx, stream, width } = w,
		drop = next ? Y - next.Y : 14;
	const pos = [],
		uv = [],
		faces = [],
		idx = [];
	function row(x, y, z, r, s) {
		const i = pos.length / 3;
		for (const sign of [-1, 1]) {
			pos.push(X + x, Y + 0.051 + y, Z + z + r * sign);
			uv.push(s, sign);
			faces.push(1);
		}
		if (i) idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
	}
	for (let j = 0; j <= 120; j++) {
		const x = w.start + ((rx - w.start) * j) / 120;
		row(
			x,
			0,
			stream(x),
			width(x) + 0.08 * Math.min(1, (x - w.start) * 4),
			x - rx,
		);
	}
	const land = X + rx + 0.73,
		delta = next ? next.Z + next.stream(land - next.X) - Z - stream(rx) : 0;
	// Sweep a flattened oval around the lip. Its upper half starts flush
	// with the river, rounds into the outer face, then fans out at the pool.
	const sides = 16,
		lip = pos.length / 3,
		lipWidth = width(rx) + 0.08;
	for (let i = 0; i <= 45; i++) {
		const f = i / 45,
			distance = drop * f * f;
		const turn = 1 - Math.exp(-10 * f);
		const radius = lipWidth * (1 - 0.32 * Math.sin(Math.PI * f)) + 0.1 * f;
		const depth =
			0.19 + 0.25 * turn - 0.12 * Math.sin(Math.PI * f) + 0.13 * f ** 6;
		for (let j = 0; j < sides; j++) {
			const angle = (j * 2 * Math.PI) / sides;
			const across = -Math.cos(angle),
				face = Math.sin(angle);
			const back = (1 - face) * 0.5;
			const bulge =
				turn *
				(0.026 * Math.sin(9 * across + f * 3) +
					0.012 * Math.sin(f * 13 + across * 4));
			const x = X + rx + 0.73 * f + turn * (depth * (0.35 - back) + bulge);
			const y = Y + 0.051 - distance - depth * (1 - turn) * Math.max(0, -face);
			pos.push(x, y, Z + stream(rx) + delta * f + radius * across);
			uv.push(distance, across);
			faces.push(face);
			const a = lip + i * sides + j,
				b = lip + i * sides + ((j + 1) % sides);
			if (i) idx.push(a - sides, b - sides, a, a, b - sides, b);
		}
	}
	// Close the curved underside at the cliff and submerge the far end.
	const end = lip + 45 * sides;
	for (let j = 1; j < sides - 1; j++) {
		if (j >= sides / 2) idx.push(lip, lip + j + 1, lip + j);
		idx.push(end, end + j, end + j + 1);
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	geo.setAttribute("face", new T.Float32BufferAttribute(faces, 1));
	geo.setIndex(idx);
	w.group.add(new T.Mesh(geo, mat));
	if (!next) return;
	const r = random(w.id + 35),
		spray = new T.InstancedMesh(
			new T.IcosahedronGeometry(1, 0),
			sprayMaterial,
			80,
		);
	spray.frustumCulled = false;
	w.group.add(spray);
	const particles = Array.from({ length: spray.count }, () => [
			r(),
			r() * 6.28,
			r(),
		]),
		m = new T.Matrix4();
	w.animate = (t) => {
		particles.forEach(([p, a, b], i) => {
			const f = (t * (0.65 + b * 0.55) + p) % 1,
				s = 0.02 + 0.105 * (1 - f);
			m.makeScale(s * 1.6, s, s).setPosition(
				land + Math.cos(a) * (0.16 + f * 0.78) + 0.2 * f,
				next.Y + 0.06 + f * (1 - f) * (b * 1.85 + 0.4),
				Z + stream(rx) + delta + Math.sin(a) * (0.37 + f * 0.54),
			);
			spray.setMatrixAt(i, m);
		});
		spray.instanceMatrix.needsUpdate = true;
	};
}
