export const touchMode=navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches||new URLSearchParams(location.search).get('controls')==='touch'
export const gyroAvailable=touchMode&&typeof DeviceOrientationEvent!=='undefined'
document.body.classList.toggle('touch',touchMode)

const STEER_KEY='speedHuntersSteer'
export type SteerMode='tap'|'gyro'

export function getSteerMode():SteerMode{
 if(!gyroAvailable)return 'tap'
 try{return localStorage.getItem(STEER_KEY)==='gyro'?'gyro':'tap'}catch{return 'tap'}
}

export function setSteerMode(mode:SteerMode){
 try{localStorage.setItem(STEER_KEY,mode)}catch{}
}

export async function requestGyroPermission():Promise<boolean>{
 if(!gyroAvailable)return false
 const dev=DeviceOrientationEvent as unknown as {requestPermission?:()=>Promise<'granted'|'denied'>}
 if(typeof dev.requestPermission==='function'){
  try{return await dev.requestPermission()==='granted'}catch{return false}
 }
 return true
}

export function bindTouch(action:(code:string)=>void,onNotice?:(msg:string)=>void){
 const tapPointers=new Map<number,'left'|'right'>()
 let boostPressed=false,tapBoost=false
 let brakePointer:number|null=null
 let brakeDownAt=0,wasDriftingOnDown=false,longPressBraking=false
 let tapDrift=false,driftEngaged=false,driftAge=0,straightTime=0,raceStarted=false
 let gyroEnabled=gyroAvailable&&getSteerMode()==='gyro'
 let gyroReady=false,gyroTurnValue=0,gyroTimer=0

 const tapLeft=document.getElementById('tapLeft') as HTMLDivElement|null
 const tapRight=document.getElementById('tapRight') as HTMLDivElement|null
 const brakeBtn=document.getElementById('brakeBtn') as HTMLButtonElement|null
 const boostBtn=document.getElementById('boostBtn') as HTMLButtonElement|null
 const gyroBtn=document.getElementById('gyroBtn') as HTMLButtonElement|null

 function syncVisuals(){
  let left=false,right=false
  for(const dir of tapPointers.values()){
   if(dir==='left')left=true;else right=true
  }
  tapLeft?.classList.toggle('pressed',left)
  tapRight?.classList.toggle('pressed',right)
  boostBtn?.classList.toggle('pressed',boostPressed)
  boostBtn?.classList.toggle('active',tapBoost)
  boostBtn?.setAttribute('aria-pressed',String(tapBoost))
  brakeBtn?.classList.toggle('pressed',brakePointer!==null)
  brakeBtn?.classList.toggle('drifting',tapDrift&&!longPressBraking)
  brakeBtn?.classList.toggle('braking',longPressBraking)
 }

 function clear(){
  tapPointers.clear();boostPressed=false;tapBoost=false
  brakePointer=null;longPressBraking=false;tapDrift=false
  driftEngaged=false;driftAge=0;straightTime=0
  syncVisuals()
 }

 function onOrientation(e:DeviceOrientationEvent){
  if(e.beta===null||e.gamma===null)return
  gyroReady=true
  const angle=((screen.orientation?.angle??(window as {orientation?:number}).orientation??0)%360+360)%360
  const dir=angle===270||angle===180?1:-1
  let beta=e.beta
  if(beta>90)beta=180-beta
  else if(beta<-90)beta=-180-beta
  const raw=dir*beta
  // High-sensitivity steering: 1 deg deadzone, full lock at 12 deg tilt, responsive curve.
  const mag=Math.min(1,Math.max(0,Math.abs(raw)-1)/11)
  const target=Math.sign(raw)*(mag>0?Math.pow(mag,.78):0)
  gyroTurnValue+=(target-gyroTurnValue)*.75
 }

 function setGyro(enabled:boolean){
  clearTimeout(gyroTimer)
  window.removeEventListener('deviceorientation',onOrientation)
  gyroEnabled=gyroAvailable&&enabled
  gyroTurnValue=0
  document.body.classList.toggle('gyro',touchMode&&gyroEnabled)
  if(gyroBtn){
   gyroBtn.setAttribute('aria-pressed',String(gyroEnabled))
   gyroBtn.classList.toggle('active',gyroEnabled)
  }
  if(gyroEnabled){
   gyroReady=false
   tapPointers.clear();syncVisuals()
   window.addEventListener('deviceorientation',onOrientation)
   gyroTimer=window.setTimeout(()=>{
    if(!gyroReady&&gyroEnabled){
     setSteerMode('tap');setGyro(false)
     onNotice?.('Gyroscope unavailable — using screen tap steering')
    }
   },1600)
  }
 }

 if(touchMode){
  if(gyroBtn){
   gyroBtn.hidden=!gyroAvailable
   gyroBtn.onclick=async()=>{
    gyroBtn.blur()
    if(gyroEnabled){
     setSteerMode('tap');setGyro(false)
    }else{
     const ok=await requestGyroPermission()
     if(ok){setSteerMode('gyro');setGyro(true)}
     else onNotice?.('Motion permission denied — using screen tap steering')
    }
   }
  }
  setGyro(gyroEnabled)

  const bindSteerZone=(zone:HTMLDivElement|null,dir:'left'|'right')=>{
   if(!zone)return
   zone.onpointerdown=e=>{
    if(gyroEnabled)return
    e.preventDefault()
    zone.setPointerCapture(e.pointerId)
    tapPointers.set(e.pointerId,dir);syncVisuals()
    action('TouchSteer')
   }
   zone.onlostpointercapture=zone.onpointerup=zone.onpointercancel=e=>{
    tapPointers.delete(e.pointerId);syncVisuals()
   }
  }
  bindSteerZone(tapLeft,'left')
  bindSteerZone(tapRight,'right')

  if(brakeBtn){
   brakeBtn.onpointerdown=e=>{
    e.preventDefault();e.stopPropagation()
    brakeBtn.setPointerCapture(e.pointerId)
    if(brakePointer===null){
     brakePointer=e.pointerId
     brakeDownAt=performance.now()
     wasDriftingOnDown=tapDrift
     longPressBraking=false
     syncVisuals()
    }
    action('KeyS')
   }
   brakeBtn.onlostpointercapture=brakeBtn.onpointerup=brakeBtn.onpointercancel=e=>{
    if(e.pointerId!==brakePointer)return
    brakePointer=null
    if(!longPressBraking&&e.type==='pointerup'&&raceStarted){
     tapDrift=!wasDriftingOnDown
     if(tapDrift)tapBoost=false
     driftEngaged=false;driftAge=0;straightTime=0
    }
    longPressBraking=false
    syncVisuals()
   }
  }

  if(boostBtn){
   boostBtn.onpointerdown=e=>{
    e.preventDefault();e.stopPropagation()
    boostBtn.setPointerCapture(e.pointerId)
    boostPressed=true
    if(raceStarted){
     tapBoost=!tapBoost
     if(tapBoost)tapDrift=false
    }
    syncVisuals()
    action('ShiftLeft')
   }
   boostBtn.onlostpointercapture=boostBtn.onpointerup=boostBtn.onpointercancel=()=>{
    boostPressed=false;syncVisuals()
   }
  }

  for(const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#pad button[data-action]'))){
   btn.onclick=()=>action(btn.dataset.action!)
  }
  document.getElementById('pad')!.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
 }

 function update(dt:number,started:boolean,speed:number,turn:number,driftAmount:number,slip:number,cancelBoostAndDrift:boolean){
  raceStarted=started
  if(!started){
   if(tapDrift||longPressBraking||tapBoost){tapDrift=false;longPressBraking=false;tapBoost=false;syncVisuals()}
   return
  }
  if(brakePointer!==null){
   if(performance.now()-brakeDownAt>=260||speed<8){
    longPressBraking=true;tapDrift=false;tapBoost=false
   }
  }
  if(cancelBoostAndDrift){
   tapBoost=false;tapDrift=false
  }
  if(tapDrift){
   driftAge+=dt
   if(driftAmount>.25||Math.abs(slip)>.14)driftEngaged=true
   if(driftEngaged&&Math.abs(turn)<.12)straightTime+=dt
   else straightTime=0
   if(speed<8||(driftEngaged&&straightTime>.42)||(!driftEngaged&&driftAge>1.35)){
    tapDrift=false
   }
  }
  syncVisuals()
 }

 return {
  clear,
  update,
  gyroActive:()=>gyroEnabled,
  steer:()=>{
   if(gyroEnabled)return gyroTurnValue
   let left=0,right=0
   for(const dir of tapPointers.values()){
    if(dir==='left')left=1;else right=1
   }
   return left-right
  },
  boostHeld:()=>tapBoost,
  brakeControl:()=>longPressBraking?{gas:-1,slide:false}:tapDrift?{gas:1,slide:true}:{gas:1,slide:false}
 }
}
