export type Profile={ratio:number;scale:number;shadows:number;samples:number;adaptive:boolean}
export const settings:Record<'auto'|'low'|'medium'|'high',Profile>={
 auto:{ratio:1.25,scale:1,shadows:1024,samples:2,adaptive:true},
 low:{ratio:1,scale:.75,shadows:0,samples:0,adaptive:false},
 medium:{ratio:1,scale:1,shadows:1024,samples:2,adaptive:false},
 high:{ratio:1.5,scale:1,shadows:2048,samples:4,adaptive:false}
}
