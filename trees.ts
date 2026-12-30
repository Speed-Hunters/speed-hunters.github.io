import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Layer three sets of branches around the trunk to preserve volume from both
// the road and its mirror view. Generate the fine silhouette once per scene.
export function grove(count:number){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=768
 const ctx=canvas.getContext('2d')!
 let seed=847
 const next=()=>((seed=seed*16807%2147483647)/2147483647)
 function branch(x:number,y:number,a:number,length:number,n:number){
  const xx=x+Math.sin(a)*length,yy=y-Math.cos(a)*length
  ctx.lineCap='round';ctx.lineWidth=.7+n*n*.57;ctx.strokeStyle='#433a32'
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+length*Math.sin(a-.14)*.4,y-length*Math.cos(a)*.49,xx,yy);ctx.stroke()
  if(n){
   for(const side of [-1,1])branch(xx,yy,a*.84+side*(.19+next()*.65),length*(.62+next()*.19),n-1)
  }else{
   for(let i=0;i<104;i++){
    const r=next()**.58*42,t=next()*6.28
    const ly=Math.sin(t)*r*.76
    ctx.fillStyle='hsl('+(76+next()*36)+',26%,'+(24+next()*24-ly*.49)+'%)'
    ctx.beginPath();ctx.ellipse(xx+Math.cos(t)*r,yy+ly,2+next()*6,1+next()*4,t,0,Math.PI*2);ctx.fill()
   }
  }
 }
 branch(384,766,0,178,7)
 branch(384,618,.6,127,6)
 branch(384,619,-.52,136,6)
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
 const shapes=[0,Math.PI/3,2*Math.PI/3].map(a=>new T.PlaneGeometry(2.4,2.45).rotateY(a))
 return new T.InstancedMesh(mergeGeometries(shapes),new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,alphaTest:.42,roughness:.95}),count)
}

// Coastal date palms. A shared crown carries individual tapered leaflets.
export function promenade(scene:T.Scene){
 const xyz:number[]=[],rgb:number[]=[],indices:number[]=[]
 let seed=57
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const V=T.Vector3
 function quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,color:T.Color){
  const n=xyz.length/3
  for(const p of [a,b,c,d]){xyz.push(...p.toArray());rgb.push(...color.toArray())}
  indices.push(n,n+1,n+2,n+2,n+1,n+3)
 }
 for(let i=0;i<18;i++){
  const a=i*2.4,axis=new V(Math.cos(a),0,Math.sin(a)),side=new V(-axis.z,0,axis.x)
  const spread=2.6+random()*1.6,drop=1.5+i*.24
  const point=(t:number)=>axis.clone().multiplyScalar(t*spread).setY(10+3.45*t-drop*t*t)
  const base=new T.Color(i>14?0x766338:i>7?0x536232:0x7a873f)
  for(let k=0;k<24;k++){
   const t=k/24,p=point(t),q=point(t+1/24)
   for(const s of [-1,1]){
    const offset=side.clone().multiplyScalar(s*(.06+.49*Math.sin(Math.PI*t)**.65)).addScaledVector(axis,.36).setY(-.09-random()*.36)
    quad(p,q,p.clone().add(offset),p.clone().add(offset).addScaledVector(axis,.068),base.clone().multiplyScalar(.64+random()*.51))
   }
   quad(p.clone().addScaledVector(side,-.032),q.clone().addScaledVector(side,-.032),p.clone().addScaledVector(side,.032),q.clone().addScaledVector(side,.032),base)
  }
 }
 const crown=new T.BufferGeometry()
 crown.setAttribute('position',new T.Float32BufferAttribute(xyz,3));crown.setAttribute('color',new T.Float32BufferAttribute(rgb,3));crown.setIndex(indices);crown.computeVertexNormals()
 const trunk=new T.CylinderGeometry(.138,.288,10,9,40).translate(0,5,0)
 const pos=trunk.attributes.position
 for(let i=0;i<pos.count;i++){
  const f=i%20<10?1:.91
  pos.setXYZ(i,pos.getX(i)*f,pos.getY(i),pos.getZ(i)*f)
 }
 trunk.computeVertexNormals()
 const leaves=new T.InstancedMesh(crown,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95}),30)
 const trunks=new T.InstancedMesh(trunk,new T.MeshStandardMaterial({color:0x735745,roughness:1}),30)
 for(let i=0;i<30;i++){
  const obj=new T.Object3D()
  obj.position.set((i%2?1:-1)*(32.2+random()*4),.7,16-Math.floor(i/2)*11.3)
  obj.rotation.set(.14*random(),random()*6.28,.13*random())
  obj.scale.setScalar(.67+.56*random());obj.updateMatrix()
  leaves.setMatrixAt(i,obj.matrix);trunks.setMatrixAt(i,obj.matrix)
 }
 scene.add(leaves,trunks)
}
