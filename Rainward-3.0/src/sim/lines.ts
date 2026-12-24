import {Random,type Phase,type Side} from './core'

/** Who says it. A captain's key falls back to whoever still stands. */
export type Speaker='serin'|'kesh'|'tor'|'vela'|'rider'|'ione'|'vark'|'gorv'|'rusk'|(string&{})
/** When a line fits: always, only with the wall down, or only while it stands. */
export type Line=[who:Speaker,words:string,when?:'down'|'stands']
/** Each army hears its own side. Calls between the fixed moments of a night
 * are dealt from here in an order drawn from the seed, never twice. */
export const chatter:Record<Phase,Record<Side,Line[]>>={
 rain:{ward:[],ash:[]},
 wall:{ward:[
   ['kesh','Two hooks on the east stair. Watch your left!'],
   ['tor','I can hear their pikes on the stone. Lean on the ladders!'],
   ['ione','Watch the bridge. That ram has a long reach.'],
   ['serin','Do not chase them. Hold the landing and let them come.'],
   ['tor','Shield up on that one. Hit it harder!'],
   ['kesh','Goblins on the hooks. Quick hands, quick cuts.'],
   ['Hornburg guard','West watch is thin! Someone get over there!']],
  ash:[
   ['vark','They are leaning on the ladder. Get up there and stop them!'],
   ['Uruk sergeant','Boots on the stone! Make room for the next man!'],
   ['Uruk sergeant','Shield wall ahead. Break it, do not tickle it!'],
   ['Ladder crew','East hook is fast! Up, up!'],
   ['Ladder crew','They threw us down. Lift it again!'],
   ['Uruk sergeant','Their archers are over the gate. Keep your heads low.']]},
 fuse:{ward:[['kesh','Bows up. The bearer first, nobody else.']],ash:[['vark','That flame goes in the arch. Carry it or die beside it.']]},
 breach:{ward:[
   ['serin','The wall is gone. We are not. Close the gap!','down'],
   ['ione','I’ll hold the arch. Take the wounded up the steps!','down'],
   ['kesh','Maulers in the gap! Let them swing, then strike.','down'],
   ['tor','Mind the troll! When the club comes down, go in.'],
   ['Hornburg guard','Spillway is flooding. Hold the high side!','down'],
   ['serin','Every step back costs them ten. Make them pay.'],
   ['tor','Still standing! Now they want the gate. Get down there.','stands'],
   ['ione','The wall is ours. Watch the west hook.','stands']],
  ash:[
   ['vark','Spread out in the court. Do not stand in the water.','down'],
   ['Uruk sergeant','Let the troll go first. Stay out from under it!','down'],
   ['Uruk sergeant','They are forming up by the steps. Hit them now!'],
   ['Uruk pikeman','Pikes left! Keep them off the stones!','down'],
   ['Fen goblin','Stores in the back court! Fire them, fire them!'],
   ['Uruk sergeant','Ram to the road! Shields over the crew!','stands']]},
 retreat:{ward:[
   ['serin','Keep the road open until the last shield is through.'],
   ['kesh','I will cover the ramp. Go!'],
   ['Hornburg guard','Wounded coming through! Make way!'],
   ['Hornburg guard','They are on the upper ramp. Turn and face them!']],
  ash:[
   ['gorv','I have waited all night for this gate. Bring it down.'],
   ['gorv','They run. Do not let them stop running.'],
   ['Uruk sergeant','Cut off the ones with the wounded. They are slow.'],
   ['vark','Every one that gets through that arch fights us again. Stop them!']]},
 sortie:{ward:[
   ['tor','Six in the yard. More along the west ridge.'],
   ['serin','Wake the valley. I’ll take the road.'],
   ['kesh','The road is thick with them. Ride straight and do not stop.'],
   ['Hornburg guard','Mounts ready! Who rides?']],
  ash:[
   ['gorv','Horses. Good. Set the pikes low.'],
   ['Uruk sergeant','Riders in the court! Hold the road!'],
   ['Uruk pikeman','Brace! Let them run onto it!'],
   ['Uruk sergeant','Do not give them the bridge. Stand!']]},
 dawn:{ward:[
   ['rider','Lances down! Keep the line and mind the water.'],
   ['serin','The sun is up. One more push!'],
   ['tor','Still here. Still hitting things. Forward!']],
  ash:[
   ['gorv','Shield line at the white stone. Nobody runs.'],
   ['vark','Sun or no sun, hold the ford!'],
   ['Uruk sergeant','They come from the ridge! Turn, turn!']]}
}
/** Who speaks when the first choice is down, absent or being played. */
export const succession:Record<Side,Speaker[]>={ward:['serin','tor','kesh'],ash:['vark','gorv','rusk']}
export const nobody:Record<Side,string>={ward:'Hornburg guard',ash:'Uruk sergeant'}
/** Lines that every night needs, told two other ways. The key is the line as
 * the story has it. Each version keeps whatever the player has to know. */
