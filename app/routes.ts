import {routes} from './catalogue'
export {routes}
const key=new URLSearchParams(globalThis.location?.search).get('map')
export const route=routes.find(r=>r.key===key)??routes[0]
export const reef=route.key==='reef'
export const skyway=route.key==='sky'
export const desert=route.key==='mesa',forest=route.key==='pine',night=route.key==='metro'
export const daylight=reef?1.92:night?1.12:forest?2.18:desert?3.85:3.15
export const ambient=reef?.29:night?.34:.52
export const tunnelStart=skyway||reef?0:forest?508:night?446:desert?455:546
export const tunnelEnd=skyway||reef?-1:tunnelStart+(night?61:35)
