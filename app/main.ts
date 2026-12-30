import {bindTouch,touchMode} from './touch'
import type {Profile} from './quality'
import {route,reef,night,ambient,daylight,tunnelStart,tunnelEnd} from './routes'
import {makeLens} from './lens'
import {motor} from './audio'
import {harbourProbe,tyreEffects} from './weather'
import {grid} from './grid'
import {race,finish} from './race'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {cuts,ramps,createPhysics,dt,track,length,N} from './drive'
import {landscape} from './world'
import {makeCar} from './car'
import {fleet} from './specs'
const el=(id:string)=>document.getElementById(id)!
const pauseSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor"/></svg>'
const playSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.2c0-.9 1-1.4 1.8-.9l10.2 6.8c.7.4.7 1.4 0 1.8L9.3 19.7c-.8.5-1.8 0-1.8-.9V5.2Z" fill="currentColor"/></svg>'
const soundOnSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.2h3.8L13.2 4.6v14.8l-5.4-4.6H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" fill="currentColor"/><path d="M16.2 8.4a5.2 5.2 0 0 1 0 7.2M18.8 5.8a8.8 8.8 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
const soundOffSvg='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.2h3.8L13.2 4.6v14.8l-5.4-4.6H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" fill="currentColor" opacity=".8"/><path d="M16.4 9.4l4.6 5.2M21 9.4l-4.6 5.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
async function start(profile:Profile){
 await R.init()
 let fx:ReturnType<typeof motor>|undefined,muted=false
 function syncAudioIcon(){
  const btn=el('audio')
  if(touchMode){
   btn.innerHTML=muted?soundOffSvg:soundOnSvg
   btn.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
  }else btn.textContent='M / '+(muted?'MUTED':'SOUND ON')
 }
 function toggleAudio(){
  muted=!muted
  if(muted)fx?.quiet()
  else {fx??=motor();fx.resume()}
  syncAudioIcon()
 }
 el('audio').onclick=toggleAudio
 syncAudioIcon()
 const physics=createPhysics(),{car,state,body,reset}=physics
 let event=race(physics)
 const renderer=new T.WebGLRenderer({antialias:false})
 renderer.setPixelRatio(Math.min(devicePixelRatio,profile.ratio))
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.shadowMap.enabled=profile.shadows>0
 renderer.shadowMap.type=T.PCFSoftShadowMap
 document.body.append(renderer.domElement)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,1,.12,1650)
 const sun=await landscape(scene)
 if(profile.shadows)sun.shadow.mapSize.setScalar(profile.shadows)
 const swim=reef?(await import('./ocean')).ocean(scene):null
 const probe=harbourProbe(renderer,scene)
 const effects=tyreEffects(scene),film=makeLens(renderer,profile.samples)
 const garage:ReturnType<typeof makeCar>[]=[]
 function loadModel(i:number){
  if(garage[i])return garage[i]
  const car=makeCar(i,fleet[i].color,false,true)
  car.coupe.traverse(part=>{
   if(part instanceof T.Mesh&&part.material instanceof T.MeshPhysicalMaterial){
    part.material.envMap=probe
    part.material.envMapIntensity=night?.44:.46
   }
  })
  return garage[i]=car
 }
 const bestKey="speedHuntersBest_"+route.key
 const legacyKey=route.key==='coast'?'sunshiftCoast':'sunshiftBest_'+route.key
 document.title='Speed Hunters / '+route.name
 el('place').textContent=route.name.toUpperCase()
 let selected=0
 const initial=Number(new URLSearchParams(location.search).get('car'))
 const draw=grid(scene)
 function choose(id:number){
  const last=garage[selected]
  if(last)scene.remove(last.coupe,last.shadow)
  selected=(id+fleet.length)%fleet.length
  physics.select(selected)
  const {coupe,shadow}=loadModel(selected)
  scene.add(coupe,shadow)
  dirty=true
 }
 function resize(){
  const sideways=touchMode&&matchMedia('(orientation:portrait)').matches
  const width=sideways?innerHeight:innerWidth,height=sideways?innerWidth:innerHeight
  renderer.setSize(width,height)
  camera.aspect=width/height;camera.updateProjectionMatrix()
 }
 resize();window.addEventListener('resize',resize)
 el('distance').textContent=(length/1000).toFixed(2)+' KM'
 el('route').setAttribute('d','M'+track.map(p=>p.x+','+p.z).join(' L')+'Z')
 const map=el('route')
 for(const c of cuts){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d','M'+c.origin.x+','+c.origin.z+' L'+c.end.x+','+c.end.z)
  path.style.stroke='#48ffb2';path.style.strokeWidth='15';map.after(path)
 }
 for(const r of ramps){
  const marker=document.createElementNS('http://www.w3.org/2000/svg','circle')
  marker.setAttribute('cx',String(r.base.x));marker.setAttribute('cy',String(r.base.z))
  marker.setAttribute('r','20');marker.setAttribute('fill','#ff9200');map.after(marker)
 }
 // Measure actual frame intervals. Keep the HUD and canvas at full resolution.
 const perf=document.createElement('output')
 perf.style.cssText='position:fixed;left:3%;top:24%;background:#09111dc9;padding:5px 9px;color:white;z-index:20;font:600 12px monospace'
 perf.hidden=true;perf.textContent='FPS  /  Start driving';document.body.append(perf)
 let scale=profile.scale,frames=0,windowMs=0,fast=0
 function sampleFrame(ms:number){
  if(ms<=0||ms>500)return
  frames++;windowMs+=ms
  if(windowMs<1000)return
  const fps=1000*frames/windowMs
  perf.textContent=Math.round(fps)+' FPS  /  '+Math.round(scale*100)+'% 3D'
  // Drop quickly on sustained overload, restore slowly to avoid resolution oscillation.
  if(profile.adaptive){
  fast=fps>57?fast+1:0
  if(fps<49)scale=Math.max(.65,scale-(fps<34?.2:.1))
  else if(fast>=5){scale=Math.min(1,scale+.05);fast=0}
  }
  windowMs=frames=0
 }
 const keys=new Set<string>(),overlay=el('overlay')
 let paused=false,previous=performance.now(),acc=0,started=false,dirty=true,wrong=0,tap=false
 window.addEventListener("resize",()=>dirty=true)
 choose(Number.isInteger(initial)&&fleet[initial]?initial:0)
 const statusEl=el('screenStatus')
 let statusTimer=0
 const showNotice=(msg:string)=>{
  statusEl.textContent=msg
  clearTimeout(statusTimer)
  statusTimer=window.setTimeout(()=>statusEl.textContent='',4000)
 }
 const pad=bindTouch(press,showNotice)
 function pause(value:boolean){
  pad.clear()
  const pauseBtn=el('pause')
  if(touchMode){
   pauseBtn.innerHTML=value?playSvg:pauseSvg
   pauseBtn.setAttribute('aria-label',value?'Resume':'Pause')
  }else pauseBtn.textContent=value?'Resume':'Pause'
  document.body.classList.toggle('paused',value)
  fx?.quiet();paused=value;keys.clear();tap=false
  overlay.innerHTML=value?'PAUSED<small>'+(touchMode?'Tap Play to continue':'Esc to resume • Enter for menu')+'</small>':''
 }
 pause(false)
 function press(code:string){
  if(code==='Enter'){location.reload();return}
  if(event.stats.done)return
  if(code==='KeyF'){perf.hidden=!perf.hidden;return}
  if(code==='KeyH'){document.body.classList.toggle('clean');return}
  if(code==='KeyM'){toggleAudio();return}
  if(!muted&&['KeyW','ArrowUp','KeyA','ArrowLeft','KeyD','ArrowRight','KeyS','ArrowDown','Space','KeyB','ShiftLeft','ShiftRight','Escape','TouchSteer'].includes(code)){fx??=motor();fx.resume()}
  if(code==='TouchSteer')return
  if(code==='Escape'&&started)pause(!paused)
  if(paused)return
  if(code==='KeyR'&&started&&!event.stats.down){event.endDrift(true);reset(state.index);camRot.copy(body.rotation());dirty=true}
  if(code==='KeyB')tap=true
 }
 window.addEventListener('keydown',e=>{
  if(e.code==='Space')e.preventDefault()
  if(e.repeat)return
  press(e.code)
  if(!paused)keys.add(e.code)
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',()=>{if(started&&!event.stats.done)pause(true)})
 const held=(...codes:string[])=>Number(codes.some(code=>keys.has(code)))
 const format=(seconds:number)=>Math.floor(seconds/60)+':'+(seconds%60).toFixed(3).padStart(6,'0')
 let best=Infinity
 try{best=Number(localStorage[bestKey]??localStorage[legacyKey])||Infinity}catch{}
 let countdown=0,lift=0
 const camRot=new T.Quaternion()
 function frame(now:number){
  requestAnimationFrame(frame)
  const interval=now-previous;previous=now
  const elapsed=Math.min(interval/1000,.1)
  const {stats}=event
  if(paused){if(dirty){film(scene,camera,state.speed,scale);dirty=false}return}
  if(stats.done&&!dirty)return
  if(!started){
   if(!countdown)countdown=now+3200
   const remaining=Math.ceil((countdown-now)/1000)
   if(remaining>0){
    const hint=touchMode?(pad.gyroActive()?'Tilt to steer • Tap brake to drift / Hold to reverse • Tap boost':'Tap left / right to steer • Tap brake to drift / Hold to reverse • Tap boost'):'Auto acceleration • A D steer / S brake'
    overlay.innerHTML=Math.min(3,remaining)+'<small>'+hint+'</small>'
    if(!dirty&&!reef)return
   }else{started=true;overlay.innerHTML=''}
  }else if(!dirty)sampleFrame(interval)
  dirty=false
  if(!started)camera.fov=49
  if(started)acc+=elapsed
  while(acc>=dt&&!stats.done){
   const kbTurn=held('KeyA','ArrowLeft')-held('KeyD','ArrowRight')
   const touchTurn=touchMode?pad.steer():0
   const turn=Math.max(-1,Math.min(1,kbTurn||touchTurn))
   if(touchMode)pad.update(dt,started,state.speed,turn,state.drift,state.slip,state.falling||stats.down>0||stats.stun>0)
   const nitro=!!held('ShiftLeft','ShiftRight')||(touchMode&&pad.boostHeld())
   const brakeCtrl=touchMode?pad.brakeControl():{gas:1,slide:false}
   const gas=held('KeyS','ArrowDown')||brakeCtrl.gas<0?-1:1
   const slide=!!held('Space')||brakeCtrl.slide
   event.tick(gas,turn,slide,nitro,tap)
   tap=false
   wrong=stats.wrong?wrong+dt:0
   acc-=dt
  }
  if(fx&&!muted&&started&&!stats.done){
   const at=body.translation(),rot=body.rotation()
   let dist=Infinity,pan=0
   for(const police of event.patrol)if(police.active&&!police.wreck){
    const dx=police.p.x-at.x,dz=police.p.z-at.z,d=Math.hypot(dx,dz)
    if(d<dist){dist=d;pan=(dx*(1-2*rot.y**2)-dz*2*rot.y*rot.w)/Math.max(4,d)}
   }
   const brakingInput=!!held('KeyS','ArrowDown')||(touchMode&&pad.brakeControl().gas<0)
   fx.update(state.speed,!brakingInput&&!state.braking,stats.boost,stats.chain>0,dist,pan,stats.impacts+stats.losses+stats.kos,selected)
  }else fx?.quiet()
  draw(event)
  const driftLabel=el('drift')
  driftLabel.textContent=stats.chain>0?'DRIFT   '+Math.floor(stats.chain)+'   ×'+stats.multi+'   /   '+Math.round(Math.abs(state.slip)*57.296)+'°':stats.noticeTime>0?stats.driftNotice:''
  el('earn').textContent=stats.driveBonus>0?'200 M   /   BOOST '+(stats.level===5?'MAX':'×'+stats.level):'DRIVE   '+Math.floor(stats.earned)+' / 200 M'
  el('roadfill').style.width=(stats.earned/2)+'%'
  el('earn').classList.toggle('reward',stats.driveBonus>0)
  const {coupe,wheels,brake,shadow,jets}=garage[selected]
  jets.visible=stats.boost;jets.scale.z=.68+.12*stats.level+Math.random()*.31
  el('heat').textContent=stats.units?(stats.dispatch?'POLICE DISPATCHED':'PURSUIT  /  '+stats.units+(stats.units===1?' UNIT':' UNITS')):''
  el('heat').classList.toggle('danger',stats.policeNear)
  document.body.classList.toggle('impact',stats.stun>0)
  el('feed').textContent=stats.feedTime>0?stats.feed:''
  el('threat').textContent=stats.down?'':stats.stun?'ARMOR HIT':stats.policeNear?'POLICE CLOSING':stats.damage?'ARMOR DOWN   '+Math.ceil(stats.damage)+'s':stats.shield>0?'PROTECTED   '+stats.shield.toFixed(1)+'s':stats.threat?'⚠   RIVAL CLOSING':''
  el('position').textContent=String(stats.place)
  el('kos').textContent=String(stats.kos)
  el('charge').style.width=20*(stats.level>1?stats.level-1+stats.reserve/8:1)+'%'
  el('charge').style.background=['','#46e8ff','#39ffc2','#ffe128','#ff8925','#ef47ff'][stats.level]
  document.body.classList.toggle('boosting',stats.boost)
  el('boost').textContent='×'+stats.level+(stats.boost?'  BOOST ACTIVE':'  SHIFT BOOST')+'  ∞'
  el('alert').textContent=state.falling?'OFF TRACK  /  RESPAWNING':stats.down?'WRECKED   /   REJOINING':stats.flash>.28?'TAKEDOWN   ×'+stats.level:state.air?'AIRBORNE':state.cut>=0?'SHORTCUT':wrong>.6?'WRONG WAY':stats.ms>0&&stats.ms<.8?'GO!':''
  if(stats.done){
   document.body.classList.add('finished');pad.clear()
   best=Math.min(best,stats.ms)
   try{localStorage[bestKey]=String(best)}catch{}
   overlay.innerHTML=(stats.place===1?'VICTORY':'FINISH  '+stats.place+' / 8')+'<small>'+format(stats.ms)+'  •  '+stats.kos+' TAKEDOWNS  •  '+stats.losses+' WRECKS  •  '+stats.driftPoints+' DRIFT PTS  •  BEST '+format(best)+'</small><small>'+(touchMode?'Tap Menu to return':'Enter for menu')+'</small>'
  }
  const p=body.translation(),q=body.rotation()
  coupe.position.copy(p);coupe.quaternion.copy(q)
  coupe.rotateX(state.pitch)
  coupe.rotateZ(-state.steer*Math.min(.32,Math.abs(state.speed)*.016))
  if(stats.down){
   const t=1-stats.down/1.65
   coupe.position.y+=Math.sin(Math.PI*t)*2.04
   coupe.rotateY(t*Math.PI*2);coupe.rotateZ(t*Math.PI*2)
  }
  shadow.visible=!state.falling&&p.y>=0
  shadow.material.opacity=Math.max(.15,1-Math.max(0,p.y-.6)*.22)
  shadow.position.set(p.x,.026,p.z);shadow.rotation.order='YXZ';
  const yaw=Math.atan2(2*q.w*q.y,1-2*q.y*q.y)
  shadow.rotation.y=yaw
  brake.color.setRGB(state.braking?6:1.85,state.braking?.09:.016,.009)
  wheels.forEach((w,i)=>{
   w.position.set(i%2?.926:-.926,stats.ms===0?.37-p.y:.08-(car.wheelSuspensionLength(i)||.28),i<2?-1.42:1.42)
   w.rotation.set((car.wheelRotation(i)??0),i<2?state.steer:0,0,'YXZ')
  })
  camRot.slerp(new T.Quaternion().copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-state.slip*state.drift*.84)),1-Math.exp(-elapsed*13))
  const nearby=event.field.some(r=>r.active&&!r.done&&!r.wreck&&stats.distance-r.d>1&&stats.distance-r.d<15&&r.p.distanceTo(coupe.position)<16)
  lift+=((nearby?1:0)-lift)*(1-Math.exp(-elapsed*(nearby?8:3)))
  if(!started)lift=0
  camera.position.set((Math.random()-.5)*stats.shake*.38,1.45+1.26*lift,6.44).applyQuaternion(camRot).add(coupe.position)
  if(camera.aspect<.95)camera.position.add(new T.Vector3(0,1.3,3).applyQuaternion(camRot))
  camera.lookAt(new T.Vector3(0,.14-.24*lift,-5).applyQuaternion(camRot).add(coupe.position))
  camera.fov+=(52+Math.min(11,Math.abs(state.speed)*.23)+(stats.boost?5+stats.level:0)-camera.fov)*.2;camera.updateProjectionMatrix()
  sun.target.position.copy(p);sun.position.set(-39,31,22).add(coupe.position)
  el('pin').setAttribute('transform','translate('+p.x+' '+p.z+') rotate('+(-yaw*180/Math.PI)+') scale(2.1)')
  const speed=Math.round(Math.abs(state.speed)*3.6),gear=Math.min(8,1+Math.floor(speed/44))
  el('speed').textContent=String(speed).padStart(3,'0')
  el('gear').textContent=state.speed<-.5?'R':String(gear)
  el('bars').style.setProperty('--rpm',Math.min(100,(gear===1?10+speed*2.4:55+speed%44))+'%')
  el('timer').textContent=format(stats.ms)
  el('lap').textContent=stats.distance>finish-length?'2 / 2':'1 / 2'
  if(stats.ms<.66&&camera.aspect>=.95){
   const amount=Math.pow(1-stats.ms/.66,2)
   camera.position.lerp(new T.Vector3(-3.08,1.45,5.34).add(new T.Vector3(p.x,0,p.z)),amount)
   camera.lookAt(p.x+.46*amount,1.01*amount+.69*(1-amount),p.z-5+4*amount)
  }
  const tunnel=state.index>=tunnelStart&&state.index<=tunnelEnd
  sun.intensity=tunnel?.15:daylight
  scene.environmentIntensity=tunnel?.21:ambient
  effects(coupe,state.speed,stats.ms,stats.chain>0?state.drift:0,tunnel||night||reef,stats.down||Number(state.air))
  swim?.(stats.ms,state.index)
  film(scene,camera,state.speed,scale)
 }
 document.body.classList.remove('setup')
 requestAnimationFrame(frame)
}
export {start}
