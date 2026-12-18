import * as T from 'three'

type Floor=(x:number,z:number)=>number

export const trailStops=[8,-5,-17,-30,-48,-71] as const
export function addTrailMarkers(scene:T.Scene,floor:Floor,path:(z:number)=>number){
  const outline=new T.Shape()
  outline.moveTo(-.87,-.43);outline.lineTo(0,.29);outline.lineTo(.87,-.43);outline.lineTo(.87,-.02)
  outline.lineTo(0,.76);outline.lineTo(-.87,-.02);outline.closePath()
  const geometry=new T.ShapeGeometry(outline)
  const hitGeometry=new T.PlaneGeometry(2.75,2.50)
  const hitMaterial=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})
  const markers=trailStops.map((z,i)=>{
    const x=path(z), heading=Math.atan2(path(z-1)-path(z+1),2)
    const anchor=new T.Group()
    anchor.position.set(x,floor(x,z)+.115,z)
    anchor.rotation.y=-heading
    const material=new T.MeshBasicMaterial({color:0xe6efff,transparent:true,opacity:.49,side:T.DoubleSide,depthWrite:false})
    const arrow=new T.Mesh(geometry,material),hit=new T.Mesh(hitGeometry,hitMaterial)
    arrow.rotation.x=hit.rotation.x=-Math.PI*.5
    hit.userData.stop=i
    anchor.add(arrow,hit)
    scene.add(anchor)
    return {anchor,arrow,hit}
  })
  return {
    hits:markers.map(m=>m.hit),
    draw(time:number,hover:number,active:number){
      markers.forEach(({arrow},i)=>{
        arrow.material.opacity=i===active?.14:i===hover?.88:.42+.09*Math.sin(time*1.8+i*.55)
        arrow.scale.setScalar(i===hover?1.10:1)
      })
    },
    dispose(){
      markers.forEach(({anchor,arrow})=>{scene.remove(anchor);arrow.material.dispose()})
      geometry.dispose();hitGeometry.dispose();hitMaterial.dispose()
    },
  }
}
