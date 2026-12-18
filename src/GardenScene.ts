import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { plantMeadow } from './MeadowFlowers'
import { createSkyFireflies, skyStarRadius } from './SkyFireflies'
import { addMeadowCreatures } from './MeadowCreatures'
import { heartCenter, heartDistance } from './HeartGarden'
import { addTrailMarkers, trailStops } from './GardenDetails'

export const initialProgress = .53
export const cameraPresets = ['Close-Up','Meadow','Aerial'] as const
export type CameraPreset = typeof cameraPresets[number]
const cameraShots = {
  'Close-Up': { eye: [-6.5,2.35,-7], target: [-12.5,6.6,-32], lens: 49, meadow: 0 },
  Meadow: { eye: [7,9.1,28], target: [0,7.2,0], lens: 44, meadow: 1 },
  Aerial: { eye: [13,32,20], target: [0,.3,-3], lens: 102, meadow: 0 },
} as const
export const moonImage = '/Mar07Moon.jpg'
export const moonOpacity = (progress: number) =>
  .12 + .60 * T.MathUtils.smoothstep(progress, .06, .56) + .28 * T.MathUtils.smoothstep(progress, .56, .94)
const moonRadius = .028
const tau = Math.PI * 2
const pond = { x: 4.5, z: -52, width: 12.4, length: 18, level: -.40 }
const valleyEdge = (x:number,z:number) => {
  const a=Math.atan2(z,x)
  return Math.min(275,240+28*Math.sin(a*3)+13*Math.cos(a*7))
}
const pathX = (z: number) => z * .17 + 6.2 * Math.sin(z * .048) + 3.4 * Math.sin(z * .021)
const pathHalf = (z: number) => 1.65 + .32 * Math.sin(z * .083 + .7) + .14 * Math.sin(z * .27)
const pondRadius = (x: number, z: number) => {
  const u = (x - pond.x) / pond.width, v = (z - pond.z) / pond.length
  const p = u + .24 * v + .16 * Math.sin(v * 3)
  return Math.hypot(p, v) + .037 * Math.sin(u * 7 - v * 2) + .028 * Math.cos(v * 8 + u * 4)
}
const rollingHeight = (x: number, z: number) =>
  1.28 * Math.sin(x * .046 + z * .023) * Math.cos(z * .038) +
  .87 * Math.sin(z * .073 + x * .018) + .42 * Math.cos(x * .145 - z * .053) +
  4.6 * Math.sin(x * .017 + z * .013) ** 2 * T.MathUtils.smoothstep(Math.hypot(x, z), 67, 240)
const terrainHeight = (x: number, z: number) => {
  const height = rollingHeight(x, z)
  if (Math.abs(x - pond.x) > pond.width * 1.9 || Math.abs(z - pond.z) > pond.length * 1.6) return height
  const radius = pondRadius(x,z)
  const bank = pond.level - 1.35 + 1.35 * radius ** 2
  return T.MathUtils.lerp(bank, height, T.MathUtils.smoothstep(radius, 1.15, 1.52))
}

const noise = `
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
float fbm(vec2 p) {
  return .55*noise(p)+.275*noise(p*2.07+17.1)+.12*noise(p*4.23-8.8)+.055*noise(p*8.69+37.2);
}
`

const gardenShape = `
float pathX(float z) { return z*.17+6.2*sin(z*.048)+3.4*sin(z*.021); }
float pathHalf(float z) { return 1.65+.32*sin(z*.083+.7)+.14*sin(z*.27); }
float trail(vec2 p) {
  return abs(p.x-pathX(p.y)) - pathHalf(p.y);
}
float waterRadius(vec2 p) {
  vec2 q=(p-vec2(${pond.x.toFixed(2)},${pond.z.toFixed(2)}))/vec2(${pond.width.toFixed(2)},${pond.length.toFixed(2)});
  return length(vec2(q.x+.24*q.y+.16*sin(q.y*3.),q.y))+.037*sin(q.x*7.-q.y*2.)+.028*cos(q.y*8.+q.x*4.);
}
`

const skyVertex = `
varying vec3 vDirection;
void main() {
  vDirection=position;
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position=clip.xyww;
}`

