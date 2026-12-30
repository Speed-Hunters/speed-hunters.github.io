import {buildSync} from 'esbuild'
import R from '@dimforge/rapier3d-compat'
await R.init()
globalThis.location={search:'?map=reef'}
buildSync({stdin:{contents:"export * from './app/drive';export * from './app/race'; export * from './app/ocean';export * from './app/routes'",resolveDir:process.cwd()},outfile:'.sim/reef.mjs',bundle:true,packages:'external',format:'esm'})
const {createPhysics,race,length,ramps,route,ocean}=await import('./.sim/reef.mjs')
import {Scene} from 'three'
if(route.key!=='reef')throw Error('Route not loaded')
const scene=new Scene(),swim=ocean(scene)
const p=createPhysics(),e=race(p)
console.log(route.name,length,ramps.map(r=>r.i))
for(let i=0;i<28000&&!e.stats.done;i++){
 e.tick(1,0,false,true)
 if(i%12===0)swim(e.stats.ms,p.state.index)
}
console.log('distance',e.stats.distance,'time',e.stats.ms,'finished',e.stats.done)
if(!e.stats.done)throw Error('Race did not finish')
p.world.free()
