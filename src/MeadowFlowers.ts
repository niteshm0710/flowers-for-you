import * as T from 'three'
import { heartBand, heartCenter, heartDistance, heartFlowers, plantHeart, plantUnderstory } from './HeartGarden'
import { chamomileSites, plantSunflowerCorner, sunflowerSites } from './SunflowerCorner'

// The transparent cutouts preserve the petal and foliage pixels from the two reference sheets.
export const flowerSpecies = [
  { id:'rose', ratio:432/513, height:1.83, glow:[1,.18,.35], rim:.48 },
  { id:'peony', ratio:455/519, height:2.12, glow:[1,.32,.67], rim:.43 },
  { id:'ranunculus', ratio:421/517, height:1.49, glow:[1,.46,.31], rim:.40 },
  { id:'marigold', ratio:390/505, height:1.38, glow:[1,.45,.09], rim:.46 },
  { id:'cosmos', ratio:399/515, height:1.76, glow:[1,.38,.74], rim:.43 },
  { id:'lotus', ratio:478/488, height:1.17, glow:[1,.25,.62], rim:.36 },
  { id:'trumpet-lily', ratio:493/498, height:1.94, glow:[.69,.85,1], rim:.29 },
  { id:'tulip', ratio:319/485, height:1.67, glow:[1,.28,.32], rim:.56 },
  { id:'iris', ratio:430/481, height:1.94, glow:[.31,.46,1], rim:.28 },
  { id:'meadow-wildflowers', ratio:441/486, height:1.10, glow:[.72,.72,.94], rim:.27 },
  { id:'hydrangea', ratio:538/536, height:2.33, glow:[.38,.69,1], rim:.36 },
  { id:'dahlia', ratio:403/539, height:1.97, glow:[1,.31,.37], rim:.39 },
  { id:'moth-orchid', ratio:560/523, height:2.00, glow:[.97,.78,1], rim:.33 },
  { id:'forget-me-not', ratio:466/524, height:.82, glow:[.33,.69,1], rim:.36 },
  { id:'glowing-bluebell', ratio:420/515, height:1.59, glow:[.15,.71,1], rim:.34 },
] as const
type Species = typeof flowerSpecies[number]
type FlowerId = Species['id']
export const flowerImage = (id: FlowerId) => `/flowers/${id}.webp`

type Uniform<T> = { value: T }
type Garden = {
  uTime:Uniform<number>; uProgress:Uniform<number>; uNight:Uniform<number>; uDusk:Uniform<number>; uFog:Uniform<T.Color>;
  terrainHeight:(x:number,z:number)=>number;
  trailClearance:(x:number,z:number)=>number;
  pond:{x:number;z:number;width:number;length:number;level:number};
  pondRadius:(x:number,z:number)=>number;
  valleyEdge:(x:number,z:number)=>number;
  onAssetError:(id:FlowerId)=>void;
}
type Patch = readonly [FlowerId, x:number, z:number, width:number, length:number, count:number, angle:number]
const trailPlanting: Patch[] = [
  ['hydrangea',-4,-12.7,3.3,4.8,23,-.25], ['dahlia',-12.9,-20,4.6,4.9,23,.41],
  ['moth-orchid',17.5,-23,5.3,7.8,34,-.29], ['forget-me-not',13,-11,5.8,5.1,58,.3],
  ['glowing-bluebell',15,-37,5.3,7.9,39,-.36], ['hydrangea',-26,-38,6.5,7.7,34,.33],
  ['moth-orchid',-5,-39,4.4,4.8,24,.31], ['forget-me-not',-20,-29,5.7,6.7,57,-.24],
  ['dahlia',19,-51,5.8,8.1,36,.34], ['glowing-bluebell',-9,-62,6.2,6.5,35,.22],
  ['rose',-11,-13,3.6,4.7,21,-.18], ['peony',-4,-13.2,2.4,4.7,19,.36],
  ['trumpet-lily',-3.5,-17.6,2.3,4.6,16,.15], ['cosmos',-13.9,-10.7,2.7,4.4,23,.25],
  ['rose',-13,-19,6,8,62,-.35], ['peony',.1,-22,7.1,8.4,62,.42],
  ['iris',-3.9,-25,4.6,7.7,52,.45], ['marigold',-19.6,-29,8.3,7.2,72,-.44],
  ['tulip',6.7,-31,5,9,53,.35], ['cosmos',-22,-43,8,11,77,-.35],
  ['ranunculus',-11.5,-37,4.9,8,61,.44], ['trumpet-lily',11,-43,5.3,10,64,.45],
  ['meadow-wildflowers',-7.8,-17,3,12,60,.51], ['meadow-wildflowers',1.5,-34,3.7,14,59,-.62],
  ['peony',-29,-47,8.5,7,64,.4], ['marigold',20,-55,9,11,68,.34],
  ['iris',-9.5,-56,5,10,60,-.6], ['rose',-27,-66,9,12,72,.36],
  ['cosmos',13,-74,10,9,65,-.44], ['ranunculus',-4,-78,10,9,64,.47],
]
const lotusPlanting: Patch[] = [
  ['lotus',1.5,-43,3.4,2.1,18,.6], ['lotus',7.3,-48,3.7,3.7,18,-.2],
  ['lotus',-.35,-54,3.2,3,14,.42], ['lotus',5.8,-59,3.5,3,13,-.36],
]

