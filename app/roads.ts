import {desert,forest,night,skyway,reef} from './routes'
import {grove} from './trees'
import * as T from 'three'
import {cuts,ramps,track,side} from './drive'
export function expressways(scene:T.Scene,grit:T.Texture,cliff:T.Texture){
 const asphalt=new T.MeshStandardMaterial({map:grit,color:0xb0aeaa,roughness:.94})
 const metal=new T.MeshStandardMaterial({color:0x38495d,metalness:.58})
 const gold=new T.MeshBasicMaterial({color:0xffb51b})
 const mint=new T.MeshBasicMaterial({color:0x36ffb4})
 const box=new T.BoxGeometry()
 function block(parent:T.Object3D,mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){
  const m=new T.Mesh(box,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);m.receiveShadow=true
  return m
 }
 function sign(parent:T.Object3D,label:string,color:string,x:number,z:number){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#122131';ctx.fillRect(0,0,768,160)
  ctx.fillStyle=color;ctx.fillRect(0,144,768,16);ctx.font='italic 900 89px Arial';ctx.textAlign='center';ctx.fillText(label,384,109)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  block(parent,metal,x,2.75,z,.16,5.5,.19)
  block(parent,new T.MeshBasicMaterial({map:tex}),x,5.4,z,8,1.7,.18)
 }
 for(const cut of cuts){
  const group=new T.Group()
  group.position.copy(cut.origin);group.rotation.y=Math.atan2(-cut.dir.x,-cut.dir.z);scene.add(group)
  const l=cut.span
  const road=new T.Mesh(new T.PlaneGeometry(16.4,l),asphalt)
  road.rotation.x=-Math.PI/2;road.position.set(0,.002,-l/2)
  const uv=road.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*l/4)
  road.receiveShadow=true;group.add(road)
  for(const s of [-1,1]){
   block(group,metal,s*8,-.4,-l/2,.36,2.8,l-122)
   block(group,mint,s*7.8,.96,-l/2,.12,.1,l-122)
   block(group,mint,s*6.63,.017,-l/2,.14,.012,l-18)
  }
  sign(group,'SHORTCUT','#41ffbc',9,-25)
  for(const d of [11,20,29,38,47])for(const s of [-1,1])
   block(group,mint,s*1.25,.022,-d,3,.017,.64).rotation.y=-s*.51
 }
 for(const r of ramps){
  const group=new T.Group()
  group.position.copy(r.base);group.rotation.y=Math.atan2(-r.dir.x,-r.dir.z);scene.add(group)
  const ramp=new T.Group();ramp.rotation.x=Math.atan2(1.65,18);group.add(ramp)
  block(ramp,metal,0,-.072,-9.04,9.2,.20,18.1)
  for(const s of [-1,1]){
   block(ramp,gold,s*4.49,.057,-9,.19,.07,18)
   for(let i=0;i<4;i++)block(ramp,gold,s*1.73,.042,-2-i*4,4.07,.018,.79).rotation.y=-s*.53
  }
  sign(group,'JUMP','#ffbe24',r.lane>0?7.5:-8,-5)
 }
 // The far side runs past a wooded ridge and rock outcrops.
 if(night||skyway||reef)return
 let seed=3809
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const count=desert?760:1380
 const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),new T.MeshStandardMaterial({map:cliff,bumpMap:cliff,bumpScale:.53,roughness:.91}),count)
 const foliage=desert?null:grove(count*4)
 const dummy=new T.Object3D()
 if(forest&&foliage){
  // Roadside tree lines use the same leaf texture as the distant canopy.
  const trees=new T.InstancedMesh(foliage.geometry,foliage.material,980)
  let n=0
  for(let i=0;i<980;i++){
   const j=Math.floor(rand()*800)
   dummy.position.copy(track[j]).addScaledVector(side(j),(i%2?-1:1)*(19+rand()*26))
   if(track.some(p=>p.distanceToSquared(dummy.position)<18*18)||cuts.some(c=>{
    const {t,lane}=c.project(dummy.position);return t>0&&t<1&&Math.abs(lane)<17
   }))continue
   const size=3+rand()*4
   dummy.position.y=size*1.55-.45
   dummy.scale.set(size,size*1.35,size);dummy.rotation.y=rand()*6
   dummy.updateMatrix();trees.setMatrixAt(n,dummy.matrix)
   trees.setColorAt(n++,new T.Color(i%6?0xabb997:0xe8a448))
  }
  trees.count=n;scene.add(trees)
 }
 for(let i=0;i<count;i++){
  const j=forest||desert?Math.floor(rand()*800):180+Math.floor(rand()*490)
  const h=5+rand()*19
  const shift=forest||desert?(rand()>.53?-1:1)*(28+h*1.55+rand()*122):-42-rand()*180
  const pos=track[j].clone().addScaledVector(side(j),shift)
  const margin=20+h*1.58
  if((forest||desert)&&(track.some(p=>p.distanceToSquared(pos)<margin*margin)||cuts.some(c=>{
   const {t,lane}=c.project(pos);return t>0&&t<1&&Math.abs(lane)<margin
  })))pos.set(-220-rand()*140,0,rand()*1000-600)
  dummy.position.copy(pos).setY(-3);dummy.scale.set(h*1.46,h*.84,h*1.29)
  dummy.rotation.set(rand(),rand()*6,rand());dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix)
  rocks.setColorAt(i,desert?new T.Color(0xed9763):new T.Color().setHSL(.09,.11,.61+rand()*.18))
  if(!foliage)continue
  for(let k=0;k<4;k++){
   dummy.position.copy(pos).add(new T.Vector3(rand()*14-7,h*.78+rand()*5,rand()*14-7))
   dummy.rotation.set(0,rand()*Math.PI,0)
   const radius=3+rand()*4
   dummy.scale.set(radius,radius*(1.24+rand()*.45),radius);dummy.updateMatrix()
   foliage.setMatrixAt(i*4+k,dummy.matrix)
   foliage.setColorAt(i*4+k,new T.Color().setHSL(.23+rand()*.07,.09+rand()*.18,.55+rand()*.22))
  }
 }
 // Split the ridge into spatial batches for frustum culling along the route.
 for(const source of [rocks,foliage]){
  if(!source)continue
  const blocks=new Map<string,number[]>()
  for(let i=0;i<source.count;i++){
   source.getMatrixAt(i,dummy.matrix)
   const m=dummy.matrix.elements
   const key=Math.floor(m[12]/190)+'/'+Math.floor(m[14]/190)
   if(!blocks.has(key))blocks.set(key,[])
   blocks.get(key)!.push(i)
  }
  const color=new T.Color()
  for(const ids of blocks.values()){
   const batch=new T.InstancedMesh(source.geometry,source.material,ids.length)
   ids.forEach((i,j)=>{
    source.getMatrixAt(i,dummy.matrix);source.getColorAt(i,color)
    batch.setMatrixAt(j,dummy.matrix);batch.setColorAt(j,color)
   })
   scene.add(batch)
  }
 }
}
