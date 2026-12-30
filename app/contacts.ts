import {Vector3} from 'three'
import {length,N,track,side} from './drive'
const unit=length/N
const axes=track.map((_,i)=>side(i))
export type CarBody={p:Vector3,yaw:number,v:number,lane:number,d:number,done:boolean,active:boolean,wreck:number,traffic:boolean}

// All vehicles share the same road coordinates, including at the lap seam.
export function pose(a:CarBody){
 const u=((a.d/unit)%N+N)%N,i=Math.floor(u)
 const axis=axes[i].clone().lerp(axes[i+1],u-i).normalize()
 a.p.copy(track[i]).lerp(track[i+1],u-i).addScaledVector(axis,a.lane).setY(.57)
 a.yaw=Math.atan2(-axis.z,axis.x)
 return axis
}

// Separating-axis test for two oriented chassis. Include bumpers, not mirrors.
export function contact(a:CarBody,b:CarBody){
 const dx=b.p.x-a.p.x,dz=b.p.z-a.p.z
 if(dx*dx+dz*dz>34||Math.abs(a.p.y-b.p.y)>1.45)return
 const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw)
 const parallel=Math.abs(ca*cb+sa*sb),across=Math.abs(ca*sb-sa*cb)
 const w=1.15*(1+parallel)+2.46*across,h=2.46*(1+parallel)+1.15*across
 let depth=Infinity,x=0,z=0
 function test(nx:number,nz:number,r:number){
  const gap=nx*dx+nz*dz,overlap=r-Math.abs(gap)
  if(overlap<=0)return false
  if(overlap<depth){
   depth=overlap
   const sign=gap<0?-1:1;x=nx*sign;z=nz*sign
  }
  return true
 }
 if(test(ca,-sa,w)&&test(-sa,-ca,h)&&test(cb,-sb,w)&&test(-sb,-cb,h))return {x,z,depth}
}

// Keep the player on Rapier's side of a barrier. Move the other body out
// along the contact normal, redirecting squeezed cars along the road.
function separate(a:CarBody,b:CarBody,fixed:boolean){
 const c=contact(a,b)
 if(!c)return false
 const depth=c.depth+.007
 const shift=(car:CarBody,weight:number)=>{
  const right=c.x*Math.cos(car.yaw)-c.z*Math.sin(car.yaw)
  const forward=-c.x*Math.sin(car.yaw)-c.z*Math.cos(car.yaw)
  const lane=car.lane+right*weight*depth
  car.lane=Math.max(-10.95,Math.min(10.95,lane))
  car.d+=forward*weight*depth
  if(Math.abs(lane)>10.95&&Math.abs(forward)<.33&&fixed){
   car.d+=Math.sign((b.d-a.d)||1)*.8
  }
  const height=car.p.y;pose(car);car.p.y=height
 }
 if(!fixed)shift(a,-.5)
 shift(b,fixed?1:.5)
 return true
}
export function resolve(player:CarBody,cars:CarBody[]){
 const live=cars.filter(a=>a.active&&!a.done&&!a.wreck)
 for(let pass=0;pass<10;pass++){
  let moved=false
  for(let j=0;j<live.length;j++){
   const a=live[j]
   for(let k=j+1;k<live.length;k++){
    const b=live[k]
    if(Math.abs(a.p.x-b.p.x)>6||Math.abs(a.p.z-b.p.z)>6)continue
    if(separate(a,b,false)){
     moved=true
     const faster=a.d<b.d?a:b,slower=faster===a?b:a
     if(faster.v>slower.v){
      const impulse=(faster.v-slower.v)*.32
      faster.v-=impulse;slower.v+=impulse
     }
    }
   }
   if(separate(player,a,true))moved=true
  }
  if(!moved)break
 }
}