const skyFragment = `
uniform float uTime,uNight,uDusk,uProgress,uMoonOpacity;
uniform vec3 uHorizon,uZenith,uSun,uMoon;
uniform sampler2D uMoonPhoto;
varying vec3 vDirection;
${noise}

void main() {
  vec3 ray=normalize(vDirection);
  float altitude=ray.y;
  float east=pow(max(dot(normalize(vec3(ray.x,.02,ray.z)),normalize(vec3(uSun.x,.02,uSun.z))),0.),4.);
  vec3 afterglow=mix(vec3(.99,.61,.30),vec3(.94,.43,.36),uDusk);
  vec3 horizon=mix(uHorizon,afterglow,east*(1.-uNight)*.64);
  vec3 color=mix(horizon,uZenith,1.-exp(-max(0.,altitude)*3.85));
  vec2 ribbon=ray.xz/(max(.025,altitude)+.33)+vec2(uTime*.004,0.);
  vec2 skew=mat2(.82,.57,-.57,.82)*ribbon;
  float cloud=fbm(skew*vec2(2.4,7.5)+1.2*fbm(skew*vec2(3.8,4.6)));
  float thin=smoothstep(.49,.74,cloud)*smoothstep(.011,.11,altitude)*(1.-smoothstep(.53,.86,altitude));
  vec3 cloudColor=mix(mix(vec3(.97,.76,.57),vec3(.83,.42,.48),uDusk),vec3(.29,.34,.50),uNight);
  cloudColor=mix(cloudColor*.65,cloudColor,clamp(east+.23,0.,1.));
  color=mix(color,cloudColor,thin*.67);

  float galactic=dot(ray,normalize(vec3(-.46,.82,.55)));
  vec2 skyDust=vec2(dot(ray,vec3(.84,.47,.0)),dot(ray,vec3(.18,-.47,.86)));
  float dust=fbm(skyDust*9.)*.64+.36*fbm(skyDust*23.+1.8);
  float bandOffset=(galactic+.024*(dust-.5))/.084;
  float laneOffset=(galactic-.015)/.015;
  float band=exp(-bandOffset*bandOffset);
  float lane=1.-.54*exp(-laneOffset*laneOffset)*fbm(skyDust*19.);
  color+=vec3(.114,.129,.188)*band*lane*pow(dust,1.7)*uNight*smoothstep(.04,.27,altitude)*(1.-thin);

  float sunDistance=length(ray-uSun);
  float sunFade=1.-smoothstep(.22,.63,uProgress);
  color+=vec3(1.,.53,.22)*(.31*exp(-sunDistance*8.5)+
    (1.-smoothstep(.022,.025,sunDistance))*.66)*sunFade*(1.-thin*.5);

  float moonDistance=length(ray-uMoon);
  float halo=(.084*exp(-moonDistance*25.)+.066*exp(-moonDistance*61.))*uMoonOpacity;
  color+=vec3(.55,.68,.91)*halo*mix(.40,1.,max(uDusk*.66,uNight));
  float cometTime=mod(uTime+7.1,23.);
  if(cometTime<1.18 && uProgress>.88) {
    vec3 head=normalize(vec3(.13-cometTime*.24,.81-cometTime*.13,-1.));
    vec2 delta=ray.xy-head.xy;
    vec2 along=normalize(vec2(.24,.13));
    float tail=dot(delta,along),across=dot(delta,vec2(-along.y,along.x));
    float streak=exp(-abs(across)*1120.-max(0.,tail)*31.)*smoothstep(-.008,0.,tail)*(1.-smoothstep(.05,.19,tail));
    color+=vec3(.72,.84,1.)*streak*smoothstep(0.,.13,cometTime)*(1.-smoothstep(.73,1.18,cometTime))*step(ray.z,-.25);
  }
  color+=(hash(gl_FragCoord.xy)-.5)*.008;
  if(moonDistance<.034 && uMoonOpacity>.001) {
    vec3 tangent=normalize(cross(uMoon,vec3(0.,1.,0.)));
    vec3 up=cross(tangent,uMoon);
    vec2 face=vec2(dot(ray,tangent),dot(ray,up))/(${moonRadius}*dot(ray,uMoon));
    // Original 300×300 JPEG: optical center at (153,154), lunar radius about 130 pixels.
    vec2 uv=vec2(153.,146.)/300.+face*(130./300.);
    vec3 photo=texture2D(uMoonPhoto,uv).rgb;
    float r=length(face);
    float feather=clamp(fwidth(r)*.70,.007,.055);
    float disc=1.-smoothstep(1.003-feather,1.003+feather,r);
    float nearLimb=smoothstep(.965,.995,r);
    float luma=dot(photo,vec3(.2126,.7152,.0722));
    float edgeKey=mix(1.,smoothstep(.07,.31,luma),nearLimb);
    color=mix(color,photo,disc*edgeKey*uMoonOpacity);
  }
  gl_FragColor=vec4(color,1.);
}`

const starVertex = `
attribute vec3 aStar;
uniform float uTime,uPixels,uProgress;
varying vec3 vRay;
varying float vLight,vTint,vHero;
void main() {
  vRay=normalize(position);
  vTint=aStar.z;
  vHero=step(.88,aStar.x);
  float twinkle=.82+.18*sin(uTime*(.5+fract(aStar.y*31.)*1.65)+aStar.y*6.2831);
  float fade=smoothstep(.48,.92,uProgress)*smoothstep(.02,.23,vRay.y);
  vLight=mix(.15,.79,aStar.x)*mix(1.,twinkle,vHero)*fade;
  gl_PointSize=uPixels*mix(1.04,2.75,pow(aStar.x,3.));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const starFragment = `
