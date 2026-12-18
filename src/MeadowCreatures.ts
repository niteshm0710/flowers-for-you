import * as T from 'three'
import { heartCenter, heartPoint } from './HeartGarden'

const TAU = Math.PI * 2
const butterflyCount = 76
const fireflyCount = 560
type FloorHeight = (x:number,z:number)=>number

const wingVertex = `
attribute float aWing;
attribute vec4 aFlight;
uniform float uTime,uProgress;
varying vec2 vUv;
varying float vWing,vAlive,vTilt,vDistance,vHue;

void main() {
  float phase=uTime*(34.+aFlight.y*19.)+aFlight.x*6.283185;
  float flap=.36+sin(phase)*.93+sin(phase*2.)*.09;
  vec3 local=position;
  if(abs(aWing)>.5) {
    local.x=position.x*cos(flap);
    local.y=abs(position.x)*sin(flap);
  }
  vec4 eye=modelViewMatrix*instanceMatrix*vec4(local,1.);
  float leave=.66+aFlight.w*.13;
  vAlive=1.-smoothstep(.48+aFlight.w*.10,leave,uProgress);
  vUv=uv;
  vWing=aWing;
  vTilt=flap;
  vDistance=-eye.z;
  vHue=aFlight.z;
  gl_Position=projectionMatrix*eye;
}`

const wingFragment = `
uniform vec3 uFog;
uniform float uDusk;
varying vec2 vUv;
varying float vWing,vAlive,vTilt,vDistance,vHue;

float lobe(vec2 p,vec2 center,vec2 size,float bend) {
  vec2 q=p-center;
  q.y-=q.x*bend;
  return length(q/size);
}

void main() {
  if(vAlive<.002) discard;
  vec3 color;
  float alpha;
  if(abs(vWing)<.5) {
    float waist=.23+.26*sin(3.14159*vUv.y);
    alpha=(1.-smoothstep(waist*.82,waist,abs(vUv.x-.5)))*.83;
    color=vec3(.23,.17,.133);
  } else {
    vec2 p=vUv;
    float fore=lobe(p,vec2(.455,.68),vec2(.48,.264),.36);
    float hind=lobe(p,vec2(.315,.36),vec2(.341,.257),-.19);
    float r=min(fore,hind)+.016*sin(24.*p.x+12.*p.y);
    float aa=clamp(fwidth(r)*.54,.017,.11);
    alpha=(1.-smoothstep(1.-aa,1.+aa,r))*.89;
    if(alpha<.004) discard;
    vec3 base,tip;
    if(vHue<.125) {base=vec3(.058,.28,.90);tip=vec3(.31,.60,1.);}
    else if(vHue<.25) {base=vec3(.033,.68,.74);tip=vec3(.43,1.,.99);}
    else if(vHue<.375) {base=vec3(.27,.63,.91);tip=vec3(.73,.91,1.);}
    else if(vHue<.5) {base=vec3(.48,.23,.74);tip=vec3(.80,.64,.99);}
    else if(vHue<.625) {base=vec3(.97,.41,.081);tip=vec3(1.,.70,.25);}
    else if(vHue<.75) {base=vec3(.98,.69,.12);tip=vec3(1.,.94,.49);}
    else if(vHue<.875) {base=vec3(.83,.39,.53);tip=vec3(1.,.79,.84);}
    else {base=vec3(.82,.74,.62);tip=vec3(1.,.97,.88);}
    float glass=smoothstep(.05,.88,p.x*.76+p.y*.37);
    color=mix(base,tip,glass);
    float veinAngle=atan(p.y-.48,p.x+.021);
    float veins=pow(.5+.5*cos(veinAngle*19.+p.x*2.),20.)*smoothstep(.1,.71,p.x);
    float border=smoothstep(.78,.975,r);
    float monarch=step(.5,vHue)*(1.-step(.625,vHue));
    color=mix(color,base*mix(.49,.16,monarch),border*(.43+.32*monarch)+veins*.15);
    color=mix(color,tip,smoothstep(.963,.999,r)*.31);
    color*=.81+.19*abs(cos(vTilt-.28*vWing));
    alpha*=.83+.17*border;
  }
  color=mix(color,color*vec3(.88,.79,.88),uDusk*.37);
  color=mix(color,uFog,1.-exp(-max(0.,vDistance)*.0021));
  gl_FragColor=vec4(color,alpha*vAlive);
}`

