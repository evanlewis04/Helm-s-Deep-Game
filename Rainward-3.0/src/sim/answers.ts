import type {Role,Side} from './core'
import type {Loot} from './saga'
import type {Speaker} from './lines'

/** What an army has something to say about, once it has happened. */
export type Moment='streak'|'fall'|'back'|'troll'|'met'|'beaten'|'duel'|'away'|'kept'|'store'|'gone'|'won'|'lost'|'gate'|'champion'|'door'
/** Said by whom, in what words, and only about this store or champion if one
 * is named. {name} is the captain or champion in question. Anyone still
 * standing may have to say it, so nobody speaks here of himself. */
export type Answer=[who:Speaker,words:string,only?:Loot|Role]
/** When two things happen at once, the higher is heard. */
export const rank:Record<Moment,number>={door:10,gate:9,duel:8,beaten:8,away:7,kept:7,troll:6,champion:6,lost:5,fall:5,gone:4,store:4,won:4,back:3,streak:3,met:2}

/** Each army hears its own side of it. A text is spoken once in a night, and
 * a moment with nothing left to say passes in silence. */
export const answers:Record<Moment,Record<Side,Answer[]>>={
 streak:{ward:[
   ['serin','That is a long run of them. Do not get greedy.'],
   ['tor','They have to climb over their own to reach you. Good.'],
   ['kesh','I stopped counting yours. Keep your guard up.'],
   ['Hornburg guard','Stay close to that one! They keep falling over there.'],
   ['ione','Save some breath. There are more behind them.'],
   ['tor','You have cleared enough floor to sleep on. Do not.']],
  ash:[
   ['vark','Look at that one work! The rest of you, look and learn.'],
   ['Uruk sergeant','See that? Why am I shouting at the rest of you?'],
   ['gorv','Good. When you run out of guards I will find you more.'],
   ['Fen goblin','Walk behind that one! Full pockets for everybody!'],
   ['rusk','That last one was mine. You owe me a guard.'],
   ['Uruk sergeant','Leave one standing. The new ones need the practice.']]},
 fall:{ward:[
   ['serin','Close that gap! Next shield forward!'],
   ['tor','One of ours is down. Get in there and stand over them!'],
   ['kesh','They are down! Pull them back behind the shields!'],
   ['Hornburg guard','Fill the line! Step over, step up!'],
   ['ione','Carry that one out of the wet and come straight back.']],
  ash:[
   ['vark','One down, and the gap is still there. Fill it!'],
   ['Uruk sergeant','Dead already? Next man, same spot, live longer!'],
   ['gorv','Leave him. He makes a good step for the next one.'],
   ['Uruk sergeant','Do not stand there looking at him. You are next in line.'],
   ['Fen goblin','I get his boots! I said it first!']]},
 back:{ward:[
   ['serin','Fresh shield coming in! Make room in the line.'],
   ['tor','Back again? Good. Hit one for the last time, too.'],
   ['kesh','On your feet. Slower now, and watch their hands.'],
   ['Hornburg guard','Another one in! We are not done yet!']],
  ash:[
   ['vark','The next one is here. Try to last longer than the last one.'],
   ['Uruk sergeant','New boots! Your place is the hole in front.'],
   ['gorv','Back for more. I like this one.'],
   ['Uruk sergeant','You again. Same plan. Do it better.']]},
 troll:{ward:[
   ['tor','The troll is down! Mind where you step.'],
   ['kesh','It fell! Now for the ones who were hiding behind it!'],
   ['serin','Troll down! Look at their faces. Go in now!'],
   ['Hornburg guard','It is dead! It is really dead! Is it dead?'],
   ['ione','So they do fall. Remember that when the next one comes.']],
  ash:[
   ['vark','The troll is down. Now you do the work yourselves!'],
   ['Uruk sergeant','There goes the troll. Walk round it, not over it.'],
   ['gorv','I fed that troll for a year. Make them pay for it.'],
   ['Fen goblin','The troll is dead! Nobody can step on us now!'],
   ['Uruk sergeant','Get behind it! A dead troll stops arrows.']]},
 met:{ward:[
   ['serin','That is {name}. Let {him} swing first.'],
   ['kesh','{name} has seen you. Keep your feet moving.'],
   ['tor','That one is {name}. {He} bleeds like the rest.'],
   ['Hornburg guard','Give them room! That is {name}!'],
   ['ione','{name} leads that lot. Put {him} down and they lose their nerve.']],
  ash:[
   ['vark','So that is {name}. I expected someone taller.'],
   ['gorv','{name}. Break the arm first. The rest is easy.'],
   ['Uruk sergeant','Stand back, all of you! I have a day’s bread on this.'],
   ['rusk','{name} fights well. So cheat.'],
   ['Uruk sergeant','That one is {name}. Hit {him} before {he} makes a speech!']]},
 beaten:{ward:[
   ['serin','Their captain is down! Press them!'],
   ['serin','{name} has fallen. Do not give them time to think!'],
   ['kesh','That was {name}. Forward, while they stare!'],
   ['tor','{name} is down. {He} was heavier than {he} looked.'],
   ['kesh','{name} is finished. Quick, before another one gives orders!'],
   ['Hornburg guard','That was {name}! They do not know who to follow!']],
  ash:[
   ['vark','{name} is dead! See how they stand now!'],
   ['rusk','One less captain. Who is next?'],
   ['vark','{name} went down like the rest. Push!'],
   ['gorv','{name} gave good orders. Now nobody does. Go!'],
   ['Uruk sergeant','No more {name}! Look, half of them forgot which end to hold.'],
   ['Fen goblin','{name} is dead! Is anyone using that cloak?']]},
 duel:{ward:[
   ['serin','A clean fight, and you ended it. Now back to the line.'],
   ['tor','I would have pushed {him} down the stairs. Yours was tidier.'],
   ['kesh','{He} came looking for you. {He} will not do that again.'],
   ['Hornburg guard','We all saw that! {name}, on {his} back in the mud!']],
  ash:[
   ['vark','That was worth stopping to watch. Now get moving!'],
   ['gorv','You beat {name} alone. I will remember who to send first.'],
   ['Uruk sergeant','{name} lost! Pay up, all of you!'],
   ['rusk','Was that a fair fight? We will say it was.']]},
 away:{ward:[
   ['serin','{name} got away from us. {He} will be back with friends.'],
   ['kesh','Lost {him} in the dark. Let {him} run. Hold here.'],
   ['tor','{name} runs well for someone in that much iron.'],
   ['Hornburg guard','{He} slipped off! {name} slipped off!']],
  ash:[
   ['vark','{name} got away? Then somebody was slow. Find me who.'],
   ['gorv','Let {him} run. There is one way out, and I am standing in it.'],
   ['Uruk sergeant','Gone. And I already told them we had {him}.'],
   ['rusk','{He} is fast when {he} is frightened. Next time, legs first.']]},
 kept:{ward:[
   ['serin','{name} is still standing. They came a long way for nothing.'],
   ['tor','They wanted {name}. They got us instead.'],
   ['Hornburg guard','They have given up on {name}! Keep it that way!'],
   ['kesh','That was close. {name} owes you a cup of something.']],
  ash:[
   ['vark','They wanted {name} and got a beating. Fair trade.'],
   ['Uruk sergeant','{name} lives. {He} says {he} needed no help. {He} did.'],
   ['gorv','All of them, and they could not kill one captain. Remember it.'],
   ['rusk','They nearly had {name}. I nearly had {his} share.']]},
 store:{ward:[
   ['tor','The chest is safe. It is heavy. I like heavy.','chest'],
   ['kesh','Arrows! Pass them along, and stop wasting them.','arrows'],
   ['Hornburg guard','There is bread in here! Eat with one hand, fight with the other.','stores'],
   ['serin','The banner is up again. Now nobody has to ask where to stand.','banner'],
   ['Hornburg guard','I have been guarding a door all night. Give me something to hit!','cage'],
   ['tor','Now that is an edge. The smith kept the good ones back.','steel'],
   ['Hornburg guard','Hot broth! I had forgotten my own fingers.','feast'],
   ['Hornburg guard','I can stand. Give me a spear and point me at them.','beds'],
   ['serin','That is one thing they will not take home.'],
   ['tor','They came all this way to rob us. What a shame.'],
   ['ione','That is saved. Now back to the line, and quickly.'],
   ['kesh','Good. That stays ours.']],
  ash:[
   ['Fen goblin','A chest! A chest! Nobody tell the captain!','chest'],
   ['rusk','There go their arrows. Listen. It has gone quiet up there.','arrows'],
   ['Uruk sergeant','There goes their winter. They can eat the smoke.','stores'],
   ['vark','Their banner is in the mud. Walk on it.','banner'],
   ['Uruk sergeant','You are free. Here is a blade. Guess what comes next.','cage'],
   ['gorv','Good steel, for men with nobody left to hold it.','steel'],
   ['Fen goblin','Still warm! They left it still warm!','feast'],
   ['vark','Take the bandages. They can bleed without them.','beds'],
   ['gorv','Take it or break it. Leave them nothing to wake up to.'],
   ['vark','That hurts them more than a dead guard. Find another.'],
   ['Fen goblin','I was never here, and I never touched it.'],
   ['Uruk sergeant','No looting until we win! All right, that one was quick.']]},
 // Only Rohan has stores to lose.
 gone:{ward:[
   ['tor','There go the arrows. Make the ones you have count.','arrows'],
   ['Hornburg guard','The stores are burning! We were too late!','stores'],
   ['serin','They have the war chest. Let them carry it. It is slow work.','chest'],
   ['serin','One of our banners is down. Do not look at it. Look at them.','banner'],
   ['Hornburg guard','They have the lock-up. Nobody answers in there.','cage'],
   ['tor','They are in the armoury. Those were my spares.','steel'],
   ['Hornburg guard','They are eating our supper!','feast'],
   ['kesh','They have the healers’ stores. Try not to get cut.','beds'],
   ['kesh','They got to one of our stores. We left it too long.'],
   ['tor','They robbed us. We cannot be everywhere. Be somewhere.'],
   ['ione','That one is lost. See to the next one sooner.']],
  ash:[]},
 won:{ward:[
   ['serin','Wherever they push, we are there first. Keep at it.'],
   ['tor','They keep asking. We keep saying no.'],
   ['kesh','They are slower each time they come. Do you see it?'],
   ['Hornburg guard','We are winning! Can I say that? We are winning!'],
   ['ione','Do not cheer yet. But you may stand up straight.']],
  ash:[
   ['vark','They give ground everywhere. Do not let them sit down.'],
   ['gorv','Good. Again. Nobody told you to stop.'],
   ['Uruk sergeant','Nothing has gone wrong for a while. I do not trust it.'],
   ['rusk','They will run out of men before I run out of patience.'],
   ['Uruk sergeant','At this rate we will be home for breakfast. Their breakfast.']]},
 lost:{ward:[
   ['serin','We are losing ground. Pick one fight and finish it.'],
   ['tor','That is enough going backwards. Plant your feet.'],
   ['kesh','They are getting what they came for. Make the next one cost.'],
   ['Hornburg guard','They are everywhere! Just tell us what to hold!'],
   ['ione','Breathe. One place, one fight. Start there.']],
  ash:[
   ['vark','Beaten again, and by stable boys! Get back in there!'],
   ['gorv','I have led dead men who pushed harder. Move.'],
   ['Uruk sergeant','Lose one more and I am telling them it was your fault.'],
   ['rusk','They are laughing at us over there. I can hear it.'],
   ['Uruk sergeant','Stop dying in the same place! Die further on!']]},
 gate:{ward:[
   ['tor','The gate will not take much more. Get shoulders to it!'],
   ['Hornburg guard','The bar is splitting! We need hands at the gate!'],
   ['serin','If the gate goes, the court goes. Get shields there!'],
   ['Lookout','I can see torches through the gate. Through it!']],
  ash:[
   ['gorv','The gate is cracking. I can smell them behind it.'],
   ['vark','The gate is nearly through. Keep that ram swinging!'],
   ['Uruk sergeant','One good knock and that gate is down! Who has one?'],
   ['Fen goblin','I can get my arm through the gate! Ow! I can get my arm through!']]},
 champion:{ward:[
   ['Hornburg guard','Make way! {name} is coming through!'],
   ['serin','{name} is with us. Follow, and keep up.'],
   ['kesh','{name} is here. Now it is a fair fight.'],
   ['tor','{name} is in the line. Stand where you can learn something.'],
   ['Hornburg guard','The marshal is here! Straighten that line!','serin'],
   ['Hornburg guard','Liswen has her bow up. Keep your heads down in front.','kesh'],
   ['Hornburg guard','Durn is here! Mind your toes, he never looks down.','tor'],
   ['Hornburg guard','Ysra has brought the light with her. Shade your eyes!','vela'],
   ['Hornburg guard','Hildred is here! Keep clear of the horse!','rider']],
  ash:[
   ['Uruk sergeant','{name} is here! Look busy!'],
   ['Uruk sergeant','Out of the way! {name} does not walk round people.'],
   ['vark','{name} has come to do it himself. You should be ashamed.'],
   ['Fen goblin','That is {name}! I am standing over there from now on.'],
   ['Uruk sergeant','Grâsh is going in. Follow the noise!','vark'],
   ['Uruk sergeant','Rusk is looking for targets. Do not be one.','rusk'],
   ['Uruk sergeant','Gorvath is up. Somebody must have told him the gate is late.','gorv']]},
 door:{ward:[
   ['tor','The door is giving! Push them off it!'],
   ['Hornburg guard','There is an axe through the door! I am looking at it!'],
   ['serin','It will hold as long as we do. Shoulders to the wood!']],
  ash:[
   ['gorv','It is bending. Again, all of you, on my word!'],
   ['vark','I can hear them behind it. They can hear us. Harder!'],
   ['Uruk sergeant','That is oak and you are Uruks. Oak breaks first!']]}
}

/** Our own captain is lost for the night, with someone to follow him or without. */
export const mourned:Record<Side,[followed:string,alone:string][]>={
 ward:[
   ['We lost {name}. {next}, take the line! Move!','We lost {name}. Move!'],
   ['{name} is down. {next}, you have the company. Hold them here!','{name} is down. Nobody stops. Hold them here!'],
   ['{name} is gone. Grieve tomorrow. {next}, get up here!','{name} is gone. Grieve tomorrow. Stand fast!']],
 ash:[
   ['{name} is down. {next} leads. Move!','{name} is down. Move!'],
   ['{name} is dead. {next}, you wanted his place. Take it!','{name} is dead. Then do it without him!'],
   ['They got {name}. {next}, your turn. Do it better!','They got {name}. Get two of them for it!']]
}
