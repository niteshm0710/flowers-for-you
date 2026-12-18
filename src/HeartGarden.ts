import * as T from 'three'

const tau=Math.PI*2
export const heartCenter={x:3,z:-22}
const curve=Array.from({length:192},(_,i)=>{
  const t=i*tau/192
  return [11.45*Math.sin(t)**3,-.66*(3+13*Math.cos(t)-5*Math.cos(t*2)-2*Math.cos(t*3)-Math.cos(t*4))] as const
})

// Signed distance from the actual edging curve; negative means inside.
export function heartDistance(x:number,z:number) {
  x-=heartCenter.x
  z-=heartCenter.z
  if(Math.abs(x)>16||Math.abs(z)>16) return Infinity
  let inside=false, nearest=Infinity
  for(let i=0,j=curve.length-1;i<curve.length;j=i++) {
    const [ax,az]=curve[j],[bx,bz]=curve[i],dx=bx-ax,dz=bz-az
    if((az>z)!==(bz>z) && x<ax+(z-az)*dx/dz) inside=!inside
    const k=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
    nearest=Math.min(nearest,(x-ax-k*dx)**2+(z-az-k*dz)**2)
  }
  return Math.sqrt(nearest)*(inside?-1:1)
}

export function heartPoint(t:number,scale=1) {
  const a=((t%tau)+tau)%tau
  const u=a/tau*curve.length,i=Math.floor(u),s=u-i
  const [ax,az]=curve[i],[bx,bz]=curve[(i+1)%curve.length]
  return [heartCenter.x+T.MathUtils.lerp(ax,bx,s)*scale,heartCenter.z+T.MathUtils.lerp(az,bz,s)*scale] as const
}

export function heartBand(x:number,z:number) {
  const nested=(scale:number)=>heartDistance(heartCenter.x+(x-heartCenter.x)/scale,heartCenter.z+(z-heartCenter.z)/scale)<0
  return nested(.30)?3:nested(.54)?2:nested(.77)?1:0
}

type Root={x:number;y:number;z:number;size:number;seed:number;radius:number}
type Palette=readonly [number,number,number]
type Uniform<T>={value:T}
type Light={uTime:Uniform<number>;uNight:Uniform<number>;uProgress:Uniform<number>;uFog:Uniform<T.Color>}
const green:Palette=[.17,.33,.12]
const olive:Palette=[.27,.42,.13]

class Botany {
  xyz:number[]=[]
  rgb:number[]=[]
  light:number[]=[]
  index:number[]=[]
  point(x:number,y:number,z:number,color:Palette,lit=0) {
    this.xyz.push(x,y,z);this.rgb.push(...color);this.light.push(lit)
  }
  // One curved, ridged surface for petals, fern pinnae and blades.
  leaf(x:number,y:number,z:number,angle:number,length:number,width:number,rise:number,bow:number,base:Palette,tip:Palette,lit=0,round=.82) {
    const s=Math.sin(angle),c=Math.cos(angle),start=this.xyz.length/3
    for(let row=0;row<=5;row++) {
      const t=row/5, r=t*length
      const profile=Math.max(.017,Math.sin(Math.PI*t)**round)
      const color=base.map((v,k)=>T.MathUtils.lerp(v,tip[k],t)) as unknown as Palette
      for(const side of [-1,0,1]) {
        const w=side*width*profile
        this.point(x+r*c-w*s,y+rise*t+bow*Math.sin(Math.PI*t)-Math.abs(w)*.28,z+r*s+w*c,color,lit)
      }
      if(row<5) for(let col=0;col<2;col++) {
        const k=start+row*3+col
        this.index.push(k,k+1,k+3,k+3,k+1,k+4)
      }
    }
  }
  geometry() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('aPigment',new T.Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('aGlow',new T.Float32BufferAttribute(this.light,1))
    geo.setIndex(this.index)
    geo.computeVertexNormals()
    return geo
  }
}

const vertex=`
attribute vec3 aPigment;
attribute float aGlow;
uniform float uTime,uBreeze;
varying vec3 vWorld,vNormal,vColor;
varying float vGlow,vPhase;
void main() {
  vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
  vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
  vPhase=dot(root.xz,vec2(.37,.16));
  float wind=sin(vPhase-uTime*1.53)+.33*sin(root.z*.31+uTime*2.6);
  p.xz+=vec2(.08,.045)*wind*position.y*position.y*uBreeze;
  vWorld=p.xyz;
  vNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
  vColor=aPigment;
  vGlow=aGlow;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const fragment=`
