import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Light} from './light'
import {Stonework,paint} from './masonry'
import type {Vec} from '../sim/core'

/** A wall fork runs from the actual rear hand to a particular rung. Only
 * the wooden haft varies in length. The ferrule and tines stay rigid. */
export class Lever {
 private haft:Mesh
 private head:Mesh
 private direction=new Vector3()
 constructor(light:Light){
   const timber=new Stonework(light,'Field gear')
   timber.pole('oak',[0,0,0],[0,0,1],.039,paint(1.156,.88,.634),9,.033)
   const fork=new Stonework(light,'Field gear'),steel=paint(.91,1,1.06)
   fork.pole('iron',[0,0,-.31],[0,0,-.066],.045,steel,8,.055)
   fork.pole('iron',[0,0,-.322],[0,0,-.289],.052,paint(1.62,1.02,.59),9)
   for(const side of [-1,1]){
     fork.pole('iron',[0,0,-.118],[0,side*.097,-.024],.032,steel,7,.026)
     fork.pole('iron',[0,side*.097,-.024],[0,side*.109,.112],.026,steel,7,.012)
   }
   this.haft=timber.build(false)[0]
   this.head=fork.build(false)[0]
   this.enable(false)
 }
 enable(on:boolean){
   this.haft.setEnabled(on)
   this.head.setEnabled(on)
 }
 place(data:Float32Array,base:number,x:number,y:number,z:number,yaw:number,tip:Vec){
   const sn=Math.sin(yaw),cs=Math.cos(yaw),i=base+5*12
   const px=x+data[i+3]*cs+data[i+11]*sn,py=y+data[i+7],pz=z+data[i+11]*cs-data[i+3]*sn
   const dir=this.direction.set(tip.x-px,tip.y-py,tip.z-pz),len=dir.length()
   if(len<.12)return
   dir.scaleInPlace(1/len)
   this.enable(true)
   this.haft.position.set(px-dir.x*.297,py-dir.y*.297,pz-dir.z*.297)
   this.haft.scaling.z=len+.181
   this.head.position.set(tip.x,tip.y,tip.z)
   this.haft.setDirection(dir)
   this.head.setDirection(dir)
 }
}

