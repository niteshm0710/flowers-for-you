import * as T from 'three'

export const initialSkyMessage = 'for you'
export const nightPause = 3
export const formationDuration = 3.2
export const skyParticleCount = 3500
export const skyStarRadius = 1440
const heartDots = 252
const letterDots = skyParticleCount-heartDots*2
const TAU = Math.PI*2

function generator(seed: number) {
  return () => {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
}

function heartCurve(a:number) {
  return [
    16*Math.sin(a)**3,
    13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2,
  ]
}

async function loadScript(text:string) {
  await Promise.allSettled([
    document.fonts.load('400 480px "Great Vibes"',text),
    document.fonts.load('400 480px "Great Vibes Local"',text),
  ])
  await document.fonts.ready
}

let cachedPattern:Promise<Float32Array>|undefined
export function skyPattern() {
  return cachedPattern??=samplePattern(initialSkyMessage)
}

async function samplePattern(text:string) {
  await loadScript(text)
  const canvas=document.createElement('canvas')
  const pen=canvas.getContext('2d',{willReadFrequently:true})
  if(!pen) throw new Error('Canvas text sampling is unavailable')
  const font='400 480px "Great Vibes", "Great Vibes Local", cursive'
  pen.font=font
  const measured=pen.measureText(text)
  const left=Math.ceil(measured.actualBoundingBoxLeft)
  const right=Math.ceil(measured.actualBoundingBoxRight)
  const ascent=Math.ceil(measured.actualBoundingBoxAscent)
  const descent=Math.ceil(measured.actualBoundingBoxDescent)
  const w=Math.max(1,right+left),h=Math.max(1,ascent+descent)
  const pad=12
  const raster=Math.min(1,3120/w)
  canvas.width=Math.ceil(w*raster)+pad*2
  canvas.height=Math.ceil(h*raster)+pad*2
  pen.setTransform(raster,0,0,raster,pad,pad)
  pen.font=font
  pen.fillStyle='#fff'
  pen.fillText(text,left,ascent)
  const {width,height}=canvas
  const data=pen.getImageData(0,0,width,height).data
  let ink=0
  for(let i=3;i<data.length;i+=4) if(data[i]>148) ink++
  if(!ink) throw new Error('No visible letters')
  const lattice=(stride:number)=>{
    const dots:number[]=[]
    const rowStep=stride*Math.sqrt(3)/2
    for(let row=0;pad+row*rowStep<height-pad;row++) {
      const y=pad+row*rowStep
      for(let x=pad+(row%2)*stride*.5;x<width-pad;x+=stride) {
        if(data[(Math.floor(y)*width+Math.floor(x))*4+3]>148) dots.push(x,y)
      }
    }
    return dots
  }
  const estimated=Math.sqrt(ink/(letterDots*Math.sqrt(3)/2))
  let low=Math.max(1.16,estimated*.74), high=Math.max(low,estimated*1.26)
  let dots=lattice(low)
  for(let i=0;i<8;i++) {
    const stride=(low+high)*.5
    const sample=lattice(stride)
    if(sample.length>=letterDots*2) {low=stride;dots=sample}
    else high=stride
  }
  if(!dots.length) {
    for(let y=0;y<height;y++) for(let x=0;x<width;x++)
      if(data[(y*width+x)*4+3]>148) dots.push(x,y)
  }
  const factor=Math.min(.69/(w*raster),.259/(h*raster))
  const targets=new Float32Array(skyParticleCount*3)
  const active=Math.min(letterDots,dots.length/2)
  for(let i=0;i<active;i++) {
    const index=Math.floor((i+.5)*dots.length/(2*active))*2
    targets.set([(dots[index]-pad-w*raster/2)*factor,(pad+h*raster/2-dots[index+1])*factor,1],i*3)
  }

  // Sample the curves by arc length so there are no sparse edges or crowded cusps.
  const segments=840, arc=[0]
  let previous=heartCurve(0)
  for(let i=1;i<=segments;i++) {
    const point=heartCurve(i/segments*TAU)
    arc.push(arc[i-1]+Math.hypot(point[0]-previous[0],point[1]-previous[1]))
    previous=point
  }
  for(let side=0;side<2;side++) {
    const center=(side===0?-1:1)*.434
    let cursor=1
    for(let i=0;i<heartDots;i++) {
      const line=i%2, travel=(Math.floor(i/2)+.5*line)/(heartDots/2)*arc[segments]
      while(cursor<segments && arc[cursor]<travel) cursor++
      const a=(cursor-1+(travel-arc[cursor-1])/(arc[cursor]-arc[cursor-1]))/segments*TAU
      const [x,y]=heartCurve(a), [px,py]=heartCurve(a-.005), [nx,ny]=heartCurve(a+.005)
      const length=Math.hypot(ny-py,nx-px)||1
      const edge=line===0?-.00175:.00175
      targets.set([center+x*.00288+(ny-py)/length*edge,
        .008+y*.00288-(nx-px)/length*edge,1],(letterDots+side*heartDots+i)*3)
    }
  }
  return targets
}

const vertex = `
attribute vec3 aTarget;
attribute vec4 aOrbit;
uniform vec3 uAnchor,uRight,uUp,uMoon;
uniform float uTime,uGather,uPixels,uSpan,uVisibility;
varying float vWarmth,vLight;

void main() {
  float seed=aOrbit.w;
  vec3 targetPos=normalize(uAnchor+uSpan*(uRight*aTarget.x+uUp*aTarget.y));
  float g=smoothstep(.12*seed,.77+.23*seed,uGather);
  vec3 direction=targetPos;
  float wrap=1.;
  if(g<.9999) {
    float phase=aOrbit.x+uTime*(.019+.016*seed)+sin(uTime*.29+aOrbit.y*15.)*.15;
    float rise=fract(aOrbit.z+uTime*(.006+.009*seed));
    float tilt=.052+pow(rise,1.21)*1.25+.051*sin(phase*2.+aOrbit.y*9.);
    vec3 wanderPos=vec3(cos(phase)*cos(tilt),sin(tilt),sin(phase)*cos(tilt));
    float spiral=phase+(g*4.8+seed*1.23);
    vec3 curl=vec3(cos(spiral)*.19,sin(spiral*1.19+seed*13.)*.14+.082,sin(spiral)*.19);
    direction=normalize(mix(wanderPos,targetPos,g)+curl*sin(g*3.14159265));
    wrap=smoothstep(0.,.055,rise)*(1.-smoothstep(.94,1.,rise));
  }
  vec3 point=direction*${skyStarRadius.toFixed(1)};
  vec4 view=modelViewMatrix*vec4(point,1.);
  gl_Position=projectionMatrix*view;
  float wink=.965+.035*sin(uTime*(.61+aOrbit.y*.83)+seed*93.);
  float clearMoon=smoothstep(.042,.068,length(direction-uMoon));
  vLight=uVisibility*mix(.53*wrap,1.,g)*wink*clearMoon*(1.-g*(1.-aTarget.z));
  vWarmth=seed;
  gl_PointSize=uPixels*mix(1.78,2.26,g);
}`

const fragment = `
varying float vWarmth,vLight;
void main() {
  float d=length(gl_PointCoord-.5);
  if(d>.5 || vLight<.001) discard;
  float core=1.-smoothstep(.16,.41,d);
  float rim=(1.-smoothstep(.30,.50,d))*.15;
  vec3 warmth=mix(vec3(1.,.88,.65),vec3(1.,.99,.93),vWarmth);
  gl_FragColor=vec4(warmth,(core*.96+rim)*vLight);
}`

export function createSkyFireflies(scene:T.Scene, pixelRatio:number, moon:{value:T.Vector3}) {
  const rand=generator(63327)
  const seeds=new Float32Array(skyParticleCount*4)
  for(let i=0;i<skyParticleCount;i++) {
    const heading=i<skyParticleCount*.7 ? -1.80+(rand()-.5)*3.65 : rand()*TAU
    seeds.set([heading,rand(),rand(),rand()],i*4)
  }
  const geometry=new T.BufferGeometry()
  const target=new T.BufferAttribute(new Float32Array(skyParticleCount*3),3)
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(skyParticleCount*3),3))
  geometry.setAttribute('aTarget',target)
  geometry.setAttribute('aOrbit',new T.BufferAttribute(seeds,4))
  const uniforms={
    uTime:{value:0},uGather:{value:0},uVisibility:{value:0},uPixels:{value:pixelRatio},uSpan:{value:.55},
    uAnchor:{value:new T.Vector3()},uRight:{value:new T.Vector3()},uUp:{value:new T.Vector3()},uMoon:moon,
  }
  const starMask={uLettersCenter:uniforms.uAnchor,uLettersRadius:{value:0},uLettersDim:{value:0}}
  const forward=new T.Vector3(-.243,0,-.97)
  const right=new T.Vector3(.97,0,-.243)
  const up=new T.Vector3(0,1,0)
  const moonHeading=new T.Vector3()
  const closestMoon=new T.Vector3()
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,
    transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending})
  const field=new T.Points(geometry,material)
  field.name='Sky firefly lettering'
  field.frustumCulled=false
  field.renderOrder=-1
  scene.add(field)
  let hasPattern=false, alive=true, warmFrame=false
  void skyPattern().then(data=>{
    if(!alive)return
    ;(target.array as Float32Array).set(data)
    target.needsUpdate=true
    hasPattern=true
    warmFrame=true
  }).catch(()=>{})
  return {
    starMask,
    resize(aspect:number,width:number) {
      const desktop=T.MathUtils.smoothstep(width,800,1150)
      const left=T.MathUtils.lerp(.09,.13,T.MathUtils.smoothstep(aspect,.6,1.35))+.065*desktop
      const anchor=uniforms.uAnchor.value.copy(forward).addScaledVector(right,-left)
      anchor.y=.43
      anchor.normalize()
      uniforms.uRight.value.crossVectors(anchor,up).normalize()
      uniforms.uUp.value.crossVectors(uniforms.uRight.value,anchor)
      moonHeading.copy(forward).addScaledVector(right,Math.min(.435,aspect*.215)).normalize()
      // Bound the formation against the entire lunar meridian, not just one timeline position.
      closestMoon.copy(moonHeading).multiplyScalar(anchor.dot(moonHeading)).addScaledVector(up,anchor.y).normalize()
      const safeSpan=Math.tan(Math.max(.045,anchor.angleTo(closestMoon)-T.MathUtils.lerp(.072,.153,desktop)))/.50
      uniforms.uSpan.value=Math.min(T.MathUtils.clamp(aspect*.54,.27,.78)*T.MathUtils.lerp(1,.87,desktop),safeSpan)
      starMask.uLettersRadius.value=uniforms.uSpan.value*.50+.063
      uniforms.uPixels.value=pixelRatio*T.MathUtils.lerp(.82,1,T.MathUtils.smoothstep(width,360,960))
    },
    draw(time:number,reveal:number,still:boolean,skyOrigin:T.Vector3) {
      // Translation follows the distant sky shell, never the camera's rotation.
      field.position.copy(skyOrigin)
      const gather=still&&reveal>=0?1:T.MathUtils.smoothstep(reveal,0,formationDuration)
      uniforms.uTime.value=time
      uniforms.uGather.value=hasPattern?gather:0
      uniforms.uVisibility.value=hasPattern?(still&&reveal>=0?1:T.MathUtils.smoothstep(reveal,0,.37)):0
      starMask.uLettersDim.value=hasPattern?.36*T.MathUtils.smoothstep(gather,.35,1):0
      // Upload the cached buffer and warm the program on one invisible frame, before the reveal.
      field.visible=warmFrame||uniforms.uVisibility.value>.001
      warmFrame=false
    },
    dispose() {alive=false;scene.remove(field);geometry.dispose();material.dispose()},
  }
}
