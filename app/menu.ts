import './screen'
import {touchMode,gyroAvailable,getSteerMode,setSteerMode,requestGyroPermission,type SteerMode} from './touch'
import {settings} from './quality'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {routes} from './catalogue'
import {fleet} from './specs'
import {makeCar} from './car'

const el=(id:string)=>document.getElementById(id)!
if(touchMode){
 const guidance=el('guidance')
 const choice=el('steerChoice')
 if(gyroAvailable){
  guidance.hidden=true
  choice.hidden=false
  const buttons=Array.from(choice.querySelectorAll<HTMLButtonElement>('button[data-steer]'))
  const syncSteer=(mode:SteerMode)=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.steer===mode)))
  syncSteer(getSteerMode())
  for(const btn of buttons)btn.onclick=async()=>{
   const mode=btn.dataset.steer as SteerMode
   if(mode==='gyro'){
    const ok=await requestGyroPermission()
    if(ok){setSteerMode('gyro');syncSteer('gyro')}
    else{setSteerMode('tap');syncSteer('tap');guidance.hidden=false;guidance.textContent='Motion permission denied • Using tap steering'}
   }else{setSteerMode('tap');syncSteer('tap')}
  }
 }else guidance.textContent='Tap left / right to steer • Tap brake to drift'
}
const query=new URLSearchParams(location.search)
let track=Math.max(0,routes.findIndex(r=>r.key===query.get('map')))
let car=fleet.findIndex((_,i)=>i===Number(query.get('car')))
if(car<0)car=0
let loading=false
const stage=el('showroom'),scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.1,40)
const quality=el('quality') as HTMLSelectElement
try{
 const saved=localStorage.getItem('speedHuntersGraphics')
 if(saved&&Object.hasOwn(settings,saved))quality.value=saved
}catch{}
const profile=()=>settings[quality.value as keyof typeof settings]
quality.onchange=()=>{
 try{localStorage.setItem('speedHuntersGraphics',quality.value)}catch{}
 renderer.setPixelRatio(Math.min(devicePixelRatio,profile().ratio))
 paint()
}
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,profile().ratio))
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.shadowMap.enabled=true
stage.append(renderer.domElement)
scene.add(new T.HemisphereLight(0xe6f3ff,0xd1daeb,1.45))
function lamp(x:number,y:number,z:number,color:number,strength:number){
 const light=new T.DirectionalLight(color,strength)
 light.position.set(x,y,z)
 scene.add(light)
 return light
}
lamp(-3,5,2,0xfff3e8,2.85)
lamp(1,2,-5,0x9acaff,4.4)
lamp(4,1,2,0xffddbd,1.25)
let angle=-.98,model:ReturnType<typeof makeCar>|undefined
const models=new Map<number,ReturnType<typeof makeCar>>()
function paint(){
 if(loading)return
 const w=stage.clientWidth,h=stage.clientHeight
 if(!w||!h)return
 if(renderer.domElement.clientWidth!==w||renderer.domElement.clientHeight!==h)renderer.setSize(w,h)
 camera.aspect=w/h
 const distance=Math.max(4.85,9.8/camera.aspect)
 camera.position.set(Math.sin(angle)*distance,.52+.23*distance,Math.cos(angle)*distance)
 camera.lookAt(0,.61,0);camera.updateProjectionMatrix()
 renderer.render(scene,camera)
}
let drag:number|undefined
stage.onpointerdown=e=>{drag=e.clientX;stage.setPointerCapture(e.pointerId)}
stage.onpointermove=e=>{
 if(drag===undefined)return
 angle-=(e.clientX-drag)*.011;drag=e.clientX;paint()
}
stage.onlostpointercapture=()=>{drag=undefined}
window.addEventListener('resize',paint)
new HDRLoader().load('/harbor.hdr',tex=>{
 if(loading){tex.dispose();return}
 tex.mapping=T.EquirectangularReflectionMapping
 scene.environment=tex;scene.environmentIntensity=.63;paint()
})
function choose(i:number){
 car=(i+fleet.length)%fleet.length
 const spec=fleet[car]
 if(model)scene.remove(model.coupe,model.shadow)
 if(!models.has(car))models.set(car,makeCar(car,spec.color,false,true))
 model=models.get(car)!
 model.coupe.position.y=.57;model.jets.visible=false
 model.brake.color.setRGB(2.4,.025,.012)
 scene.add(model.coupe,model.shadow)
 el('model').textContent=spec.name
 el('count').textContent=String(car+1).padStart(2,'0')+' / '+fleet.length
 el('category').textContent=spec.type+'  /  '+Math.round(spec.top*3.6)+' KM/H'
 el('ratings').innerHTML=[['POWER',spec.power/1.24],['GRIP',spec.grip/1.19],['DRIFT',spec.slide/1.38]].map(([label,n])=>
  '<div>'+label+'<div class="meter"><div style="width:'+Math.round(Number(n)*100)+'%"></div></div></div>').join('')
 paint()
}
const cards=routes.map((r,i)=>{
 const btn=document.createElement('button')
 btn.style.setProperty('--accent',r.accent)
 btn.title=r.theme
 btn.innerHTML='<svg viewBox="-80 -735 1160 1240" aria-hidden="true"><path d="M'+r.curve.getPoints(150).map(p=>p.x+','+p.z).join(' L')+'Z"/></svg><div>'+r.name+'<div class="km">'+(r.curve.getLength()/1000).toFixed(2)+' KM</div></div>'
 btn.onclick=()=>selectMap(i)
 el('tracks').append(btn)
 return btn
})
function selectMap(index:number){
 track=(index+routes.length)%routes.length
 cards.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===track)))
 el('theme').textContent=routes[track].theme
 el('menu').style.setProperty('--hue',routes[track].accent)
}
el('prev').onclick=()=>choose(car-1)
el('next').onclick=()=>choose(car+1)
choose(car);selectMap(track)
async function launch(){
 if(loading)return
 loading=true
 if(touchMode&&gyroAvailable&&getSteerMode()==='gyro'){
  const ok=await requestGyroPermission()
  if(!ok)setSteerMode('tap')
 }
 const url=new URL(location.href)
 url.searchParams.set('map',routes[track].key)
 url.searchParams.set('car',String(car))
 history.replaceState(null,'',url)
 el('launch').textContent='LOADING…'
 el('menu').inert=true
 window.removeEventListener('keydown',keys)
 window.removeEventListener('resize',paint)
 try{
  const {start}=await import('./main')
  await start(profile())
  renderer.dispose();renderer.forceContextLoss()
  el('menu').remove()
  models.clear();scene.clear();scene.environment?.dispose()
 }catch(error){
  console.error(error)
  el('menu').inert=false
  el('launch').textContent='RELOAD MENU'
  el('launch').onclick=()=>location.reload()
  el('guidance').textContent='Unable to load the circuit. Try again.'
 }
}
function keys(e:KeyboardEvent){
 if(e.repeat||loading||e.target===quality)return
 if(e.code==='Enter'&&e.target instanceof HTMLButtonElement)return
 if(e.code==='Enter')void launch()
 if(e.code==='KeyC')selectMap(track+1)
 if(e.code==='ArrowLeft'||e.code==='KeyQ')choose(car-1)
 if(e.code==='ArrowRight'||e.code==='KeyE')choose(car+1)
 if(/^Digit[0-9]$/.test(e.code))choose(Number(e.code.slice(-1))-1)
}
el('launch').onclick=launch
window.addEventListener('keydown',keys)
