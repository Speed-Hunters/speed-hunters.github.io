import {buildSync} from 'esbuild'
import R from '@dimforge/rapier3d-compat'
await R.init()
globalThis.location={search:'?map=sky'}
buildSync({stdin:{contents:"export * from './app/drive';export * from './app/race'",resolveDir:process.cwd()},outfile:'.sim/sky.mjs',bundle:true,packages:'external',format:'esm'})
const {createPhysics,race,track,side,length,ramps}=await import('./.sim/sky.mjs')
const p=createPhysics()
console.log('circuit',length,ramps.map(r=>r.i))
for(const i of [0,175,432,799]){
 p.reset(i)
 const e=race(p),a=side(i),before=p.state.rejoins
 p.body.setLinvel({x:23*a.x,y:0,z:23*a.z},true)
 p.body.setTranslation(track[i].clone().addScaledVector(a,12.6).setY(.57),true)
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