uniform float uNight,uTime,uProgress;
uniform vec3 uFog;
varying vec3 vWorld,vNormal,vColor;
varying float vGlow,vPhase;
void main() {
  vec3 n=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  float sun=.69+.31*max(0.,dot(n,normalize(vec3(-.4,.82,.37))));
  float light=smoothstep(.50,.91,uProgress)*(.96+.04*sin(vPhase+uTime*.86));
  vec3 c=vColor*sun*mix(vec3(1.),vec3(.41,.52,.64),uNight);
  c+=vColor*vGlow*light;
  float fog=1.-exp(-length(cameraPosition-vWorld)*.002);
  gl_FragColor=vec4(mix(c,uFog,fog),1.);
}`

type Stamp={x:number;y:number;z:number;size:number;spin:number;stretch?:number;tall?:number}
function batch(scene:T.Scene,geometry:T.BufferGeometry,stamps:Stamp[],light:Light,sway=1) {
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,uniforms:{...light,uBreeze:{value:sway}}})
  const dummy=new T.Object3D()
  const tiles=new Map<string,Stamp[]>()
  for(const stamp of stamps) {
    const key=stamps.length<600?'all':`${Math.floor(stamp.x/36)}:${Math.floor(stamp.z/36)}`
    const tile=tiles.get(key)
    if(tile)tile.push(stamp)
    else tiles.set(key,[stamp])
  }
  const meshes=[...tiles.values()].map(tile=>{
    const mesh=new T.InstancedMesh(geometry,material,tile.length)
    tile.forEach(({x,y,z,size,spin,stretch=1,tall=1},i)=>{
      dummy.position.set(x,y,z)
      dummy.rotation.y=spin
      dummy.scale.set(size*stretch,size*tall,size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
    })
    mesh.computeBoundingSphere()
    if(mesh.boundingSphere)mesh.boundingSphere.radius+=.4
    scene.add(mesh)
    return mesh
  })
  return ()=>{
    scene.remove(...meshes)
    meshes.forEach(mesh=>mesh.dispose())
    geometry.dispose();material.dispose()
  }
}

export const heartFlowers=['rose','peony','ranunculus'] as const
type HeartFlower=typeof heartFlowers[number]
const crowns={
  rose:{base:[.31,.014,.079],tip:[.93,.098,.23],height:1.05,layers:[9,8,7,6],width:.49},
  peony:{base:[.58,.057,.25],tip:[1,.54,.73],height:1.01,layers:[11,10,9,8],width:.5},
  ranunculus:{base:[.66,.125,.10],tip:[1,.62,.39],height:.76,layers:[12,12,10,9,7],width:.42},
} as const

function crownGeometry(id:HeartFlower) {
  const b=new Botany(),{base,tip,height,layers,width}=crowns[id]
  for(let i=0;i<4;i++) b.leaf(0,-.04,0,i*tau/4,.027,.014,height+.12,0,green,olive)
  for(let i=0;i<5;i++) b.leaf(0,.12+i*.074,0,i*2.4,.34+i%2*.06,.087,.064,.094,green,olive)
  layers.forEach((count,ring)=>{
    const f=ring/layers.length
    for(let i=0;i<count;i++) {
      const a=tau*(i/count+ring*.052)
      const start=.078*(1-f)
      b.leaf(start*Math.cos(a),height+f*.13,start*Math.sin(a),a,width*(1-f*.84),.091*(1-f*.45),.106+f*.13,-.047,base,tip,1.05,.52)
    }
  })
  return b.geometry()
}

export function plantHeart(scene:T.Scene,light:Light,floor:(x:number,z:number)=>number,roots:Record<HeartFlower,Root[]>) {
  const dispose=heartFlowers.map(id=>batch(scene,crownGeometry(id),roots[id].map(p=>({...p,spin:p.seed*tau})),light,.69))
  const rock=new Botany()
  const rows=[[.86,-.06],[1,.06],[.82,.20],[.49,.25],[0,.27]]
  rows.forEach(([r,y],row)=>{
    for(let k=0;k<10;k++) {
      const a=k*tau/10
      const moss:Palette=[.26+.047*Math.sin(k*4),.36,.18]
      const stone:Palette=[.56+.07*Math.sin(k*2.7),.55,.45]
      rock.point(Math.cos(a)*r*(.92+.08*Math.sin(k*3.2)),y,Math.sin(a)*r,row<2||k%4===0?moss:stone)
      if(row<rows.length-1) {
        const i=row*10+k,j=row*10+(k+1)%10
        rock.index.push(i,j,i+10,j,j+10,i+10)
      }
    }
  })
  const stones:Stamp[]=[]
  let prev=heartPoint(0),travel=0
  for(let i=1;i<=768;i++) {
    const [x,z]=heartPoint(i*tau/768)
    travel+=Math.hypot(x-prev[0],z-prev[1])
    prev=[x,z]
    if(travel<.60+.065*Math.sin(i*2.16)) continue
    if(stones.some(p=>Math.hypot(p.x-x,p.z-z)<.51)) continue
    travel=0
    stones.push({x,y:floor(x,z),z,size:.27+.025*Math.sin(i*4.61),spin:i*2.4,stretch:1.13,tall:2.35})
  }
  dispose.push(batch(scene,rock.geometry(),stones,light,0))
  return ()=>dispose.forEach(clean=>clean())
}

export function plantUnderstory(scene:T.Scene,light:Light,roots:Root[],floor:(x:number,z:number)=>number,allowed:(x:number,z:number,r:number)=>boolean,open:(x:number,z:number,r:number)=>boolean,rand:()=>number) {
  const models=Array.from({length:4},()=>new Botany())
  const [grass,fern,clover,shrub]=models
  for(let i=0;i<6;i++) grass.leaf(0,0,0,i*2.4,.12+rand()*.24,.013+rand()*.026,.38+rand()*.40,.055,green,[.55,.63,.24],0,.75)
  for(let i=0;i<5;i++) {
    const a=i*2.4, c=Math.cos(a),s=Math.sin(a)
    fern.leaf(0,0,0,a,.62,.014,.21,.28,green,olive)
    for(let j=1;j<=5;j++) {
      const t=j/6
      for(const side of [-1,1]) fern.leaf(.62*t*c,.21*t+.28*Math.sin(Math.PI*t),.62*t*s,
        a+side*.96,.24*(1-t*.71),.044*(1-t*.59),-.044,.023,green,[.43,.57,.20])
    }
  }
  for(let i=0;i<5;i++) {
    const a=i*2.4, x=.15*Math.cos(a),z=.15*Math.sin(a),y=.10+i%3*.027
    clover.leaf(0,0,0,a,.15,.016,y,0,green,olive)
    for(let k=0;k<3;k++) clover.leaf(x,y,z,a+k*tau/3,.085,.054,-.012,.021,green,[.38,.54,.20],0,.52)
  }
  for(let i=0;i<18;i++) {
    const a=i*2.4,r=.035+(i%5)*.033
    shrub.leaf(r*Math.cos(a),.05+(i%3)*.045,r*Math.sin(a),a,.32-(i%5)*.03,.075,.35-(i%5)*.059,.093,green,[.36,.49,.18],0,.61)
  }
  const groups:Stamp[][]=[[],[],[],[]]
  const add=(k:number,x:number,z:number,size:number)=>{
    groups[k].push({x,y:floor(x,z)-.018,z,size,spin:rand()*tau,tall:.72+rand()*.53})
  }
  roots.forEach((p,i)=>{
    const distance=Math.hypot(p.x,p.z)
    if(distance>91 && i%4!==0) return
    for(let k=0;k<(distance<71?3:1);k++) {
      const a=p.seed*tau+k*2.4,d=(.32+rand()*.52)*p.radius,x=p.x+d*Math.cos(a),z=p.z+d*Math.sin(a)
      if(allowed(x,z,.23)) add(0,x,z,.25+rand()*.39)
    }
  })
  for(let z=-172;z<=172;z+=2.55) for(let x=-172;x<=172;x+=2.55) {
    const xx=x+rand()*2.4,zz=z+rand()*2.4,dist=Math.hypot(xx,zz)
    if(dist>184 || rand()>(dist<64?.86:.39)) continue
    const k=rand()<.63?2:rand()<.68?1:3
    const size=.40+rand()*.62,r=(k===2?.26:k===1?.76:.47)*size
    if(allowed(xx,zz,r)&&open(xx,zz,r)) add(k,xx,zz,size)
  }
  const dispose=models.map((model,k)=>batch(scene,model.geometry(),groups[k],light))
  return ()=>dispose.forEach(clean=>clean())
}