uniform vec3 uMoon,uLettersCenter;
uniform float uMoonOpacity,uLettersRadius,uLettersDim;
varying vec3 vRay;
varying float vLight,vTint,vHero;
void main() {
  float r=length(gl_PointCoord-.5);
  float core=1.-smoothstep(.12,.46,r);
  float fringe=(1.-smoothstep(.22,.50,r))*.12*vHero;
  vec3 color=mix(vec3(.65,.77,1.),vec3(.94,.95,1.),smoothstep(.04,.58,vTint));
  color=mix(color,vec3(1.,.84,.65),smoothstep(.72,1.,vTint)*.79);
  float unobscured=mix(1.,smoothstep(.0274,.0288,length(vRay-uMoon)),uMoonOpacity);
  float lettering=1.-smoothstep(0.,uLettersRadius,length(normalize(vRay)-uLettersCenter));
  gl_FragColor=vec4(color,(core+fringe)*vLight*unobscured*(1.-lettering*uLettersDim));
}`

const landscapeVertex = `
varying vec3 vPoint,vNormal;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vPoint=p.xyz;
  vNormal=normalize(mat3(modelMatrix)*normal);
  #ifdef USE_INSTANCING
    p=modelMatrix*instanceMatrix*vec4(position,1.);
    vPoint=p.xyz;
    vNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
  #endif
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const landscapeFragment = `
uniform float uTime,uNight,uDusk,uLayer,uBase,uHeight;
uniform vec3 uFog,uSun,uRockDay,uRockNight;
varying vec3 vPoint,vNormal;
${noise}
${gardenShape}
void main() {
  vec3 normal=normalize(vNormal);
  vec3 sun=normalize(vec3(uSun.x,.48,uSun.z));
  float light=max(0.,dot(normal,sun));
  vec3 color;
  if(uLayer<0.) {
    vec2 field=vPoint.xz;
    float broad=fbm(field*.024);
    float detail=fbm(field*vec2(.46,.70));
    float blades=noise(field*4.1);
    float pattern=smoothstep(.24,.82,broad*.70+detail*.22+blades*.08);
    vec3 turf=mix(vec3(.095,.166,.064),vec3(.33,.437,.169),pattern);
    vec3 turfNight=mix(vec3(.023,.054,.062),vec3(.074,.168,.151),pattern);
    color=mix(turf,turfNight,uNight)*(.78+.28*light);
    if(uLayer>-1.5) {
      float drifts=sin(field.x*.065+sin(field.y*.079)*1.68)+.74*cos(field.y*.071-field.x*.04)+.28*sin(field.x*.17+field.y*.13);
      vec3 cover=mix(vec3(.49,.39,.15),vec3(.46,.47,.35),smoothstep(-.9,-.63,drifts));
      cover=mix(cover,vec3(.39,.33,.45),smoothstep(-.16,.12,drifts));
      cover=mix(cover,vec3(.27,.36,.49),smoothstep(.64,.93,drifts));
      cover=mix(cover,cover*vec3(.36,.47,.64),uNight);
      float driftDensity=smoothstep(.29,.72,noise(field*1.72)*.60+detail*.40);
      float planted=1.-smoothstep(212.,265.,length(field));
      color=mix(color,cover,(.06+.24*driftDensity)*planted*smoothstep(28.,103.,distance(cameraPosition,vPoint)));
      float mossFleck=noise(field*3.7)*.62+noise(field*.49)*.38;
      vec2 heartField=(field-vec2(${heartCenter.x.toFixed(2)},${heartCenter.z.toFixed(2)}))/vec2(13.,11.);
      float moss=(.22+.46*(1.-smoothstep(.63,1.25,length(heartField))))*smoothstep(.29,.75,mossFleck);
      color=mix(color,mix(vec3(.19,.275,.091),vec3(.043,.103,.069),uNight),moss*.64);
      float pathEdge=trail(field);
      if(pathEdge<.56 && abs(field.y)<226.) {
        float edge=pathEdge+(noise(field*2.2)-.5)*.42+(noise(field*.52)-.5)*.48;
        float wear=(1.-smoothstep(-.18,.35,edge))*(1.-smoothstep(177.,224.,abs(field.y)));
        float grit=noise(field*18.);
        vec2 chips=vec2((field.x-pathX(field.y))*4.7,field.y*4.);
        chips.x+=mod(floor(chips.y),2.)*.51;
        vec2 id=floor(chips);
        vec2 cell=(fract(chips)-.5)+vec2(hash(id+3.)-.5,hash(id+7.4)-.5)*.26;
        float pebble=1.-smoothstep(.27,.46,length(cell*vec2(.97,1.16)));
        float chip=pebble*step(.62,hash(id+2.1))*(.58+.25*grit);
        vec3 soil=mix(vec3(.32,.235,.155),vec3(.52,.407,.282),broad*.74+grit*.26);
        vec3 gravel=mix(vec3(.63,.55,.44),vec3(.37,.36,.31),hash(id));
        vec3 tread=mix(soil,gravel,chip);
        tread=mix(tread,tread*vec3(.31,.43,.56),uNight);
        color=mix(color,tread,wear*.98);
      }
      if(abs(field.x-${pond.x.toFixed(2)})<26. && abs(field.y-(${pond.z.toFixed(2)}))<32.) {
        float bank=(1.-smoothstep(.99,1.21,waterRadius(field)))*.85;
        vec3 shore=mix(vec3(.29,.245,.169),vec3(.079,.108,.115),uNight);
        color=mix(color,shore*(.86+.23*noise(field*4.9)),bank);
      }
    }
  } else if(uLayer>1.5) {
    color=mix(vec3(.085,.15,.133),vec3(.014,.034,.052),uNight)*(.83+.17*light);
  } else {
    float height=clamp((vPoint.y-uBase)/uHeight,0.,1.);
    float veins=fbm(vPoint.xz*.042+vec2(vPoint.y*.077,-vPoint.y*.126));
    float faceted=.71+.27*light+.16*veins;
    vec3 rock=mix(uRockDay,uRockNight,uNight)*faceted;
    vec3 lichen=mix(vec3(.39,.32,.31),vec3(.19,.24,.32),uNight);
    color=mix(rock,lichen,smoothstep(.68,.98,height)*(.18+.21*light));
    color*=.89+.11*smoothstep(.02,.44,height);
  }
  float depth=length(cameraPosition-vPoint);
  float mistBank=exp(-max(0.,vPoint.y-1.)*.26);
  float ribbons=fbm(vPoint.xz*.013+vec2(uTime*.022,-uTime*.012));
  float distant=smoothstep(108.,340.,depth);
  float veil=mistBank*mix(.32,1.45,smoothstep(.27,.76,ribbons))*distant;
  float density=mix(.00094,.00110,uNight);
  float fog=1.-exp(-depth*(density+.0034*veil));
  vec3 mist=uFog+mix(vec3(.075,.053,.049),vec3(.023,.039,.065),uNight)*mistBank;
  color=mix(color,mist,fog);
  color+=(hash(gl_FragCoord.xy)-.5)*.006;
  gl_FragColor=vec4(color,1.);
}`

const bladeVertex = `
attribute vec2 aBlade;
uniform float uTime;
varying vec3 vPoint;
varying vec3 vClump;
varying float vHeight,vVariation,vBend;
void main() {
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  vClump=(modelMatrix*instanceMatrix[3]).xyz;
  vVariation=aBlade.y;
  vHeight=aBlade.x;
  vec2 field=vClump.xz;
  float gust=sin(dot(field,vec2(.145,.091))-uTime*1.48);
  float roll=sin(dot(field,vec2(.073,-.19))-uTime*1.03+.9);
  float flutter=sin(uTime*3.1+aBlade.y*13.+dot(field,vec2(.62,.18)));
  float bend=.34+.32*gust+.17*roll+.09*flutter;
  float tall=length(instanceMatrix[1].xyz);
  p.xz+=(vec2(.87,.43)*bend+vec2(-.38,.71)*roll*.15)*aBlade.x*aBlade.x*.46*tall;
  p.y-=abs(bend)*.12*aBlade.x*aBlade.x*tall;
  vBend=gust;
  vPoint=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const bladeFragment = `
