import {cap,smooth} from '../sim/core'

/** The world slows for a moment when the player fells a captain or a troll.
 * It is all done with the page's clock. The battle takes the same steps, a
 * little later, and he keeps full control. */
export const SLOW=.8,APART=20,PACE=.3
export class Savour{
 private felled=0;private left=0;private calm=0
 /** How far the lens leans in, from 0 to 1. */
 lean=0
 reset(){this.felled=this.left=this.calm=this.lean=0}
 /** One frame of play of dt real seconds. Returns the speed of the world. */
 pace(dt:number,captains:number,allowed:boolean){
   const fresh=captains>this.felled
   this.felled=captains;this.calm=Math.max(0,this.calm-dt);this.left=Math.max(0,this.left-dt)
   if(!allowed)this.left=0
   else if(fresh&&!this.calm){this.left=SLOW;this.calm=APART}
   if(!this.left)return 1-(this.lean=0)
   const t=SLOW-this.left
   this.lean=smooth(t/.12)*smooth(this.left/.35)
   return 1-(1-PACE)*cap(this.lean)
 }
}
