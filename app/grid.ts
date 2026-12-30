import * as T from 'three'
import {makeCar} from './car'
import {length} from './drive'
import {race,colors} from './race'
function patrolKit(model:T.Group,scene:T.Scene){
 const decal=document.createElement('canvas')
 decal.width=512;decal.height=128
 const ctx=decal.getContext('2d')!
 ctx.fillStyle='#ecf0eb';ctx.fillRect(0,0,512,128)
 ctx.fillStyle='#101623';ctx.font='italic 1000 108px Arial';ctx.textAlign='center';ctx.fillText('POLICE',256,102)
 const tex=new T.CanvasTexture(decal);tex.colorSpace=T.SRGBColorSpace
 const vinyl=new T.MeshBasicMaterial({map:tex})
 const bar=new T.Mesh(new T.BoxGeometry(1.34,.06,.29),new T.MeshStandardMaterial({color:0x0a1320}))
 bar.position.set(0,.995,.09);model.add(bar)
 const badge=new T.Mesh(new T.PlaneGeometry(.84,.21),vinyl)
 badge.position.set(0,.121,2.409);model.add(badge)
 const bulbs=[-1,1].map(side=>{
  const door=new T.Mesh(new T.PlaneGeometry(1.55,.36),vinyl)
  door.position.set(side*1.015,.024,.02);door.rotation.y=side*Math.PI/2;model.add(door)
  const mat=new T.MeshBasicMaterial({color:side<0?0xff0922:0x085bff})
  const bulb=new T.Mesh(new T.BoxGeometry(.59,.131,.26),mat)
  bulb.position.set(side*.33,1.082,.09);model.add(bulb)
  const glow=new T.PointLight(mat.color,0,8,2)
  // Keep the shader light count constant when a patrol joins or leaves.
  const offset=new T.Vector3(side*.69,1.27,.22)
  scene.add(glow)
  return {mat,glow,offset}
 })
 return (t:number)=>{
  const left=Math.floor(t*4)%2===0
  bulbs.forEach(({mat,glow,offset},i)=>{
   const on=left===(i===0)
   mat.color.copy(glow.color).multiplyScalar(on?8:.18)
   glow.intensity=on&&model.visible?25:0
   if(glow.intensity)glow.position.copy(offset).applyQuaternion(model.quaternion).add(model.position)
  })
  return left?'#ff2544':'#00caff'
 }
}
export function grid(scene:T.Scene){
 const cars=colors.map((color,i)=>{
  const {coupe:model,shadow:shade,wheels,jets}=makeCar(i>=9?[2,1,3][i%3]:[6,3,7,5,8,9,1,2,2][i],i<7?[0x285071,0xb68439,0x982728,0x635755,0xb8b9bf,0x632213,0x184138][i]:color,i>=9)
  // The body shell and contact patch carry the shadow for non-player cars.
  model.traverse(m=>{if(m instanceof T.Mesh)m.castShadow=m.material instanceof T.MeshPhysicalMaterial})
  scene.add(model,shade)
  const dot=document.createElementNS('http://www.w3.org/2000/svg','circle')
  dot.setAttribute('fill','#'+color.toString(16).padStart(6,'0'));dot.setAttribute('r','10')
  dot.setAttribute('stroke','#13181d');dot.setAttribute('stroke-width','3')
  const pin=document.getElementById('pin')!
  pin.parentNode!.insertBefore(dot,pin)
  if(i>=7&&i<9){dot.setAttribute('r','17');dot.setAttribute('stroke','#fff')}
  return {model,shade,dot,wheels,jets,flash:i>=7&&i<9?patrolKit(model,scene):null}
 })

 const sparks=new T.InstancedMesh(new T.BoxGeometry(.032,.032,.36),new T.MeshBasicMaterial({color:new T.Color(7,2.1,.12)}),88)
 sparks.frustumCulled=false;scene.add(sparks)
 const particle=new T.Object3D(),target=new T.Vector3()
 const velocity=Array.from({length:sparks.count},(_,i)=>new T.Vector3(Math.sin(i*11)*10,2+i%12,Math.cos(i*13)*12))
 return ({field,stats}:ReturnType<typeof race>)=>{

  for(const r of field){
   const {model,shade,dot,wheels,jets,flash}=cars[r.id]
   model.visible=(!r.traffic||Math.abs(r.d-stats.distance-Math.round((r.d-stats.distance)/length)*length)<305)&&r.active&&!r.done&&(r.wreck<.001||r.wreck>1.42)
   if(flash&&!model.visible)flash(stats.ms)
   shade.visible=model.visible
   dot.style.display=model.visible&&!r.traffic?'':'none'
   if(!model.visible)continue
   model.position.copy(r.p)
   jets.visible=r.boost>0&&!r.wreck
   for(const w of wheels)w.rotation.x=-r.d/.37
   model.rotation.set(r.pitch,r.yaw,0,'YXZ')
   if(r.wreck){
    const age=2.8-r.wreck
    model.translateZ(-r.offset*age/(1+.58*age));model.translateX(age*r.dir*9)
    model.position.y+=Math.max(0,age*(18-13.05*age))
    model.rotation.z=age*r.dir*6.84;model.rotation.y+=age*4.56
   }
   if(flash)dot.setAttribute('fill',flash(stats.ms+r.id*.17))
   shade.position.set(model.position.x,.023,model.position.z)
   shade.rotation.set(-Math.PI/2,r.yaw,0,'YXZ')
   dot.setAttribute('cx',String(model.position.x));dot.setAttribute('cy',String(model.position.z))
  }
  sparks.visible=stats.flash>.76||stats.bump>.05
  if(sparks.visible){
   const t=stats.flash>.76?1.45-stats.flash:.23-stats.bump
   for(let i=0;i<sparks.count;i++){
    const v=velocity[i]
    particle.position.copy(stats.impact).addScaledVector(v,t)
    particle.position.y-=14*t*t;particle.lookAt(target.copy(v).add(particle.position))
    particle.updateMatrix();sparks.setMatrixAt(i,particle.matrix)
   }
   sparks.instanceMatrix.needsUpdate=true
  }
 }
}