uniform float uNight,uDusk;
uniform vec3 uFog;
varying vec3 vPoint,vClump;
varying float vHeight,vVariation,vBend;
void main() {
  float patch=.5+.5*sin(vClump.x*.21+sin(vClump.z*.16)*2.1)*cos(vClump.z*.13-vClump.x*.05);
  float variety=clamp(vVariation*.68+patch*.32,0.,1.);
  vec3 dayRoot=vec3(.091,.155,.045);
  vec3 dayTip=mix(vec3(.31,.43,.12),vec3(.67,.67,.265),variety);
  vec3 darkRoot=vec3(.018,.041,.043);
  vec3 darkTip=mix(vec3(.063,.156,.14),vec3(.176,.309,.256),variety);
  float shade=smoothstep(.04,.99,vHeight);
  vec3 sunlit=mix(dayRoot,dayTip,shade)*mix(vec3(1.,1.,1.),vec3(.92,.82,.87),uDusk*.68);
  vec3 moonlit=mix(darkRoot,darkTip,shade);
  vec3 color=mix(sunlit,moonlit,uNight)*(1.+vBend*.11*shade);
  float depth=length(cameraPosition-vPoint);
  float low=exp(-max(0.,vPoint.y-1.)*.26);
  float density=mix(.00094,.00110,uNight)+.00225*low*smoothstep(108.,340.,depth);
  gl_FragColor=vec4(mix(color,uFog,1.-exp(-depth*density)),1.);
}`

const waterVertex = `
varying vec3 vPoint;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vPoint=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const waterFragment = `
uniform float uTime,uNight,uProgress,uMoonOpacity;
uniform vec3 uHorizon,uZenith,uMoon,uFog;
uniform sampler2D uMoonPhoto;
varying vec3 vPoint;
${noise}
${gardenShape}
void main() {
  vec2 p=vPoint.xz;
  float rim=waterRadius(p);
  if(rim>1.028) discard;
  vec3 eye=normalize(cameraPosition-vPoint);
  float wave1=sin(dot(p,vec2(.49,1.31))-uTime*.79);
  float wave2=cos(dot(p,vec2(-.86,2.1))+uTime*.57);
  float wave3=sin(dot(p,vec2(1.81,.57))-uTime*.41);
  vec3 N=normalize(vec3(wave1*.006+wave3*.003,1.,wave2*.007+wave1*.004));
  vec3 reflected=reflect(-eye,N);
  // Compress the reflected sky vertically on the shallow, near-horizon view.
  reflected=normalize(vec3(reflected.x,max(0.,reflected.y)*mix(3.05,1.,smoothstep(.13,.67,eye.y)),reflected.z));
  vec3 sky=mix(uHorizon,uZenith,1.-exp(-max(0.,reflected.y)*3.85));
  float silk=fbm(reflected.xz*vec2(5.5,18.)+vec2(uTime*.009,0.));
  sky=mix(sky,uHorizon,smoothstep(.46,.8,silk)*.26);
  vec3 depth=mix(vec3(.059,.119,.105),vec3(.018,.057,.072),uNight);
  float fresnel=.52+.39*pow(1.-max(0.,dot(eye,N)),4.);
  vec3 color=mix(depth,sky*.66,fresnel);
  vec2 starGrid=vec2(atan(reflected.x,reflected.z)*80.,reflected.y*98.);
  vec2 starCell=floor(starGrid);
  float random=hash(starCell+31.);
  vec2 starDot=vec2(hash(starCell+27.),hash(starCell-12.))*.68+.16;
  float star=(1.-smoothstep(.035,.19,length(fract(starGrid)-starDot)))*step(.964,random);
  color+=vec3(.56,.65,.81)*star*smoothstep(.56,.92,uProgress)*fresnel*.25;
  vec2 moonDelta=(reflected.xz-uMoon.xz)*vec2(1.5,1.);
  float spread=exp(-dot(moonDelta,moonDelta)*34.);
  float streak=exp(-dot(moonDelta*vec2(1.5,.49),moonDelta*vec2(1.5,.49))*410.);
  float ripple=.67+.33*sin(p.y*9.+p.x*1.5+wave1*1.8-uTime*1.6);
  color+=vec3(.47,.60,.82)*uMoonOpacity*(.11*spread+streak*(.12+.19*ripple));
  if(length(reflected-uMoon)<.043 && uMoonOpacity>.001) {
    vec3 tangent=normalize(cross(uMoon,vec3(0.,1.,0.)));
    vec3 up=cross(tangent,uMoon);
    vec2 disc=vec2(dot(reflected,tangent),dot(reflected,up))/${moonRadius};
    vec3 moon=texture2D(uMoonPhoto,vec2(153.,146.)/300.+disc*(130./300.)).rgb;
    float feather=1.-smoothstep(.89,1.026,length(disc));
    color+=moon*vec3(.59,.73,.94)*feather*uMoonOpacity*fresnel*(.17+.19*ripple);
  }
  float margin=smoothstep(.81,1.028,rim);
  color=mix(color,depth,margin*.81);
  color=mix(color,uFog,.075);
  gl_FragColor=vec4(color,1.);
}`

type Ridge = { radius: number; width: number; height: number; base: number; day: number[]; night: number[] }
const ridges: Ridge[] = [
  { radius: 272, width: 126, height: 12, base: 2, day: [.09,.155,.151], night: [.019,.049,.074] },
  { radius: 978, width: 248, height: 52, base: 4, day: [.32,.32,.45], night: [.10,.14,.235] },
]

function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function makeGrass(material: T.ShaderMaterial) {
  const random = rng(90372)
  const points: number[] = [], bladeData: number[] = [], indices: number[] = []
  for (let i = 0; i < 5; i++) {
    const base = points.length / 3
    const angle = i * 2.399 + random()*.4
    const rootX = Math.cos(angle)*(.04+i*.047), rootZ = Math.sin(angle)*(.04+i*.047)
    const tall = .37+random()*.32, width = .036+random()*.035
    const lean = .12+random()*.23, tone = random()
    for (const t of [0,.34,.70]) {
      const bend = t*t*lean
      const half = width*(1-t*.84)*.5
      for (const side of [-1,1]) {
        points.push(rootX+Math.cos(angle)*bend-Math.sin(angle)*half*side,t*tall,rootZ+Math.sin(angle)*bend+Math.cos(angle)*half*side)
        bladeData.push(t,tone)
      }
    }
    points.push(rootX+Math.cos(angle)*lean,tall,rootZ+Math.sin(angle)*lean)
    bladeData.push(1,tone)
    indices.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4,base+3,base+5,base+4,base+4,base+5,base+6)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('aBlade',new T.Float32BufferAttribute(bladeData,2))
  geometry.setIndex(indices)
  const batch: T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>[] = []
  const dummy = new T.Object3D()
  const tile = 26
  const root: [number,number,number][] = []
  for (let iz=-11;iz<11;iz++) {
    for (let ix=-11;ix<11;ix++) {
      const cx = (ix+.5)*tile, cz = (iz+.5)*tile
      const distance = Math.hypot(cx,cz)
      if (distance>289) continue
      const density = T.MathUtils.lerp(1.56,.19,T.MathUtils.smoothstep(distance,35,147))
      root.length = 0
      for (let i=0;i<Math.ceil(tile*tile*density);i++) {
        const x=cx+(random()-.5)*tile, z=cz+(random()-.5)*tile
        if (Math.hypot(x,z)>valleyEdge(x,z)+8) continue
        const edge=Math.abs(x-pathX(z))-pathHalf(z)
        if (edge<.15+random()*.35 && Math.abs(z)<220 && (edge<-.12 || random()<.91)) continue
        const nearPond = Math.abs(x-pond.x)<26 && Math.abs(z-pond.z)<32
        const shore = nearPond ? pondRadius(x,z) : 3
        if (shore<1.043) continue
        const swell=.5+.5*Math.sin(x*.34+Math.sin(z*.19)*2.8)*Math.cos(z*.26-x*.09)
        const heart=heartDistance(x,z)
        if(Math.abs(heart)<.44) continue
        const height=(.38+random()**1.55*.86+swell*.55)*(shore<1.19?1.23:1)*(heart<0?.49:1)
        root.push([x,z,height])
      }
      if (!root.length) continue
      const clumps=new T.InstancedMesh(geometry,material,root.length)
      root.forEach(([x,z,height],i) => {
        dummy.position.set(x-cx,terrainHeight(x,z)-.053,z-cz)
        dummy.rotation.set((random()-.5)*.14,random()*tau,(random()-.5)*.14)
        const spread=.56+random()*.78
        dummy.scale.set(spread,height,spread)
        dummy.updateMatrix()
        clumps.setMatrixAt(i,dummy.matrix)
      })
      clumps.position.set(cx,0,cz)
      clumps.computeBoundingSphere()
      if (clumps.boundingSphere) clumps.boundingSphere.radius+=1.6
      batch.push(clumps)
    }
  }
  return batch
}

