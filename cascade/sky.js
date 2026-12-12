import * as T from "./vendor/three.module.js";
import { C } from "./mesh.js";
export const moods = [
	["Sunrise", 0x245599, 0xffce93, 0xffeed0, 0xffdfaa, 0xb4d9ff],
	["Lagoon", 0x1668a6, 0x9ae7f0, 0xf7ffff, 0xfff6d8, 0xbaeaff],
	["Dusk", 0x201948, 0xb75e85, 0xda83a0, 0xffab78, 0x758cea],
];
export function sky(renderer, tv) {
	const uniforms = {
		topSky: { value: C(0) },
		horizon: { value: C(0) },
		cloud: { value: C(0) },
	};
	const m = new T.Mesh(
		new T.BoxGeometry(2, 2, 2),
		new T.ShaderMaterial({
			uniforms,
			side: T.BackSide,
			depthWrite: false,
			depthTest: false,
			vertexShader: `
 varying vec3 direction;
 void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
			fragmentShader: `
 varying vec3 direction;
 uniform vec3 topSky,horizon,cloud;
 float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 p){
 float a=.55,h=0.;
 for(int i=0;i<5;i++){h+=noise(p)*a;p=p*2.11+4.;a*=.49;}return h;}
 void main(){
 vec3 d=normalize(direction);
 vec2 ring=d.xz/max(.001,length(d.xz));
 float h=d.y;
 vec3 c=mix(horizon,topSky,smoothstep(-.11,.31,h));
 vec2 high=d.xz/(.38+max(0.,h));
 float vapor=fbm(high*2.4+8.);
 c=mix(c,cloud,smoothstep(.52,.78,vapor)*.81*smoothstep(-.14,.17,h));
 vec3 sunDir=normalize(vec3(-.39,.055,-.92));
 float glow=max(0.,dot(d,sunDir));
 c=mix(c,vec3(1.,.89,.62),.6*pow(glow,14.));
 c=mix(c,vec3(1.,.98,.79),smoothstep(.9991,.99935,glow));
 c=mix(c,topSky,.86*smoothstep(.08,.86,-h));
 for(int i=0;i<3;i++){
 float j=float(i);
 float ridge=-.23-.123*j+.28*(fbm(ring*6.+j*25.)-.5)+.035*noise(ring*51.);
 vec3 range=mix(topSky,horizon,.52-.16*j);
 c=mix(c,range,(1.-smoothstep(ridge-.005,ridge,h))*.53*(1.-smoothstep(.46,.72,-h)));
 }
 vec2 floorPos=d.xz/max(.15,-h);
 float low=fbm(floorPos*1.6+13.);
 float mist=fbm(floorPos*3.1+34.);
 c=mix(c,cloud,smoothstep(.27,.75,low*.76+mist*.24)*smoothstep(.27,.85,-h)*.87);
 gl_FragColor=vec4(c,1.);
 #ifdef ENCODE_SKY
 gl_FragColor=sRGBTransferOETF(gl_FragColor);
 #endif
 }`,
		}),
	);
	// Bake direction-dependent color once per lighting change, including the poles.
	const target = new T.WebGLCubeRenderTarget(tv ? 256 : 768, {
		depthBuffer: false,
	});
	const probe = new T.CubeCamera(0.1, 4, target);
	const backdrop = new T.Mesh(
		new T.PlaneGeometry(2, 2),
		new T.ShaderMaterial({
			uniforms: {
				environment: { value: target.texture },
				basis: { value: new T.Matrix3() },
				aspect: { value: 1 },
				scale: { value: 0.64 },
			},
			depthTest: false,
			depthWrite: false,
			vertexShader: `varying vec2 screen;
 void main(){screen=position.xy;gl_Position=vec4(screen,1.,1.);}`,
			fragmentShader: `varying vec2 screen;
 uniform samplerCube environment;
 uniform mat3 basis;
 uniform float aspect,scale;
 void main(){
 vec3 ray=basis*vec3(screen.x*aspect*scale,screen.y*scale,-1.);
 gl_FragColor=textureCube(environment,ray);
 #ifndef ENCODE_SKY
 #include <colorspace_fragment>
 #endif
 }`,
		}),
	);
	backdrop.frustumCulled = false;
	// Draw the far plane after opaque geometry to skip covered sky pixels.
	backdrop.renderOrder = tv ? 500 : -500;
	backdrop.material.depthTest = tv;
	if (tv) {
		m.material.defines.ENCODE_SKY = 1;
		backdrop.material.defines.ENCODE_SKY = 1;
	}
	// Give the orthographic board a perspective sky. Ease the horizon into the
	// frame at play angles while preserving the nadir in the overhead view.
	const rotation = new T.Matrix4();
	backdrop.follow = (camera) => {
		const u = backdrop.material.uniforms;
		u.basis.value.setFromMatrix4(camera.matrixWorld);
		u.aspect.value = camera.aspect;
		u.scale.value = Math.tan((camera.fov * Math.PI) / 360);
	};
	backdrop.orient = (yaw, pitch, aspect) => {
		backdrop.material.uniforms.scale.value = 0.64;
		const tilt = pitch - 0.24 * Math.sin(2 * pitch);
		rotation.makeRotationFromEuler(new T.Euler(-tilt, yaw, 0, "YXZ"));
		backdrop.material.uniforms.basis.value.setFromMatrix4(rotation);
		backdrop.material.uniforms.aspect.value = aspect;
	};
	backdrop.setMood = ([_, a, b, c]) => {
		uniforms.topSky.value.set(a);
		uniforms.horizon.value.set(b);
		uniforms.cloud.value.set(c);
		probe.update(renderer, m);
	};
	// Compare converting the cached cube once with converting every frame.
	backdrop.encodeSky = (enabled) => {
		if (Boolean(m.material.defines.ENCODE_SKY) === enabled) return;
		for (const mat of [m.material, backdrop.material]) {
			if (enabled) mat.defines.ENCODE_SKY = 1;
			else delete mat.defines.ENCODE_SKY;
			mat.needsUpdate = true;
		}
		probe.update(renderer, m);
	};
	return backdrop;
}
