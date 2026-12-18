import * as T from 'three'

const tau=Math.PI*2
const spiral=2.39996323
const bend=(z:number)=>-25.6+.24*(z+31)-.010*(z+31)**2
const beds=[3,5,6,7,6,5,4]
export const sunflowerSites=beds.flatMap((count,row)=>Array.from({length:count},(_,col)=>{
  const z=-24-row*2.47+.065*Math.sin(col*2.3+row)
  const size=.85+.27*(.5+.5*Math.sin(row*8.7+col*5.3))
  return {
    x:bend(z)+(col-(count-1)*.5)*2.38+.055*Math.sin(row*2.7+col),
    z,size,angle:.45*Math.sin(row*3.1+col*2.4),
    radius:.965*size+.04,
  }
}))
export const chamomileSites=Array.from({length:57},(_,i)=>{
  const a=i*tau/57,z=-31.4+10.1*Math.sin(a),spread=8.65+.32*Math.cos(a*3)
  return {x:bend(z)+spread*Math.cos(a),z,size:.75+.21*Math.cos(a*9),angle:a*2.3,radius:.29}
}).filter(p=>!sunflowerSites.some(s=>Math.hypot(p.x-s.x,p.z-s.z)<s.radius+p.radius))

type Uniform<T>={value:T}
type Light={uTime:Uniform<number>;uNight:Uniform<number>;uFog:Uniform<T.Color>}
type Site={x:number;z:number;size:number;angle:number;radius:number}
type V=readonly [number,number,number]
type Hue=readonly [number,number,number]
const leafLow=[.10,.25,.055] as const, leafHigh=[.34,.52,.16] as const
const yAxis=new T.Vector3(0,1,0)
const lean=new T.Vector3(.10,.62,.78).normalize()
const orient=new T.Quaternion().setFromUnitVectors(yAxis,lean)
const top=new T.Vector3(.12,2.93,.04)

class Model {
  xyz:number[]=[]
  pigment:number[]=[]
  light:number[]=[]
  triangles:number[]=[]
  vertex(p:V,color:Hue,light=0){
    this.xyz.push(...p);this.pigment.push(...color);this.light.push(light)
  }
  stem(a:T.Vector3,b:T.Vector3,r:number){
    const q=new T.Quaternion().setFromUnitVectors(yAxis,b.clone().sub(a).normalize())
    const start=this.xyz.length/3
    for(let row=0;row<2;row++)for(let j=0;j<7;j++){
      const t=j*tau/7,p=new T.Vector3(Math.cos(t)*r*(1-row*.24),0,Math.sin(t)*r*(1-row*.24)).applyQuaternion(q).add(row?b:a)
      this.vertex([p.x,p.y,p.z],j%3===0?leafHigh:leafLow)
      if(row===0){
        const i=start+j,k=start+(j+1)%7
        this.triangles.push(i,k,i+7,k,k+7,i+7)
      }
    }
  }
  blade(make:(t:number,w:number)=>V,a:Hue,b:Hue,glow=0){
    const start=this.xyz.length/3
    for(let i=0;i<=7;i++)for(let j=0;j<3;j++){
      const t=i/7,w=j-1, tint=(x:number,k:number)=>T.MathUtils.lerp(x,b[k],t)*(.91+.09*(1-Math.abs(w)))
      this.vertex(make(t,w),[tint(a[0],0),tint(a[1],1),tint(a[2],2)],glow)
      if(i<7&&j<2){
        const k=start+i*3+j
        this.triangles.push(k,k+1,k+3,k+1,k+4,k+3)
      }
    }
  }
  geo(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('aColor',new T.Float32BufferAttribute(this.pigment,3))
    geo.setAttribute('aGlow',new T.Float32BufferAttribute(this.light,1))
    geo.setIndex(this.triangles);geo.computeVertexNormals()
    return geo
  }
}

