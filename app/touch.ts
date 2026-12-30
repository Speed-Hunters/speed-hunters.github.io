export const touchMode=navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches||new URLSearchParams(location.search).get('controls')==='touch'
document.body.classList.toggle('touch',touchMode)

export function bindTouch(action:(code:string)=>void){
 const tapPointers=new Map<number,'left'|'right'>()
 let boostPressed=false,tapBoost=false
 let brakePointer:number|null=null
 let brakeDownAt=0,wasDriftingOnDown=false,longPressBraking=false
 let tapDrift=false,driftEngaged=false,driftAge=0,straightTime=0,raceStarted=false

 const tapLeft=document.getElementById('tapLeft') as HTMLDivElement|null
 const tapRight=document.getElementById('tapRight') as HTMLDivElement|null
 const brakeBtn=document.getElementById('brakeBtn') as HTMLButtonElement|null
 const boostBtn=document.getElementById('boostBtn') as HTMLButtonElement|null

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

 if(touchMode){
  const bindSteerZone=(zone:HTMLDivElement|null,dir:'left'|'right')=>{
   if(!zone)return
   zone.onpointerdown=e=>{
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
  steer:()=>{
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
