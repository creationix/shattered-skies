import * as T from "./vendor/three.module.js";

// Match the disc baked into the sky cube. Evaluate visibility at the four
// corners of the screen quad, never synchronously read pixels back to JS.
export const sunDirection = new T.Vector3(-0.39, 0.055, -0.92).normalize();
export const lensVertex = `
uniform vec2 sunUV;
uniform float aspect;
uniform sampler2D source;
uniform sampler2D depthMap;
uniform bool hasDepth;
varying float visibility;
varying vec2 v;
void main(){
 v=uv;
 gl_Position=vec4(position.xy,0.,1.);
 vec2 edge=min(sunUV,1.-sunUV);
 visibility=0.;
 if(min(edge.x,edge.y)<=0.)return;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
  vec2 p=sunUV+vec2(float(i)/aspect,float(j))*.012;
  if(hasDepth)visibility+=step(.99999,texture2D(depthMap,p).r);
  else {
   vec3 c=texture2D(source,p).rgb;
   visibility+=smoothstep(.955,.994,min(c.r,c.g))*smoothstep(.81,.89,c.b);
  }
 }
 visibility*=smoothstep(0.,.09,min(edge.x,edge.y))*.04;
}`;
export const lensFragment = `
uniform vec2 sunUV;
uniform float aspect;
uniform sampler2D depthMap;
uniform bool hasDepth;
varying float visibility;
float ghost(vec2 p,float radius){
 float d=length(p)/radius;
 return (1.-smoothstep(.88,1.,d))*(.32+.68*smoothstep(.64,.94,d));
}
vec3 flare(vec2 uv){
 if(visibility<.001)return vec3(0.);
 vec2 s=(sunUV-.5)*vec2(aspect,1.);
 vec2 p=(uv-.5)*vec2(aspect,1.);
 vec2 d=p-s;
 float shaft=1./(1.+300.*abs(d.y)+28.*d.x*d.x);
 vec3 light=vec3(1.,.66,.34)*(.35/(1.+46.*dot(d,d))+.46*shaft);
 light+=vec3(.10,.058,.02)*ghost(p-.53*s,.037);
 light+=vec3(.031,.071,.076)*ghost(p+.34*s,.063);
 light+=vec3(.071,.034,.016)*ghost(p+.82*s,.13);
 return visibility*light;
}
// Perspective depth, broad in-focus zone around the approaching bridge.
// Reject foreground samples when gathering a distant point to keep the
// edges of a nearby roof or silhouette from smearing across the sky.
float rangeAt(vec2 p){
 return .08/(1.-texture2D(depthMap,p).r*(1.-.08/280.));
}
vec3 focus(vec2 uv){
 vec3 c=texture2D(source,uv).rgb;
 if(!hasDepth)return c;
 float z=rangeAt(uv);
 float radius=max(1.-smoothstep(.6,3.2,z),smoothstep(9.,32.,z)*.82);
 if(radius>.04){
  vec2 offset=vec2(.0038*radius/aspect,0.);
  float w=1.;
  for(int i=0;i<12;i++){
   offset=mat2(-.73737,.67549,-.67549,-.73737)*offset;
   vec2 p=uv+offset*sqrt((float(i)+.5)/12.);
   float weight=smoothstep(min(z*.43,8.),min(z*.82,14.),rangeAt(p));
   c+=texture2D(source,p).rgb*weight;
   w+=weight;
  }
  c/=w;
 }
 return sRGBTransferOETF(vec4(c,1.)).rgb;
}`;