export const retold:Record<string,string[]>={
 'Hold the Deeping Wall. Count the ladders, not the torches.':['There are a great many of them. They still have to climb up one at a time.','This is the Deeping Wall. Stay dry if you can, and stay on it.'],
 'Second company, up the east stair. Take the gaps.':['Second company, to the wall! Stand wherever nobody is standing.','Second company coming up the east stair! Shift along, make room.'],
 'An arrow! Shields to the teeth. They’re moving.':['Who loosed that? No matter. Here they come. Shields up!','That was all the quiet we get. Shields up, they’re moving!'],
 'A lantern under a red pennant. They’re coming for the sluice!':['There is a light down there, under a red pennant. It is making for the sluice!','One lantern, and a crowd round it. They want the sluice!'],
 'Lantern out, but there is a second charge under the arch. Haul it up by the chain!':['It is out! But they left a second charge under the arch. Haul it up by the chain!','Lantern out. Now the other charge, the one under the arch. Get on that chain!'],
 'The sluice held. Turn every spear towards the gate!':['The wall is still a wall. They will try the gate next. Go!','No hole in the wall tonight. It will be the gate, then. Every spear to the gate!'],
 'The gate is failing. Bring the wall guard in before they are cut off!':['The gate cannot last. Call the wall guard in while there is still a road!','We are losing the gate. Get the wall guard home before the way is shut!'],
 'Drop the second grate! Use the narrow arch on the east.':['Second grate, let it go! In and out by the narrow arch on the east.','Grate down! From now on we use the narrow arch on the east.'],
 'The storm is lifting. How many saddles can we fill?':['The rain is stopping. How many horses can still run?','It is getting lighter. Who here can still sit a horse?'],
 'Unbar the oak! Let them hear what bronze remembers.':['Sound it! Let every hill in the valley know we are still here!','Open the gate, and blow that horn until something falls off it!'],
 'Last door! Put your backs to it!':['There is no door after this one. Hold it!','This is the last door. Nobody walks away from it!'],
 'They are running! Look at them go! We held!':['They have had enough! Look at them run! We held!','Listen to that. They are running. We held!'],
 'Close ranks. When the arrow falls, take your ladders to the wall.':['Stand close and keep quiet. When the first arrow comes, run at the wall.','Look to your hooks. The first arrow is our signal. Then the wall.'],
 'Their second line is on the wall. Bring the hooks forward.':['More helmets on the wall. Good. Hooks to the front.','They are filling up the wall. Ladders forward, hooks ready.'],
 'Push on! Climb before the hooks come loose!':['There it is! Ladders up, and nobody stops at the bottom!','That was the arrow! Run, lift, climb!'],
 'Shields out! Scouts on both flanks. Stay close to the lantern.':['Scouts on both sides! Shields round the lantern, and keep them there.','Keep that flame dry! Scouts left and right, shields out!'],
 'The flame is in. Clear the stones!':['It is lit! Get away from the wall, all of you!','The flame is in! Run first and look later!'],
 'The wall is open! Through the gap, all of you!':['That is not a wall any more. Through it, go!','There is a hole in it! Into the gap, all of you!'],
 'Their captain has fallen. Take that banner to the field!':['Their captain is down, and there lie her colours. Get them out to the field!','She is down! Grab those colours and run them out to the field!'],
 'Second grate coming down! Take the side arch on the left.':['They have dropped another grate. Go by the side arch on the left!','Grate! Mind your heads! Left, through the side arch!'],
 'They want that horn. Get to it first!':['If that horn sounds, we have riders to deal with. Take it!','There is a horn up there. I do not want to hear it.'],
 'The last door! Everyone through the gate. Take their hall!':['One door left between us and their hall. Everyone through the gate!','That is the last door they have. All of you, through the gate and at it!'],
 'The last door is down! The Hornburg is ours!':['The door is down! They have nothing left to shut! It is ours!','Their last door is firewood. The Hornburg is ours!']
}
const known=Object.keys(retold)
/** The same line in tonight's words. */
export function retell(text:string,seed:number){
 const i=known.indexOf(text)
 return i<0?text:[text,...retold[text]][new Random(seed*37+i*101).int(3)]
}