function flower(sun:boolean){
  const model=new Model()
  const head=sun?top:new T.Vector3(0,.43,0)
  const rotation=sun?orient:new T.Quaternion()
  const toHead=(x:number,y:number,z:number):V=>{
    const p=new T.Vector3(x,y,z).applyQuaternion(rotation).add(head)
    return [p.x,p.y,p.z]
  }
  const mid=new T.Vector3(sun?-.07:0,head.y*.52,0)
  model.stem(new T.Vector3(0,-.09,0),mid,sun?.066:.024)
  model.stem(mid,head,sun?.052:.019)
  for(const [i,side] of [-1,1].entries()){
    const y=head.y*(.29+i*.23), len=sun?.72:.20
    const a=new T.Vector3(0,y,0),b=new T.Vector3(side*len*.29,y+len*.15,i*.04)
    model.stem(a,b,sun?.029:.012)
    model.blade((t,w)=>{
      const width=len*.39*Math.sin(Math.PI*Math.max(.02,t))**.59*(1.25-.55*t)
      // A shallow cleft at the petiole, wide shoulders and a pointed tip.
      const cleft=(1-Math.abs(w))*.16*Math.sin(Math.PI*Math.min(1,t*2.3))
      return [b.x+side*len*(t-cleft),b.y+len*(.31*Math.sin(t*Math.PI)-.18*t-.14*Math.abs(w)),b.z+w*width+t*len*.10]
    },leafLow,leafHigh)
    model.blade((t,w)=>[b.x+side*len*t,b.y+len*(.31*Math.sin(t*Math.PI)-.18*t)+.008,b.z+t*len*.10+w*.010*Math.max(.05,Math.sin(t*Math.PI))],
      [.26,.39,.11],[.48,.60,.20])
  }
  const disk=sun?.30:.064
  const layers=sun?[[21,.33,.75,.079],[23,.28,.655,.068]]:[[10,.051,.205,.048]]
  layers.forEach(([count,start,end,width],ring)=>{
    for(let i=0;i<count;i++){
      const a=tau*(i/count+ring*.025),c=Math.cos(a),s=Math.sin(a)
      model.blade((t,w)=>{
        const r=start+(end-start)*t*(1+.061*Math.sin(i*4.1))
        const edge=w*width*Math.max(.025,Math.sin(t*Math.PI)**.65)
        return toHead(r*c-edge*s,-.035+ring*.041+.10*t-.092*t*t+Math.abs(edge)*.33,r*s+edge*c)
      },sun?(ring?[.91,.37,.024]:[.73,.25,.018]):[.80,.68,.45],sun?[1,.86,.19]:[1,.98,.93],sun?.38:.21)
    }
  })
  const base=model.xyz.length/3
  model.vertex(toHead(0,.085,0),sun?[.20,.098,.059]:[1,.66,.12])
  for(let i=0;i<32;i++){
    const a=i*tau/32
    model.vertex(toHead(disk*Math.cos(a),.03,disk*Math.sin(a)),sun?[.34,.166,.052]:[.93,.52,.069])
    model.triangles.push(base,base+1+i,base+1+(i+1)%32)
  }
  const seeds=sun?165:22
  for(let i=0;i<seeds;i++){
    const a=i*spiral,r=disk*Math.sqrt((i+.5)/seeds)
    const x=Math.cos(a)*r,z=Math.sin(a)*r,y=.03+.058*(1-r*r/(disk*disk))
    const k=model.xyz.length/3,s=sun?.014:.009
    const color:Hue=sun?i%7<2?[.53,.287,.104]:i%7===2?[.19,.086,.049]:[.35,.169,.085]:[1,.74,.13]
    for(const [dx,dz,dy] of [[-s,0,0],[0,-s*.65,0],[s,0,0],[0,s*.65,0],[0,0,s*.64]])model.vertex(toHead(x+dx,y+dy,z+dz),color,.11)
    model.triangles.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4)
  }
  return model.geo()
}

function moss(){
  const model=new Model()
  for(let i=0;i<13;i++){
    const a=i*spiral,r=.05+.09*Math.sqrt(i/13),h=.12+.08*Math.sin(i*3.1)
    model.blade((t,w)=>{
      const length=r+.13*t,edge=w*.022*(1-t*.95)
      return [length*Math.cos(a)-edge*Math.sin(a),h*Math.sin(t*Math.PI*.64),length*Math.sin(a)+edge*Math.cos(a)]
    },[.11,.22,.065],[.39,.48,.21])
  }
  return model.geo()
}

export function plantSunflowerCorner(scene:T.Scene,light:Light,floor:(x:number,z:number)=>number,suns:Site[],chamomile:Site[]){
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...light},
    vertexShader:`attribute vec3 aColor;attribute float aGlow;uniform float uTime;
      varying vec3 vWorld,vColor,vNormal;varying float vGlow;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        float sway=sin(uTime*1.23+instanceMatrix[3].x*.41+instanceMatrix[3].z*.22);
        p.xz+=vec2(.006,.004)*sway*position.y*position.y;
        vWorld=p.xyz;vColor=aColor;vGlow=aGlow;vNormal=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`uniform float uNight;uniform vec3 uFog;
      varying vec3 vWorld,vColor,vNormal;varying float vGlow;
      void main(){
        vec3 n=normalize(vNormal);
        float sun=.72+.28*abs(dot(n,normalize(vec3(-.29,.76,.58))));
        vec3 c=vColor*sun*mix(vec3(1.),vec3(.45,.52,.67),uNight)+vColor*vGlow*uNight;
        gl_FragColor=vec4(mix(c,uFog,1.-exp(-length(cameraPosition-vWorld)*.002)),1.);
      }`,
  })
  const dummy=new T.Object3D()
  const make=(geo:T.BufferGeometry,sites:Site[])=>{
    const mesh=new T.InstancedMesh(geo,material,sites.length)
    sites.forEach((p,i)=>{
      dummy.position.set(p.x,floor(p.x,p.z)-.024,p.z)
      dummy.rotation.y=p.angle
      dummy.scale.setScalar(p.size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i,dummy.matrix)
    })
    mesh.computeBoundingSphere()
    if(mesh.boundingSphere)mesh.boundingSphere.radius+=.15
    scene.add(mesh)
    return mesh
  }
  const edging=chamomile.flatMap((p,i)=>[-1,1].map(side=>({...p,x:p.x+side*.30*Math.sin(i*2.7),z:p.z+side*.30*Math.cos(i*2.7),size:.85+.36*Math.sin(i*2.7+side)})))
  const meshes=[make(flower(true),suns),make(flower(false),chamomile),make(moss(),edging)]
  return ()=>{
    scene.remove(...meshes)
    meshes.forEach(mesh=>{mesh.geometry.dispose();mesh.dispose()})
    material.dispose()
  }
}
