import {skyway,reef} from './routes'
import {skyCourse} from './sky'
import {desert,forest,night,daylight,ambient,route,tunnelStart,tunnelEnd} from './routes'
import {promenade} from './trees'
import {expressways} from './roads'
import {opening,cuts,railHeight} from './drive'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import * as T from 'three'
import {N,track,side} from './drive'
const V=T.Vector3
let seed=1123
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
function texture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d')!)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 return tex
}
export async function landscape(scene:T.Scene){
 const [sky,backdrop,grit,relief,concrete]=await Promise.all([new HDRLoader().loadAsync('/harbor.hdr'),new HDRLoader().loadAsync('/dusk.hdr'),...['worn','relief','concrete'].map(name=>new T.TextureLoader().loadAsync('/'+name+'.jpg'))])
 concrete.colorSpace=T.SRGBColorSpace
 for(const map of [relief,concrete]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8}
 grit.colorSpace=T.SRGBColorSpace;grit.wrapS=grit.wrapT=T.RepeatWrapping;grit.anisotropy=8
 sky.mapping=backdrop.mapping=T.EquirectangularReflectionMapping;scene.environment=sky;scene.background=backdrop
 scene.backgroundRotation.y=desert?1.54:forest?3.12:2.38;scene.environmentRotation.y=1.08;scene.backgroundIntensity=night?.019:desert?.57:forest?.46:.74;scene.environmentIntensity=ambient
 scene.fog=new T.FogExp2(night?0x202443:desert?0xe3ba91:forest?0x9eafb2:0xabbac6,forest?.0041:night?.0031:.0026)
 scene.add(new T.HemisphereLight(reef?0x95edff:night?0xb1c9ff:0xddeaff,desert?0xe99a69:0xc1a58c,night?.84:1.02))
 const sun=new T.DirectionalLight(reef?0x99ecff:night?0xe6e6ff:desert?0xffd39a:0xffe6c4,daylight)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:.5,far:120})
 sun.shadow.normalBias=.024;sun.shadow.bias=-.00025
 scene.add(sun,sun.target)
 const meadow=new T.Mesh(new T.PlaneGeometry(3200,3200),new T.MeshStandardMaterial({color:forest?0x455431:desert?0xb38056:night?0x1b2231:0x294554,metalness:.06,roughness:.86}))
 meadow.rotation.x=-Math.PI/2;meadow.position.y=desert||forest?-.33:-2.4;meadow.receiveShadow=true;if(!skyway&&!reef)scene.add(meadow)
 // Build continuous indexed track ribbons with repeating road grain.
 const normals=track.map((_,i)=>side(i))
 function strip(l:number,r:number,y:number,col:number,kind=''){
  const pos:number[]=[],uv:number[]=[],idx:number[]=[],colors:number[]=[]
  for(let i=0;i<N;i++){
   if(kind==='dash'&&i%3!==0)continue
   const start=pos.length/3,color=new T.Color(kind==='curb'&&i%2?0xa84840:col)
   for(const j of [i,i+1])for(const x of [l,r]){
    const p=track[j].clone().addScaledVector(normals[j],x)
    pos.push(p.x,y,p.z);uv.push(x/6,j*.675);colors.push(...color.toArray())
   }
   idx.push(start,start+1,start+2,start+2,start+1,start+3)
  }
  const g=new T.BufferGeometry()
  for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]] as const)g.setAttribute(key,new T.Float32BufferAttribute(values,size))
  g.setIndex(idx);g.computeVertexNormals()
  const road=kind==='road'
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:grit,roughness:.94,normalMap:relief,normalScale:new T.Vector2(.43,.43)})
  // Track-space rubber, grime along barriers, and large-scale aggregate variation.
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 stone=texture2D(map,vMapUv).rgb;
    float mottling=texture2D(map,vMapUv*vec2(.323,.157)+.27).g;
    float x=vMapUv.x*6.;
    ${night?`float toLamp=(mod(vMapUv.y/.675+4.,8.)-4.)*4.8;
    float pool=exp(-.014*(toLamp*toLamp+pow(abs(abs(x)-8.),2.)));
    diffuseColor.rgb*=vec3(1.0)+pool*vec3(1.68,1.45,1.12);`:''}
    ${reef?`vec2 w=vMapUv*vec2(3.,1.8);
    float rays=sin(w.x+.8*sin(w.y))+sin(w.y+w.x*.52+sin(w.x*.64));
    diffuseColor.rgb*=vec3(.76,1.12,1.25)+vec3(.28,.64,.72)*pow(max(0.,1.-abs(rays)),5.);`:''}
    float lane=mod(x+2.1,4.2)-2.1;
    float path=abs(lane)-.88+.12*sin(vMapUv.y*1.31+x);
    float rubber=exp(-path*path*5.);
    float edge=smoothstep(9.,12.6,abs(x));
    float dust=texture2D(map,vMapUv*vec2(3.52,.24)).r;
    diffuseColor.rgb*=${road?'(stone*.86+.014)*clamp(.79+mottling*1.25,.7,1.25)*(1.-rubber*(.27-dust*.55)-edge*.36)':'clamp(.39+stone*2.25,.39,.95)'};
   `)
  }
  mat.customProgramCacheKey=()=>kind
  const mesh=new T.Mesh(g,mat)
  mesh.receiveShadow=true;scene.add(mesh)
 }
 strip(-12.8,12.8,0,0xa5a6a7,'road')
 for(const x of [-6.3,-2.1,2.1,6.3])strip(x-.075,x+.075,.008,0xecebe4,'dash')
 const cube=new T.BoxGeometry(),stone=new T.BoxGeometry(),light=new T.BoxGeometry(),tower=new T.BoxGeometry()
 const batches=new Map<T.BufferGeometry,[T.Matrix4,T.Color][]>()
 function prop(geo:T.BufferGeometry,p:T.Vector3,w:number,h:number,d:number,color:number,yaw=0){
  if(!batches.has(geo))batches.set(geo,[])
  batches.get(geo)!.push([new T.Matrix4().compose(p,new T.Quaternion().setFromAxisAngle(new V(0,1,0),yaw),new V(w,h,d)),new T.Color(color)])
 }
 for(const s of [-1,1]){
  strip(8.55*s-.09,8.55*s+.09,.012,0xd3cfbd)
  strip(8.94*s-.065,8.94*s+.065,.016,0xd6af62)
  for(let i=0;i<N;i++){
   if(opening(i,s))continue
   const a=track[i].clone().addScaledVector(normals[i],s*12.6),b=track[i+1].clone().addScaledVector(normals[i+1],s*12.6)
   const mid=a.clone().lerp(b,.5),yaw=Math.atan2(b.x-a.x,b.z-a.z)
   const span=a.distanceTo(b)+.06
   if(reef){
    prop(cube,mid.clone().setY(-.45),1.3,2.44,span,0x1d3945,yaw)
    prop(light,mid.clone().setY(.78),1.33,.09,span,i%8===0?0xffad38:0x37fff4,yaw)
    continue
   }
   if(skyway){
    prop(cube,mid.clone().setY(-.49),.4,.95,span,0x283752,yaw)
    prop(cube,mid.clone().setY(.18),.4,.36,span,0x364556,yaw)
    prop(cube,a.clone().setY(railHeight/2),.31,railHeight,.22,0x344352,yaw)
    prop(cube,mid.clone().setY(.68),.37,.23,span,0x93a7ba,yaw)
    prop(cube,mid.clone().setY(railHeight-.1),.4,.2,span,0x273441,yaw)
    prop(light,mid.clone().addScaledVector(normals[i],-s*.2).setY(railHeight-.1),.025,.067,span,0x21deff,yaw)
    prop(light,a.clone().addScaledVector(normals[i],-s*.16).setY(.99),.036,.19,.15,0xffae19,yaw)
    continue
   }
   prop(stone,mid.clone().setY(-.95),.55,3.8,span,0xd3d1cd,yaw)
   prop(cube,mid.clone().setY(1.17),.15,.11,span,0x717981,yaw)
   prop(cube,a.clone().setY(1.04),.12,.33,.13,0x555f68,yaw)
   if(i%3===0)prop(light,mid.clone().addScaledVector(normals[i],-s*.31).setY(.77),.08,.13,.22,s===1?0xff6330:0xeed9b9,yaw)
   if(i%(forest||desert?36:8)===0){
    prop(cube,a.clone().setY(4),.14,8,.14,0x273347,yaw)
    const arm=a.clone().addScaledVector(normals[i],-s*1.47)
    prop(cube,arm.setY(7.97),3,.14,.31,0x263144,yaw)
    prop(light,arm.clone().setY(7.88),2.83,.104,.32,0xffe9ce,yaw)
   }
  }
 }
 // Covered waterfront expressway, with alternating luminous ribs.
 for(let i=tunnelStart;i<=tunnelEnd;i++){
  const a=track[i],b=track[i+1],mid=a.clone().lerp(b,.5)
  const yaw=Math.atan2(b.x-a.x,b.z-a.z),color=forest||desert?0xffce88:i%12<6?0x14cffa:0xc936ff
  const d=a.distanceTo(b)
  prop(cube,mid.clone().setY(8.7),27,.77,d+2.2,0x0e182d,yaw)
  if(i%2===0)prop(light,mid.clone().setY(8.23),24.9,.13,.42,color,yaw)
  for(const s of [-1,1]){
   const wall=mid.clone().addScaledVector(normals[i],s*12.9)
   prop(cube,wall.clone().setY(4.5),.74,8,d+2.45,0x101b32,yaw)
   prop(light,wall.clone().addScaledVector(normals[i],-s*.81).setY(3.8),.12,.14,d+1.52,color,yaw)
   if(i%2===0)prop(light,wall.clone().addScaledVector(normals[i],-s*.84).setY(4.43),.13,7.6,.38,color,yaw)
   prop(light,mid.clone().addScaledVector(normals[i],s*5).setY(8.12),.23,.1,d+.7,0xe9fbff,yaw)
  }
 }
 // Large illuminated observation wheel on the harbour promenade.
 if(route.key==='coast'){
 const wheel=new T.Group()
 wheel.position.set(63,34,-97);wheel.rotation.y=-.43
 scene.add(wheel)
 const steel=new T.MeshStandardMaterial({color:0x344254,roughness:.34,metalness:.52})
 const neon=new T.MeshBasicMaterial({color:new T.Color(2.9,1.32,.375)})
 for(const radius of [26,29,30]){
  const rim=new T.Mesh(new T.TorusGeometry(radius,.22,6,112),radius===29?steel:neon)
  wheel.add(rim)
 }
 for(let i=0;i<28;i++){
  const angle=i*Math.PI/14
  const p=new V(Math.sin(angle)*29,Math.cos(angle)*29,0).applyAxisAngle(new V(0,1,0),wheel.rotation.y).add(wheel.position)
  prop(cube,p,3.4,2.65,3,0x151c2f,-.43)
  prop(light,p.clone().add(new V(0,.16,0)),3.49,1.3,3.05,0x826958,-.43)
  if(i%2===0){
   const wire=new T.Mesh(new T.CylinderGeometry(.126,.126,57,5),steel)
   wire.rotation.z=angle;wheel.add(wire)
  }
 }
 for(const s of [-1,1]){
  const support=new T.Mesh(new T.CylinderGeometry(.8,1.45,42,8),steel)
  support.rotation.z=s*.4;support.position.set(s*7.9,-18,1);wheel.add(support)
 }
 const hub=new T.Mesh(new T.TorusGeometry(3.5,.54,8,48),neon);wheel.add(hub)
 // Quays and lit promenade edges.
 for(const s of [-1,1]){
  prop(cube,new V(s*72,-1.7,-64),81,5,172,0x1c2331)
  prop(light,new V(s*31.5,.5,-64),.26,.34,172,0xff982e)
  for(let k=0;k<18;k++){
   const z=12-k*9
   prop(cube,new V(s*33,3,z),.17,6,.17,0x253245)
   prop(light,new V(s*33,5.84,z),.5,.72,.5,0xffc585)
  }
 }
 }
 // Expansion joints, recessed road studs and edge drainage.
 for(let i=0;i<N;i++){
  const yaw=Math.atan2(-normals[i].z,normals[i].x)
  if(i%12===1){
   prop(cube,track[i].clone().setY(.007),24,.005,.067,0x242936,yaw)
   prop(cube,track[i].clone().setY(.006).addScaledVector(normals[(i+1)%N].clone().cross(new V(0,1,0)),.19),24,.004,.028,0x2e3340,yaw)
  }
  for(const sign of [-1,1]){
   if(i%2===0)prop(light,track[i].clone().addScaledVector(normals[i],sign*8.21).setY(.023),.12,.031,.18,0xffb844,yaw)
   if(i%4===1)for(let k=0;k<8;k++){
    const loc=track[i].clone().lerp(track[i+1],k*.035).addScaledVector(normals[i],sign*11.74).setY(.014)
    prop(cube,loc,.63,.013,.075,0x151b22,yaw)
   }
  }
 }
 const arrows=texture(256,128,c=>{
  c.fillStyle='#101420';c.fillRect(0,0,256,128)
  for(let k=0;k<3;k++){
   c.strokeStyle='#ffdc32';c.lineWidth=21
   c.beginPath();c.moveTo(14+k*83,10);c.lineTo(65+k*83,64);c.lineTo(14+k*83,118);c.stroke()
  }
 })
 const sign=new T.PlaneGeometry(3.4,1.7),arrowMat=new T.MeshBasicMaterial({map:arrows})
 for(let i=0;i<N;i+=4){
  const cross=normals[i].clone().cross(normals[(i+10)%N]).y
  if(Math.abs(cross)<.36)continue
  const dir=-Math.sign(cross)
  if(opening(i,-dir))continue
  const board=new T.Mesh(sign,arrowMat)
  board.position.copy(track[i]).addScaledVector(normals[i],-12*dir).setY(1.91)
  board.rotation.y=Math.atan2(-normals[i].z,normals[i].x)+dir*.96
  board.scale.x=dir;scene.add(board)
 }
 const windows=texture(512,1024,c=>{
  c.fillStyle='#182334';c.fillRect(0,0,512,1024)
  for(let j=0;j<64;j++){
   const density=rand()*(night?.3:.052)
   for(let i=0;i<16;i++){
    c.fillStyle=rand()<density?(rand()<.75?'#ffddab':'#dfe9f1'):(rand()<.5?'#617380':'#455463')
    c.fillRect(i*32+1,j*16+2,29,11)
    c.fillStyle='#15233596';c.fillRect(i*32+14,j*16,2,15)
    c.fillStyle='#b7d8ec44';c.fillRect(i*32,j*16,31,1)
    c.fillStyle='#00061170';c.fillRect(i*32,j*16+11,31,4)
    if(i%4===0){c.fillStyle='#88acc24d';c.fillRect(i*32,j*16,2,16)}
   }
  }
 })
 if(!skyway&&!reef&&!desert&&!forest)for(let i=0;i<(night?670:360);i++){
  const x=night?rand()*1390-245:rand()*850-310,z=night?rand()*1350-780:rand()*850-470,w=15+rand()*28,d=18+rand()*18
  if(cuts.some(c=>Math.abs(c.project({x,z}).lane)<54&&c.project({x,z}).t>0&&c.project({x,z}).t<1)||Math.hypot(x-63,z+97)<56||track.some(p=>(x-p.x)**2+(z-p.z)**2<(42+w*.5)**2)||!night&&z<0&&Math.abs(x+z*.19)<55-z*.15)continue
  const h=22+rand()**2*132
  prop(cube,new V(x,-.15,z),w+14,5.7,d+14,0x495564)
  prop(cube,new V(x,3,z),w+5,7,d+5,0x202938)
  prop(light,new V(x,6.14,z),w+5.11,.16,d+5.11,0xe4ab63)
  prop(tower,new V(x,h/2-3,z),w,h,d,rand()>.45?0xb3d4ff:0xffeee0)
  if(i%3!==1){
   // Stone piers and recessed mechanical floors break up the curtain wall.
   for(let k=0;k<=6;k++)prop(cube,new V(x+w*(k/6-.5),h/2-3,z),k%3?.22:.67,h,d+.49,i%2?0x878a87:0x454e55)
   for(let k=1;k<h/16;k++)prop(cube,new V(x,k*16,z),w+.46,.69,d+.64,0x343b40)
  }
  prop(cube,new V(x,h-2,z),w+.2,2,d+.2,0x202736)
  prop(cube,new V(x,h,z),w*.67,6,d*.73,0x384055)
  if(i%3===1){
   for(let floor=1;floor<6;floor++)prop(cube,new V(x,h*floor/6-3,z),w+.43,.42,d+.43,0x18232d)
   for(let k=0;k<5;k++)prop(cube,new V(x-w*.4+w*k*.18,h+3.81,z),w*.11,2.42,d*.26,0x5d6369)
  }
  if(i%4===0)for(const s of [-1,1]){
   prop(light,new V(x+s*w/2,h*.47,z+d/2),.24,h*.89,.32,i%8===0?0x786f6d:0x597782)
   prop(cube,new V(x+s*w/2,h*.47,z-d/2),1.19,h*.99,1.19,0x172336)
  }
  if(i%3===0){
   prop(light,new V(x,h-3,z),w+.5,.48,d+.5,i%2?0x547281:0x75625e)
   prop(cube,new V(x,h+6,z),.49,13,.49,0x252732)
   prop(light,new V(x,h+13,z),.56,.83,.56,0xff1700)
  }
 }
 // Cable-stayed bridge pylons and suspension cables.
 if(route.key==='coast'){
 const cable=new T.MeshStandardMaterial({color:0x263144,metalness:.48,roughness:.4})
 for(const s of [-1,1]){
  const x=14*s
  prop(stone,new V(x,24,-92),2.25,58,3.1,0xb0aba2)
  prop(light,new V(x-s*1.14,27,-92),.1,50,1.2,0x32daff)
  for(let k=0;k<11;k++)for(const dir of [-1,1]){
   const top=new V(x,52-k*3,-92),base=new V(x,.4,-92+dir*(68-5*k))
   const wire=new T.Mesh(new T.CylinderGeometry(.078,.078,base.distanceTo(top),6),cable)
   wire.position.copy(top).lerp(base,.5)
   wire.quaternion.setFromUnitVectors(new V(0,1,0),top.sub(base).normalize())
   scene.add(wire)
  }
 }
 prop(stone,new V(0,38,-92),28,1.55,2.5,0xa49e92)
 prop(stone,new V(0,15,-92),28,1.3,2.5,0xa49e92)
 }
 // Graphic banners and trackside LED boards.
 const panels=desert?['RED MESA','SALT FLATS','GULCH']:forest?['PINE VALE','NORTH PASS','LAKE ROAD']:night?['NOVA CITY','DOWNTOWN','MIDTOWN']:['PORT  SOL','MARINA','BAY  ROAD']
 if(!skyway&&!reef)panels.forEach((name,index)=>{
  const tex=texture(1024,192,c=>{
   c.fillStyle=night?'#411c67':desert?'#84432d':'#175745';c.fillRect(0,0,1024,192)
   c.fillStyle=['#f4f4ef','#f4f4ef','#f4f4ef'][index]
   c.font='bold 112px Arial';c.textAlign='center';c.fillText(name,512,138)
   for(let x=0;x<3;x++)for(const edge of [34,881])c.fillRect(x*40+edge,13,22,166)
  })
  const mat=new T.MeshBasicMaterial({map:tex})
  for(let i=10+index*14;i<N;i+=126){
   for(const s of [-1,1]){
    if(opening(i,s))continue
    const p=track[i].clone().addScaledVector(normals[i],s*16.6)
    const sign=new T.Mesh(new T.PlaneGeometry(8.7,1.63),mat)
    sign.position.copy(p).setY(3.4)
    sign.rotation.y=Math.atan2(-normals[i].z,normals[i].x)-s*.98
    scene.add(sign)
    prop(cube,p.setY(1.32),.23,3,.23,0x111625)
   }
  }
 })
 // Layered, ridged backdrop beyond the outer expressway.
 for(let band=0;!skyway&&!reef&&band<1;band++){
  const geo=new T.PlaneGeometry(3400,320,620,42)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),t=(pos.getY(i)+160)/320
   const peak=78+46*Math.sin(x*.008+band)+32*Math.cos(x*.017)+13*Math.sin(x*.045)+rand()*6
   pos.setXYZ(i,x,t*peak-32,Math.cos(x*.025+t*3)*31+rand()*8-120*t)
  }
  for(let i=0;i<pos.count;i++)geo.attributes.uv.setXY(i,pos.getX(i)/45,pos.getY(i)/45)
  geo.computeVertexNormals()
  const ridge=new T.Mesh(geo,new T.MeshStandardMaterial({color:desert?0xa85833:0x596554,map:concrete,roughness:1,flatShading:false,side:T.DoubleSide}))
  ridge.position.set(280,0,-680-120*band);scene.add(ridge)
 }
 // Galvanized truss, diagonal bracing, signal casings and grid boxes.
 for(let j=0;j<32;j++){
  const x=(j-15.5)*.78
  prop(cube,new V(x,7.71,-26),.073,.85,.15,0x56616e)
 }
 for(const y of [5.74,7.43,8.12])prop(cube,new V(0,y,-26),25.4,.092,.36,0x56616e)
 for(let j=0;j<5;j++){
  const x=(j-2)*.87
  prop(cube,new V(x,5.23,-26),.78,1,.46,0x14191e)
  for(const z of [-25.746,-26.254])for(const y of [5,5.44])prop(light,new V(x,y,z),.234,.209,.035,0x24b981)
 }
 for(let i=0;i<8;i++){
  const z=-[0,8,12,13,20,22,30,32][i]-2.66,x=[0,0,-4,4,-1.8,2,-4,4][i]
  prop(cube,new V(x,.013,z),2.79,.011,.112,0xb6b8b6)
  for(const side of [-1,1])prop(cube,new V(x+side*1.37,.013,z+.53),.106,.011,1.12,0xb6b8b6)
 }
 const brand=texture(2048,192,c=>{
  c.fillStyle='#151c2a';c.fillRect(0,0,2048,192);c.fillStyle='#ffd62b'
  c.transform(1,0,-.32,1,32,0)
  for(const x of [0,95,190,1790,1885,1980])c.fillRect(x,0,58,192)
  c.font='900 135px Arial';c.textAlign='left'
  const start=1024-c.measureText('SPEED HUNTERS').width/2
  c.fillStyle='white';c.fillText('SPEED',start,146)
  c.fillStyle='#ffda28';c.fillText('HUNTERS',start+c.measureText('SPEED ').width,146)
 })
 const banner=new T.Mesh(new T.BoxGeometry(25,1.56,.44),new T.MeshStandardMaterial({map:brand,emissive:0xffffff,emissiveMap:brand,emissiveIntensity:.34}))
 banner.position.set(0,6.6,-26);banner.castShadow=true;scene.add(banner)
 for(const s of [-1,1]){
  prop(light,new V(s*12.04,3,-25.58),.085,5.9,.17,0xffad12)
  prop(cube,new V(s*12.44,3,-26),.69,6,1,0x182236)
  prop(cube,new V(s*12.44,1,-26),.8,2,1.1,0xffc822)
 }
 for(let i=0;i<36;i++)for(let j=0;j<2;j++)prop(cube,new V(i*.5-8.75,.016,-26+j*.5),.5,.013,.5,(i+j)%2?0xffffff:0x18212a)
 for(const [geo,list] of batches){
  const material=geo===stone?new T.MeshStandardMaterial({map:concrete,bumpMap:concrete,bumpScale:.09,roughness:.88}):geo===light?new T.MeshBasicMaterial({color:new T.Color().setScalar(night?3.5:1.25)}):geo===tower?new T.MeshStandardMaterial({map:windows,emissiveMap:windows,emissive:0xffe0c3,emissiveIntensity:night?.63:.08,roughness:.46,metalness:.42,envMapIntensity:.46}):new T.MeshStandardMaterial({roughness:.48,metalness:.28})
  // Only submit nearby sectors to the car's shadow camera.
  const cells=new Map<string,typeof list>()
  for(const entry of list){
   const e=entry[0].elements
   const key=Math.floor(e[12]/175)+'/'+Math.floor(e[14]/175)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key)!.push(entry)
  }
  for(const entries of cells.values()){
   const mesh=new T.InstancedMesh(geo,material,entries.length)
   entries.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
   mesh.castShadow=geo===cube||geo===stone;mesh.receiveShadow=true;scene.add(mesh)
  }
 }
 const cliff=await new T.TextureLoader().loadAsync("/cliff.jpg")
 cliff.colorSpace=T.SRGBColorSpace;cliff.wrapS=cliff.wrapT=T.RepeatWrapping;cliff.repeat.set(5,3)
 if(route.key==='coast')promenade(scene)
 if(skyway)skyCourse(scene)
 expressways(scene,grit,cliff)
 if(desert){
  const stone=new T.MeshStandardMaterial({map:cliff,color:0xeb995c,roughness:1})
  const mesa=new T.CylinderGeometry(.76,1,1,32,14)
  const vertices=mesa.attributes.position
  for(let k=0;k<vertices.count;k++){
   const x=vertices.getX(k),y=vertices.getY(k),z=vertices.getZ(k)
   const r=1+.078*Math.sin(Math.atan2(z,x)*7)+.047*Math.cos(32*y)+.018*rand()
   vertices.setXYZ(k,x*r,y,z*r)
  }
  mesa.computeVertexNormals()
  const formations=new T.InstancedMesh(mesa,stone,92),obj=new T.Object3D()
  for(let k=0;k<92;k++){
   const i=Math.floor(rand()*N),width=28+rand()*65,h=37+rand()*118
   obj.position.copy(track[i]).addScaledVector(normals[i],-width-68-rand()*248)
   if(track.some(p=>p.distanceTo(obj.position)<width*1.3+26)||cuts.some(c=>Math.abs(c.project(obj.position).lane)<width*1.3+26))obj.position.z=-895-rand()*300
   obj.position.y=h*.5-5;obj.scale.set(width,h,width*.76);obj.rotation.y=k
   obj.updateMatrix();formations.setMatrixAt(k,obj.matrix)
  }
  scene.add(formations)
  const ivory=new T.MeshStandardMaterial({color:0xe6dfd5,roughness:.76})
  for(let k=0;k<12;k++){
   const turbine=new T.Group()
   turbine.position.set(-80-32*(k%3),0,116-k*62)
   const post=new T.Mesh(new T.CylinderGeometry(.71,1.64,57,10),ivory)
   post.position.y=26;turbine.add(post)
   for(let j=0;j<3;j++){
    const blade=new T.Mesh(new T.CylinderGeometry(.1,1,26,5).translate(0,13,0),ivory)
    blade.scale.z=.34;blade.rotation.z=k*2.7+j*Math.PI*2/3;blade.position.set(0,54,1);turbine.add(blade)
   }
   scene.add(turbine)
  }
 }
 return sun
}