function makeRidge(layer: Ridge, index: number) {
  const random = rng(1459 + index * 711)
  const sections = 420, slopes = 24
  const vertices: number[] = [], faces: number[] = []
  const count = 12 + index * 3
  const peaks = Array.from({ length: count }, (_, i) => ({
    angle: (i + random() * .72) * tau / count + index * .16,
    height: .32 + random() ** .68 * .72,
    width: (.62 + random() * 1.15) * Math.PI / count,
    lean: .63 + random() * .83,
  }))
  const sample = (a: number, s: number, out: T.Vector3) => {
    const radius = layer.radius + 28 * Math.sin(a * 3 + index) + 13 * Math.cos(a * 7 - index) +
      s * layer.width * (.55 + .14 * Math.sin(a * 5 + index))
    const bend = a + s * (.115 * Math.sin(a * 5 + index) + .035)
    let summit = 0
    for (const peak of peaks) {
      const angle = bend - peak.angle
      const d = Math.atan2(Math.sin(angle), Math.cos(angle))
      const side = d < 0 ? peak.lean : 2 - peak.lean * .71
      const shoulder = Math.exp(-Math.pow(Math.abs(d) / (peak.width * side), index === 0 ? 2.1 : 1.33))
      summit = index === 0 ? summit + peak.height * shoulder * .73 : Math.max(summit, peak.height * shoulder)
    }
    const texture = index === 0 ? .022 * Math.sin(a * 17 + s * 5) :
      .045 * Math.sin(a * 37 + s * 7) * Math.sin(a * 22 - s * 4) + .019 * Math.cos(a * 81 + s * 9)
    const roll = Math.pow(Math.max(0, .5 + .5 * Math.cos(s * Math.PI)), index === 0 ? .74 : .98)
    return out.set(Math.cos(a) * radius, layer.base - 5 + layer.height * roll * (.20 + summit * .81 + texture), Math.sin(a) * radius)
  }
  const point = new T.Vector3()
  for (let j = 0; j < sections; j++) {
    const a = j / sections * tau
    for (let k = 0; k <= slopes; k++) {
      const s = k / slopes * 2 - 1
      sample(a, s, point)
      vertices.push(point.x, point.y, point.z)
      if (k < slopes) {
        const p = j * (slopes + 1) + k
        const q = ((j + 1) % sections) * (slopes + 1) + k
        faces.push(p, q, p + 1, q, q + 1, p + 1)
      }
    }
  }
  const result = new T.BufferGeometry()
  result.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  result.setIndex(faces)
  result.computeVertexNormals()
  return { geometry: result, sample }
}