const flyVertex = `
attribute vec4 aFly;
uniform float uTime,uProgress,uPixels;
varying float vGlow,vSeed;
void main() {
  vec4 eye=modelViewMatrix*vec4(position,1.);
  float distance=max(1.,-eye.z);
  float appear=smoothstep(.57+aFly.w*.12,.80+aFly.w*.14,uProgress);
  float wave=.5+.5*sin(uTime*aFly.y+aFly.x);
  float beat=pow(wave,3.5);
  float breath=.77+.23*sin(uTime*.57+aFly.x*2.3);
  vGlow=(.19+beat*.81)*appear*breath*exp(-distance*.0036);
  vSeed=aFly.w;
  gl_PointSize=uPixels*clamp(41./sqrt(distance)*aFly.z,2.6,10.0)*(.72+beat*.28);
  gl_Position=projectionMatrix*eye;
}`

const flyFragment = `
varying float vGlow,vSeed;
void main() {
  float radius=length(gl_PointCoord-.5);
  if(radius>.5 || vGlow<.002) discard;
  float halo=exp(-radius*radius*16.)*(1.-smoothstep(.27,.5,radius));
  float core=1.-smoothstep(.055,.23,radius);
  vec3 gold=mix(vec3(1.,.56,.105),vec3(1.,.82,.34),smoothstep(0.,.64,vSeed));
  gold=mix(gold,vec3(.78,1.,.40),smoothstep(.65,.98,vSeed));
  gl_FragColor=vec4(mix(gold,vec3(1.,.97,.70),core),(halo*.48+core*.90)*vGlow);
}`

function seededRandom() {
  let seed=184297
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}

