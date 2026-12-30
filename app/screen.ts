import {touchMode} from './touch'

const root=document.documentElement
const display=document as Document & {webkitFullscreenElement?:Element;webkitExitFullscreen?:()=>Promise<void>}
const page=root as HTMLElement & {webkitRequestFullscreen?:()=>Promise<void>}
const enter=page.requestFullscreen??page.webkitRequestFullscreen
const exit=display.exitFullscreen??display.webkitExitFullscreen
const active=()=>!!(display.fullscreenElement||display.webkitFullscreenElement)
const controls=Array.from(document.querySelectorAll<HTMLButtonElement>('.expand'))
const status=document.getElementById('screenStatus')!
let timer=0
function notice(message:string){
 status.textContent=message
 clearTimeout(timer)
 timer=window.setTimeout(()=>status.textContent='',4000)
}
function update(){
 const full=active()
 for(const button of controls){
  button.title=full?'Exit fullscreen':'Enter fullscreen'
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-pressed',String(full))
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path stroke-linejoin="round" d="'+(full?
   'M4 9h4.5a.5.5 0 0 0 .5-.5V4M15 4v4.5a.5.5 0 0 0 .5.5H20M20 15h-4.5a.5.5 0 0 0-.5.5V20M9 20v-4.5a.5.5 0 0 0-.5-.5H4':
   'M4 9V4.8a.8.8 0 0 1 .8-.8H9M15 4h4.2a.8.8 0 0 1 .8.8V9M20 15v4.2a.8.8 0 0 1-.8.8H15M9 20H4.8a.8.8 0 0 1-.8-.8V15')+'"/></svg>'
 }
 if(touchMode){
  const orientation=screen.orientation as ScreenOrientation & {lock?:(mode:string)=>Promise<void>}
  try{
   if(full)orientation?.lock?.('landscape').catch(()=>{})
   else orientation?.unlock?.()
  }catch{ /* Portrait-only browsers use the rotated race layout. */ }
 }
}
async function toggle(){
 if(!enter||!exit){
  notice('Fullscreen unavailable here. Try opening the game in your browser or from your home screen.')
  return
 }
 try{
  if(active())await exit.call(display)
  else await enter.call(page)
  update()
 }catch{notice('This browser blocked fullscreen. You can still race in landscape.')}
}
for(const button of controls)button.onclick=()=>{button.blur();void toggle()}
if(touchMode)document.getElementById('tools')!.append(document.getElementById('raceScreen')!)
document.addEventListener('fullscreenchange',update)
document.addEventListener('webkitfullscreenchange',update)
update()
