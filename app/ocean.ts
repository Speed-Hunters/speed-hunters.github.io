import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {track,side,N} from './drive'

const V=T.Vector3,pi=Math.PI
// Body axes: X points toward the head, Y is up, Z spans the fins.
function swimmer(whale:boolean){
 const parts:T.BufferGeometry[]=[]
 function paint(g:T.BufferGeometry,fn:(x:number,y:number,z:number)=>T.Color){
  const p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++)colors.push(...fn(p.getX(i),p.getY(i),p.getZ(i)).toArray())
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.deleteAttribute('uv')
  if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i))
  parts.push(g)
 }
 const dark=new T.Color(whale?0x234760:0xff9e16),belly=new T.Color(whale?0xafdbde:0xffed82)
 const body=new T.SphereGeometry(1,whale?44:12,whale?26:8).rotateZ(pi/2)
 const p=body.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const r=whale?.91+.35*x-.15*Math.cos(4.3*x+3.2):.93+.31*x
  p.setXYZ(i,x,y*r*(whale?.208:.44)+(whale?.042*x*x:0),z*r*(whale?.19:.19))
 }
 body.computeVertexNormals()
 paint(body,(x,y,z)=>{
  const t=T.MathUtils.smoothstep(-y+(whale?.026:0),.015,.11)
  const col=dark.clone().lerp(belly,t)
  if(whale){
   if(x>.08&&y<-.074)col.multiplyScalar(.84+.16*Math.cos(180*z+3*x))
   return col.multiplyScalar(.97+.085*Math.sin(x*85+y*129)*Math.sin(z*85))
  }
  return Math.abs(x+.19)<.112||Math.abs(x-.52)<.077?new T.Color(0xfff4d7):col
 })
 // Loft tapered flukes and flippers from elliptical cross sections.
 function fin(start:T.Vector3,end:T.Vector3,width:number,vertical=false){
  const g=new T.SphereGeometry(1,whale?16:8,whale?12:6),a=g.attributes.position
  for(let i=0;i<a.count;i++){
   const t=(a.getY(i)+1)/2,v=start.clone().lerp(end,t)
   v.x+=a.getX(i)*width*(1.27-t)-.11*Math.sin(pi*t)
   if(vertical)v.z+=a.getZ(i)*.025
   else v.y+=a.getZ(i)*.029
   a.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals();paint(g,()=>dark)
 }
 for(const s of [-1,1]){
  const eye=new T.SphereGeometry(whale?.015:.065,8,6)
  eye.translate(whale?.59:.63,whale?-.026:.07,s*(whale?.176:.16))
  paint(eye,()=>new T.Color(0x051423))
  if(whale){
   fin(new V(-.87,.035,0),new V(-1.23,.115,.52*s),.163)
   fin(new V(.33,-.068,s*.155),new V(-.32,-.32,s*.61),.115)
  }else fin(new V(-.79,0,0),new V(-1.38,s*.43,0),.22,true)
 }
 fin(new V(-.24,whale?.125:.29,0),new V(-.49,whale?.265:.54,0),.124,true)
 const merged=mergeGeometries(parts)
 for(const g of parts)g.dispose()
 return merged
}
export function ocean(scene:T.Scene){
 let seed=156
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const clock={value:0}
 scene.background=new T.Color(0x066381)
 scene.fog=new T.FogExp2(0x086888,.009)
 // Light shafts and ripples above the tunnel, drawn relative to the viewer.
 const water=new T.Mesh(new T.SphereGeometry(780,40,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{time:clock},
  vertexShader:`varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
  fragmentShader:`varying vec3 ray;uniform float time;
   void main(){
    vec3 d=normalize(ray);
    float v=smoothstep(-.1,.54,d.y);
    vec3 rgb=mix(vec3(.002,.065,.128),vec3(.035,.63,.72),v);
    vec2 p=d.xz/(.16+max(d.y,0.))*4.;
    float t=time*.28;
    float wave=sin(p.x+sin(p.y+t))+cos(1.2*p.y+.8*sin(p.x-t));
    float a=atan(d.x,d.z)+d.y*.32;
    float beams=pow(.5+.5*sin(49.*a+sin(27.*a+t)+.6*sin(a*83.)),4.);
    rgb+=vec3(.27,.47,.51)*(v*.42*exp(-5.*abs(wave))+.38*beams*smoothstep(-.14,.28,d.y));
    rgb+=vec3(.38,.62,.57)*pow(max(0.,dot(d,normalize(vec3(.43,.66,-.84)))),14.);
    gl_FragColor=vec4(rgb,1.);
   }`
 }))
 water.frustumCulled=false;water.renderOrder=-10;scene.add(water)
 const normals=track.map((_,i)=>side(i))
 const glass=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`varying vec2 tile;void main(){tile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 tile;void main(){
   float seam=1.-smoothstep(.0,.006,abs(fract(tile.x*6.+.5)-.5));
   float gleam=pow(.5+.5*cos(tile.x*31.+.6*sin(tile.y*.72)),48.);
   gl_FragColor=vec4(.34,.88,1.,.032+.14*seam+.055*gleam);
  }`
 })
 const shell=new T.MeshStandardMaterial({color:0x244254,metalness:.48,roughness:.41})
 const glow=new T.MeshBasicMaterial({color:new T.Color(.18,1.44,1.6)})
 const rib=new T.TorusGeometry(13.47,.19,6,48,pi)
 const strip=new T.TorusGeometry(13.29,.042,4,48,pi)
 for(let start=0;start<N;start+=32){
  const panel=new T.PlaneGeometry(1,1,36,32),pos=panel.attributes.position,uv=panel.attributes.uv
  for(let k=0;k<pos.count;k++){
   const i=start+Math.floor(k/37),u=(k%37)/36
   const pt=track[i].clone().addScaledVector(normals[i],13.62*Math.cos(pi*u))
   pos.setXYZ(k,pt.x,13.62*Math.sin(pi*u)-.15,pt.z)
   uv.setXY(k,u,i/8)
  }
  scene.add(new T.Mesh(panel,glass))
  for(let i=start;i<start+32;i+=8){
   const ring=new T.Group()
   ring.add(new T.Mesh(rib,shell),new T.Mesh(strip,glow))
   ring.position.copy(track[i]);ring.rotation.y=Math.atan2(-normals[i].z,normals[i].x)
   scene.add(ring)
  }
 }
 const bed=new T.Mesh(new T.PlaneGeometry(2800,2700),new T.MeshStandardMaterial({color:0x397668}))
 bed.position.set(390,-14,-130);bed.rotation.x=-pi/2;scene.add(bed)
 // Place reef clusters on the seafloor alongside the race line.
 const outcrops=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:1}),N*2)
 const kelp=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshStandardMaterial({roughness:1}),N*6)
 const obj=new T.Object3D()
 for(let i=0;i<N*2;i++){
  const n=i%N,h=5+rand()*15
  const center=track[n].clone().addScaledVector(normals[n],(i<N?1:-1)*(27+rand()*38))
  obj.position.copy(center).setY(-13);obj.scale.set(5+rand()*6,h,5+rand()*7)
  obj.rotation.set(rand()*.3,rand()*6,.22);obj.updateMatrix();outcrops.setMatrixAt(i,obj.matrix)
  outcrops.setColorAt(i,new T.Color().setHSL(.46+rand()*.1,.36,.078+rand()*.1))
  for(let j=0;j<3;j++){
   obj.position.copy(center).setY(h-14);obj.position.x+=rand()*4-2
   obj.rotation.z=rand()-.5;obj.scale.set(.33,1.6+rand()*3.1,.24);obj.updateMatrix()
   kelp.setMatrixAt(i*3+j,obj.matrix)
   kelp.setColorAt(i*3+j,new T.Color(j===0?0xf36d67:0x10a985))
  }
 }
 scene.add(outcrops,kelp)
 const whaleGeo=swimmer(true),fishGeo=swimmer(false)
 function skin(large:boolean){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64})
  m.customProgramCacheKey=()=>large?'whale':'fish'
  m.onBeforeCompile=shader=>{
   shader.uniforms.swimTime=clock
   shader.vertexShader='uniform float swimTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    float flex=smoothstep(.04,1.24,-position.x);
    ${large?'transformed.y+=flex*.18*sin(swimTime*1.55+position.x*3.);':'transformed.z+=flex*.39*sin(swimTime*7.+position.x*3.+instanceMatrix[3].x);'}
   `)
  }
  return m
 }
 const whaleSkin=skin(true),fishSkin=skin(false)
 const schools:T.Group[]=[],whales:T.Mesh[]=[]
 for(let i=0;i<N;i+=16){
  const shoal=new T.Group(),fish=new T.InstancedMesh(fishGeo,fishSkin,36)
  for(let j=0;j<fish.count;j++){
   obj.position.set((rand()-.5)*16,(rand()-.5)*6,(rand()-.5)*6)
   obj.rotation.set(rand()*.32,(rand()-.5)*.37,(rand()-.5)*.25)
   obj.scale.setScalar(.39+rand()*.57);obj.updateMatrix();fish.setMatrixAt(j,obj.matrix)
  }
  shoal.add(fish);schools.push(shoal);scene.add(shoal)
  if(i%64===0){
   const whale=new T.Mesh(whaleGeo,whaleSkin)
   whale.scale.setScalar(10+rand()*2);whales.push(whale);scene.add(whale)
  }
 }
 // Keep schools on the outer side of the glass as they follow the bends.
 function follow(obj:T.Object3D,index:number,offset:number,y:number,direction:number,player:number){
  const f=(index%N+N)%N,n=Math.floor(f),gap=Math.abs(player-n)
  obj.visible=Math.min(gap,N-gap)<48
  if(!obj.visible)return
  const axis=normals[n].clone().lerp(normals[n+1],f-n).normalize()
  obj.position.lerpVectors(track[n],track[n+1],f-n).addScaledVector(axis,offset).setY(y)
  obj.rotation.y=Math.atan2(axis.x,axis.z)+(direction<0?pi:0)
 }
 function animate(time:number,player:number){
  clock.value=time
  schools.forEach((group,j)=>{
   const dir=j%2?1:-1
   follow(group,5+16*j+time*dir*.44,j%4===2?0:-dir*(19.5+1.5*Math.sin(time*.3+j)),j%4===2?18.8:4.6+Math.sin(time*.53+j)*1.8,dir,player)
  })
  whales.forEach((whale,j)=>{
   if(j%3===1){
    const n=(14+64*(j-1))%N,a=normals[n],t=time*.088+j-1
    const gap=Math.abs(n-player)
    whale.visible=Math.min(gap,N-gap)<48
    whale.position.copy(track[n]).addScaledVector(a,31*Math.sin(t)).addScaledVector(new V(a.z,0,-a.x),18*Math.cos(t)).setY(19.5+Math.sin(t)*1.5)
    whale.rotation.y=Math.atan2(-a.z,a.x)-Math.atan2(18*Math.sin(t),31*Math.cos(t))
   }else{
    const dir=j%2?1:-1
    follow(whale,8+j*64+time*dir*.52,-dir*26,8+Math.sin(time*.4+j)*1.3,dir,player)
   }
  })
 }
 animate(0,0)
 return animate
}