function randomSource() {
  let value = 72211
  return () => {
    value = (Math.imul(value,1664525)+1013904223) >>> 0
    return value/4294967296
  }
}

const vertex = `
attribute vec3 aPetalSeed;
attribute float aBed;
uniform float uTime;
varying vec2 vPetal;
varying vec3 vRoot;
varying float vSeed,vTone,vBed;
void main() {
  vRoot=instanceMatrix[3].xyz;
  vSeed=aPetalSeed.x;
  vTone=aPetalSeed.z;
  vBed=aBed;
  vPetal=uv*vec2(1.42,1.41)-vec2(.21,.20);
  vec2 facing=normalize(cameraPosition.xz-vRoot.xz+vec2(.0001));
  vec3 side=vec3(facing.y,0.,-facing.x);
  float width=instanceMatrix[0].x;
  float height=instanceMatrix[1].y;
  vec2 local=vec2((vPetal.x-.5)*width,vPetal.y*height);
  float stalk=clamp(vPetal.y,0.,1.21);
  float breeze=sin(dot(vRoot.xz,vec2(.155,.092))-uTime*1.54)*.076
    +sin(uTime*2.41+vSeed*46.)*.026+aPetalSeed.y*.18;
  local.x+=breeze*stalk*stalk*height;
  local.y+=(vPetal.x-.5)*aPetalSeed.y*height*.16;
  float elevation=normalize(cameraPosition-vRoot).y;
  vec3 lift=normalize(vec3(0.,1.,0.)+vec3(-facing.x,0.,-facing.y)*smoothstep(.22,.92,elevation)*.92);
  vec3 world=vRoot+side*local.x+lift*local.y+vec3(0.,max(0.,local.y)*.09*smoothstep(.15,.8,elevation),0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const fragment = `
