export const scenes = [
  "Living Golden Knot", "Flowing Silk", "Particle Galaxy", "Neural Network",
  "Cosmic Vortex", "Digital Jellyfish", "Golden Sandstorm", "Holographic Globe", "Swarm Intelligence",
];

// Each scene uses the same projection and pointer field. Points and links
// derive stable positions from their vertex IDs without CPU uploads per frame.
export const shapes = `
uniform float scale;
uniform float aspectCorrection;
float hash(float n) {
  vec3 p = fract(vec3(n)*vec3(.1031,.1030,.0973));
  p += dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
vec3 node(float n) {
  float a = tau*hash(n+117.) + time*.08;
  float r = sqrt(hash(n+32.));
  return vec3(3.45*r*cos(a)+.37*sin(time*.53+n),
              2.55*r*sin(a)+.4*cos(time*.44+n*3.),sin(a+time*.3));
}
uniform highp usampler2D land;
vec3 vortex(float i, vec3 seed) {
  float r=1.13+3.2*seed.x*seed.x;
  if(i>=1600. && i<6100.) r=1.2+2.65*floor(seed.x*18.)/18.;
  float a=tau*seed.y-time*1.5/r;
  float z=sin(a);
  vec2 p=vec2(r*cos(a),.28*r*z+.24);
  // Bend the far side of the disk around the central shadow.
  if(z<0.) {
    float arch=sqrt(max(0.,1.35-p.x*p.x));
    p.y-=arch*(.84+.18*seed.x);
    if(mod(i,5.)<1.) p.y=-p.y*.79;
  }
  p.y+=(i<6100. ? .007 : .08)*(seed.z-.5)*r;
  light=(.32+.67*seed.z)*(1.-smoothstep(2.5,4.3,r))*(.68+.32*cos(41.*r-3.*a));
  if(i<1600.) {
    p=(1.02+.16*pow(seed.x,4.))*vec2(cos(a),sin(a));
    light=.42+.36*cos(a+1.);
  }
  p=mat2(.93,-.368,.368,.93)*p;
  gl_PointSize=scale*(2.1+2.7*seed.z);
  p.x*=aspectCorrection;
  return vec3(p,z);
}

vec3 jelly(float i, vec3 seed) {
  float pulse=sin(time*1.6), w=1.44+.15*pulse;
  vec3 p;
  if(i<5400.) {
    float a=tau*seed.x;
    float t=seed.y*1.57;
    if(i<1400.) t=1.57;
    else if(i<3000.) a=floor(seed.x*26.)*tau/26.;
    p=vec3(w*cos(a)*sin(t),-1.25-(1.46-.16*pulse)*cos(t)+.1*sin(9.*a)*sin(t),w*sin(a)*sin(t));
    light=(.34+.67*seed.z)*(.61+.34*sin(a));
  } else {
    float n=floor((i-5400.)/180.);
    float t=mod(i-5400.,180.)/180.;
    float a=n*2.4;
    float trail=t*(3.1+1.85*hash(n+29.));
    float wave=trail*2.35-time*1.6;
    p=vec3(w*cos(a)*(1.-.63*t)+.33*t*sin(wave+a)+.51*t*sin(wave*.64)+.43*t*cos(a*3.),
      -1.25+trail+.1*sin(9.*a),sin(a));
    light=(.24+.56*hash(n+18.))*(1.-t*t)*(.62+.38*sin(wave+a));
  }
  p.xy=mat2(.69,.724,-.724,.69)*p.xy+vec2(.28+.19*sin(time*.52),.08*pulse);
  gl_PointSize=scale*(2.+2.1*seed.z);
  return p;
}

vec3 storm(vec3 seed) {
  float u=fract(seed.x+time*(.043+.009*seed.y));
  float x=(u-.5)*8.3;
  float lane=floor(seed.y*6.);
  float wind=x*.97-time*.72+lane*.93;
  float y=.41*(lane-2.5)+.39*sin(wind)+.21*sin(2.*wind+lane)-.22*x;
  y+=(seed.z-.5)*pow(fract(seed.y*6.),2.)*(1.1+.84*sin(wind));
  light=smoothstep(0.,.15,min(u,1.-u))*(.12+.58*seed.z);
  gl_PointSize=scale*(1.8+2.1*seed.z);
  return vec3(x,y,lane*.25);
}

vec3 globe(float i) {
  float turn=time*.13-.28;
  float lat=asin(2.*fract((i+.5)/18000.)-1.);
  float lon=fract(i*.618034);
  float a=(lon-.5)*tau+turn;
  float r=2.49;
  ivec2 cell=ivec2(lon*256.,clamp((lat/tau*2.+.5)*128.,0.,127.));
  uint bits=texelFetch(land,ivec2(cell.x/8,cell.y),0).r;
  bool coast=(bits & (1u<<uint(cell.x%8)))!=0u;
  gl_PointSize=scale*(coast ? 3.45 : 1.75);
  light=coast ? .97 : .16;
  if(i>=18000.) {
    float arc=floor((i-18000.)/240.);
    float t=mod(i,240.)/240.;
    a=turn+arc*2.4+t*1.6;
    lat=mix(.84*sin(arc*3.3),.85*cos(arc*1.8),t);
    r+=.73*sin(t*3.14159);
    float spark=exp(-1200.*pow(abs(t-fract(time*.29+arc*.43)),2.));
    light=.32+spark;
    gl_PointSize=scale*(2.35+spark*7.);
  }
  vec3 p=r*vec3(sin(a)*cos(lat),-sin(lat),cos(a)*cos(lat));
  if(p.z<0.) light*=smoothstep(2.43,2.54,length(p.xy))*.46;
  if(i>=21840.) {
    p=vec3(2.5*cos(a),2.5*sin(a),0.);
    gl_PointSize=scale*3.;
    light=.66;
  }
  return p;
}

vec3 swarm(float i) {
  float u=fract(hash(i+96.)+time*.038);
  float x=(u-.5)*7.2;
  float wave=x*1.39-time*.68;
  float spread=.24+.88*pow(cos(wave),2.);
  float a=i*2.4+time;
  return vec3(x+spread*.46*sin(a),1.36*sin(wave)+spread*cos(a)*hash(i+32.),.6*sin(a));
}
vec3 flock(float i) {
  if(links) {
    float pair=floor(i*.5);
    float n=floor(pair/24.);
    vec3 a=swarm(n), b=swarm(mod(n+1.+mod(pair,24.)*7.,480.));
    light=.69*(1.-smoothstep(.16,.97,distance(a,b)));
    return mod(i,2.)<1. ? a : b;
  }
  gl_PointSize=scale*(2.5+7.5*pow(hash(i+25.),4.));
  return swarm(i);
}
vec3 shape() {
  float i=float(gl_VertexID);
  light=1.;
  if(scene==7) {
    vec3 p=globe(i);
    p.x*=aspectCorrection;
    return p;
  }
  if(scene==8) return flock(i);
  vec3 seed=vec3(hash(i+1.),hash(i+614.),hash(i+8132.));
  if(scene==4) return vortex(i,seed);
  if(scene==5) return jelly(i,seed);
  if(scene==6) return storm(seed);
  if(scene==2) {
    float h=seed.x, k=seed.y, j=seed.z;
    float r=3.7*pow(h,1.35);
    float a=mod(i,4.)*tau*.25+r*1.64-time*.16+(k-.5)*(.6+j);
    vec3 p=vec3(r*cos(a),r*.48*sin(a)+(j-.5)*.53,r*sin(a));
    p.xy=mat2(.91,-.414,.414,.91)*p.xy;
    light=.42+.76*k;
    gl_PointSize=scale*(2.4+4.2*pow(j,5.));
    return p;
  }
  if(links) {
    float pair=floor(i*.5);
    vec3 a=node(floor(pair/96.)), b=node(mod(pair,96.));
    light=.46*(1.-smoothstep(.25,1.34,distance(a,b)));
    return mod(i,2.)<1. ? a : b;
  }
  gl_PointSize=scale*(5.+8.*hash(i+33.));
  return node(i);

}
`;

export const shading = `
vec4 shade() {
  float ink=light;
  if(!links) {
    float r=length(gl_PointCoord-.5);
    ink*=exp(-30.*r*r)+.18*exp(-10.*r*r);
  }
  return vec4(vec3(1.,.76,.18)*ink,ink);
}
`;
