import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fleet} from './specs'
const V=T.Vector3,pi=Math.PI
const mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
function canvas(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d')!)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
const spot=canvas(128,128,c=>{
 const fill=c.createRadialGradient(64,64,0,64,64,64)
 fill.addColorStop(0,'#fff');fill.addColorStop(.17,'#ffffff84');fill.addColorStop(.45,'#ffffff28');fill.addColorStop(1,'#fff0')
 c.fillStyle=fill;c.fillRect(0,0,128,128)
})
const occlusion=canvas(128,256,c=>{
 c.fillStyle='#000';c.filter='blur(7px)';c.beginPath();c.roundRect(19,25,90,206,22);c.fill()
})
const meshMap=canvas(768,128,c=>{
 c.fillStyle='#050607';c.fillRect(0,0,768,128)
 for(let y=0;y<18;y++)for(let x=0;x<86;x++){
  c.beginPath()
  for(let j=0;j<6;j++)c.lineTo(x*9+y%2*4.5+4.9*Math.sin(j*pi/3),y*7.6+4.9*Math.cos(j*pi/3))
  c.closePath();c.strokeStyle='#444951';c.lineWidth=.95;c.stroke()
 }
})
const metal=(color:number,m:number,r:number)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r,side:T.DoubleSide})
const rim=metal(0xb0b4b8,.91,.23),gun=metal(0x353942,.81,.31),rubber=metal(0x1e1f20,.025,.84),black=metal(0x090b0e,.23,.38)
const caliper=metal(0xab2916,.38,.44),rotor=metal(0x717171,.63,.46)
const grille=new T.MeshStandardMaterial({map:meshMap,roughness:.58,side:T.DoubleSide})
const lenses=new T.MeshPhysicalMaterial({color:0x330509,metalness:.39,roughness:.2,clearcoat:1,side:T.DoubleSide})
const glass=new T.MeshPhysicalMaterial({color:0x10202a,metalness:.37,roughness:.21,clearcoat:.45,clearcoatRoughness:.22,side:T.DoubleSide})
const head=new T.MeshBasicMaterial({color:new T.Color(2.6,3,3.3),side:T.DoubleSide})
function surface(group:T.Group,mat:T.Material,nu:number,nv:number,fn:(u:number,v:number)=>T.Vector3){
 const p:number[]=[],uv:number[]=[],ix:number[]=[]
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
  const u=i/nu,v=j/nv
  p.push(...fn(u,v).toArray());uv.push(u,v)
  const a=i+j*(nu+1),b=a+nu+1
  if(j<nv&&i<nu)ix.push(a,a+1,b,b,a+1,b+1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals()
 group.add(new T.Mesh(geo,mat))
}
function tube(root:T.Group,mat:T.Material,r:number,points:T.Vector3[],n=24){
 root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,6,false),mat))
}
function pack(group:T.Group){
 const list=new Map<T.Material,T.BufferGeometry[]>()
 for(const m of [...group.children]){
  if(!(m instanceof T.Mesh))continue
  m.updateMatrix()
  const geo=m.geometry.applyMatrix4(m.matrix)
  if(!list.has(m.material))list.set(m.material,[])
  list.get(m.material)!.push(geo);group.remove(m)
 }
 for(const [mat,parts] of list){
  const item=new T.Mesh(mergeGeometries(parts),mat)
  item.castShadow=item.receiveShadow=true;group.add(item)
 }
}
function glow(root:T.Group,col:number,pos:T.Vector3,w:number,h:number,opacity=.7){
 const light=new T.Sprite(new T.SpriteMaterial({map:spot,color:col,blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false}))
 light.position.copy(pos);light.scale.set(w,h,1);root.add(light)
}
const wheelCache=new Map<string,T.Group>()
function wheel(side:number,spokes:number,fine:boolean){
 const key=[side,spokes,fine].join()
 if(wheelCache.has(key))return wheelCache.get(key)!.clone()
 const g=new T.Group(),count=fine?56:24
 function lathe(mat:T.Material,rows:number[][]){
  const geom=new T.LatheGeometry(rows.map(([r,x])=>new T.Vector2(r,x*side)),count)
  geom.rotateZ(-pi/2);g.add(new T.Mesh(geom,mat))
 }
 lathe(rubber,[[.27,-.154],[.34,-.15],[.366,-.117],[.37,-.08],[.37,.09],[.363,.131],[.346,.155],[.328,.16],[.29,.157],[.267,.148]])
 lathe(gun,[[.269,-.12],[.279,.15],[.254,.153],[.25,.053],[.02,.043]])
 lathe(rim,[[.273,.154],[.268,.16],[.26,.16],[.257,.149]])
 lathe(rim,[[.076,.149],[.073,.156],[.03,.161],[.001,.161]])
 if(fine){
  lathe(rubber,[[.333,.158],[.33,.165],[.328,.16]])
  lathe(rotor,[[.222,.089],[.215,.098],[.103,.098]])
  for(const x of [-.082,-.032,.032,.082])lathe(black,[[.371,x-.005],[.371,x+.005]])
  for(let k=0;k<32;k++){
   const a=k*pi/16
   for(const r of [.178,.202]){
    const disc=new T.Mesh(new T.CircleGeometry(.006,6),black)
    disc.rotation.y=pi/2;disc.position.set(.099*side,r*Math.cos(a),r*Math.sin(a));g.add(disc)
   }
   if(k% 6===0&&k<30){
    const bolt=new T.Mesh(new T.CylinderGeometry(.009,.009,.012,6),gun)
    const t=2*pi*k/30
    bolt.rotation.z=pi/2;bolt.position.set(.162*side,.046*Math.cos(t),.046*Math.sin(t));g.add(bolt)
   }
  }
 }
 for(let j=0;j<spokes;j++)for(const dir of fine?[-1,1]:[1]){
  const a=2*pi*j/spokes
  surface(g,j%2||fine?rim:gun,6,3,(u,v)=>{
   const r=.055+u*.21,t=a+dir*(.04+u*u*.173)+(v-.5)*.025/r
   return new V(side*(.136+.02*u+.005*Math.sin(pi*v)),r*Math.cos(t),r*Math.sin(t))
  })
 }
 pack(g);wheelCache.set(key,g);return g
}
export function makeCar(id:number,color=fleet[id].color,civil=false,hero=false){
 const coupe=new T.Group(),wheels:T.Group[]=[]
 const trackCar=id===6,speedster=id===7,classic=id===8,proto=id===9
 const hyper=id===0||proto,coupeGT=id===1||trackCar,muscle=id===2||classic,rally=id===3,open=id===4||speedster,drift=id===5
 const paint=new T.MeshPhysicalMaterial({color,metalness:.46,roughness:.32,clearcoat:.46,clearcoatRoughness:.23,side:T.DoubleSide})
 const brake=new T.MeshBasicMaterial({color:0xff1522,side:T.DoubleSide})
 const back=rally?2.075:muscle?2.36:2.306
 const nose=muscle?-2.38:-2.29
 const height=[.652,.816,.879,1.005,.705,.78,.704,.623,.856,.608][id]
 const tail=[.38,.386,.433,.49,.345,.385,.424,.369,.467,.406][id]
 const wide=proto?1.113:trackCar?1.09:speedster?1.012:hyper?1.077:1.046
 const gaussian=(x:number,w:number)=>Math.exp(-x*x/(w*w))
 const shoulder=(z:number)=>wide-.087*gaussian(z,.96)-.106*smooth(z,1.67,back)-.143*smooth(-z,1.55,-nose)
 const edge=(z:number)=>.25+.095*gaussian(z+1.42,.51)+.116*gaussian(z-1.42,.78)+(tail-.295)*smooth(z,.75,back)-.16*smooth(-z,1.5,-nose)
 const curve=(z:number,x:number)=>z-.255*smooth(z,1.7,back)*x**4+.27*smooth(-z,1.64,-nose)*x**4
 const sill=(z:number)=>{
  const d=Math.abs(Math.abs(z)-1.42)
  return d>.398?-.352:-.19+Math.sqrt(.399**2-d**2)
 }
 const cap=(z:number,x:number)=>{
  const q=Math.abs(x),ridge=.045*gaussian(q-.78,.156)*gaussian(Math.abs(z)-1.38,.7)
  const center=(.258+.085*smooth(z,.21,back)-.171*smooth(-z,.95,-nose))*(1-q*q)
  const y=center+edge(z)*q*q+ridge*(1-q**12)+.028*(1-q**6)
  return new V(x*(shoulder(z)-.032*smooth(z,back-.12,back)**2*q**12),y,curve(z,x))
 }
 const span=hero?172:72
 surface(coupe,paint,hero?42:22,span,(u,v)=>cap(mix(nose,back,v),2*u-1))
 for(const s of [-1,1]){
  // Door skins pinch in below the shoulder and wrap over both wheel openings.
  const panel=(z:number,u:number)=>{
   const width=shoulder(z),top=edge(z),low=Math.min(sill(z),top-.072)
   const x=width+.033*Math.sin(pi*Math.pow(u,.51))-.066*gaussian(u-.66,.19)*gaussian(z,.82)-.035*u**5+.012*gaussian(u-.27,.045)*gaussian(z,.87)
   return new V(s*(x-.032*smooth(z,back-.12,back)**2),mix(top,low,u),curve(z,1))
  }
  surface(coupe,paint,hero?16:9,span,(u,v)=>panel(mix(nose,back,v),u))
  for(const axle of [-1,1]){
   const mid=1.42*axle
   const points=Array.from({length:31},(_,i)=>{
    const t=pi*i/30,z=mid+.4*Math.cos(t)
    return new V(s*(shoulder(z)-.014),-.189+.401*Math.sin(t),curve(z,1))
   })
   tube(coupe,black,.012,points,32)
   if(hero){
    const pad=new T.Mesh(new T.SphereGeometry(1,12,9),caliper)
    pad.scale.set(.03,.108,.052);pad.position.set(s*1.035,-.196,mid-axle*.174);coupe.add(pad)
   }
   surface(coupe,black,24,2,(u,v)=>new V(s*(.715+.354*v),-.193+.401*Math.sin(u*pi),mid+.404*Math.cos(u*pi)))
  }
  surface(coupe,gun,16,5,(u,v)=>new V(s*(.954+.055*Math.sin(v*pi)+.027*Math.cos(u*2*pi)),-.322-v*.084,-1.03+u*2.06))
  if(hero){
   const joint=(z:number,u:number)=>panel(z,u).add(new V(s*.002,0,0))
   tube(coupe,black,.004,[joint(-.84,.03),joint(-.86,.53),joint(-.74,.91),joint(.44,.905),joint(.735,.69),joint(.827,.04)])
   tube(coupe,gun,.012,[joint(.29,.22),joint(.381,.21),joint(.465,.207)])
   surface(coupe,black,10,8,(u,v)=>new V(s*(.988+.045*v),.094-u*.3,(.48+v*.394)+u*.18))
  }
  const stalk=new V(.834*s,.344,-.686)
  tube(coupe,gun,.024,[stalk,new V(.974*s,.412,-.614),new V(1.09*s,.435,-.598)],10)
  for(const mat of [paint,glass]){
   const cover=new T.Mesh(new T.SphereGeometry(1,16,10),mat)
   cover.position.set(1.099*s,.446,mat===paint?-.61:-.52);cover.scale.set(.137,.066,mat===paint?.108:.018);coupe.add(cover)
  }
 }
 const roofStart=proto?-.58:classic?-.064:muscle?-.17:-.405,roofEnd=classic?.89:trackCar?.29:rally?1.19:hyper?.353:.58
 const windowEnd=classic?1.31:proto?1.21:rally?1.765:hyper?1.555:1.47
 const canopy=(z:number,x:number)=>{
  const profile=smooth(z,-1.17,roofStart+.17)*(1-smooth(z,roofEnd-.18,windowEnd))
  const peak=.297+.038*smooth(z,0,windowEnd)+(height-.297)*profile
  const q=Math.abs(x),r=1-.073*q*q-.927*q**7
  return new V(x*((proto?.716:.872)-.04*profile),mix(.272+.034*smooth(z,-.1,1.4),peak,r),z)
 }
 if(!open){
  for(const [a,b,mat] of [[-1.17,roofStart,glass],[roofStart,roofEnd,hyper?gun:paint],[roofEnd,windowEnd,glass]] as const){
   surface(coupe,mat,hero?44:26,16,(u,v)=>canopy(mix(a,b,v),mix(-.808,.808,u)))
  }
  for(const s of [-1,1]){
   surface(coupe,glass,9,25,(u,v)=>canopy(mix(-1.17,windowEnd,v),s*(.808+.192*u)))
   for(const [a,b,r] of [[-1.13,roofStart,.021],[roofStart,roofEnd,.026],[roofEnd,windowEnd,.065]]){
    const pts=Array.from({length:16},(_,i)=>canopy(mix(a,b,i/15),s*.808))
    tube(coupe,paint,r,pts,20)
   }
   tube(coupe,gun,.022,[canopy(.34,s*.81),canopy(.324,s*.936),canopy(.307,s*.99)])
  }
  if(hero)for(let i=0;i<9;i++){
   const z=mix(roofEnd,windowEnd,(i+1)/10)
   tube(coupe,gun,.0015,Array.from({length:12},(_,k)=>canopy(z,-.76+1.52*k/11).add(new V(0,.002,0))),12)
  }
 }else{
  surface(coupe,glass,24,8,(u,v)=>canopy(mix(-1.17,-.355,v),2*u-1))
  for(const s of [-1,1]){
   const seat=new T.Mesh(new T.SphereGeometry(1,16,12),black)
   seat.position.set(.398*s,.496,.45);seat.scale.set(.255,.22,.151);coupe.add(seat)
   surface(coupe,paint,20,16,(u,v)=>new V(.398*s+.252*Math.cos(u*pi)*(1-v*.6),.307+.406*Math.sin(u*pi)*(1-v)**1.4,.54+1.16*v))
   tube(coupe,rim,.023,Array.from({length:16},(_,i)=>new V(.398*s+.18*Math.cos(i*pi/15),.57+.174*Math.sin(i*pi/15),.49)))
  }
 }
 // Rear fascia. Each band follows the same compound curvature from quarter to quarter.
 function fascia(x:number,y:number,d=0){
  const u=Math.abs(x)
  const t=T.MathUtils.clamp((edge(back)-y)/(edge(back)+.352),0,1)
  const join=.033*Math.sin(pi*Math.sqrt(t))-.035*t**5
  const roll=smooth(u,.88,1)
  const width=shoulder(back)+mix(.016*Math.sin(pi*t),join-.032,roll)
  return new V(x*width,y,curve(back,x)+(d-.044*smooth(-y,.07,.39))*(1-roll))
 }
 const band=(mat:T.Material,lo:(x:number)=>number,hi:(x:number)=>number,depth:number,r=1)=>{
  surface(coupe,mat,hero?52:26,6,(u,v)=>{
   const x=(u*2-1)*r
   return fascia(x,mix(lo(Math.abs(x)),hi(Math.abs(x)),v),depth+.007*Math.sin(pi*v))
  })
 }
 const deck=(x:number)=>cap(back,x).y
 const eyebrow=(x:number)=>tail-.102-.026*x*x+.043*x**6
 const shoulderLine=(x:number)=>eyebrow(x)-.139-.055*x**3
 band(paint,()=>-.352,deck,0)
 band(lenses,shoulderLine,eyebrow,.016,.978)
 band(grille,x=>-.165+.111*x**4,x=>shoulderLine(x)-.023,.022,.936)
 band(gun,x=>-.382+.051*x**3,x=>-.158+.113*x**4,.028)
 band(paint,x=>-.269+.18*x**4,x=>-.158+.13*x**4,.039)
 band(gun,x=>-.375+.039*x**3,x=>-.127+.014*Math.cos(x*3.9),.055,.864)
 band(black,x=>-.406+.062*x*x,x=>-.357+.082*x**3,.065)
 const ribbon=(mat:T.Material,x0:number,x1:number,y:(x:number)=>number,h:number,d:number)=>{
  surface(coupe,mat,36,3,(u,v)=>{
   const x=mix(x0,x1,u)
   return fascia(x,y(Math.abs(x))+h*(v-.5),d+.003*Math.sin(v*pi))
  })
 }
 if(hero){
  // Inset carbon lower splitter and the parting line below the trunk lid.
  ribbon(black,-.954,.954,x=>eyebrow(x)+.012,.005,.021)
  ribbon(rim,-.051,.051,x=>eyebrow(x)-.087+.38*x,.012,.055)
  ribbon(gun,-.91,.91,x=>-.36+.061*x*x,.019,.089)
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)ribbon(gun,.435*s,.894*s,x=>-.116+.037*j+.083*x**4,.011,.042)
   tube(coupe,black,.005,Array.from({length:28},(_,i)=>cap(.84+i*(back-.84)/27,s*(.74-.14*i/27)).add(new V(0,.002,0))))
  }
 }
 if((hyper||coupeGT)&&!trackCar&&!proto)ribbon(brake,-.881,.881,x=>eyebrow(x)-.04,.013,.041)
 for(const s of [-1,1]){
  if(proto||trackCar){
   for(let j=0;j<(proto?2:4);j++){
    const x=proto?.27+j*.335:.382+j*.135
    ribbon(brake,s*x,s*(x+(proto?.306:.087)),a=>eyebrow(a)-.101+.069*(a-x)/(proto?.306:.087),.024,.048)
   }
  }else if(muscle||open){
   for(const x of [.53,.786]){
    const ring=new T.Mesh(new T.TorusGeometry(.077,.012,6,32),brake)
    ring.position.copy(fascia(x*s,eyebrow(x)-.087,.055));ring.rotation.y=s*x*.5;coupe.add(ring)
   }
  }else if(drift||rally){
   for(let j=0;j<3;j++)tube(coupe,brake,.019,[fascia(s*(.59+j*.127),eyebrow(.76)-.112,.044),fascia(s*(.65+j*.127),eyebrow(.76)-.033,.044)],5)
  }else{
   ribbon(brake,s*.346,s*.938,x=>eyebrow(x)-.041,.024,.044)
   ribbon(brake,s*.489,s*.926,x=>eyebrow(x)-.093+.031*smooth(x,.66,.93),.015,.044)
   for(let i=0;i<13;i++){
    const x=.583+i*.021
    ribbon(brake,s*x,s*(x+.009),a=>eyebrow(a)-.062,.028,.046)
   }
  }
  glow(coupe,0xff2010,fascia(.675*s,eyebrow(.675)-.06,.093),.82,.18,.29)
  for(let j=0;j<4;j++){
   const x=(.14+.122*j)*s
   surface(coupe,gun,2,3,(u,v)=>fascia(x+.018*u,-.222-.182*v,.15*v+.033))
  }
  const xPipe=.674*s
  surface(coupe,rim,32,6,(u,v)=>{
   const r=1-.167*v
   return fascia(xPipe+.133*r*Math.cos(u*2*pi),-.208+.072*r*Math.sin(u*2*pi),.074+.018*Math.sin(v*pi))
  })
  surface(coupe,black,32,3,(u,v)=>fascia(xPipe+.113*v*Math.cos(u*2*pi),-.208+.061*v*Math.sin(u*2*pi),.075))
  ribbon(head,.382*s,.396*s,x=>-.11,.009,.036)
 }
 // Front fascia: compound-curved bumper, cooling intakes, splitter, sculpted headlights, badge & hood vents.
 function frontFascia(x:number,y:number,d=0){
  const u=Math.abs(x),top=cap(nose,x).y
  const t=T.MathUtils.clamp((top-y)/(top+.35),0,1)
  const roll=smooth(u,.84,1)
  const width=shoulder(nose)+mix(.014*Math.sin(pi*t),-.018*t**4,roll)
  return new V(x*width,y,curve(nose,x)-(d-.024*smooth(-y,.04,.35))*(1-roll))
 }
 const frontBand=(mat:T.Material,x0:number,x1:number,lo:(x:number)=>number,hi:(x:number)=>number,d:number,nu=26,nv=4)=>{
  surface(coupe,mat,nu,nv,(u,v)=>{
   const x=mix(x0,x1,u),q=Math.abs(x)
   return frontFascia(x,mix(lo(q),hi(q),v),d+.004*Math.sin(pi*v))
  })
 }
 frontBand(paint,-1,1,()=>-.335,x=>cap(nose,x).y,0,hero?48:24,10)
 // Front splitter lip and leading carbon trim.
 frontBand(gun,-.98,.98,()=>-.354,()=>-.326,.044,hero?40:20,3)
 frontBand(black,-.96,.96,()=>-.354,()=>-.340,.058,hero?36:18,2)
 // Wide lower cooling intake + horizontal aero blade.
 frontBand(gun,-.53,.53,()=>-.312,()=>-.160,.008,24,4)
 frontBand(grille,-.49,.49,()=>-.302,()=>-.170,.013,22,4)
 frontBand(gun,-.48,.48,()=>-.244,()=>-.228,.019,20,2)
 // Upper center grille with per-class nose architecture.
 frontBand(gun,-.40,.40,()=>-.140,()=>-.025,.008,22,4)
 frontBand(grille,-.365,.365,()=>-.130,()=>-.035,.013,20,4)
 if(classic||muscle){
  for(const y of [-.100,-.064])frontBand(rim,-.355,.355,()=>y-.006,()=>y+.006,.019,20,2)
 }else if(hyper||proto||trackCar){
  frontBand(paint,-.065,.065,()=>-.155,()=>-.015,.019,8,4)
 }else{
  frontBand(gun,-.35,.35,()=>-.088,()=>-.072,.018,18,2)
 }
 // Center nose emblem.
 const emblemPos=frontFascia(0,.042,.016)
 const emblemRing=new T.Mesh(new T.SphereGeometry(1,14,10),rim)
 emblemRing.position.copy(emblemPos);emblemRing.scale.set(.038,.022,.012);coupe.add(emblemRing)
 const emblemCore=new T.Mesh(new T.SphereGeometry(1,12,8),black)
 emblemCore.position.copy(emblemPos).add(new V(0,0,-.003));emblemCore.scale.set(.025,.014,.012);coupe.add(emblemCore)
 for(const s of [-1,1]){
  // Side brake-cooling air curtains + diagonal aero flics.
  frontBand(gun,s*.57,s*.87,()=>-.295,q=>-.115+.035*(q-.57),.008,12,4)
  frontBand(grille,s*.60,s*.84,()=>-.285,q=>-.125+.030*(q-.60),.013,10,4)
  frontBand(gun,s*.59,s*.86,()=>-.212,()=>-.194,.022,10,2)
  // Splitter vertical endplate winglets.
  surface(coupe,black,4,3,(u,v)=>frontFascia(s*(.91+.02*u),mix(-.352,-.252,v),.046*(1-v*.5)))
  // Sculpted headlight housing, dual projector lenses, and LED DRL blade.
  frontBand(black,s*.45,s*.89,q=>-.018+.055*(q-.45),q=>.056+.045*(q-.45),.010,16,4)
  frontBand(glass,s*.44,s*.90,q=>-.022+.055*(q-.44),q=>.062+.045*(q-.44),.015,16,4)
  for(const hx of [.59,.75]){
   const lp=frontFascia(s*hx,.022+.042*(hx-.59),.012)
   const bezel=new T.Mesh(new T.SphereGeometry(1,12,8),rim)
   bezel.position.copy(lp);bezel.scale.set(.034,.023,.014);bezel.rotation.y=-s*.22;coupe.add(bezel)
   const bulb=new T.Mesh(new T.SphereGeometry(1,10,8),head)
   bulb.position.copy(lp).add(new V(0,0,-.004));bulb.scale.set(.021,.015,.016);coupe.add(bulb)
  }
  tube(coupe,head,.010,[frontFascia(s*.45,-.012,.019),frontFascia(s*.66,.004,.019),frontFascia(s*.88,.048,.018)],14)
  glow(coupe,0xadcfff,frontFascia(s*.67,.030,.048),.92,.32)
  if(hero){
   // Splitter support struts and hood shut lines.
   surface(coupe,rim,2,2,(u,v)=>frontFascia(s*(.235+.012*u),mix(-.342,-.285,v),.036-.012*v))
   tube(coupe,black,.004,Array.from({length:22},(_,i)=>{
    const t=i/21
    return cap(mix(-1.17,nose+.06,t),s*mix(.74,.43,t)).add(new V(0,.002,0))
   }),20)
  }
 }
 if(hero){
  if(muscle||classic){
   // Center power-dome hood intake.
   surface(coupe,gun,16,8,(u,v)=>cap(mix(-1.76,-1.24,v),(u-.5)*.46).add(new V(0,.026*Math.sin(v*pi),.0)))
   surface(coupe,black,12,3,(u,v)=>cap(mix(-1.76,-1.68,v),(u-.5)*.38).add(new V(0,.016,.0)))
  }else{
   for(const s of [-1,1])for(let j=0;j<3;j++){
    const z0=-1.78+j*.125
    surface(coupe,black,8,2,(u,v)=>cap(z0+.06*v,s*(.18+.22*u)).add(new V(0,.005+.008*v,0)))
   }
  }
  if(trackCar||drift||rally)frontBand(caliper,.38,.47,()=>-.275,()=>-.242,.028,6,2)
 }
 // Enamel inset and a fine pair of bright reflectors low on the bumper.
 for(const s of [-1,1]){
  ribbon(lenses,s*.758,s*.918,x=>-.128+.104*x**3,.021,.062)
  ribbon(brake,s*.773,s*.91,x=>-.128+.104*x**3,.007,.065)
 }
 const name=canvas(512,116,c=>{
  c.fillStyle='#70757e';c.fillRect(0,0,512,116);c.fillStyle='#080b0e';c.fillRect(4,4,504,108)
  c.fillStyle='#dcdedf';c.font='bold 71px Arial';c.textAlign='center';c.fillText(civil?'PS '+color%9999:fleet[id].name.split('').join(' '),256,84)
 })
 const plate=new T.Mesh(new T.PlaneGeometry(.454,.106),new T.MeshBasicMaterial({map:name}))
 plate.position.set(0,-.061,back+.053);coupe.add(plate)
 if(!civil&&(drift||rally||coupeGT)){
  const wing=trackCar?.856:drift?.768:rally?1.022:.546
  surface(coupe,gun,32,8,(u,v)=>new V((u-.5)*2.1,wing+.033*(2*u-1)**4+.037*v*v,back-.297+v*.194-.067*(2*u-1)**2))
  for(const s of [-1,1])tube(coupe,gun,.026,[new V(s*.549,tail,back-.294),new V(s*.522,wing,back-.194)],6)
 }
 if(trackCar||proto){
  for(const s of [-1,1]){
   if(trackCar){
    surface(coupe,gun,8,4,(u,v)=>new V(s*1.038,.785+.175*v,back-.44+.392*u+.038*v))
    tube(coupe,gun,.026,[new V(s*.549,tail,back-.29),new V(s*.522,.86,back-.194)],8)
   }
   for(let j=0;j<5;j++)surface(coupe,black,10,2,(u,v)=>cap(1.26+.114*j+.061*v,s*(.57+.263*u)).add(new V(0,.008+.012*v,0)))
  }
  if(proto){
   surface(coupe,gun,28,6,(u,v)=>new V(0,.37+v*(.036+.344*Math.sin(u*pi)**.8),.7+1.52*u))
   for(const s of [-1,1])surface(coupe,paint,20,6,(u,v)=>new V(1.062*s,.29+.234*v,.96+1.36*u))
  }
 }
 if(classic||speedster){
  for(const s of [-1,1]){
   const stripe=(z:number,u:number)=>cap(z,s*(.045+.149*u)).add(new V(0,.004,0))
   for(const [a,b] of [[nose,-1.16],[classic?1.31:1.71,back]])surface(coupe,gun,6,36,(u,v)=>stripe(mix(a,b,v),u))
   if(classic){
    surface(coupe,gun,6,24,(u,v)=>canopy(mix(roofStart,roofEnd,v),s*(.058+.192*u)).add(new V(0,.004,0)))
    ribbon(rim,.055*s,.914*s,x=>-.173+.085*x**4,.035,.072)
   }else{
    tube(coupe,gun,.043,Array.from({length:17},(_,i)=>new V(s*.39+.249*Math.cos(pi*i/16),.432+.346*Math.sin(pi*i/16),.563)))
   }
  }
 }
 if(hyper){
  // Raised trailing lip with a painted top and dark underside.
  surface(coupe,gun,44,6,(u,v)=>{
   const x=(u-.5)*1.83
   return cap(back-.159+v*.159,x).add(new V(0,.023+.043*v*v,.038*v))
  })
  surface(coupe,paint,44,4,(u,v)=>{
   const x=(u-.5)*1.83
   return cap(back,x).add(new V(0,.066*v,.038*v))
  })
  for(let j=0;j<6;j++){
   const z=1.555+j*.092
   surface(coupe,gun,24,4,(u,v)=>cap(z+.073*v,(u-.5)*1.04).add(new V(0,.006+.024*v,0)))
  }
 }
 pack(coupe)
 for(let i=0;i<4;i++){
  const s=i%2?1:-1,w=wheel(s,proto?6:trackCar?8:speedster?7:muscle?5:hero?10:7,hero)
  w.position.set(s*.926,-.20,i<2?-1.42:1.42);wheels.push(w);coupe.add(w)
 }
 const shadow=new T.Mesh(new T.PlaneGeometry(3.33,5.91),new T.MeshBasicMaterial({map:occlusion,transparent:true,depthWrite:false}))
 shadow.rotation.x=-pi/2
 const jets=new T.Group()
 for(const s of [-1,1]){
  const flare=new T.Mesh(new T.ConeGeometry(.082,.77,16),new T.MeshBasicMaterial({color:new T.Color(.21,1.8,4),transparent:true,opacity:.36,blending:T.AdditiveBlending,depthWrite:false}))
  flare.rotation.x=pi/2;flare.position.set(s*.658,0,.39);jets.add(flare)
  glow(jets,0x379fff,new V(s*.745,0,.3),.72,.85)
 }
 jets.position.set(0,-.21,back-.012);coupe.add(jets)
 return {coupe,wheels,brake,shadow,jets}
}