function wingGeometry() {
  const xyz:number[]=[],uv:number[]=[],sides:number[]=[],indices:number[]=[]
  for(const side of [-1,1,0]) {
    const first=xyz.length/3
    for(let i=0;i<4;i++) {
      const u=i%2,v=i<2?0:1
      xyz.push(side===0?(u-.5)*.084:side*(.016+u*.53),side===0?.014:0,(v-.49)*(side===0?.42:.73))
      uv.push(u,v)
      sides.push(side)
    }
    indices.push(first,first+1,first+2,first+2,first+1,first+3)
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('aWing',new T.Float32BufferAttribute(sides,1))
  return geometry
}

type Uniform<T>={value:T}
export function addMeadowCreatures(scene:T.Scene, floorHeight:FloorHeight, pond:{x:number;z:number;width:number;length:number}, uniforms:{
  uTime:Uniform<number>;uProgress:Uniform<number>;uDusk:Uniform<number>;uFog:Uniform<T.Color>;pixelRatio:number;
}) {
  const rand=seededRandom()
  const {uTime,uProgress,uDusk,uFog}=uniforms
  const wings=wingGeometry()
  const flightData=new Float32Array(butterflyCount*4)
  const butterflyTracks=Array.from({length:butterflyCount},(_,i)=>{
    const a=i*2.39996
    const radius=19+rand()*47
    const [hx,hz]=heartPoint(a,.74+rand()*.38)
    const near=i<31, waterside=i>=31&&i<53
    const x=near?hx:waterside?pond.x+Math.cos(a)*pond.width*.85:Math.cos(a)*radius
    const z=near?hz:waterside?pond.z+Math.sin(a)*pond.length*.81:Math.sin(a)*radius
    const size=.43+rand()*.68
    const phase=rand()*TAU
    flightData.set([rand(),rand(),(i%8+.5)/8,rand()],i*4)
    return {x,z,size,phase,bob:rand()*TAU,rate:.17+rand()*.22,rx:1.4+rand()*4.1,rz:1.2+rand()*4.0}
  })
  wings.setAttribute('aFlight',new T.InstancedBufferAttribute(flightData,4))
  const wingMaterial=new T.ShaderMaterial({
    vertexShader:wingVertex,fragmentShader:wingFragment,uniforms:{uTime,uProgress,uDusk,uFog},
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  })
  const butterflies=new T.InstancedMesh(wings,wingMaterial,butterflyCount)
  butterflies.instanceMatrix.setUsage(T.DynamicDrawUsage)
  butterflies.frustumCulled=false
  butterflies.renderOrder=2
  scene.add(butterflies)

  const flyData=new Float32Array(fireflyCount*4)
  const paths=Array.from({length:fireflyCount},(_,i)=>{
    const a=rand()*TAU
    const heart=i<152, water=i>=152&&i<245
    const radius=i<455?21+rand()*96:121+rand()*97
    const ring=.40+rand()*.85
    const [hx,hz]=heartPoint(a,ring)
    const wx=pond.x+Math.cos(a)*pond.width*ring*.84,wz=pond.z+Math.sin(a)*pond.length*ring*.76
    const x=heart?hx:water?wx:Math.cos(a)*radius
    const z=heart?hz:water?wz:Math.sin(a)*radius
    flyData.set([rand()*TAU,.85+rand()*2.46,.76+rand()*.62,rand()],i*4)
    return {x,z,heart,heading:a,ring,phase:rand()*TAU,bob:rand()*TAU,rate:.07+rand()*.19,span:.55+rand()*2.8,altitude:.44+rand()*2.39}
  })
  const flyGeometry=new T.BufferGeometry()
  const flyPositions=new T.BufferAttribute(new Float32Array(fireflyCount*3),3).setUsage(T.DynamicDrawUsage)
  flyGeometry.setAttribute('position',flyPositions)
  flyGeometry.setAttribute('aFly',new T.BufferAttribute(flyData,4))
  const flyMaterial=new T.ShaderMaterial({
    vertexShader:flyVertex,fragmentShader:flyFragment,
    uniforms:{uTime,uProgress,uPixels:{value:uniforms.pixelRatio}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })
  const meadowFireflies=new T.Points(flyGeometry,flyMaterial)
  meadowFireflies.frustumCulled=false
  meadowFireflies.renderOrder=4
  scene.add(meadowFireflies)

  const body=new T.Object3D()
  return {
    draw(time:number,progress:number) {
      butterflies.visible=progress<.79
      if(butterflies.visible) {
        butterflyTracks.forEach((track,i)=>{
          const beat=time*track.rate+track.phase
          const sx=Math.sin(beat),sz=Math.sin(2*beat+.35)
          const drift=time*.15+track.bob
          const x=track.x+track.rx*sx+.73*Math.sin(drift)
          const z=track.z+track.rz*sz+.68*Math.cos(drift)
          const y=.60+2.60*(.48+.34*Math.sin(beat+track.bob)+.16*Math.sin(beat*2.2))
          const dx=track.rx*track.rate*Math.cos(beat)+.1095*Math.cos(drift)
          const dz=2*track.rz*track.rate*Math.cos(2*beat+.35)-.102*Math.sin(drift)
          body.position.set(x,floorHeight(x,z)+y,z)
          body.rotation.set(.16*Math.sin(beat+track.bob),Math.atan2(dx,dz),.24*Math.sin(beat*2.+track.phase),'YXZ')
          body.scale.setScalar(track.size)
          body.updateMatrix()
          butterflies.setMatrixAt(i,body.matrix)
        })
        butterflies.instanceMatrix.needsUpdate=true
      }
      meadowFireflies.visible=progress>.57
      if(meadowFireflies.visible) {
        paths.forEach((track,i)=>{
          const a=time*track.rate+track.phase
          const [hx,hz]=track.heart?heartPoint(track.heading+time*track.rate*.46,track.ring):[track.x,track.z]
          const x=hx+track.span*(Math.cos(a)+.39*Math.sin(a*1.86+track.bob))
          const z=hz+track.span*(Math.sin(a)+.31*Math.cos(a*1.53))
          const hover=T.MathUtils.clamp(track.altitude+.58*Math.sin(a*1.45+track.bob)+.39*Math.cos(time*.51+track.phase),.30,4.20)
          flyPositions.setXYZ(i,x,floorHeight(x,z)+hover,z)
        })
        flyPositions.needsUpdate=true
      }
    },
    dispose() {
      scene.remove(butterflies,meadowFireflies)
      butterflies.dispose()
      wings.dispose()
      wingMaterial.dispose()
      flyGeometry.dispose()
      flyMaterial.dispose()
    },
  }
}
