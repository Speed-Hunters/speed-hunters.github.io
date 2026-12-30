import * as T from 'three'

// A single cubemap of the harbour gives curved bodywork the bridge and skyline highlights.
export function harbourProbe(renderer:T.WebGLRenderer,scene:T.Scene){
 const target=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const lens=new T.CubeCamera(.25,760,target)
 lens.position.set(0,1.1,-12)
 const shadow=renderer.shadowMap.enabled
 renderer.shadowMap.enabled=false
 lens.update(renderer,scene)
 renderer.shadowMap.enabled=shadow
 return target.texture
}

export function tyreEffects(scene:T.Scene){
 const dot=document.createElement('canvas')
 dot.width=dot.height=96
 const c=dot.getContext('2d')!,g=c.createRadialGradient(48,48,0,48,48,48)
 g.addColorStop(0,'#fff');g.addColorStop(.32,'#ffffff75');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,96,96)
 const glow=new T.CanvasTexture(dot)
 const spray=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glow,color:0xc2defd,transparent:true,opacity:.071,depthWrite:false}),112)
 spray.frustumCulled=false;spray.renderOrder=1;scene.add(spray)
 const mist=new T.Object3D()
 const lamps=new T.Group()
 for(const side of [-1,1]){
  const beam=new T.Mesh(new T.PlaneGeometry(3.4,12),new T.MeshBasicMaterial({map:glow,color:0xc1e5ff,transparent:true,opacity:.33,blending:T.AdditiveBlending,depthWrite:false}))
  beam.rotation.x=-Math.PI/2;beam.position.set(.82*side,.037,-6.2)
  lamps.add(beam)
 }
 scene.add(lamps)
 // Leave paired marks in world space so they follow each rear tyre through a slide.
 const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x10131c,transparent:true,opacity:.62,depthWrite:false}),520)
 marks.count=0;marks.renderOrder=2;marks.frustumCulled=false;scene.add(marks)
 const last=[new T.Vector3(),new T.Vector3()]
 let cursor=0,marking=false,previous=0
 return (car:T.Group,speed:number,time:number,drift:number,tunnel:boolean,down:number)=>{
  if(time<previous||time===0){cursor=marks.count=0;marking=false}
  previous=time
  const slide=drift>.2&&!down&&speed>8
  if(slide)for(let i=0;i<2;i++){
   const point=new T.Vector3(i?.96:-.96,0,1.42).applyQuaternion(car.quaternion).add(car.position).setY(.036)
   const len=point.distanceTo(last[i])
   if(marking&&len<.16)continue
   if(marking&&len<12){
    mist.position.copy(point).lerp(last[i],.5)
    mist.rotation.set(-Math.PI/2,Math.atan2(point.x-last[i].x,point.z-last[i].z),0,'YXZ')
    mist.scale.set(.3,len+.08,1);mist.updateMatrix()
    marks.setMatrixAt(cursor++%520,mist.matrix);marks.count=Math.min(520,cursor)
    marks.instanceMatrix.needsUpdate=true
   }
   last[i].copy(point)
  }
  marking=slide
  spray.material.opacity=.071+drift*.118
  spray.material.color.set(slide?0xeae8df:0xc2defd)
  lamps.visible=!down&&tunnel
  lamps.position.copy(car.position);lamps.position.y=0;lamps.quaternion.copy(car.quaternion)
  lamps.rotation.order='YXZ';lamps.rotation.z=0
  for(const beam of lamps.children)(beam as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>).material.opacity=tunnel?.72:.37
  spray.visible=slide
  if(!spray.visible)return
  const amount=Math.min(1,speed/70)+drift*.4
  for(let i=0;i<spray.count;i++){
   const age=(i*.618+time*3.7)%1,side=i%2?1:-1
   const size=(.05+.95*age)*(1-age*.75)*amount
   mist.position.set(side*(.94+age*(.38+.54*Math.sin(i*1.7)+drift*.56)),-.49+age*(.7+.57*Math.cos(i*3.1)+drift*.76),1.55+age*5.6)
   mist.position.applyQuaternion(lamps.quaternion).add(car.position)
   mist.quaternion.copy(lamps.quaternion);mist.scale.set(size*1.7,size,1)
   mist.updateMatrix();spray.setMatrixAt(i,mist.matrix)
  }
  spray.instanceMatrix.needsUpdate=true
 }
}