uniform sampler2D uBloom;
uniform vec3 uTint,uFog;
uniform float uTime,uProgress,uNight,uDusk,uRim,uLotus,uWild,uHalo;
varying vec2 vPetal;
varying vec3 vRoot;
varying float vSeed,vTone,vBed;
vec4 petal(vec2 uv) {
  vec2 ok=step(vec2(0.),uv)*step(uv,vec2(1.));
  return texture2D(uBloom,clamp(uv,0.,1.))*ok.x*ok.y;
}
void main() {
  vec4 plant=petal(vPetal);
  float start=.46+.31*vSeed;
  float ignition=smoothstep(start,start+.145,uProgress);
  float pulse=.94+.06*sin(uTime*(1.15+vTone*.9)+vSeed*112.);
  float glow=ignition*pulse;
  float petalHeight=smoothstep(uRim-.08,uRim+.20,vPetal.y);
  float gold=exp(-dot((vPetal-vec2(.495,.68))*vec2(11.,15.),(vPetal-vec2(.495,.68))*vec2(11.,15.)))*uLotus;
  float depth=length(cameraPosition-vRoot);
  if(uHalo>.5) {
    if(glow<.005 || vPetal.y<uRim-.01 || depth>110. || (vBed>.0 && depth>43.)) discard;
    vec2 s=vec2(.078,.067);
    float near=petal(vPetal+vec2(s.x,0.)).a+petal(vPetal-vec2(s.x,0.)).a
      +petal(vPetal+vec2(0.,s.y)).a+petal(vPetal-vec2(0.,s.y)).a;
    float far=petal(vPetal+s*1.49).a+petal(vPetal-s*1.49).a+
      petal(vPetal+s*vec2(-1.49,1.49)).a+petal(vPetal+s*vec2(1.49,-1.49)).a;
    float halo=(near*.084+far*.040)*(1.-plant.a*.90);
    halo*=smoothstep(0.,.38,vPetal.x+.16)*smoothstep(0.,.38,1.16-vPetal.x);
    vec3 hue=mix(uTint,vec3(1.,.69,.15),gold);
    gl_FragColor=vec4(hue,(halo*.51*petalHeight+gold*.13)*glow*exp(-depth*.008));
    return;
  }
  if(plant.a<.30) discard;
  float edge=1.-smoothstep(.36,.96,plant.a);
  float green=smoothstep(.019,.15,plant.g-max(plant.r,plant.b));
  float emission=petalHeight*(1.-green*.90)*glow;
  vec3 shaded=plant.rgb*mix(vec3(1.02,1.,.94),vec3(.96,.88,.97),uDusk*.45);
  vec3 bedShade=vBed<1.5?vec3(1.08,1.03,.64):vBed<2.5?vec3(.98,1.03,1.08):vBed<3.5?vec3(.87,.73,1.08):vec3(.64,.75,1.17);
  vec3 bedGlow=vBed<1.5?vec3(1.,.77,.27):vBed<2.5?vec3(.85,.93,1.):vBed<3.5?vec3(.75,.49,1.):vec3(.35,.54,1.);
  shaded=mix(shaded,shaded*bedShade,step(.5,vBed)*(1.-green)*petalHeight*.74);
  vec3 dark=plant.rgb*vec3(.48,.56,.65);
  vec3 pigment=mix(uTint,normalize(plant.rgb+.066)*1.12,uWild*.77);
  pigment=mix(pigment,bedGlow,step(.5,vBed)*.56);
  vec3 color=mix(shaded,dark,uNight*.88);
  color=color*(.91+vTone*.17);
  float electric=smoothstep(.17,.48,uTint.b-uTint.r)*.16;
  color+=pigment*(.21+electric+.19*edge)*emission*(.45+.55*max(plant.r,max(plant.g,plant.b)));
  color+=vec3(1.,.68,.14)*gold*emission*.23;
  float mist=1.-exp(-depth*(.0013+.0018*smoothstep(83.,205.,depth)));
  gl_FragColor=vec4(mix(color,uFog,mist),plant.a);
}`

const padsVertex = `
uniform float uTime;
varying vec3 vPoint;
varying vec2 vUv;
void main() {
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  float swell=sin(uTime*.87+instanceMatrix[3].x*.64+instanceMatrix[3].z*.32);
  p.y+=.012*swell+.012*position.x*sin(uTime*.62+instanceMatrix[3].z);
  vPoint=p.xyz;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const padsFragment = `
uniform float uNight;
uniform vec3 uFog;
varying vec3 vPoint;
varying vec2 vUv;
void main() {
  vec2 p=vUv*2.-1.;
  float radius=length(p);
  float angle=atan(p.y,p.x);
  float veins=pow(.5+.5*cos(angle*14.+radius*1.3),15.)*(1.-radius);
  vec3 day=mix(vec3(.18,.30,.091),vec3(.31,.42,.17),radius+veins*.28);
  vec3 dark=mix(vec3(.027,.073,.056),vec3(.096,.156,.117),radius+veins*.28);
  gl_FragColor=vec4(mix(mix(day,dark,uNight),uFog,1.-exp(-length(cameraPosition-vPoint)*.0014)),1.);
}`

type Plant = { x:number; y:number; z:number; size:number; seed:number; slant:number; tone:number; bed:number; radius:number }

const lotusVertex=`
attribute vec3 aPetal;
attribute float aSeed;
uniform float uTime;
varying vec3 vPetal,vPosition,vNormal;
varying float vSeed;
void main() {
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  float phase=instanceMatrix[3].x*.54+instanceMatrix[3].z*.31+uTime*.97;
  p.y+=.064*sin(phase)+.024*sin(uTime*1.43+aSeed*11.);
  p.x+=position.y*.10*cos(phase);
  p.z+=position.y*.09*sin(phase*.82);
  vPosition=p.xyz;
  vNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
  vPetal=aPetal;
  vSeed=aSeed;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const lotusFragment=`
uniform vec3 uFog;
uniform float uProgress,uNight,uTime;
varying vec3 vPetal,vPosition,vNormal;
varying float vSeed;
void main() {
  float glow=smoothstep(.44+vSeed*.31,.60+vSeed*.31,uProgress)*(.95+.05*sin(uTime*1.7+vSeed*31.));
  vec3 normal=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  float shade=.66+.34*max(0.,dot(normal,normalize(vec3(-.35,.84,.39))));
  float rim=pow(1.-abs(dot(normal,normalize(cameraPosition-vPosition))),2.);
  vec3 day,emission;
  if(vPetal.z<.5) {
    float veins=pow(.5+.5*cos(vPetal.x*19.5+vPetal.y*2.),12.);
    vec3 pink=mix(vec3(.67,.074,.31),vec3(1.,.44,.66),smoothstep(.05,.89,vPetal.y));
    pink=mix(pink,vec3(.99,.70,.47),(1.-smoothstep(.06,.43,vPetal.y))*.60);
    day=pink*(.89+.10*veins)*shade;
    emission=vec3(1.,.19,.49)*(.15+.21*rim+.055*veins);
  } else if(vPetal.z<1.5) {
    vec2 disk=vPetal.xy;
    float beads=.58+.42*cos(disk.x*33.+sin(disk.y*21.))*cos(disk.y*36.);
    day=mix(vec3(.80,.41,.062),vec3(1.,.82,.29),beads)*shade;
    emission=vec3(1.,.61,.055)*(.34+.24*beads+.13*rim);
  } else {
    day=vec3(.22,.35,.16)*shade;
    emission=vec3(.012,.013,.005);
  }
  vec3 night=day*vec3(.50,.56,.68);
  vec3 color=mix(day,night,uNight)+emission*glow;
  float mist=1.-exp(-length(cameraPosition-vPosition)*.0019);
  gl_FragColor=vec4(mix(color,uFog,mist),1.);
}`
const lotusHaloVertex=`
uniform float uTime,uProgress,uPixels;
attribute float aSeed;
varying float vLit;
void main(){
  vec3 p=position;
  p.y+=.064*sin(p.x*.54+p.z*.31+uTime*.97);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  vLit=smoothstep(.44+aSeed*.31,.62+aSeed*.31,uProgress);
  gl_PointSize=uPixels*clamp(2100./max(1.,-eye.z),8.,77.);
}`
const lotusHaloFragment=`
varying float vLit;
void main(){
  float r=length(gl_PointCoord-.5);
  float outer=(1.-smoothstep(.17,.5,r))*exp(-r*r*12.);
  vec3 color=mix(vec3(1.,.68,.22),vec3(1.,.20,.47),smoothstep(.08,.44,r));
  gl_FragColor=vec4(color,outer*vLit*.20);
}`

function makeLotuses(scene:T.Scene, plants:Plant[], garden:Garden, pixels:number) {
  const position:number[]=[], info:number[]=[], triangles:number[]=[]
  const texturePoint=(x:number,y:number,z:number,u:number,v:number,type:number)=>{
    position.push(x,y,z);info.push(u,v,type)
  }
  const layers=[
    {count:10,start:.12,length:.60,lift:.31,width:.146,sink:.24,y:.44},
    {count:9,start:.086,length:.46,lift:.44,width:.126,sink:.23,y:.48},
    {count:7,start:.052,length:.33,lift:.36,width:.106,sink:.19,y:.49},
  ]
  for(const [ring,l] of layers.entries()) for(let i=0;i<l.count;i++) {
    const angle=(i/l.count+(ring%2)*.055)*Math.PI*2
    const cos=Math.cos(angle),sin=Math.sin(angle), start=position.length/3
    for(let row=0;row<=8;row++) for(let col=0;col<=4;col++) {
      const u=row/8,v=col/2-1
      const r=l.start+l.length*u,z=v*l.width*Math.pow(Math.max(0,Math.sin(u*Math.PI)),.72)
      const y=l.y+l.lift*u**1.26-l.sink*Math.sin(u*Math.PI)+v*v*Math.sin(u*Math.PI)*.103
      texturePoint(r*cos-z*sin,y,r*sin+z*cos,v,u,0)
      if(row<8 && col<4) {
        const k=start+row*5+col
        triangles.push(k,k+1,k+5,k+5,k+1,k+6)
      }
    }
  }
  function cylinder(radius:number,top:number,lowY:number,highY:number,type:number) {
    const start=position.length/3
    for(let i=0;i<18;i++) {
      const a=i/18*Math.PI*2,x=Math.cos(a),z=Math.sin(a)
      texturePoint(x*radius,lowY,z*radius,x,z,type)
      texturePoint(x*top,highY,z*top,x,z,type)
    }
    const center=position.length/3
    texturePoint(0,highY,0,0,0,type)
    for(let i=0;i<18;i++) {
      const a=start+i*2,b=start+((i+1)%18)*2
      triangles.push(a,a+1,b,b,a+1,b+1,center,b+1,a+1)
    }
  }
  cylinder(.024,.022,-.08,.49,2)
  cylinder(.084,.148,.48,.862,1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('aPetal',new T.Float32BufferAttribute(info,3))
  geo.setAttribute('aSeed',new T.InstancedBufferAttribute(new Float32Array(plants.map(p=>p.seed)),1))
  geo.setIndex(triangles)
  geo.computeVertexNormals()
  const uniforms={uTime:garden.uTime,uProgress:garden.uProgress,uNight:garden.uNight,uFog:garden.uFog}
  const material=new T.ShaderMaterial({vertexShader:lotusVertex,fragmentShader:lotusFragment,side:T.DoubleSide,uniforms})
  const flowers=new T.InstancedMesh(geo,material,plants.length)
  const haloGeo=new T.BufferGeometry(),spots:number[]=[]
  const dummy=new T.Object3D()
  plants.forEach((p,i)=>{
    dummy.position.set(p.x,p.y,p.z)
    dummy.rotation.y=p.seed*Math.PI*2
    dummy.scale.setScalar(p.size*1.11)
    dummy.updateMatrix()
    flowers.setMatrixAt(i,dummy.matrix)
    spots.push(p.x,p.y+p.size*.96,p.z)
  })
  haloGeo.setAttribute('position',new T.Float32BufferAttribute(spots,3))
  haloGeo.setAttribute('aSeed',new T.Float32BufferAttribute(plants.map(p=>p.seed),1))
  const haloMat=new T.ShaderMaterial({vertexShader:lotusHaloVertex,fragmentShader:lotusHaloFragment,
    uniforms:{...uniforms,uPixels:{value:pixels}},transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const halos=new T.Points(haloGeo,haloMat)
  halos.renderOrder=4
  scene.add(flowers,halos)
  return {
    draw(){halos.visible=garden.uProgress.value>.44},
    dispose(){scene.remove(flowers,halos);flowers.dispose();geo.dispose();material.dispose();haloGeo.dispose();haloMat.dispose()},
  }
}

export function plantMeadow(scene:T.Scene, garden:Garden) {
  const rand=randomSource()
  const families=new Map<FlowerId,Plant[]>(flowerSpecies.map(flower=>[flower.id,[]]))
  const speciesById=new Map(flowerSpecies.map(flower=>[flower.id,flower]))
  const landSpecies=flowerSpecies.filter(flower=>flower.id!=='lotus')
  const patches=[...trailPlanting,...lotusPlanting]
  for(let band=0;band<4;band++) {
    const count=[24,34,42,34][band]
    for(let i=0;i<count;i++) {
      const a=(i+rand()*.82)/count*Math.PI*2+band*.17
      const r=[43,86,147,205][band]+(rand()-.5)*26
      const species=band===3?landSpecies[landSpecies.length-5+i%5]:landSpecies[(i*7+band*4+Math.floor(rand()*4))%landSpecies.length]
      patches.push([species.id,Math.cos(a)*r,Math.sin(a)*r,
        5.5+band*2+rand()*6,7+band*3+rand()*7,Math.round(33+rand()*20-band*5),rand()*Math.PI])
    }
  }

  const usedSeeds = new Set<number>()
  const uniqueSeed = () => {
    let n:number
    do { n=Math.floor(rand()*16777216) } while (usedSeeds.has(n))
    usedSeeds.add(n)
    return n/16777216
  }
  // One spatial hash for all patches and species, including the shoreline.
  const cell=2.2
  const buckets=new Map<string,Plant[]>()
  const heart:Record<typeof heartFlowers[number],Plant[]>={rose:[],peony:[],ranunculus:[]}
  const isOpen=(x:number,z:number,radius:number)=>{
    const ix=Math.floor(x/cell),iz=Math.floor(z/cell)
    for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
      for(const old of buckets.get(`${ix+i}:${iz+j}`)??[]) {
        if((x-old.x)**2+(z-old.z)**2<(radius+old.radius)**2) return false
      }
    }
    return true
  }
  const canBorder=({x,z,radius}:typeof sunflowerSites[number])=>
    garden.trailClearance(x,z)>radius+.35 && garden.pondRadius(x,z)>1.13 && heartDistance(x,z)>radius+.38
  const suns=sunflowerSites.filter(canBorder)
  const chamomile=chamomileSites.filter(canBorder)
  // Reserve the new crowns in the same spacing index as the established meadow plants.
  for(const site of [...suns,...chamomile]){
    const {x,z}=site,key=`${Math.floor(x/cell)}:${Math.floor(z/cell)}`
    const root={...site,y:garden.terrainHeight(x,z),bed:0,seed:.5,slant:0,tone:.5}
    const group=buckets.get(key)
    if(group)group.push(root)
    else buckets.set(key,[root])
  }
  const place=(id:FlowerId,x:number,z:number,size:number,bed=0)=>{
    const spec=speciesById.get(id)!
    const aquatic=id==='lotus', feature=bed===-1
    const radius=feature?.57*size+.038:spec.height*size*(aquatic?.62:spec.ratio*.52+.12)+.085
    const shore=garden.pondRadius(x,z)
    if(aquatic ? shore>.87 : shore<1.13 || garden.trailClearance(x,z)<radius+.47 || Math.hypot(x,z)>garden.valleyEdge(x,z)) return false
    if(!aquatic) {
      const edge=heartDistance(x,z)
      if(feature ? edge>-(radius+.28) : edge<radius+.38) return false
    }
    if(!isOpen(x,z,radius)) return false
    const plant={x,y:aquatic?garden.pond.level-.065:garden.terrainHeight(x,z)-.076,z,size,radius,bed,
      seed:uniqueSeed(),slant:rand()-.5,tone:rand()}
    const ix=Math.floor(x/cell),iz=Math.floor(z/cell)
    const key=`${ix}:${iz}`
    const group=buckets.get(key)
    if(group) group.push(plant)
    else buckets.set(key,[plant])
    if(feature) heart[id as keyof typeof heart].push(plant)
    else families.get(id)!.push(plant)
    return true
  }
  // Staggered rows maintain an even carpet; all feature plants still use the shared spacing hash.
  for(let j=-13;j<=13;j++) for(let i=-13;i<=13;i++) {
    const x=heartCenter.x+(i+(j%2)*.5)*.91+(rand()-.5)*.04
    const z=heartCenter.z+j*.792+(rand()-.5)*.045
    if(heartDistance(x,z)>-.62) continue
    const id=heartFlowers[heartBand(x,z)%heartFlowers.length]
    place(id,x,z,.64+rand()*.055,-1)
  }
  for(const [id,cx,cz,width,length,count,angle] of patches) {
    const phase=rand()*Math.PI*2
    for(let i=0,planted=0;i<count*5 && planted<count;i++) {
      const a=rand()*Math.PI*2
      const radius=Math.sqrt(rand())*(.90+.15*Math.sin(a*3+phase)+.10*Math.cos(a*5-phase))
      const ex=Math.cos(a)*radius*width, ez=Math.sin(a)*radius*length
      const x=cx+ex*Math.cos(angle)-ez*Math.sin(angle), z=cz+ex*Math.sin(angle)+ez*Math.cos(angle)
      const size=(.69+rand()**1.15*.60)*(radius>.83?.89:1)
      if(place(id,x,z,size)) planted++
    }
  }
  // A jittered low layer fills the spaces between the tall specimen drifts to the pine line.
  const spacing=window.innerWidth<700?2.69:2.36
  const extent=Math.ceil(265/spacing)
  for(let j=-extent;j<extent;j++) for(let i=-extent;i<extent;i++) {
    const x=(i+rand())*spacing,z=(j+rand())*spacing
    if(Math.hypot(x,z)>garden.valleyEdge(x,z)) continue
    const ribbons=Math.sin(x*.065+Math.sin(z*.079)*1.68)+.74*Math.cos(z*.071-x*.04)+.28*Math.sin(x*.17+z*.13)
    const bed=ribbons<-.78?1:ribbons<-.03?2:ribbons<.77?3:4
    const cosmos=Math.sin(z*.09+x*.044+Math.sin(x*.05))>.45 && rand()<.42
    const blueDrift=bed===4 && Math.sin(z*.041-x*.056)>.30 && rand()<.64
    const id=blueDrift?'forget-me-not':cosmos?'cosmos':'meadow-wildflowers'
    const size=cosmos?.43+rand()*.20:.49+rand()*.28
    if(!place(id,x,z,size,id==='meadow-wildflowers'?bed:0) && rand()<.7)
      place('meadow-wildflowers',x+(rand()-.5)*spacing,z+(rand()-.5)*spacing,.43+rand()*.16,bed)
  }

  const loader=new T.TextureLoader()
  const shared={uTime:garden.uTime,uProgress:garden.uProgress,uNight:garden.uNight,uDusk:garden.uDusk,uFog:garden.uFog}
  const stamp=new T.Object3D()
  let alive=true
  const speciesResources=flowerSpecies.filter(flower=>flower.id!=='lotus').map(flower=>{
    const field=families.get(flower.id)!
    const hasHalo=(p:Plant)=>p.bed===0 && Math.hypot(p.x,p.z)<119
    const nearby=field.filter(hasHalo)
    const plants=[...nearby,...field.filter(p=>!hasHalo(p))]
    const data=new Float32Array(plants.length*3)
    const bedData=new Float32Array(plants.length)
    const geometry=new T.PlaneGeometry(1,1,1,flower.id==='cosmos'||flower.id==='meadow-wildflowers'?2:4)
    geometry.setAttribute('aPetalSeed',new T.InstancedBufferAttribute(data,3))
    geometry.setAttribute('aBed',new T.InstancedBufferAttribute(bedData,1))
    const common={
      ...shared,uBloom:{value:null as T.Texture|null},uTint:{value:new T.Color().setRGB(flower.glow[0],flower.glow[1],flower.glow[2])},uRim:{value:flower.rim},
      uLotus:{value:0},uWild:{value:Number(flower.id==='meadow-wildflowers')},
    }
    const cutout=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,alphaToCoverage:true,
      uniforms:{...common,uHalo:{value:0}}})
    const aura=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,
      forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{...common,uHalo:{value:1}}})
    const blooms=new T.InstancedMesh(geometry,cutout,plants.length)
    const halos=new T.InstancedMesh(geometry,aura,nearby.length)
    plants.forEach((p,i)=>{
      const size=p.size*flower.height
      stamp.position.set(p.x,p.y,p.z)
      stamp.scale.set(size*flower.ratio,size,1)
      stamp.updateMatrix()
      blooms.setMatrixAt(i,stamp.matrix)
      if(i<nearby.length) halos.setMatrixAt(i,stamp.matrix)
      data.set([p.seed,p.slant,p.tone],i*3)
      bedData[i]=p.bed
    })
    blooms.frustumCulled=false
    halos.frustumCulled=false
    halos.renderOrder=3
    blooms.visible=false
    halos.visible=false
    scene.add(blooms,halos)
    const texture=loader.load(flowerImage(flower.id),()=>{
      if(alive) {blooms.visible=true;halos.visible=true}
    },undefined,()=>{if(alive) garden.onAssetError(flower.id)})
    texture.colorSpace=T.NoColorSpace
    common.uBloom.value=texture
    return {texture,geometry,cutout,aura,blooms,halos}
  })

  const pondPlants=families.get('lotus')!
  const disposeHeart=plantHeart(scene,garden,garden.terrainHeight,heart)
  const disposeSunflowers=plantSunflowerCorner(scene,garden,garden.terrainHeight,suns,chamomile)
  const roots=[...families.entries()].filter(([id])=>id!=='lotus').flatMap(([,plants])=>plants).concat(...Object.values(heart))
  const disposeUnderstory=plantUnderstory(scene,garden,roots,garden.terrainHeight,(x,z,r)=>
    garden.pondRadius(x,z)>1.09+r*.10 && garden.trailClearance(x,z)>r+.25 &&
    Math.abs(heartDistance(x,z))>r+.32 && Math.hypot(x,z)<garden.valleyEdge(x,z),isOpen,rand)
  const lotus=makeLotuses(scene,pondPlants,garden,Math.min(window.devicePixelRatio,1.5))
  const leaves=pondPlants.filter((_,i)=>i%2===0)
  const padGeometry=new T.CircleGeometry(1,24,.18,Math.PI*2-.46).rotateX(-Math.PI/2)
  const padMaterial=new T.ShaderMaterial({vertexShader:padsVertex,fragmentShader:padsFragment,
    uniforms:{uTime:garden.uTime,uNight:garden.uNight,uFog:garden.uFog}})
  const pads=new T.InstancedMesh(padGeometry,padMaterial,leaves.length)
  leaves.forEach((flower,i)=>{
    const a=flower.seed*Math.PI*2, offset=flower.size*.48+.16
    let x=flower.x+Math.cos(a)*offset,z=flower.z+Math.sin(a)*offset
    if(garden.pondRadius(x,z)>.89) {x=flower.x;z=flower.z}
    const size=.25+flower.tone*.34
    stamp.position.set(x,garden.pond.level+.012+i*.00013,z)
    stamp.rotation.y=a
    stamp.scale.set(size,1,size*.85)
    stamp.updateMatrix()
    pads.setMatrixAt(i,stamp.matrix)
  })
  scene.add(pads)
  return {
    draw(){
      lotus.draw()
      for(const resource of speciesResources) resource.halos.visible=resource.blooms.visible && garden.uProgress.value>.462
    },
    dispose(){
      alive=false
      lotus.dispose()
      disposeHeart()
      disposeSunflowers()
      disposeUnderstory()
      for(const {texture,geometry,cutout,aura,blooms,halos} of speciesResources) {
        scene.remove(blooms,halos); blooms.dispose(); halos.dispose()
        texture.dispose(); geometry.dispose(); cutout.dispose(); aura.dispose()
      }
      scene.remove(pads); pads.dispose(); padGeometry.dispose(); padMaterial.dispose()
    },
  }
}
