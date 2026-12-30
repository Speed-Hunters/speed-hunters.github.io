import {fleet} from './specs'
import R from '@dimforge/rapier3d-compat'
import {Vector3 as V,Quaternion} from 'three'
import {route,skyway} from './routes'
export const curve=route.curve
export const length=curve.getLength(),N=800,track=curve.getSpacedPoints(N)
export const side=(i:number)=>curve.getTangentAt(i/N).applyAxisAngle(new V(0,1,0),-Math.PI/2)
const nearest=(x:number,z:number)=>track.reduce((best,v,i)=>(v.x-x)**2+(v.z-z)**2<(track[best].x-x)**2+(track[best].z-z)**2?i:best,0)
export const cuts=route.cuts.map(([x,z,u,w])=>{
 const a=nearest(x,z),b=nearest(u,w),origin=track[a],end=track[b]
 const dir=end.clone().sub(origin).normalize(),normal=new V(-dir.z,0,dir.x)
 const span=origin.distanceTo(end)
 function project(p:{x:number,z:number}){
  const dx=p.x-origin.x,dz=p.z-origin.z
  return {t:(dx*dir.x+dz*dir.z)/span,lane:dx*normal.x+dz*normal.z}
 }
 return {a,b,origin,end,dir,normal,span,project}
})
export function opening(i:number,s:number){
 return s===1&&cuts.some(c=>i>=c.a-2&&i<c.b+2&&Math.abs(c.project(track[i]).lane)<34)
}
export const ramps=[{i:nearest(0,-158),lane:-2},{i:nearest(route.jump[0],route.jump[1]),lane:3},{i:nearest(0,147),lane:3}].map(({i,lane})=>{
 const normal=side(i),dir=new V(normal.z,0,-normal.x)
 return {i,lane,normal,dir,base:track[i].clone().addScaledVector(normal,lane)}
})
export const railHeight=1.4
export const dt=1/120
export function createPhysics(){
 const world=new R.World({x:0,y:-9.81,z:0})
 world.timestep=dt
 for(const s of [-1,1])for(let i=0;i<N;i++){
  if(opening(i,s))continue
  const a=track[i].clone().addScaledVector(side(i),s*12.6),b=track[i+1].clone().addScaledVector(side(i+1),s*12.6)
  const mid=a.clone().lerp(b,.5),rot=new Quaternion().setFromAxisAngle(new V(0,1,0),Math.atan2(b.x-a.x,b.z-a.z))
  const barrier=skyway
   ? R.ColliderDesc.cuboid(.2,railHeight/2,a.distanceTo(b)/2+.03).setTranslation(mid.x,railHeight/2,mid.z)
   : R.ColliderDesc.cuboid(.1,10,a.distanceTo(b)/2+.025).setTranslation(mid.x,.55,mid.z)
  world.createCollider(barrier.setRotation(rot).setFriction(.05))
 }
 for(const c of cuts){
  const rotation=new Quaternion().setFromAxisAngle(new V(0,1,0),Math.atan2(-c.normal.z,c.normal.x))
  for(const sign of [-1,1]){
   const p=c.origin.clone().lerp(c.end,.5).addScaledVector(c.normal,sign*8)
   world.createCollider(R.ColliderDesc.cuboid(.15,.62,(c.span-122)/2).setRotation(rotation).setTranslation(p.x,.55,p.z))
  }
 }
 if(skyway){
  // Match the rendered ribbon, including the join across the finish line.
  const vertices:number[]=[],faces:number[]=[]
  for(let i=0;i<N;i++){
   for(const sign of [-1,1])vertices.push(...track[i].clone().addScaledVector(side(i),sign*12.8).toArray())
   const a=2*i,b=2*((i+1)%N)
   faces.push(a,a+1,b,b,a+1,b+1)
  }
  world.createCollider(R.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(faces)))
 }else world.createCollider(R.ColliderDesc.cuboid(1800,.5,1800).setTranslation(0,-.5,0))
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().enabledRotations(false,true,false).setAngularDamping(1.2).setCcdEnabled(true))
 world.createCollider(R.ColliderDesc.cuboid(.96,.29,2.12).setMass(1150).setFriction(.15),body)
 const car=world.createVehicleController(body)
 car.indexUpAxis=1
 car.setIndexForwardAxis=2
 for(let i=0;i<4;i++){
  car.addWheel({x:i%2?.91:-.91,y:.08,z:i<2?-1.42:1.42},{x:0,y:-1,z:0},{x:1,y:0,z:0},.34,.37)
  car.setWheelSuspensionStiffness(i,38)
  car.setWheelSuspensionCompression(i,4.5)
  car.setWheelSuspensionRelaxation(i,5)
  car.setWheelMaxSuspensionTravel(i,.19)
  car.setWheelFrictionSlip(i,4)
 }
 let spec=fleet[0]
 const state={falling:false,rejoins:0,cut:-1,air:false,pitch:0,progress:0,speed:0,steer:0,index:0,off:false,braking:false,drift:0,slip:0}
 let driftSide=0,steering=0,reverseDelay=0,launch=0
 function reset(i=0){
  const p=track[i],t=curve.getTangentAt(i/N)
  body.setTranslation({x:p.x,y:.62,z:p.z},true)
  body.setRotation(new Quaternion().setFromAxisAngle(new V(0,1,0),Math.atan2(-t.x,-t.z)),true)
  body.setLinvel(new V(),true)
  body.setAngvel(new V(),true)
  driftSide=steering=reverseDelay=launch=0
  Object.assign(state,{falling:false,air:false,cut:-1,pitch:0,progress:i,speed:0,steer:0,index:i,off:false,drift:0,slip:0,braking:false})
 }
 reset()
 world.step()
 function step(input:number,turn:number,slide:boolean,boost=false,assistBrake=0,level=1){
  const p=body.translation(),v=body.linvel(),q=body.rotation()
  if(skyway&&(state.falling||p.y<-.25)){
   // Freeze course progress once the car leaves the deck. Never jump to another bend.
   state.falling=true;state.air=true;state.drift=0
   state.pitch=Math.max(-.85,state.pitch-dt*.82)
   if(p.y < -7){
    reset(state.index)
    const axis=side(state.index)
    body.setLinvel({x:axis.z*21,y:0,z:-axis.x*21},true)
    state.rejoins++
   }
   world.step()
   return
  }
  let dist=Infinity
  for(let i=0;i<N;i++){
   const d=(p.x-track[i].x)**2+(p.z-track[i].z)**2
   if(d<dist){dist=d;state.index=i}
  }
  const axis=side(state.index),point=track[state.index]
  state.progress=state.index+((p.x-point.x)*axis.z-(p.z-point.z)*axis.x)*N/length
  state.cut=-1
  for(const [k,c] of cuts.entries()){
   const {t,lane}=c.project(p)
   if(t>0&&t<1&&Math.abs(lane)<10&&lane*lane<dist){
    state.progress=c.a+(c.b-c.a)*t;state.index=Math.round(state.progress)
    state.cut=k;dist=lane*lane
   }
  }
  state.off=dist>81
  const f=new V(0,0,-1).applyQuaternion(new Quaternion(q.x,q.y,q.z,q.w))
  const speed=state.speed=f.x*v.x+f.z*v.z,a=Math.abs(speed)
  // Ramp digital steering progressively, but release and countersteer quickly.
  const rate=turn===0||steering*turn<0?29:16
  steering+=(turn-steering)*(1-Math.exp(-dt*rate))
  // Enter under steering load. Neutral keeps the arc, opposite lock straightens it.
  const grounded=p.y<.8&&!state.air
  if(!slide||speed<8||input<0||!grounded)driftSide=0
  else if(!driftSide&&speed>11&&Math.abs(turn)>.25)driftSide=Math.sign(turn)
  const counter=driftSide*turn<0
  const drift=state.drift+=((driftSide?1:0)-state.drift)*dt*(driftSide?9:12)
  const lateral=-f.z*v.x+f.x*v.z
  const angle=Math.atan2(lateral,Math.max(speed,1))
  state.slip=grounded?angle:0
  const gliding=grounded&&speed>6&&(driftSide!==0||drift>.024)
  const radiusInput=counter?-.26:Math.abs(turn)>.2?1:.41
  const arc=driftSide*radiusInput*drift
  const aim=driftSide*(counter?.085:Math.abs(turn)>.2?.51:.34)*spec.slide*drift
  const lock=.37*spec.grip/(1+.00185*a*a)
  state.steer=steering*lock*(1-drift)-angle*.38*drift
  if(input>=0)reverseDelay=0
  else if(speed>1)reverseDelay=.28
  else reverseDelay=Math.max(0,reverseDelay-dt)
  const brake=input*speed<-.6||reverseDelay>0
  state.braking=brake||slide||assistBrake>.2
  const force=brake?0:input*(1-assistBrake)*Math.max(0,1-(a/(input<0?14:spec.top+(boost?13+level*6:0)))**2)*spec.power*(boost?6800+level*900:4050)
  for(let i=0;i<4;i++){
   car.setWheelSteering(i,i<2?state.steer:0)
   car.setWheelEngineForce(i,slide&&!driftSide&&i>=2?0:force)
   car.setWheelBrake(i,brake?56:slide&&!driftSide&&i>=2?26:assistBrake>0?assistBrake*57:input?0:2.1)
   car.setWheelFrictionSlip(i,(state.off?spec.type==="Rally"?5:3.45:6.6)*spec.grip*(i>=2?1-Math.min(.91,.74*drift*spec.slide):1))
  }
  body.setLinearDamping(state.off?(spec.type==="Rally"?.14:.36):.024)
  car.updateVehicle(dt)
  // Stabilise yaw when releasing the handbrake.
  const yaw=body.angvel().y,target=speed*Math.tan(state.steer)/2.84
  const desired=Math.max(-1.58,Math.min(1.58,target*(1+drift*.2)))
  body.setAngvel({x:0,y:yaw+(desired-yaw)*(.21-.1*drift),z:0},true)
  if(gliding){
   // Rotate the velocity vector along a wider arc than the nose. Keep impact speed
   // from the preceding world step and preserve the suspension's vertical impulse.
   const pathRate=arc*Math.min(1.08,29/Math.max(18,speed))*spec.grip
   const yawRate=pathRate+Math.max(-2.25,Math.min(2.25,(aim-angle)*6.8))
   const heading=2*Math.atan2(q.y,q.w)-angle+pathRate*dt
   const drive=input>0?5.5*(1-assistBrake):input<0?-17:-2
   const travel=Math.max(0,Math.hypot(v.x,v.z)+dt*(drive-3.8*drift-16*assistBrake))
   body.setLinvel({x:-Math.sin(heading)*travel,y:body.linvel().y,z:-Math.cos(heading)*travel},true)
   body.setAngvel({x:0,y:yawRate,z:0},true)
  }
  // Follow the inclined deck up to the lip. Rapier integrates flight and landing.
  launch=Math.max(0,launch-dt)
  let onRamp=false
  if(!launch&&speed>1)for(const r of ramps){
   const dx=p.x-r.base.x,dz=p.z-r.base.z
   const d=dx*r.dir.x+dz*r.dir.z,x=dx*r.normal.x+dz*r.normal.z
   if(Math.abs(x)>4.6||d<0||d>19)continue
   const rise=Math.min(1,d/18)
   onRamp=true
   body.setTranslation({x:p.x,y:.57+rise*1.65,z:p.z},true)
   state.pitch=.095
   if(d>=17.6){
    launch=.72;state.air=true
    body.setLinvel({x:v.x,y:Math.min(7.3,2.6+speed*.059),z:v.z},true)
   }
  }
  if(!onRamp){
   state.air=p.y>.85
   state.pitch+=((state.air?Math.atan2(v.y,Math.max(20,a)):0)-state.pitch)*.12
  }
  world.step()
 }
 return {world,car,body,state,reset,step,select:(i:number)=>{spec=fleet[i]}}
}
