import * as T from 'three'
import {track,side,N} from './drive'

export function skyCourse(scene:T.Scene){
 let seed=93
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 scene.backgroundIntensity=.86
 scene.backgroundRotation.y=.65
 scene.fog=new T.FogExp2(0xc1dafa,.00185)
 // A bank of soft cloud billboards above a distant haze layer.
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384
 const c=canvas.getContext('2d')!
 const puff=(x:number,y:number,r:number,color:string)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(.62,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 }
 for(let j=0;j<38;j++){
  const x=130+rand()*508,y=235-73*Math.sin((x-130)/508*Math.PI)+rand()*38
  const size=45+rand()*65
  puff(x,y,size,'#a8c4e5')
  for(let k=0;k<22;k++)puff(x+(rand()-.5)*size,y-size*(.28+rand()*.45),size*(.18+rand()*.34),'#ffffff9a')
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
 const cloud=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false})
 for(let i=0;i<122;i++){
  const sprite=new T.Sprite(cloud),w=160+rand()*330
  sprite.position.set(rand()*2100-600,-60-rand()*120,rand()*1900-1020)
  sprite.scale.set(w,w*.36,1);scene.add(sprite)
 }
 const base=new T.Mesh(new T.PlaneGeometry(3800,3800),new T.MeshBasicMaterial({color:0xbad9ef}))
 base.rotation.x=-Math.PI/2;base.position.set(450,-265,-100);scene.add(base)
 const arch=new T.TorusGeometry(15.8,.34,8,64,Math.PI)
 const orange=new T.MeshBasicMaterial({color:0xffad36})
 const blue=new T.MeshBasicMaterial({color:0x4feaff})
 const frame=new T.MeshStandardMaterial({color:0x263d55,roughness:.44})
 for(let i=22;i<N;i+=51){
  const gate=new T.Group(),axis=side(i)
  gate.position.copy(track[i]);gate.rotation.y=Math.atan2(-axis.z,axis.x)
  for(const z of [-.85,0,.85]){
   const ring=new T.Mesh(arch,z===0?frame:z>0?blue:orange)
   ring.position.z=z;gate.add(ring)
  }
  scene.add(gate)
 }
 // Fluted racing balloons with alternating fabric panels.
 const envelope=new T.SphereGeometry(1,96,32)
 const pos=envelope.attributes.position,colors=[]
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),a=Math.atan2(pos.getX(i),pos.getZ(i))
  const w=(.84+.25*y)*(1+.024*Math.cos(16*a))
  pos.setXYZ(i,w*pos.getX(i),y*1.23,w*pos.getZ(i))
  colors.push(...new T.Color(Math.floor((i%97)/12)%2?0xf5f3df:0xdb4625).toArray())
 }
 envelope.setAttribute('color',new T.Float32BufferAttribute(colors,3));envelope.computeVertexNormals()
 const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
 const basket=new T.CylinderGeometry(.1,.16,.39,12)
 for(let i=0;i<24;i++){
  const n=(i*33+28)%N,g=new T.Group()
  g.position.copy(track[n]).addScaledVector(side(n),(i%2?-1:1)*(95+rand()*168))
  g.position.y=28+rand()*90
  const cabin=new T.Mesh(basket,frame)
  cabin.position.y=-1.28
  g.add(new T.Mesh(envelope,fabric),cabin);g.scale.setScalar(8+rand()*12);scene.add(g)
 }
}
