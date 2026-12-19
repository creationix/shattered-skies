import { levelShader } from "./levels.js";
import * as T from "./vendor/three.module.js";
import { random } from "./mesh.js";

// One vertex per particle. Point diameters are in world units so the same
// plume works under the orthographic board and the perspective tour camera.
const viewport = { value: new T.Vector2() };
function cloud(material, count, seed) {
	const r = random(seed);
	const geo = new T.BufferGeometry();
	geo.setAttribute(
		"position",
		new T.BufferAttribute(new Float32Array(3 * count), 3),
	);
	geo.setAttribute(
		"seed",
		new T.Float32BufferAttribute(
			Array.from({ length: count * 4 }, () => r()),
			4,
		),
	);
	const points = new T.Points(geo, material);
	points.onBeforeRender = (renderer) =>
		renderer.getDrawingBufferSize(viewport.value);
	points.renderOrder = 1;
	return points;
}

const project = `
uniform vec2 viewport;
uniform float time;
attribute vec4 seed;
varying float opacity;
void projectPoint(vec3 p,float diameter){
	vec4 eye=modelViewMatrix*vec4(p,1.);
	gl_Position=projectionMatrix*eye;
	float pixels=.5*viewport.y*projectionMatrix[1][1]*diameter/max(gl_Position.w,.01);
	gl_PointSize=clamp(pixels,1.,160.);
	opacity*=smoothstep(.45,1.6,-eye.z)*smoothstep(.4,1.8,pixels);
}`;

// Share one material across all pools. Droplets arc back into the river,
// while slower, expanding puffs drift downstream through the spray.
export function poolSpray(time, crest) {
	const material = new T.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		uniforms: { time, viewport, crest, level: { value: 0 } },
		vertexShader:
			project +
			`
varying float mist;
void main(){
	mist=step(1.,seed.w);
	float angle=6.283185*seed.y;
	vec2 dir=vec2(cos(angle),sin(angle));
	float life=mix(.54+.36*seed.z,1.8+1.3*seed.z,mist);
	float f=fract(time/life+seed.x);
	vec3 p=position;
	float size;
	if(mist>.5){
		p.xz+=dir*(vec2(.27,.48)+f*.87);
		p.x+=f*1.06;
		p.y+=.15+f*(1.1+seed.z*1.28);
		p.z+=.21*sin(4.*f+angle);
		size=.88+f*(2.07+seed.z*.9);
		opacity=.39*smoothstep(0.,.21,f)*(1.-smoothstep(.32,1.,f));
	}else{
		p.xz+=dir*(vec2(.18,.42)+f*(.54+.6*seed.z));
		p.x+=f*.3;
		p.y+=4.9*life*life*f*(1.-f);
		size=(.08+.13*seed.w)*(1.-.58*f);
		opacity=.88*(1.-smoothstep(.7,1.,f));
	}
	projectPoint(p,size);
}`,
		fragmentShader:
			levelShader +
			`
uniform vec3 crest;
varying float mist,opacity;
void main(){
	vec2 q=2.*gl_PointCoord-1.;
	float falloff=max(0.,1.-dot(q,q));
	float alpha=mix(smoothstep(0.,.48,falloff),falloff*falloff*falloff,mist);
	gl_FragColor=atLevel(vec4(crest,alpha*opacity));
}`,
	});
	return (w, x, y, z) => {
		const spray = cloud(material, 64, w.id + 35);
		// Exactly 20 puffs per pool, drawn first so droplets remain distinct.
		const seeds = spray.geometry.attributes.seed;
		for (let i = 0; i < seeds.count; i++)
			seeds.setW(i, i < 20 ? 1 : seeds.getW(i) * 0.68);
		spray.position.set(x, y, z);
		spray.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 3);
		w.group.add(spray);
	};
}

// Only the selected shoreline gets glints. Reuse the point buffer when the
// player changes islands and inherit the terrain's rotation and visibility.
export function selectionGlints(time) {
	const material = new T.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		uniforms: { time, viewport },
		vertexShader:
			project +
			`
varying float flash;
void main(){
	float f=fract(time*(.23+.16*seed.z)+seed.x);
	float phase=seed.y*6.283185;
	vec3 p=position;
	p.xz+=.22*vec2(sin(phase+4.*f),cos(phase+3.*f));
	p.y+=.22+f*(.8+seed.w*1.45);
	opacity=smoothstep(0.,.15,f)*(1.-smoothstep(.44,1.,f));
	flash=1.-smoothstep(0.,.16,abs(f-.36-.2*seed.y));
	projectPoint(p,.36+.26*seed.w+.53*flash);
}`,
		fragmentShader: `
varying float opacity,flash;
void main(){
	vec2 q=abs(2.*gl_PointCoord-1.);
	float r=dot(q,q);
	float rays=max(0.,1.-max(q.x,q.y)-9.*min(q.x,q.y));
	float core=1.-smoothstep(.0,.064,r);
	float halo=max(0.,1.-r);
	float glow=.24*halo*halo*halo+flash*rays;
	vec3 light=vec3(1.,.59,.16)*glow+vec3(1.,.93,.73)*core;
	gl_FragColor=vec4(light,opacity);
}`,
	});
	const count = 26;
	const glints = cloud(material, count, 711);
	const positions = glints.geometry.attributes.position;
	glints.frustumCulled = false;
	glints.renderOrder = 2;
	let current;
	return (island) => {
		if (island === current) return;
		current = island;
		glints.removeFromParent();
		if (!island) return;
		const { edge } = island;
		for (let i = 0; i < count; i++) {
			const p = edge[Math.floor(((i + 0.5) * edge.length) / count)];
			positions.setXYZ(i, p.x, p.y, p.z);
		}
		positions.needsUpdate = true;
		island.group.add(glints);
	};
}
