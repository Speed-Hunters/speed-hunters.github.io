import {buildSync} from 'esbuild'
import R from '@dimforge/rapier3d-compat'
await R.init()
globalThis.location={search:'?map=sky'}
buildSync({stdin:{contents:"export * from './app/drive';export * from './app/race'",resolveDir:process.cwd()},outfile:'.sim/sky.mjs',bundle:true,packages:'external',format:'esm'})
const {createPhysics,race,track,side,length,ramps}=await import('./.sim/sky.mjs')
const p=createPhysics()
console.log('circuit',length,ramps.map(r=>r.i))
for(const i of [0,31,175,310,432,475,642,771,799])for(const sign of [-1,1]){
 p.reset(i)
 const normal=side(i).multiplyScalar(sign),before=p.state.rejoins
 p.body.setTranslation(track[i].clone().addScaledVector(normal,9).setY(.57),true)
 p.body.setLinvel(normal.clone().multiplyScalar(42),true)
 for(let k=0;k<120;k++){
  p.step(0,0,false)
  const at=p.body.translation()
  const offset=track[i].clone().sub(at).dot(normal)
  if(offset < -12.4||p.state.falling||p.state.rejoins!==before)throw Error('Rail failure '+i+' / '+sign)
 }
}
console.log('18 rail impacts contained')
for(const i of [0,175,432,799]){
 p.reset(i)
 const e=race(p),a=side(i),before=p.state.rejoins
 p.body.setLinvel({x:23*a.x,y:0,z:23*a.z},true)
 p.body.setTranslation(track[i].clone().addScaledVector(a,10).setY(3.5),true)
 for(let k=0;k<360&&p.state.rejoins===before;k++)e.tick(0,0,false,false)
 console.log(i,p.state.index,p.state.rejoins,e.stats.shield,p.body.translation())
 if(p.state.rejoins!==before+1||!e.stats.shield)throw Error('Respawn failed')
}
p.reset()
const e=race(p)
let jumped=false
for(let i=0;i<26000&&!e.stats.done;i++){
 e.tick(1,0,false,true)
 if(p.state.air&&p.body.translation().y>1)jumped=true
}
if(!e.stats.done||!jumped)throw Error('Skyfall race or ramp test failed')
console.log('Two laps complete with jumps')
p.world.free()
