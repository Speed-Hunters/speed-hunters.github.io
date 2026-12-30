export const touchMode=navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches||new URLSearchParams(location.search).get('controls')==='touch'
document.body.classList.toggle('touch',touchMode)

export function bindTouch(action:(code:string)=>void){
 const active=new Map<number,string>()
 const buttons=document.querySelectorAll<HTMLButtonElement>('#pad button[data-code]')
 function sync(){
  for(const btn of Array.from(buttons))btn.classList.toggle('pressed',Array.from(active.values()).includes(btn.dataset.code!))
 }
 function clear(){active.clear();sync()}
 if(touchMode){
  for(const btn of Array.from(buttons)){
   btn.onpointerdown=e=>{
    e.preventDefault()
    const code=btn.dataset.code!
    btn.setPointerCapture(e.pointerId)
    active.set(e.pointerId,code);sync()
    action(code)
   }
   btn.onlostpointercapture=btn.onpointerup=btn.onpointercancel=e=>{
    active.delete(e.pointerId);sync()
   }
  }
  for(const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#pad button[data-action]'))){
   btn.onclick=()=>action(btn.dataset.action!)
  }
  document.getElementById('pad')!.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
 }
 return {clear,held:(code:string)=>{for(const key of active.values())if(code===key)return true;return false}}
}