function makePines(front: ReturnType<typeof makeRidge>, material: T.ShaderMaterial) {
  const geometry = new T.BufferGeometry()
  const coords: number[] = [], indices: number[] = []
  const tiers = [[.34,.20,.65], [.27,.43,.87], [.19,.65,1.08]]
  for (const [radius, base, tip] of tiers) {
    const start = coords.length / 3
    coords.push(0,tip,0)
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * tau
      const edge = radius * (i % 2 ? .72 : 1)
      coords.push(Math.cos(a)*edge,base+(i % 2 ? .08 : 0),Math.sin(a)*edge)
      indices.push(start,start+1+(i+1)%8,start+1+i)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const random = rng(38519)
  const clusters = 124, members = 24
  const trees = new T.InstancedMesh(geometry, material, clusters * members)
  const dummy = new T.Object3D()
  for (let i = 0; i < clusters; i++) {
    const a = (i + random() * .86) * tau / clusters
    const spread = .014 + random()*.031, slope = -.34 + random()*.42
    for (let j = 0; j < members; j++) {
      front.sample(a+(random()-.5)*spread, slope+(random()-.5)*.48, dummy.position)
      dummy.position.y = Math.max(dummy.position.y, terrainHeight(dummy.position.x,dummy.position.z)) - .48
      const size = 1.25 + random() ** .72 * 3.65
      dummy.rotation.y = random()*tau
      dummy.scale.set(size*(.58+random()*.36),size,size*(.58+random()*.36))
      dummy.updateMatrix()
      trees.setMatrixAt(i*members+j,dummy.matrix)
    }
  }
  return trees
}

function makeStars() {
  const random = rng(88717)
  const positions: number[] = [], attributes: number[] = []
  const count = 19500
  for (let i = 0; i < count; i++) {
    const y = random(), a = random()*tau, circle = Math.sqrt(1-y*y)*skyStarRadius
    positions.push(Math.cos(a)*circle,y*skyStarRadius,Math.sin(a)*circle)
    const strength = i < 280 ? .89+random()*.11 : .14+random()**1.7*.66
    attributes.push(strength,random(),random())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('aStar', new T.Float32BufferAttribute(attributes, 3))
  return geometry
}

const rgb = (c: number[]) => new T.Color().setRGB(c[0], c[1], c[2])
const colors = {
  horizon: [[.79,.67,.52],[.70,.46,.51],[.205,.266,.392]].map(rgb),
  zenith: [[.22,.43,.60],[.091,.13,.257],[.018,.033,.082]].map(rgb),
  fog: [[.61,.60,.59],[.58,.465,.56],[.175,.224,.345]].map(rgb),
}

export function createLandscape(host: HTMLElement, onAvailability: (ready: boolean) => void, onMoonError: () => void, onFlowerError: (id:string) => void) {
  let renderer: T.WebGLRenderer
  try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) }
  catch { return null }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  const canvas = renderer.domElement
  canvas.className = 'block size-full'
  canvas.setAttribute('aria-hidden', 'true')
  host.appendChild(canvas)

  const world = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1, .15, 2350)
  camera.position.fromArray(cameraShots.Meadow.eye)
  const orbit = new OrbitControls(camera, canvas)
  orbit.target.fromArray(cameraShots.Meadow.target)
  orbit.enablePan = false
  orbit.enableDamping = false
  orbit.rotateSpeed = .36
  orbit.zoomSpeed = .69
  orbit.minDistance = .75
  orbit.maxDistance = 155
  orbit.minPolarAngle = .12
  orbit.maxPolarAngle = 2.72
  orbit.zoomToCursor = true
  orbit.touches.ONE = T.TOUCH.ROTATE
  orbit.touches.TWO = T.TOUCH.DOLLY_ROTATE
  orbit.update()

  const uTime = { value: 0 }, uNight = { value: 0 }, uDusk = { value: 0 }, uProgress = { value: 0 }
  const uHorizon = { value: new T.Color() }, uZenith = { value: new T.Color() }, uFog = { value: new T.Color() }
  const uSun = { value: new T.Vector3() }
  const uMoon = { value: new T.Vector3() }
  const uMoonOpacity = { value: 0 }
  let moonReady = false, disposed = false
  const moonPhoto = new T.TextureLoader().load(moonImage, texture => {
    if (disposed) texture.dispose()
    else moonReady = true
  }, undefined, () => { if (!disposed) onMoonError() })
  // The sky shader writes display-space color; preserve the JPEG's original RGB values.
  moonPhoto.colorSpace = T.NoColorSpace
  moonPhoto.minFilter = T.LinearMipmapLinearFilter
  moonPhoto.magFilter = T.LinearFilter
  const skyMesh = new T.Mesh(
    new T.SphereGeometry(1800, 48, 32),
    new T.ShaderMaterial({
      vertexShader: skyVertex, fragmentShader: skyFragment,
      uniforms: { uTime, uNight, uDusk, uProgress, uHorizon, uZenith, uSun, uMoon, uMoonOpacity, uMoonPhoto: { value: moonPhoto } },
      side: T.BackSide, depthTest: false, depthWrite: false,
    }),
  )
  skyMesh.frustumCulled = false
  skyMesh.renderOrder = -100
  world.add(skyMesh)
  const fireflies=createSkyFireflies(world,renderer.getPixelRatio(),uMoon)
  const stars = new T.Points(makeStars(), new T.ShaderMaterial({
    vertexShader: starVertex, fragmentShader: starFragment,
    uniforms: { uTime, uProgress, uMoon, uMoonOpacity, ...fireflies.starMask, uPixels: { value: renderer.getPixelRatio() } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }))
  stars.frustumCulled = false
  stars.renderOrder=-2
  world.add(stars)

  const landscapeMaterial = (index: number, layer?: Ridge) => new T.ShaderMaterial({
    vertexShader: landscapeVertex, fragmentShader: landscapeFragment,
    side: T.DoubleSide,
    uniforms: {
      uTime, uNight, uDusk, uFog, uSun,
      uLayer: { value: index }, uBase: { value: layer?.base ?? 0 }, uHeight: { value: layer?.height ?? 1 },
      uRockDay: { value: rgb(layer?.day ?? [0,0,0]) }, uRockNight: { value: rgb(layer?.night ?? [0,0,0]) },
    },
  })
  const floor = new T.PlaneGeometry(560, 560, 200, 200).rotateX(-Math.PI / 2)
  const pos = floor.getAttribute('position')
  const concentrate = (value: number) => value*(.25+.75*(value/280)**2)
  for (let i = 0; i < pos.count; i++) {
    const x=concentrate(pos.getX(i)), z=concentrate(pos.getZ(i))
    pos.setXYZ(i,x,terrainHeight(x,z),z)
  }
  floor.computeVertexNormals()
  const basinBed = new T.CircleGeometry(1350, 128).rotateX(-Math.PI / 2).translate(0, -11, 0)
  const groundMaterial = landscapeMaterial(-1)
  const twoRings = ridges.map(makeRidge)
  const grass = makeGrass(new T.ShaderMaterial({
    vertexShader: bladeVertex, fragmentShader: bladeFragment, side: T.DoubleSide,
    uniforms: { uTime, uNight, uDusk, uFog },
  }))
  const water = new T.Mesh(
    new T.PlaneGeometry(pond.width*3,pond.length*2.3).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      vertexShader: waterVertex, fragmentShader: waterFragment,
      uniforms: { uTime, uNight, uProgress, uHorizon, uZenith, uMoon, uFog, uMoonOpacity, uMoonPhoto:{value:moonPhoto} },
    }),
  )
  water.position.set(pond.x,pond.level,pond.z)
  const terrainMeshes = [
    new T.Mesh(floor, groundMaterial),
    new T.Mesh(basinBed, landscapeMaterial(-2)),
    ...twoRings.map(({ geometry }, i) => new T.Mesh(geometry, landscapeMaterial(i, ridges[i]))),
    makePines(twoRings[0], landscapeMaterial(2)),
    water,
    ...grass,
  ]
  terrainMeshes.forEach(mesh => world.add(mesh))
  const markers=addTrailMarkers(world,terrainHeight,pathX)
  const flowers=plantMeadow(world,{
    uTime,uProgress,uNight,uDusk,uFog,terrainHeight,pond,pondRadius,valleyEdge,
    trailClearance:(x,z)=>Math.abs(z)<224?Math.abs(x-pathX(z))-pathHalf(z):Infinity,
    onAssetError:onFlowerError,
  })
  const creatures=addMeadowCreatures(world,
    (x,z)=>pondRadius(x,z)<1 ? Math.max(terrainHeight(x,z),pond.level) : terrainHeight(x,z),
    pond,{uTime,uProgress,uDusk,uFog,pixelRatio:renderer.getPixelRatio()},
  )

  let aspect = 1, lastFov = 0, lost = false
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    aspect = w / h
    renderer.setSize(w, h, false)
    fireflies.resize(aspect,w)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  const onLost = (event: Event) => { event.preventDefault(); lost = true; onAvailability(false) }
  const onRestored = () => { lost = false; onAvailability(true) }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  const offset = new T.Vector3()
  const spherical = new T.Spherical()
  const view = new T.Vector3(), aim = new T.Vector3(), orbitRotation = new T.Quaternion()
  let meadowMix=1, shotLens=44, lens=1,lensGoal=1
  let flight:{eye:T.Vector3;target:T.Vector3;lens:number;mix:number;toEye:T.Vector3;toTarget:T.Vector3;toLens:number;toMix:number;duration:number;start:number|null}|null=null
  let activeStop=-1,hoverStop=-1
  const glide=(toEye:T.Vector3,toTarget:T.Vector3,toLens:number,toMix:number,duration:number)=>{
    flight={eye:camera.position.clone(),target:orbit.target.clone(),lens:shotLens,mix:meadowMix,toEye,toTarget,toLens,toMix,duration,start:null}
  }
  const interrupt=()=>{flight=null;lensGoal=lens}
  let interacting=false,lastDistance=0,lastDraw=0
  const startInteraction=()=>{interacting=true;interrupt();lastDistance=camera.position.distanceTo(orbit.target)}
  const endInteraction=()=>{interacting=false}
  orbit.addEventListener('start',startInteraction)
  orbit.addEventListener('end',endInteraction)
  const raycaster=new T.Raycaster(),screen=new T.Vector2(),pickCamera=new T.PerspectiveCamera()
  const setRay=(x:number,y:number)=>{
    const bounds=canvas.getBoundingClientRect()
    screen.set((x-bounds.left)*2/bounds.width-1,1-(y-bounds.top)*2/bounds.height)
    raycaster.setFromCamera(screen,pickCamera)
  }
  const stopAt=(x:number,y:number)=>{
    setRay(x,y)
    const hit=raycaster.intersectObjects(markers.hits,false)[0]
    if(!hit)return -1
    const groundHit=raycaster.intersectObject(terrainMeshes[0],false)[0]
    return groundHit&&groundHit.distance+.30<hit.distance?-1:hit.object.userData.stop as number
  }
  const moveToStop=(i:number)=>{
    const z=trailStops[i],x=pathX(z)
    activeStop=i;lensGoal=1
    const forwardZ=z-7, forwardX=pathX(forwardZ)
    glide(new T.Vector3(x,terrainHeight(x,z)+1.72,z),new T.Vector3(forwardX,terrainHeight(x,z)+1.77,forwardZ),58,0,1.2)
  }
  const zoom=(factor:number)=>{
    flight=null
    lensGoal=T.MathUtils.clamp(lensGoal*factor,.26,1.52)
  }
  const inspect=(x:number,y:number)=>{
    setRay(x,y)
    const hits=raycaster.intersectObjects([terrainMeshes[0],water],false)
    const hit=hits.find(item=>item.object!==water||pondRadius(item.point.x,item.point.z)<1)
    activeStop=-1
    if(hit){
      const target=hit.point.clone().addScaledVector(T.Object3D.DEFAULT_UP,.33)
      const eye=camera.position.clone().lerp(target,.62)
      eye.y=Math.max(eye.y,terrainHeight(eye.x,eye.z)+1.12,pondRadius(eye.x,eye.z)<1?pond.level+1.12:-Infinity)
      eye.clampLength(0,178)
      lensGoal=Math.max(.56,lensGoal*.86)
      glide(eye,target,Math.min(shotLens,57),0,.72)
    } else {
      lensGoal=Math.max(.26,lensGoal*.67)
      glide(camera.position.clone(),raycaster.ray.at(Math.max(4,camera.position.distanceTo(orbit.target)),new T.Vector3()),shotLens,0,.72)
    }
  }
  const pointers=new Set<number>()
  let down:{id:number;x:number;y:number}|null=null,lastTap:{x:number;y:number;t:number}|null=null
  const pointerDown=(e:PointerEvent)=>{
    pointers.add(e.pointerId)
    down=pointers.size===1&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
  }
  const pointerMove=(e:PointerEvent)=>{
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8){down=null;lastTap=null}
    if(pointers.size===0&&e.pointerType==='mouse'){
      hoverStop=stopAt(e.clientX,e.clientY)
      canvas.style.cursor=hoverStop>=0?'pointer':''
    }
  }
  const pointerUp=(e:PointerEvent)=>{
    pointers.delete(e.pointerId)
    const click=down?.id===e.pointerId;down=null
    if(!click||pointers.size)return
    const i=stopAt(e.clientX,e.clientY)
    if(i>=0){lastTap=null;moveToStop(i);return}
    const t=performance.now()
    if(lastTap&&t-lastTap.t<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24){
      lastTap=null;inspect(e.clientX,e.clientY)
    }else lastTap={x:e.clientX,y:e.clientY,t}
  }
  const pointerCancel=(e:PointerEvent)=>{pointers.delete(e.pointerId);down=null;lastTap=null}
  const pointerLeave=()=>{hoverStop=-1;canvas.style.cursor=''}
  const wheel=(e:WheelEvent)=>{
    e.preventDefault();e.stopImmediatePropagation()
    const unit=e.deltaMode===1?16:e.deltaMode===2?160:1
    zoom(Math.exp(T.MathUtils.clamp(e.deltaY*unit*.002,-.26,.26)))
  }
  canvas.addEventListener('pointerdown',pointerDown)
  canvas.addEventListener('pointermove',pointerMove)
  canvas.addEventListener('pointerup',pointerUp)
  canvas.addEventListener('pointercancel',pointerCancel)
  canvas.addEventListener('pointerleave',pointerLeave)
  canvas.addEventListener('wheel',wheel,{capture:true,passive:false})
  const stageColor = (target: T.Color, palette: T.Color[]) =>
    target.copy(palette[0]).lerp(palette[1], uDusk.value).lerp(palette[2], uNight.value)
  return {
    hero(){
      if(interacting)return false
      activeStop=-1;lensGoal=1
      const eye=new T.Vector3(-.8,8.35,19.6)
      const heading=new T.Vector3(-.164,.17,-.97)
      glide(eye,eye.clone().addScaledVector(heading,30),aspect<.72?80:66,0,1.8)
      return true
    },
    zoomIn(){zoom(.80)},
    zoomOut(){zoom(1.25)},
    setPreset(next:CameraPreset) {
      if(interacting) return
      activeStop=-1;lensGoal=1
      const shot=cameraShots[next]
      glide(new T.Vector3().fromArray(shot.eye),new T.Vector3().fromArray(shot.target),shot.lens,shot.meadow,1.2)
    },
    nudge(key: string) {
      if(key==='+'||key==='='){zoom(.80);return}
      if(key==='-'){zoom(1.25);return}
      if(key===']'||key==='['){
        moveToStop(activeStop<0?(key===']'?0:trailStops.length-1):(activeStop+(key===']'?1:trailStops.length-1))%trailStops.length)
        return
      }
      interrupt()
      spherical.setFromVector3(offset.copy(camera.position).sub(orbit.target))
      if (key === 'ArrowLeft') spherical.theta -= .115
      if (key === 'ArrowRight') spherical.theta += .115
      if (key === 'ArrowUp') spherical.phi -= .048
      if (key === 'ArrowDown') spherical.phi += .048
      spherical.phi = T.MathUtils.clamp(spherical.phi, orbit.minPolarAngle, orbit.maxPolarAngle)
      spherical.radius = T.MathUtils.clamp(spherical.radius, orbit.minDistance, orbit.maxDistance)
      camera.position.copy(offset.setFromSpherical(spherical)).add(orbit.target)
      orbit.update()
    },
    draw(time: number, progress: number, reducedMotion: boolean, reveal=-1) {
      if (lost) return
      if(flight) {
        flight.start??=time
        const eased=reducedMotion?1:T.MathUtils.smoothstep(time-flight.start,0,flight.duration)
        camera.position.lerpVectors(flight.eye,flight.toEye,eased)
        orbit.target.lerpVectors(flight.target,flight.toTarget,eased)
        shotLens=T.MathUtils.lerp(flight.lens,flight.toLens,eased)
        meadowMix=T.MathUtils.lerp(flight.mix,flight.toMix,eased)
        camera.lookAt(orbit.target)
        if(eased===1) flight=null
      } else orbit.update()
      const radial=Math.hypot(camera.position.x,camera.position.z)
      if(radial>178){
        const dx=camera.position.x*(178/radial-1),dz=camera.position.z*(178/radial-1)
        camera.position.x+=dx; camera.position.z+=dz
        orbit.target.x+=dx; orbit.target.z+=dz
      }
      const {x,z}=camera.position
      const clearance = Math.max(terrainHeight(x,z),pondRadius(x,z)<1?pond.level:-Infinity) + T.MathUtils.lerp(.9,2.35,meadowMix)
      if (camera.position.y < clearance) {
        camera.position.y = clearance
        camera.lookAt(orbit.target)
      }
      const distance = camera.position.distanceTo(orbit.target)
      if(pointers.size>1 && lastDistance>.1)lensGoal=T.MathUtils.clamp(lensGoal*(distance/lastDistance)**.45,.26,1.52)
      lastDistance=distance
      lens=reducedMotion?lensGoal:T.MathUtils.damp(lens,lensGoal,12,Math.min(.07,Math.max(0,time-lastDraw)))
      lastDraw=time
      const mobile=1-T.MathUtils.smoothstep(aspect,.52,1.27)
      const meadowFov=T.MathUtils.lerp(35,61,T.MathUtils.clamp((distance-9)/56,0,1))+mobile*12
      const base=T.MathUtils.lerp(shotLens+mobile*(shotLens>78?4:9),meadowFov,meadowMix)
      const fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(base*.5))*lens))
      if (Math.abs(fov - lastFov) > .02) {
        camera.fov = fov
        camera.updateProjectionMatrix()
        lastFov = fov
      }
      skyMesh.position.copy(camera.position)
      stars.position.copy(camera.position)
      const animationTime=reducedMotion?0:time
      uTime.value = animationTime
      uProgress.value = progress
      uDusk.value = T.MathUtils.smoothstep(progress, .05, .52)
      uNight.value = T.MathUtils.smoothstep(progress, .46, .92)
      stageColor(uHorizon.value, colors.horizon)
      stageColor(uZenith.value, colors.zenith)
      stageColor(uFog.value, colors.fog)
      uSun.value.set(-.43, .195 - progress * .33, -.89).normalize()
      // Keep a low, consistent skyline while preserving full azimuth and a little elevation control.
      const vertical = Math.tan(T.MathUtils.degToRad(camera.fov * .5))
      camera.getWorldDirection(view)
      orbitRotation.copy(camera.quaternion)
      const ownPitch=Math.asin(view.y)
      const pitch=T.MathUtils.lerp(ownPitch,Math.atan(vertical*.59)+ownPitch*.72,meadowMix)
      aim.set(view.x,0,view.z).normalize().multiplyScalar(Math.cos(pitch))
      aim.y = Math.sin(pitch)
      camera.lookAt(aim.add(camera.position))
      // Anchor to the initial landscape heading so the moon leaves the frame naturally when orbiting away.
      const right = Math.min(.435, aspect * .215)
      uMoon.value.set(-.243+.97*right, .385+progress*.066, -.97-.243*right).normalize()
      uMoonOpacity.value = moonReady ? moonOpacity(progress) : 0
      flowers.draw()
      fireflies.draw(animationTime,reveal,reducedMotion,camera.position)
      creatures.draw(animationTime,progress)
      markers.draw(animationTime,hoverStop,activeStop)
      renderer.render(world, camera)
      pickCamera.copy(camera,false)
      pickCamera.updateMatrixWorld()
      camera.quaternion.copy(orbitRotation)
    },
    dispose() {
      disposed = true
      moonPhoto.dispose()
      flowers.dispose()
      fireflies.dispose()
      creatures.dispose()
      markers.dispose()
      orbit.removeEventListener('start',startInteraction)
      orbit.removeEventListener('end',endInteraction)
      orbit.dispose()
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      canvas.removeEventListener('pointerdown',pointerDown)
      canvas.removeEventListener('pointermove',pointerMove)
      canvas.removeEventListener('pointerup',pointerUp)
      canvas.removeEventListener('pointercancel',pointerCancel)
      canvas.removeEventListener('pointerleave',pointerLeave)
      canvas.removeEventListener('wheel',wheel,true)
      canvas.remove()
      const meshes = [skyMesh, stars, ...terrainMeshes]
      for (const mesh of terrainMeshes) if (mesh instanceof T.InstancedMesh) mesh.dispose()
      new Set(meshes.map(mesh => mesh.geometry)).forEach(geometry => geometry.dispose())
      new Set(meshes.map(mesh => mesh.material)).forEach(material => material.dispose())
      renderer.dispose()
    },
  }
}
