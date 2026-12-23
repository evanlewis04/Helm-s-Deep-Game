"""Rainward 3 · The Deep · an original suite for one night's siege.
python tools/audio/score.py [cue ...] [--jobs=4] [--master] from the project root.
Each battle cue is a calm layer (.low) and a full layer (.full) of the same
length. They are rendered against the same downbeat and loop together.
No samples, soundfonts, MIDI or borrowed melody. Players are in orchestra.py.

Three ideas run through everything:
 ROAD   Rohan. Three beats, Dorian. A falling fourth, then a climb back up.
 GAIT   Isengard. Seven eighths that limp 3 2 2 then 2 2 3, low and Phrygian.
 EMBER  The shared one. A leap of a sixth that sinks in the dark (retreat,
        ruin, defeat) and rises when the sun comes (dawn, victory).
Writes public/music/<cue>.ogg and the timing table src/audio/suite.ts.
"""
from pathlib import Path
from itertools import product
from concurrent.futures import ProcessPoolExecutor
import json, os, sys, shutil, subprocess as sub, time
sys.path.insert(0,str(Path(__file__).parent))
from orchestra import *

out=Path('public/music');work=Path(os.getenv('SCORE_WORK','work/score'));GUARD=.25
encoder=os.getenv('FFMPEG') or shutil.which('ffmpeg') or next(Path('work/codec').rglob('ffmpeg*.exe'),None)

# ----------------------------------------------------------------- themes
ROAD='D4/2 A3/1|C4/1 E4/2|G4/1.5 E4/.5 D4/1|A3/3|C4/1 F4/2|G4/1.5 A4/.5 E4/1|B4/2 G4/1|A4/3'
ROAD2='D5/2 A4/1|C5/1 B4/1 G4/1|A4/2 E4/1|F4/1.5 G4/.5 A4/1|D4/1 Bb4/2|A4/1.5 G4/.5 E4/1|F4/1 E4/1 C4/1|D4/3'
road='Dm C G/B Am F C G Asus'
road2='Dm G Am F Bb C Am Dm'
SUN='D4/2 A3/1|C4/1 E4/2|G4/1.5 E4/.5 D4/1|A3/3|D4/1 F#4/2|G4/1.5 A4/.5 E4/1|B4/2 G4/1|A4/3'
SUN2='D5/2 A4/1|C5/1 B4/1 G4/1|A4/2 E4/1|F#4/1.5 G4/.5 A4/1|D4/1 B4/2|A4/1.5 G4/.5 E4/1|F#4/1 E4/1 C#4/1|D4/3'
sun='D C G/B D/A Bm C G A'
sun2='D G Am D/F# G Em A D'
GAIT='D3/3 D3/2 Eb3/2|F3/2 Eb3/2 D3/3|D3/3 F3/2 Ab3/2|G3/2 Eb3/2 D3/3|Bb3/3 Ab3/2 F3/2|G3/2 Ab3/2 Eb3/3|F3/3 Eb3/2 Db3/2|D3/2 D3/2 D3/3'
gait='Dm Bb Ddim Gm Bb Eb Db D5'
EMBER='A3/1 F4/2|E4/1 C4/1 D4/1|Bb3/2 C4/1|A3/3|A3/1 G4/2|F4/1.5 E4/.5 D4/1|E4/2 A3/1|D4/3'
ember='Dm Am Gm A C/E Bb A Dm'
HOPE='A3/1 F#4/2|E4/1 C#4/1 D4/1|B3/2 D4/1|A4/3|D4/1 B4/2|A4/1.5 G4/.5 F#4/1|E4/2 F#4/1|D4/3'
hope='D A Bm F#m G D/F# A D'

# ---------------------------------------------------------------- harmony
quality={'':(0,4,7),'m':(0,3,7),'5':(0,7),'sus':(0,5,7),'dim':(0,3,6),'m7':(0,3,7,10),'7':(0,4,7,10),'add9':(0,2,7),'aug':(0,4,8)}
def chord(name):
    top,_,low=name.partition('/')
    n=2 if len(top)>1 and top[1] in '#b' else 1
    root=midi(top[:n]+'0')-12
    bass=midi(low+'0')-12 if low else root
    return root%12,[(root+x)%12 for x in quality[top[n:]]],bass%12
def lead(prog,centres,reach=8):
    """Smooth part writing: each voice moves as little as the harmony allows."""
    rows=[];last=list(centres)
    for name in prog:
        root,pcs,_=chord(name);best=None
        options=[]
        for v,c in enumerate(centres):
            pool=[k for k in range(int(c-reach),int(c+reach)+1) if k%12 in pcs]
            options.append(sorted(pool,key=lambda k:abs(k-last[v])+.18*abs(k-c))[:5])
        for pick in product(*options):
            cost=sum(abs(a-b)+.05*(a-b)**2+.22*abs(a-c) for a,b,c in zip(pick,last,centres))
            cost+=7*len(set(pcs)-{k%12 for k in pick})
            for a,b in zip(pick[1:],pick):
                if a<=b:cost+=9 if a<b else 4
            for i in range(len(pick)):
                for j in range(i):
                    if (pick[i]-pick[j])%12 in(0,7) and rows and (last[i]-last[j])%12==(pick[i]-pick[j])%12 and pick[i]!=last[i]:cost+=1.6
            if best is None or cost<best[0]:best=(cost,pick)
        last=list(best[1]);rows.append(best[1])
    return rows

class Cue:
    def __init__(s,name,beat,beats,bars,key=0,seed=1,loop=True,seven=False,rubato=0.,tail=0.):
        s.name=name;s.beat=beat;s.beats=beats;s.bars=bars;s.key=key;s.seven=seven;s.rubato=rubato
        s.bar=beat*beats;s.length=s.bar*bars+tail;s.loop=loop
        s.low=Track(s.length,loop,seed*2);s.full=Track(s.length,loop,seed*2+1)
        s.r=np.random.default_rng(seed*7)
    def at(s,bar,beat=0):
        b=bar+beat/s.beats;i=np.floor(b);u=b-i
        # The bar lines stay on the grid. Time leans inside the bar.
        return float((i+u+s.rubato*np.sin(np.pi*u)*(.5+.5*np.sin(i*1.3)))*s.bar)
    def three(s,bar,beat):
        """Three broad beats laid over the limping seven."""
        return float(np.interp(beat,[0,1,2,3],[0,2,4,7] if bar%2 else [0,3,5,7]))
    def tune(s,T,seat,text,bar,vel=.8,up=0,art='leg',syll=None,only=None,broad=False,off=0,swell=None,**kw):
        notes=[];i=0
        for b,cell in enumerate(text.split('|')):
            pos=0
            for item in cell.split():
                name,_,length=item.partition('/');length=float(length)
                if name!='.' and (only is None or b in only):
                    f=(lambda x,B=bar+b:s.three(B,x)) if broad else (lambda x:x)
                    a=s.at(bar+b,f(pos)+off);z=s.at(bar+b,f(pos+length)+off)
                    weight=1.06 if pos==0 else .94 if length<1 else 1.
                    n=(a,midi(name)+up+s.key,(z-a)*(.985 if art=='leg' else .93),weight)
                    if syll:n+=(syll[i%len(syll)],)
                    notes.append(n)
                i+=1;pos+=length
        T.play(seat,notes,vel,art,swell=swell,**kw)
    def pad(s,T,seat,prog,bar,centres,vel=.55,each=1,art='leg',syll=None,shape=None,n=None,gap=0.,up=0,**kw):
        """Held harmony. The seat divides among the voices."""
        prog=prog.split() if isinstance(prog,str) else prog
        per=n or max(2,round(seats[seat].n*1.35/len(centres)))
        a0=s.at(bar);z=s.at(bar+len(prog)*each)
        if shape is None:shape=[(a0+(z-a0)*u,v) for u,v in((0,.8),(.4,1.06),(.75,1.),(1,.82))]
        else:shape=[(s.at(bar+u),v) for u,v in shape]
        for v,row in enumerate(zip(*lead(prog,centres))):
            notes=[]
            for i,k in enumerate(row):
                a=s.at(bar+i*each);d=s.at(bar+(i+1)*each)-a
                tied=notes and notes[-1][1]==k+s.key+up and art=='leg' and i%2 and not syll
                if tied:
                    old=notes[-1];notes[-1]=(old[0],old[1],a+d-old[0]-gap,old[3]);continue
                note=(a,k+s.key+up,d-gap,1.)
                if syll:note+=(syll[(i+(v>1))%len(syll)],)
                notes.append(note)
            T.play(seat,notes,vel,art,per,shape,**kw)
    def bass(s,T,seat,prog,bar,vel=.6,octave=2,each=1,art='leg',n=None,shape=None,floor=28,**kw):
        prog=prog.split() if isinstance(prog,str) else prog
        notes=[]
        for i,name in enumerate(prog):
            k=chord(name)[2]+12*octave+s.key
            while k<floor:k+=12
            while k>=floor+13:k-=12
            a=s.at(bar+i*each);notes.append((a,k,s.at(bar+(i+1)*each)-a,1.))
        T.play(seat,notes,vel,art,n,[(s.at(bar+u),v) for u,v in shape] if shape else None,**kw)
    def ost(s,T,seat,prog,bar,pattern,base,vel=.6,art='spic',n=None,length=.9,shape=None,**kw):
        """pattern: one string a bar, cycled. 'degree:strength' or '.' for each step.
        Degree 0 is the bass, 1 up are chord tones going up from it."""
        prog=prog.split() if isinstance(prog,str) else prog
        notes=[]
        for i,name in enumerate(prog):
            root,pcs,low=chord(name)
            foot=base+s.key+(low-base)%12
            if foot-s.key-base>7:foot-=12
            ladder=[foot]+[k for k in range(foot+1,foot+62) if (k-s.key)%12 in pcs]
            cell=pattern[i%len(pattern)].split();step=s.beats/len(cell)
            for j,x in enumerate(cell):
                if x=='.':continue
                d,_,v=x.partition(':')
                run=1
                while j+run<len(cell) and cell[j+run]=='.' and run<3:run+=1
                a=s.at(bar+i,j*step)
                note=ladder[int(d)]
                while note>base+s.key+25:note-=12
                notes.append((a,note,(s.at(bar+i,(j+run)*step)-a)*length,float(v or 6)/9))
        T.play(seat,notes,vel,art,n,[(s.at(bar+u),v) for u,v in shape] if shape else None,**kw)
    def beat_(s,T,kind,bar,bars,pattern,level=1.,pan=0.,group='drums',shape=None):
        """pattern: digits for strength, a string a bar, cycled."""
        for i in range(bars):
            cell=pattern[i%len(pattern)].replace(' ','')
            for j,x in enumerate(cell):
                if x=='.':continue
                v=int(x)/9
                g=np.interp(i+j/len(cell),*zip(*shape)) if shape else 1
                a=s.at(bar+i,j*s.beats/len(cell))+s.r.normal(0,.005)
                v=min(1,v*(.6+.4*g));take=int(s.r.integers(0,5));step=int(round(v*5))
                wave=anvil(kind,step,take%4) if group=='metal' else drum(kind,step,take)
                T.hit(group,wave,a,level*g*s.r.uniform(.9,1.08),pan+s.r.uniform(-.12,.12))
    def strike(s,T,kind,key,bar,beat=0,vel=.7,level=1.,pan=0.):
        T.hit('pluck',pluck(kind,midi(key)+s.key,int(round(vel*5))),s.at(bar,beat)+s.r.normal(0,.007),level,pan)
    def harp(s,T,prog,bar,shape,vel=.5,base=45,level=.8,pan=-.5):
        prog=prog.split() if isinstance(prog,str) else prog
        for i,name in enumerate(prog):
            root,pcs,low=chord(name);foot=base+(low-base)%12
            ladder=[foot]+[k for k in range(foot+1,foot+62) if k%12 in pcs]
            for j,d in enumerate(shape):
                if d is None:continue
                s.strike(T,'harp',ladder[d],bar+i,j*s.beats/len(shape),vel*(1.1 if j==0 else .85),level,pan)
    def tamtam(s,T,bar,level=.6,beat=0,bright=1.):T.hit('metal',tam(int(s.r.integers(0,3)),bright),s.at(bar,beat),level,-.2)
    def swell(s,T,bar,seconds=2.,level=.5,beat=0):T.hit('metal',rise(int(seconds*1000)),s.at(bar,beat)-seconds,level,.25)
    def timp(s,T,key,bar,beat=0,vel=.8,level=1.):T.hit('drums',pluck('timp',midi(key)+s.key,int(round(vel*5))),s.at(bar,beat),level,.1)
    def roll(s,T,key,bar,bars,a=.2,z=.9,level=.7):
        t=s.at(bar);end=s.at(bar+bars)
        while t<end:
            v=np.interp(t,[s.at(bar),end],[a,z])
            T.hit('drums',pluck('timp',midi(key)+s.key,int(round(v*4))),t,level*v*.55,.1)
            t+=.082+s.r.normal(0,.006)
CHANT=['ka','ru','do','ga','tu','ro']
OPEN=['a','no','ra','mo','la','do']

# ================================================================== title
def title():
    c=Cue('title',.8333333,3,28,seed=11,rubato=.018);T=c.low
    drone='D5 D5 D5 D5'
    c.bass(T,'cb',drone,0,.42,1,shape=[(0,.7),(2,1),(4,.8)])
    c.pad(T,'vc','D5 Dadd9 D5 Dsus',0,(50,57),.36)
    c.pad(T,'basso','D5 D5 D5 D5',0,(38,45),.42,syll=['mu','o'],each=1)
    c.harp(T,'D5 Dadd9 D5 Dsus',0,[0,1,2,3,4,3],.45,38)
    c.tune(T,'fiddle','./1 A5/2|G5/1 E5/1 D5/1|E5/3|./3',0,.52)
    # First strain: a horn alone, then the strings close round it.
    c.tune(T,'solohorn',ROAD,4,.7)
    c.pad(T,'vla',road,4,(55,60,64),.4);c.pad(T,'vc',road,4,(48,55),.44)
    c.bass(T,'cb',road,4,.45)
    c.harp(T,road,4,[0,2,3,4,5,4],.4,38)
    c.pad(T,'alto',road,4,(57,62),.32,syll=['mu','o'])
    c.tune(T,'fiddle',"./2 E5/1|./3|./2 A5/1|C6/1.5 B5/.5 A5/1|./2 C6/1|./3|./2 D6/1|D6/1.5 B5/.5 E5/1",4,.42)
    # Second strain, everyone.
    p=road2
    c.tune(T,'vln1',ROAD2,12,.82,12-0);c.tune(T,'vln2',ROAD2,12,.72,0);c.tune(T,'horn',ROAD2,12,.72,-12)
    c.pad(T,'vla',p,12,(57,62,65),.56);c.pad(T,'vc',p,12,(48,53),.58);c.bass(T,'cb',p,12,.66)
    c.pad(T,'sop',p,12,(69,74),.55,syll=OPEN);c.pad(T,'alto',p,12,(62,65),.55,syll=OPEN)
    c.pad(T,'tenor',p,12,(55,60),.55,syll=OPEN);c.pad(T,'basso',p,12,(43,50),.6,syll=OPEN)
    c.pad(T,'bone',p,12,(46,53,57),.42)
    c.harp(T,p,12,[0,1,2,3,4,5],.55,38)
    for i in range(8):
        c.timp(T,['D2','G2','A2','F2','Bb2','C3','A2','D2'][i],12+i,0,.5+.05*i,.55)
        if i%2:c.timp(T,'A2',12+i,2,.4,.4)
    c.beat_(T,'gran',12,8,['7','.'],.7);c.swell(T,12,2.2,.4);c.tamtam(T,12,.34)
    # The ember, one voice, then the watch-fires go down.
    c.tune(T,'maiden',EMBER,20,.66,12,syll=['a','o','a','o','a'],swell=[(c.at(20),.8),(c.at(24),1.1),(c.at(28),.8)])
    c.pad(T,'vln2',ember,20,(62,65,69),.36);c.pad(T,'vla',ember,20,(53,57),.4);c.pad(T,'vc',ember,20,(45,50),.42)
    c.bass(T,'cb',ember,20,.42);c.harp(T,ember,20,[0,2,3,4,None,None],.38,38)
    c.tune(T,'solohorn','./3|./3|./1 D4/2|C#4/3|./3|./1 F4/1 G4/1|A4/3|D4/3',20,.45)
    c.pad(T,'tenor',ember,20,(50,57),.3,syll=['mu','o'])
    return c
def watch():
    c=Cue('watch',.9,4,12,seed=12);T=c.low
    low='D5 D5 Eb/D D5 D5 Bb/D Eb/D D5 D5 Eb/D Asus D5'
    c.pad(T,'basso',low,0,(38,45,50),.5,syll=['mu','o','mo','u'])
    c.bass(T,'cb',low,0,.52);c.pad(T,'vc',low,0,(38,45),.44,art='trem')
    c.pad(T,'vln1','Dm Dm Eb Dm Dm Bb Eb Dm Dm Eb Asus Dm',0,(74,81),.27,art='trem')
    c.pad(T,'tenor','Dm Dm Eb Dm Dm Bb Eb Dm Dm Eb Asus Dm',0,(53,57),.3,syll=['mu','u'],shape=[(0,.2),(3,1),(4,.3),(7,1.1),(8,.3),(11,1.1),(12,.4)])
    # Far drums keep the limping step under a slow four.
    for i in range(12):
        for j,v in ((0,.55),(1.5,.3),(2.5,.38)):T.hit('room',drum('great',2 if j else 3,(i+int(j))%6),c.at(i,j),v*.9,.25)
        if i%2:T.hit('room',drum('war',1,i%6),c.at(i,3.5),.35,.5)
        if i%4==2:T.hit('room',anvil(0,2,i%4),c.at(i,1),.4,.6);T.hit('room',anvil(1,1,i%4),c.at(i,2.5),.25,.6)
        c.strike(T,'piano','D1' if i not in(2,6,9) else 'Eb1',i,0,.45,.55,-.3)
        if i%3==1:c.strike(T,'harp','A4',i,2,.4,.4,-.5);c.strike(T,'harp','D5',i,2.5,.35,.35,-.5)
    c.tune(T,'solohorn','./4|D4/2.6 A3/1.4|./4|./4|./1 C4/1 E4/2|D4/4|./4|./4|D4/2 A3/1 C4/1|Eb4/3 D4/1|E4/4|./4',0,.5)
    c.tune(T,'bone','./4|./4|D3/2 Eb3/2|D3/4|./4|./4|G3/1 Eb3/1 D3/2|./4|./4|./4|./4|D3/1.5 D3/1 Eb3/1.5',0,.42,-12)
    c.tune(T,'fiddle','./4|./4|./4|./2 A5/2|Bb5/1 A5/3|./4|./4|./1 F5/1 E5/2|D5/4|./4|./4|./4',0,.38)
    c.swell(T,3,3,.18);c.swell(T,11,3.2,.22);c.tamtam(T,8,.18,bright=.6)
    return c

# ========================================================== wall, for Rohan
def wallward():
    c=Cue('shields',.5,3,48,seed=21);L,F=c.low,c.full
    A='Dm Dm C C Bb Bb Gm Asus';D='Dm Bb Ddim Eb Gm Eb Db Asus';E='Dm Am Gm A C/E Bb A Asus'
    prog=' '.join([A,road,road2,D,E,road])
    run=['0:9 0:4 2:5 0:8 2:4 1:5','0:9 2:4 0:7 1:4 0:7 3:5']
    climb=[(0,.86),(8,.9),(23,1.),(25,.8),(33,.8),(39,1.05),(48,1.04)]
    c.ost(L,'vc',prog,0,run,36,.74,shape=climb);c.ost(L,'cb',prog,0,['0:9 . . 0:7 . .','0:9 . 0:6 . 0:6 .'],28,.72,length=.8,shape=climb)
    c.ost(L,'vla',prog,0,['. 2:4 3:6 . 3:4 2:6','2:6 . 3:5 2:4 . 3:6'],50,.55,shape=climb)
    c.beat_(L,'war',0,48,['7..5..','7.4.4.','7..5.3','6.4.44'],.5,-.2,shape=climb)
    c.beat_(L,'tabor',0,48,['.3.33.','..3.3.','.3.3.3','3.3.33'],.35,.4,shape=climb)
    # Calm layer sings too: a fiddle over the wall, horns far down the line.
    c.tune(L,'fiddle',ROAD,8,.62,12);c.tune(L,'solohorn',ROAD2,16,.6,-12)
    c.tune(L,'fiddle','./2 E5/1|./1 G5/1 D5/1|C5/3|./1.5 F5/.5 E5/1|D5/3|./2 G5/1|A5/3|F5/1.5 E5/.5 D5/1',16,.5)
    c.pad(L,'tenor',A,0,(50,57),.4,syll=['mu','o']);c.pad(L,'vln2',road,8,(62,69),.36,art='trem')
    c.pad(L,'basso',D,24,(38,45),.52,syll=['o','u']);c.tune(L,'bone',GAIT.replace('/3','/1.5').replace('/2','/.75'),24,.42,-12,only=[0,1,4,5])
    c.pad(L,'vln1',E,32,(69,74),.42);c.pad(L,'alto',E,32,(60,65),.42,syll=OPEN);c.tune(L,'vln2',EMBER,32,.55)
    c.pad(L,'vla',road,40,(55,60,64),.48);c.tune(L,'solohorn',ROAD,40,.68)
    for i in (0,8,16,24,32,40):c.strike(L,'piano',{24:'Bb1'}.get(i,'D1'),i,0,.7,.6)
    # Full layer. Stabs, then the road in the horns, the choir behind it.
    c.pad(F,'bone',A,0,(43,50,55),.78,art='marc',gap=.75,shape=[(0,1.05),(8,1.)])
    c.pad(F,'horn',A,0,(53,57,62),.74,art='marc',gap=.75,shape=[(0,1.05),(8,1.)])
    c.tune(F,'horn','./1.5 A3/.5 D4/1|A3/3|./1.5 G3/.5 C4/1|E4/3|./1.5 F3/.5 Bb3/1|F4/2 D4/1|./1.5 D4/.5 G4/1|A4/3',0,.86)
    c.tune(F,'horn',ROAD,8,.98);c.tune(F,'bone',ROAD,8,.72,-12)
    c.pad(F,'sop',road,8,(67,72),.62,syll=OPEN);c.pad(F,'tenor',road,8,(55,60),.66,syll=OPEN);c.pad(F,'basso',road,8,(43,48),.7,syll=OPEN)
    c.ost(F,'vln1',road,8,['3:7 4:3 5:4 3:6 4:3 5:4','5:7 4:3 3:4 5:5 4:3 3:4'],62,.6)
    c.tune(F,'trumpet',ROAD2,16,.82,0);c.tune(F,'horn',ROAD2,16,.9,-12);c.tune(F,'vln1',ROAD2,16,.86,12);c.tune(F,'vln2',ROAD2,16,.8,0)
    c.pad(F,'bone',road2,16,(46,53,58),.72);c.pad(F,'sop',road2,16,(69,74),.72,syll=OPEN);c.pad(F,'alto',road2,16,(62,67),.7,syll=OPEN);c.pad(F,'basso',road2,16,(43,50),.78,syll=OPEN)
    # The other army leans on the gate: its own tune, squared to three.
    for seat,up,v in(('bone',0,.95),('tuba',-12,.9),('horn',0,.62)):c.tune(F,seat,GAIT.replace('/3','/1.3').replace('/2','/.85'),24,v,up,'marc')
    c.pad(F,'tenor',D,24,(50,57),.8,syll=CHANT);c.pad(F,'basso',D,24,(38,45),.86,syll=CHANT)
    c.pad(F,'vln1',D,24,(74,82),.62,art='trem',shape=[(0,.5),(7.9,1.2)]);c.beat_(F,1,24,8,['7..4..','7.4.5.'],.32,.5,'metal')
    for seat,up,v in(('vln1',12,.86),('vln2',12,.8),('vla',0,.72)):c.tune(F,seat,EMBER,32,v,up)
    c.pad(F,'sop',E,32,(67,74),.74,syll=OPEN,shape=[(0,.7),(8,1.2)]);c.pad(F,'alto',E,32,(60,64),.7,syll=OPEN,shape=[(0,.7),(8,1.2)])
    c.pad(F,'tenor',E,32,(53,57),.74,syll=OPEN,shape=[(0,.7),(8,1.2)]);c.pad(F,'basso',E,32,(41,45),.8,syll=OPEN,shape=[(0,.7),(8,1.2)])
    c.pad(F,'bone',E,32,(45,50,57),.72,shape=[(0,.6),(6,1.),(8,1.25)]);c.tune(F,'horn','./3|./1 E4/1 A4/1|G4/3|./1 C#4/1 E4/1|G4/3|D4/1 F4/1 Bb4/1|A4/3|A4/1.5 A4/.5 A4/1',32,.8,-0)
    # Home strain, tutti, trumpets answering a bar behind.
    for seat,up,v in(('horn',0,1.04),('bone',0,.92),('vln1',12,.95),('vln2',12,.9),('vla',0,.85)):c.tune(F,seat,ROAD,40,v,up)
    c.tune(F,'trumpet','./3|D5/1 A4/1 D5/1|./3|E5/1.5 D5/.5 C5/1|./3|G5/2 E5/1|./3|D5/1 D5/1 E5/1',40,.88)
    c.pad(F,'sop',road,40,(69,76),.84,syll=OPEN);c.pad(F,'alto',road,40,(62,67),.8,syll=OPEN);c.pad(F,'tenor',road,40,(55,62),.84,syll=OPEN);c.pad(F,'basso',road,40,(43,50),.92,syll=OPEN)
    c.bass(F,'tuba',prog,0,.7,1,art='marc',floor=29);c.bass(F,'cb',road2+' '+D+' '+E+' '+road,16,.7)
    c.beat_(F,'great',0,48,['9.....','9..6..','9.....','8.5.56'],.95,0);c.beat_(F,'war',0,48,['9.4744','9.6.65','9.4744','9.6666'],.62,.3)
    c.beat_(F,'shield',8,16,['..7..7','..7.47'],.42,-.5);c.beat_(F,'shield',40,8,['..7..7','..7.77'],.5,-.5)
    c.beat_(F,'rope',16,8,['44.54.54.5.4'],.3,.5);c.beat_(F,'rope',36,12,['4.45.44.45.4'],.34,.5)
    for i in range(0,48,8):c.swell(F,i,1.4,.4);c.tamtam(F,i,.42 if i%16 else .5)
    c.roll(F,'A2',38,2,.3,1.)
    return c

# ====================================================== wall, for Isengard
step7=['8..5.5.','8.5.5..']
def iron(c,T,bar,bars,level=1.,shape=None,hard=True):
    """Anvils and great drums on the limping step."""
    c.beat_(T,'great',bar,bars,['9..6.5.','9.6.6..'],1.*level,0,shape=shape)
    c.beat_(T,'war',bar,bars,['9..7.74','9.7.7.6','9..7.74','9.7.756'],.66*level,.3,shape=shape)
    c.beat_(T,0,bar,bars,['8......','6...7..'],.5*level,-.55,'metal',shape=shape)
    if hard:
        c.beat_(T,1,bar,bars,['...7.6.','..6.6..'],.4*level,.55,'metal',shape=shape)
        c.beat_(T,2,bar,bars,['.......','......5'],.26*level,.2,'metal',shape=shape)
RIFF=['0:9 0:4 0:4 1:8 . 0:7 .','0:9 . 0:8 . 2:8 1:5 0:4']
def irontide():
    c=Cue('iron',.2857143,7,32,seed=22,seven=True);L,F=c.low,c.full
    A='D5 D5 Eb/D D5 D5 F5 Eb D5';C='Fm Db Fdim Bbm Db Gb E F5';D='D5 D5 D5 Eb/D Eb E F# A'
    prog=' '.join([A,gait,C,D]);C3=lambda T,seat,bar,v,up=0,**k:c.tune(T,seat,GAIT,bar,v,up+3,**k)
    c.ost(L,'vc',prog,0,RIFF,36,.84);c.ost(L,'cb',prog,0,['0:9 . . 0:7 . 0:7 .','0:9 . 0:7 . 0:7 . .'],27,.84)
    c.ost(L,'vla',prog,0,['. 0:4 0:4 . 0:4 . 1:5','. 0:4 . 1:4 . 0:4 0:4'],48,.5)
    c.pad(L,'basso',prog,0,(38,45),.6,syll=['mo','o','mu','o']);iron(c,L,0,32,.52,hard=False)
    c.beat_(L,'tabor',0,32,['.33.3.3','.3.3.33'],.3,.5)
    c.tune(L,'bone',GAIT,8,.55,-12);C3(L,'tuba',16,.6,-12);c.tune(L,'horn','./3 A3/4|Bb3/7|./3 Ab3/4|G3/7|./3 Bb3/4|./3 Eb4/4|Db4/7|./7',8,.45)
    c.pad(L,'vln2',A,0,(62,69),.34,art='trem',shape=[(0,.5),(4,1.),(8,.6)]);c.pad(L,'vln2',C,16,(65,72),.4,art='trem',shape=[(0,.5),(7,1.2),(8,.6)])
    for i in range(0,32,4):c.strike(L,'piano',{16:'F1',20:'Bb1'}.get(i,'D1'),i,0,.9,.8);c.strike(L,'piano',chord(prog.split()[i+2])[2]+24,i+2,0,.7,.6)
    c.tune(L,'solohorn','./7|./7|D3/3 Eb3/4|D3/7',24,.6)
    # Full
    iron(c,F,0,32,.92);c.beat_(F,'rope',0,32,['..55.55','.5.5.55'],.3,.4)
    c.pad(F,'bone',A,0,(38,45,50),.95,art='marc',gap=1.0);c.pad(F,'horn',A,0,(50,57),.8,art='marc',gap=1.)
    c.tune(F,'tuba','D2/3 D2/2 D2/2|Eb2/2 D2/5|D2/3 D2/2 Eb2/2|D2/7|D2/3 D2/2 D2/2|F2/2 Eb2/5|Eb2/3 Eb2/2 F2/2|D2/7',0,.95,0,'marc')
    chant=[x+'|'+y for x,y in [('D3/3 D3/2 D3/2','Eb3/2 D3/5')]*4]
    for seat,up,v in(('basso',0,.95),('tenor',12,.8)):c.tune(F,seat,'|'.join(chant),0,v,up,'marc',CHANT)
    for seat,up,v in(('bone',0,1.08),('tuba',-12,1.02),('horn',12,.82)):c.tune(F,seat,GAIT,8,v,up,'marc')
    c.pad(F,'basso',gait,8,(38,45),.9,syll=CHANT);c.pad(F,'tenor',gait,8,(50,57),.86,syll=CHANT)
    c.ost(F,'vln1',gait,8,['4:6 5:4 4:4 6:6 5:4 4:6 3:4','4:6 3:4 4:6 5:4 6:6 5:4 4:4'],62,.66);c.ost(F,'vln2',gait,8,['3:6 . 4:5 3:6 . 4:6 .','3:6 . 4:6 . 3:6 . 4:4'],57,.62)
    for seat,up,v in(('bone',0,1.08),('tuba',-12,1.04),('horn',12,.98),('trumpet',12,.72)):C3(F,seat,16,v,up,art='marc')
    c.pad(F,'basso',C,16,(41,48),1.,syll=CHANT);c.pad(F,'tenor',C,16,(53,60),.95,syll=CHANT);c.pad(F,'alto',C,16,(60,65),.8,syll=['ha','a']);c.pad(F,'sop',C,16,(68,75),.72,syll=['ha','a'],shape=[(0,.5),(8,1.15)])
    c.ost(F,'vln1',C,16,['5:6 6:4 5:4 7:6 6:4 5:6 4:4','5:6 4:4 5:6 6:4 7:6 6:4 5:4'],62,.68);c.ost(F,'vla',C,16,RIFF,48,.7)
    # Chant alone on the iron, then the ladders go up by half steps.
    for seat,up in(('basso',0),('tenor',12),('alto',12)):c.tune(F,seat,'D3/3 D3/2 D3/2|F3/2 Eb3/2 D3/3|D3/3 D3/2 D3/2|Ab3/2 G3/2 Eb3/3',24,1.,up,'marc',CHANT)
    c.pad(F,'bone','Eb E F# A',28,(43,50,55),.95,shape=[(0,.8),(4,1.3)]);c.pad(F,'horn','Eb E F# A',28,(55,60,64),.9,shape=[(0,.8),(4,1.25)]);c.pad(F,'trumpet','Eb E F# A',28,(70,),.8,shape=[(0,.6),(4,1.2)])
    c.pad(F,'sop','Eb E F# A',28,(70,75),.85,syll=['a'],shape=[(0,.6),(4,1.3)]);c.pad(F,'vln1','Eb E F# A',28,(79,86),.72,art='trem',shape=[(0,.5),(4,1.3)])
    c.bass(F,'cb',prog,0,.8,1);c.bass(F,'tuba','Eb E F# A',28,1.)
    for i in (0,8,16,24):c.tamtam(F,i,.6);c.swell(F,i,1.7,.45)
    c.roll(F,'A2',30,2,.3,1.);return c

# ================================================================= lantern
def lantern():
    c=Cue('lantern',.1333333,12,30,seed=23);L,F=c.low,c.full
    prog='Dm Dm Dm Dm C/E C/E F F G G Am Am Bb Bb C C Dm/A Dm/A Bb Bb Gm Gm Asus A Bb Bb C C A A'
    up=[(0,.7),(10,.86),(16,.95),(17,.82),(24,.95),(30,1.15)]
    c.ost(L,'vla',prog,0,['2:8 3:4 4:4 3:7 2:4 3:4 2:8 3:4 4:4 5:7 4:4 3:4'],50,.72,shape=up)
    c.ost(L,'vc',prog,0,['0:9 . 0:4 0:7 . 0:4 0:9 . 0:4 2:7 . 1:4'],36,.76,shape=up)
    c.ost(L,'vln2',prog,0,['. . 5:4 . 4:4 . . . 5:4 . 6:5 .'],57,.55,shape=up)
    c.ost(L,'cb',prog,0,['0:9 . . . . . 0:7 . . . . .'],28,.72,length=.6,shape=up)
    # A heart under it, and the flame itself: a small turning figure.
    c.beat_(L,'great',0,30,['8.4...6.3...'],.62,0,shape=up);c.beat_(L,'tabor',0,30,['4.34.34.34.3','4.34.344.333'],.34,.4,shape=up)
    for b in range(0,28,4):c.tune(L,'fiddle','A5/3 Bb5/1 A5/2 F5/6|E5/3 F5/3 D5/6' if b%8==0 else 'D6/3 C6/3 A5/6|Bb5/4 A5/2 E5/6',b,.54)
    c.tune(L,'flute','./12|./12|A5/2 C6/1 D6/3 E6/6|D6/12',6,.4);c.tune(L,'flute','./12|./12|F5/2 G5/1 A5/3 C6/6|A5/12',14,.42)
    c.pad(L,'tenor',prog,0,(50,57),.36,syll=['mu','u'],shape=up);c.pad(L,'vln1',prog,0,(74,81),.32,art='trem',shape=up)
    for i in range(0,30,2):c.strike(L,'piano',['D1','D1','E1','F1','G1','A1','Bb1','C2','A1','Bb1','G1','A1','Bb1','C2','A1'][i//2],i,0,.8,.6)
    # Full
    c.ost(F,'vln1',prog,0,['5:8 4:4 5:4 6:7 5:4 4:4 5:8 6:4 5:4 7:7 6:4 5:4'],62,.76,shape=up)
    c.ost(F,'vln2',prog,0,['3:8 4:4 3:4 4:7 3:4 4:4 5:8 4:4 3:4 4:7 3:4 2:4'],57,.7,shape=up)
    c.pad(F,'bone',prog,0,(43,50,55),.82,art='marc',gap=.8,shape=up)
    c.tune(F,'horn','D4/8 A3/4|C4/4 E4/8|G4/6 E4/2 D4/4|A3/12',4,.92);c.tune(F,'horn','D4/8 Bb3/4|D4/4 F4/8|G4/6 A4/2 E4/4|G4/12',12,.98)
    c.tune(F,'trumpet','D5/8 A4/4|D5/4 F5/8|G5/6 F5/2 D5/4|E5/12',20,.86);c.tune(F,'horn','D4/8 A3/4|D4/4 F4/8|G4/6 F4/2 D4/4|E4/12',20,1.)
    c.tune(F,'horn','F4/8 Bb4/4|D5/12|E5/6 D5/2 C5/4|G4/12|A4/8 C#5/4|E5/12',24,.98,-0)
    c.tune(F,'bone','F3/8 Bb3/4|D4/12|E4/6 D4/2 C4/4|G3/12|A3/8 C#4/4|E4/12',24,.95)
    stab=[('ha','a')]
    for seat,ce,v in(('sop',(69,74),.72),('alto',(62,65),.7),('tenor',(55,60),.76),('basso',(43,48),.82)):
        c.pad(F,seat,prog,0,ce,v,art='marc',gap=1.05,syll=['ha','ka'],shape=up)
        c.pad(F,seat,'Bb Bb C C A A',24,ce,v*1.05,syll=OPEN,shape=[(0,.7),(6,1.25)])
    c.bass(F,'tuba',prog,0,.86,1,art='marc');c.beat_(F,'great',0,30,['9.....8.....','9.....8..6.6'],.9)
    c.beat_(F,'war',0,30,['9.56.59.56.5','9.56.5965656'],.62,.3);c.beat_(F,'rope',0,30,['...6.6...6.6'],.36,-.4);c.beat_(F,'shield',16,14,['...7.....7..'],.4,-.5)
    for i in (0,8,16,24):c.swell(F,i,1.5,.42);c.tamtam(F,i,.42)
    c.roll(F,'A2',28,2,.4,1.,.8);c.swell(F,30,2.4,.55);return c

# ==================================================================== ruin
def ruin():
    """After the blast. One voice over the rubble, then the armies. Its last
    echo is still sounding when the next cue comes in at 20 s."""
    c=Cue('ruin',20/21,3,7,key=-2,seed=24,loop=False,rubato=.02,tail=2.6);T=c.low
    c.tune(T,'maiden','./.6 A4/.9 F5/1.5|E5/1.2 C5/.8 D5/1|Bb4/2 C5/1|A4/2.4 A4/.6|G5/2 F5/1|E5/1.5 D5/.5 C#5/1|C#5/1.6 ./1.4',0,.82,0,syll=['a','a','o','a','o','a','o','a'],swell=[(0,.72),(9,.95),(15,1.1),(18,.7),(20,.2)])
    c.pad(T,'basso','D5 D5 Gm Asus C/E A A',0,(38,45),.42,syll=['mu','u','mo','o'],shape=[(0,.1),(1,.8),(4,.9),(7,1.6)])
    c.bass(T,'cb','D5 D5 G5 Asus C/E A A',0,.5,shape=[(0,.1),(1,.8),(4,1),(7,1.6)])
    c.pad(T,'vln1','D5 Am Gm Asus C A A',0,(81,86),.26,art='trem',shape=[(0,.1),(1.5,1),(4,.8),(7,2.2)])
    c.pad(T,'alto','Dm Am Gm A C/E A A',2,(62,65),.34,syll=['mu','o','a'],shape=[(0,.1),(2,.9),(5,1.8)],n=6) if False else None
    c.pad(T,'alto','Gm Asus C/E A A',2,(62,65),.36,syll=['mu','o','a'],shape=[(0,.1),(2,.9),(5,2.)]);c.pad(T,'tenor','Gm Asus C/E A A',2,(53,57),.38,syll=['mu','o','a'],shape=[(0,.1),(2,.9),(5,2.)])
    T.hit('metal',tam(1,.6),.0,.3,-.2)
    for i,b in((1,0),(3,0),(4,1.5)):c.strike(T,'harp','D3',i,b,.4,.5,-.5);c.strike(T,'harp','A3',i,b+.5,.35,.4,-.5)
    for t,v in((2.857,.3),(5.714,.34),(8.571,.42),(11.43,.55),(12.86,.5),(14.28,.7),(15.7,.7),(17.14,.9),(18.09,.8),(19.05,1.),(19.52,1.)):T.hit('drums',drum('great',int(round(v*5)),int(t)%6),t,v*.9,0)
    c.pad(T,'bone','A A',5,(45,52,57),.75,shape=[(0,.1),(1,.6),(2,1.4)]);c.pad(T,'horn','A A',5,(57,61,64),.7,shape=[(0,.1),(1,.6),(2,1.4)])
    c.roll(T,'A2',5.2,1.8,.1,1.,.9);c.swell(T,7,3.,.6);return c

# ===================================================================== gap
def gap():
    """Both tunes in one narrow place. Rohan has to sing in Isengard's step."""
    c=Cue('gap',1.9/7,7,36,key=-2,seed=25,seven=True);L,F=c.low,c.full
    A='D5 Bb Ddim Gm D5 Bb Eb A5';D=ember;E='Bb C C#dim A'
    prog=' '.join([A,road,gait,D,E])
    c.ost(L,'vc',prog,0,RIFF,36,.86);c.ost(L,'cb',prog,0,['0:9 . . 0:7 . 0:7 .','0:9 . 0:7 . 0:7 . .'],26,.86)
    c.ost(L,'vla',prog,0,['2:7 3:4 2:4 3:6 2:4 4:6 3:4','2:7 3:4 4:6 3:4 2:6 3:4 2:4'],48,.6)
    iron(c,L,0,36,.55,hard=False);c.beat_(L,'rope',0,36,['.33.3.3','.3.3.33'],.28,.45)
    c.pad(L,'basso',prog,0,(38,45),.56,syll=['mo','o']);c.tune(L,'solohorn',ROAD,8,.68,broad=True);c.tune(L,'bone',GAIT,16,.6,-12,'marc')
    c.tune(L,'fiddle',EMBER,24,.66,12,broad=True);c.pad(L,'vln2',D,24,(62,67),.42,art='trem');c.pad(L,'vln1',A,0,(74,79),.36,art='trem')
    c.tune(L,'fiddle','./3 A5/4|G5/2 E5/5|./3 D5/4|E5/7|./3 C6/4|B5/2 A5/2 G5/3|./3 D6/4|D6/7',8,.44)
    for i in range(0,36,2):c.strike(L,'piano',chord(prog.split()[i])[2]+24,i,0,.85,.7)
    iron(c,F,0,36,.95);c.beat_(F,'rope',0,36,['..66.66','.6.6.66'],.32,-.4)
    for seat,up,v in(('bone',0,1.06),('tuba',-12,1.02),('horn',0,.86)):c.tune(F,seat,GAIT,0,v,up,'marc',only=[0,1,2,3]);c.tune(F,seat,'D3/3 D3/2 D3/2|Bb3/2 F3/2 D3/3|G3/3 Eb3/2 Bb2/2|A2/3 A3/4',4,v,up,'marc')
    c.pad(F,'basso',A,0,(38,45),.98,syll=CHANT);c.pad(F,'tenor',A,0,(50,57),.92,syll=CHANT);c.pad(F,'sop',A,0,(69,74),.72,syll=['ha','a'],shape=[(0,1.),(3,.7),(8,1.15)]);c.pad(F,'alto',A,0,(62,65),.72,syll=['ha','a'])
    c.ost(F,'vln1',A,0,['4:7 5:4 4:4 6:6 5:4 4:6 3:4','4:7 3:4 4:6 5:4 6:6 5:4 4:4'],62,.7)
    for seat,up,v in(('horn',0,1.05),('trumpet',0,.8),('vln1',12,.9),('vln2',0,.86)):c.tune(F,seat,ROAD,8,v,up,broad=True)
    c.pad(F,'bone',road,8,(43,50,55),.84,art='marc',gap=.9);c.pad(F,'tenor',road,8,(55,60),.84,syll=OPEN);c.pad(F,'sop',road,8,(67,72),.76,syll=OPEN);c.pad(F,'basso',road,8,(43,48),.86,syll=OPEN)
    # Counterpoint: the gait below, the head of the road shouted above.
    for seat,up,v in(('bone',0,1.06),('tuba',-12,1.04)):c.tune(F,seat,GAIT,16,v,up,'marc')
    c.tune(F,'horn','D4/2 A3/1|./1 F4/1 D4/1|D4/2 Ab3/1|G4/1.5 F4/.5 Eb4/1|D5/2 Bb4/1|./1 G4/1 Eb4/1|F4/1 Ab4/1 Db5/1|D5/3',16,1.,broad=True);c.tune(F,'trumpet','D5/2 A4/1|./3|D5/2 Ab4/1|./3|D5/2 Bb4/1|./3|F5/2 Db5/1|D5/3',16,.8,broad=True)
    c.pad(F,'basso',gait,16,(38,45),1.,syll=CHANT);c.pad(F,'tenor',gait,16,(50,57),.95,syll=CHANT);c.ost(F,'vln1',gait,16,['5:7 6:4 5:4 7:6 6:4 5:6 4:4','5:7 4:4 5:6 6:4 7:6 6:4 5:4'],62,.72);c.ost(F,'vln2',gait,16,RIFF,57,.66)
    for seat,up,v in(('vln1',12,.95),('vln2',12,.9),('vla',0,.8),('sop',12,.72)):c.tune(F,seat,EMBER,24,v,up,broad=True,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.pad(F,'alto',D,24,(60,65),.78,syll=OPEN);c.pad(F,'tenor',D,24,(53,57),.82,syll=OPEN);c.pad(F,'basso',D,24,(41,45),.88,syll=OPEN)
    c.pad(F,'horn',D,24,(53,57,60),.76);c.pad(F,'bone',D,24,(41,45,50),.8)
    for seat,ce,v in(('bone',(46,50,55),1.),('horn',(58,62,65),.95),('trumpet',(70,),.8)):c.pad(F,seat,E,32,ce,v,shape=[(0,.7),(4,1.3)])
    for seat,ce in(('sop',(70,74)),('alto',(62,65)),('tenor',(53,58)),('basso',(41,46))):c.pad(F,seat,E,32,ce,.9,syll=['a'],shape=[(0,.7),(4,1.3)])
    c.pad(F,'vln1',E,32,(79,85),.76,art='trem',shape=[(0,.6),(4,1.3)]);c.bass(F,'tuba',D+' '+E,24,.88,1);c.bass(F,'cb',road,8,.72)
    for i in (0,8,16,24,32):c.tamtam(F,i,.6);c.swell(F,i,1.5,.45)
    c.roll(F,'A2',34,2,.4,1.);return c

# ================================================================= retreat
def retreat():
    c=Cue('hornburg',.625,3,36,key=5,seed=26,rubato=.01);L,F=c.low,c.full
    A='Dm Dm Bb Asus';E='Bb C Dm F Gm Bb A A'
    prog=' '.join([A,ember,ember,road2,E])
    c.harp(L,prog,0,[0,2,3,4,3,2],.5,33);c.bass(L,'cb',prog,0,.6,1,floor=26)
    c.pad(L,'vla',prog,0,(50,55),.46);c.pad(L,'vln2',A,0,(57,62),.36)
    # A tired march. The skins never stop walking.
    c.beat_(L,'war',0,36,['6...3.','5.3.4.'],.5,-.1);c.beat_(L,'tabor',0,36,['..3.33','.3.3.3'],.28,.4);c.beat_(L,'gran',0,36,['7.....','......'],.5)
    c.ost(L,'vc',A+' '+ember,0,['0:7 . 2:5 . 3:5 .'],33,.5,'leg',length=1.) if False else None
    c.tune(L,'vc',EMBER,4,.72,-0);c.tune(L,'fiddle',EMBER,12,.66,12);c.pad(L,'vc',ember,12,(41,48),.5)
    c.tune(L,'solohorn','./3|A3/1 C4/1 D4/1|./1 D4/1 G4/1|E4/3|./2 C4/1|D4/2 F4/1|E4/1 C#4/2|D4/3',12,.56,-0)
    c.tune(L,'solohorn',ROAD2,20,.68,-12);c.pad(L,'vc',road2+' '+E,20,(41,48),.52);c.pad(L,'vln2',road2+' '+E,20,(57,62),.42)
    c.pad(L,'alto',ember,12,(57,62),.36,syll=['mu','o']);c.tune(L,'vln1','./3|./3|D5/2 A4/1|C5/3|Bb4/1 D5/2|F5/1.5 E5/.5 D5/1|E5/2 C#5/1|A4/3',28,.6)
    # Full
    for seat,up,v in(('vln1',12,.9),('vln2',0,.85),('vla',0,.8)):c.tune(F,seat,EMBER,4,v*.92,up)
    c.pad(F,'horn',A+' '+ember,0,(48,53,57),.66);c.pad(F,'tenor',ember,4,(48,53),.66,syll=OPEN);c.pad(F,'basso',A+' '+ember,0,(36,41),.7,syll=OPEN)
    for seat,up,v in(('vln1',12,1.),('vln2',12,.95),('sop',0,.8)):c.tune(F,seat,EMBER,12,v,up,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.tune(F,'horn','D4/2 A3/1|C4/3|Bb3/1 D4/2|C#4/1 E4/2|G4/2 E4/1|D4/1 F4/2|E4/1.5 F4/.5 E4/1|D4/3',12,.92)
    c.pad(F,'alto',ember,12,(57,62),.72,syll=OPEN);c.pad(F,'tenor',ember,12,(48,53),.74,syll=OPEN);c.pad(F,'basso',ember,12,(36,41),.8,syll=OPEN);c.pad(F,'bone',ember,12,(41,45,50),.68)
    for seat,up,v in(('horn',-12,1.04),('trumpet',-12,.72),('vln1',0,.95),('vln2',0,.85),('vla',-12,.8)):c.tune(F,seat,ROAD2,20,v,up)
    c.tune(F,'sop','A4/1 F5/2|E5/1 D5/1 B4/1|C5/2 A4/1|A4/2 C5/1|Bb4/1 D5/2|E5/2 C5/1|C5/1 A4/1 G4/1|A4/3',20,.86,-0,syll=OPEN)
    c.pad(F,'alto',road2,20,(57,62),.76,syll=OPEN);c.pad(F,'tenor',road2,20,(48,53),.82,syll=OPEN);c.pad(F,'basso',road2,20,(36,43),.9,syll=OPEN);c.pad(F,'bone',road2,20,(41,45,50),.8)
    up=[(0,.8),(4,1.),(7.5,1.25),(8,.8)]
    c.tune(F,'vln1','D5/3|E5/2 G5/1|F5/1 A5/2|C6/3|Bb5/1.5 A5/.5 G5/1|F5/1 G5/1 D5/1|E5/3|C#5/2 A4/1',28,1.);c.tune(F,'vln2','D5/3|E5/2 G5/1|F5/1 A5/2|C6/3|Bb5/1.5 A5/.5 G5/1|F5/1 G5/1 D5/1|E5/3|C#5/2 A4/1',28,.9,-12)
    for seat,ce,v in(('sop',(65,69),.86),('alto',(57,62),.82),('tenor',(48,53),.86),('basso',(36,43),.92)):c.pad(F,seat,E,28,ce,v,syll=OPEN,shape=up)
    c.pad(F,'bone',E,28,(41,45,50),.85,shape=up);c.tune(F,'horn','F4/3|G4/2 E4/1|A4/3|A4/1 C5/2|D5/3|Bb4/1 G4/1 F4/1|A4/3|A4/1 G4/1 E4/1',28,.95,-0)
    c.bass(F,'tuba',ember+' '+road2+' '+E,12,.78,1);c.beat_(F,'great',0,36,['8.....','7..5..'],.82);c.beat_(F,'war',4,32,['8..544','7.5.55'],.5,.3);c.beat_(F,'shield',20,16,['..6..6','..6.46'],.36,-.5)
    c.pad(F,'vc',prog,0,(38,45),.7);c.roll(F,'A2',10,2,.2,.8,.7);c.roll(F,'A2',34,2,.3,1.,.8)
    for i in (4,12,20,28):c.swell(F,i,2.,.4);c.tamtam(F,i,.36+.04*(i//8))
    return c

# ==================================================================== hunt
def hunt():
    c=Cue('hunt',.25,7,32,key=3,seed=27,seven=True);L,F=c.low,c.full
    A='D5 Ddim Gm Dm D5 Ddim Gm Dm';C='Dm Gm Bb Ddim Eb Gm Ddim A';prog=' '.join([A,gait,C,gait])
    snap=['0:9 0:5 1:7 0:8 0:4 2:8 1:5','0:9 0:5 2:8 0:5 1:8 0:5 0:5']
    c.ost(L,'vc',prog,0,snap,36,.84);c.ost(L,'cb',prog,0,['0:9 . . 0:7 . 0:7 .','0:9 . 0:7 . 0:7 . .'],26,.84);c.ost(L,'vla',prog,0,['3:6 . 3:4 . 4:6 . 3:4','3:6 . 4:6 . 3:6 3:4 .'],50,.56)
    c.beat_(L,'war',0,32,['8.47.6.','8.6.7.4'],.55,.2);c.beat_(L,'great',0,32,['8......','7...5..'],.6);c.beat_(L,'tabor',0,32,['3434343','4343434'],.3,.45);c.beat_(L,0,0,32,['.......','5......'],.36,-.5,'metal')
    c.pad(L,'basso',prog,0,(36,43),.55,syll=['mo','u']);c.tune(L,'bone',GAIT,8,.62,-12,'marc');c.tune(L,'solohorn',GAIT,24,.68,0,'marc')
    c.pad(L,'vln2',A,0,(62,67),.36,art='trem',shape=[(0,.4),(4,1.),(8,.5)]);c.tune(L,'fiddle','D5/2 A4/1|Bb4/1 D5/2|F5/1.5 D5/.5 Bb4/1|Ab4/3|G4/1 Eb5/2|D5/1.5 C5/.5 Bb4/1|Ab4/3|A4/3',16,.6,broad=True)
    for i in range(0,32,4):c.strike(L,'piano',chord(prog.split()[i])[2]+24,i,0,.9,.75)
    iron(c,F,0,32,.86);c.beat_(F,'rope',0,32,['6.66.66','6.6.666'],.36,-.4)
    bray='D3/1 Eb3/1 F3/1 D3/4|./2 D3/2 Ab3/3|G3/1 F3/1 Eb3/1 D3/4|F3/2 Eb3/2 D3/3'
    for b in(0,4):
        for seat,up,v in(('horn',0,.95),('bone',0,1.02),('tuba',-12,.96)):c.tune(F,seat,bray,b,v,up,'marc')
        for seat,up in(('basso',0),('tenor',12)):c.tune(F,seat,'D3/3 ./4|D3/2 D3/2 ./3|D3/3 ./4|F3/2 Eb3/2 D3/3',b,1.,up,'marc',CHANT)
    for seat,up,v in(('bone',0,1.08),('tuba',-12,1.02),('horn',12,.85)):c.tune(F,seat,GAIT,8,v,up,'marc');c.tune(F,seat,GAIT,24,v,up,'marc')
    c.ost(F,'vln1',gait,8,['4:7 5:4 6:4 7:6 6:4 5:6 4:4','7:7 6:4 5:6 4:4 5:6 6:4 5:4'],60,.72);c.ost(F,'vln2',prog,0,snap,55,.62)
    c.pad(F,'basso',gait+' '+C+' '+gait,8,(36,43),.95,syll=CHANT);c.pad(F,'tenor',gait+' '+C+' '+gait,8,(48,55),.9,syll=CHANT)
    # The quarry: Rohan's tune in the high strings, driven sharp and minor.
    for seat,up,v in(('vln1',0,.9),('sop',0,.7)):c.tune(F,seat,'D5/2 A4/1|Bb4/1 D5/2|F5/1.5 D5/.5 Bb4/1|Ab4/3|G4/1 Eb5/2|D5/1.5 C5/.5 Bb4/1|Ab4/3|A4/3',16,v,up,broad=True,**(dict(syll=OPEN) if seat=='sop' else {}))
    chase='D3/1 Eb3/1 F3/1 D3/4|./2 D3/2 G3/3|Bb3/1 F3/1 Eb3/1 D3/4|F3/2 Eb3/2 D3/3|G3/1 Ab3/1 Bb3/1 G3/4|./2 D3/2 Bb3/3|Ab3/1 F3/1 D3/1 Ab3/4|A3/2 G3/2 A3/3'
    c.tune(F,'bone',chase,16,1.02,0,'marc');c.tune(F,'tuba',chase,16,1.,-12,'marc')
    c.tune(F,'trumpet',GAIT,24,.8,12,'marc',off=0);c.pad(F,'alto',gait,24,(58,63),.82,syll=['ha','a']);c.pad(F,'sop',gait,24,(67,73),.78,syll=['ha','a'],shape=[(0,.7),(8,1.2)]);c.ost(F,'vln1',gait,24,['5:7 6:4 7:4 8:6 7:4 6:6 5:4','8:7 7:4 6:6 5:4 6:6 7:4 6:4'],60,.74)
    for i in (0,8,16,24):c.tamtam(F,i,.55);c.swell(F,i,1.4,.45)
    return c

# ================================================================== sortie
def sortie():
    """The last door. Everything leans on A until the bolts are drawn."""
    c=Cue('door',.6,3,32,seed=28);L,F=c.low,c.full
    A='Dm C G/B Dm/A F C G A';B='Bb C Dm Am Bb C G A';D='Dm F C Dm F C Asus A'
    prog=' '.join([A,B,sun,D]);grow=[(0,.62),(8,.74),(16,.88),(24,.96),(32,1.2)]
    c.ost(L,'vc',prog,0,['0:7 . 0:4 0:5 . 0:4','0:7 . 0:4 2:5 . 1:4'],36,.7,shape=grow)
    c.bass(L,'cb',['A5','A5','A5','A5','A5','A5','A5','A5']+B.split()+sun.split()+['A5']*8,0,.6,1,shape=grow)
    c.beat_(L,'rope',0,32,['4..43.','4..433','4..43.','4.4333'],.4,.3,shape=grow);c.beat_(L,'war',0,32,['6.....','6..4..'],.55,0,shape=grow)
    c.pad(L,'vla',prog,0,(55,60),.5,shape=grow);c.pad(L,'vln2',B+' '+sun+' '+D,8,(62,67),.5,shape=[(0,.7),(24,1.15)])
    c.tune(L,'solohorn',ROAD,0,.66);c.tune(L,'fiddle','D5/3|E5/1.5 D5/.5 C5/1|F5/2 D5/1|E5/3|D5/1 F5/2|G5/1.5 E5/.5 C5/1|D5/1 B4/2|C#5/3',8,.62)
    c.tune(L,'horn',SUN,16,.66);c.pad(L,'tenor',prog,0,(50,57),.42,syll=['mu','o','no','o'],shape=grow);c.harp(L,prog,0,[0,None,3,4,None,3],.45,38)
    c.tune(L,'vln1','D5/3|F5/3|E5/2 G5/1|A5/3|A5/2 C6/1|E6/3|D6/3|C#6/3',24,.66,swell=[(c.at(24),.7),(c.at(32),1.2)])
    # Full: hooves. Long, short short.
    c.beat_(F,'war',0,32,['8.448.448.44'],.55,-.2,shape=grow);c.beat_(F,'rope',0,32,['7.447.447.44'],.4,.35,shape=grow);c.beat_(F,'great',0,32,['9.....','8..6..'],.92,shape=grow);c.beat_(F,'shield',8,24,['..6..6'],.36,-.5)
    c.tune(F,'horn',ROAD,0,.92);c.tune(F,'bone',ROAD,0,.7,-12);c.pad(F,'basso',prog,0,(41,48),.78,syll=OPEN,shape=grow);c.pad(F,'tenor',prog,0,(53,60),.74,syll=OPEN,shape=grow)
    c.ost(F,'vln1',prog,0,['5:7 . 4:4 3:4 5:7 . 4:4 3:4 5:7 . 6:4 5:4'],60,.66,shape=grow);c.ost(F,'vln2',prog,0,['3:7 . 2:4 3:4 4:7 . 3:4 2:4 3:7 . 4:4 3:4'],55,.66,shape=grow)
    c.tune(F,'trumpet','D5/2 Bb4/1|C5/1.5 D5/.5 E5/1|F5/2 D5/1|E5/3|D5/1 F5/2|G5/1.5 F5/.5 E5/1|D5/2 B4/1|C#5/1 D5/1 E5/1',8,.82);c.tune(F,'horn','D4/2 Bb3/1|C4/1.5 D4/.5 E4/1|F4/2 D4/1|E4/3|D4/1 F4/2|G4/1.5 F4/.5 E4/1|D4/2 B3/1|C#4/1 D4/1 E4/1',8,.96)
    c.pad(F,'bone',B,8,(46,50,55),.78);c.pad(F,'sop',B,8,(69,74),.7,syll=OPEN)
    for seat,up,v in(('horn',0,1.02),('trumpet',0,.8),('sop',12-12,.85),('bone',-12,.86)):c.tune(F,seat,SUN,16,v,up,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.pad(F,'alto',prog,0,(60,65),.7,syll=OPEN,shape=grow);r=[(0,.75),(8,1.3)]
    for seat,ce,v in(('horn',(58,62,65),.92),('bone',(46,50,55),.92),('trumpet',(70,),.78),('sop',(70,75),.86)):c.pad(F,seat,D,24,ce,v,shape=r,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.bass(F,'tuba',' '.join([A,B,sun,'A5 '*8]),0,.76,1,shape=grow);c.roll(F,'A2',28,4,.2,1.,.9)
    for i in (0,8,16,24):c.swell(F,i,1.7,.4);c.tamtam(F,i,.4)
    c.swell(F,32,3.2,.6);return c

# ==================================================================== dawn
def dawn():
    c=Cue('dawn',5/9,3,36,seed=29);L,F=c.low,c.full
    A='D C G D';prog=' '.join([A,sun,sun2,hope,sun])
    c.ost(L,'vc',prog,0,['0:8 . 0:4 0:4 2:6 . 0:4 0:4 3:7 . 2:4 0:4'],38,.66);c.bass(L,'cb',prog,0,.66,1);c.pad(L,'vla',prog,0,(57,62),.52);c.harp(L,prog,0,[0,2,3,4,5,4],.6,38,.9)
    c.beat_(L,'war',0,36,['7.448.44'+'7.44','7.44'*3],.42,-.2);c.beat_(L,'gran',0,36,['8.....','.'],.5);c.beat_(L,'tabor',0,36,['4.434.43'+'4.43'],.26,.4)
    c.tune(L,'solohorn',SUN,4,.74);c.tune(L,'fiddle',SUN2,12,.74);c.tune(L,'vln1',HOPE,20,.74,12);c.tune(L,'horn',SUN,28,.72);c.tune(L,'flute',SUN2,12,.5,12)
    c.pad(L,'vln2',prog,0,(62,66),.5);c.pad(L,'alto',prog,0,(62,66),.44,syll=['no','o','la','a'])
    # Full: the riders come over the ridge with the sun behind them.
    c.tune(F,'trumpet','D5/1.5 A4/.5 D5/1|E5/3|D5/1.5 B4/.5 G5/1|F#5/3',0,.92);c.tune(F,'horn','D4/1.5 A3/.5 D4/1|E4/3|D4/1.5 B3/.5 G4/1|F#4/3',0,1.);c.pad(F,'bone',prog,0,(50,54,57),.84)
    for seat,up,v in(('horn',0,1.06),('trumpet',0,.86),('vln1',12,.95),('vln2',12,.9)):c.tune(F,seat,SUN,4,v,up)
    for seat,ce,v in(('alto',(62,66),.84),('tenor',(54,59),.88),('basso',(43,50),.95)):c.pad(F,seat,prog,0,ce,v,syll=OPEN)
    c.pad(F,'sop',A,0,(71,76),.88,syll=OPEN);c.tune(F,'sop',SUN,4,.95,12,syll=OPEN)
    for seat,up,v in(('vln1',12,1.),('vln2',0,.95),('sop',0,.95),('horn',-12,1.),('trumpet',0,.84)):c.tune(F,seat,SUN2,12,v,up,**(dict(syll=OPEN) if seat=='sop' else {}))
    for seat,up,v in(('vln1',12,1.02),('vln2',12,.95),('sop',0,.9),('vla',0,.85)):c.tune(F,seat,HOPE,20,v,up,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.tune(F,'horn','F#4/2 D4/1|C#4/1 E4/2|D4/1 F#4/2|F#4/1 A4/2|G4/3|A4/1 F#4/2|E4/1 A4/2|A4/3',20,.96);c.tune(F,'trumpet','./3|./3|./3|./1 C#5/1 E5/1|G5/3|F#5/3|E5/1 E5/1 A5/1|A5/3',20,.78)
    for seat,up,v in(('horn',0,1.08),('bone',0,.96),('trumpet',0,.9),('vln1',12,1.02),('vln2',12,.95),('sop',12,.98)):c.tune(F,seat,SUN,28,v,up,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.bass(F,'tuba',prog,0,.86,1);c.beat_(F,'great',0,36,['9.....','9..6..','9.....','9.6.66'],.9);c.beat_(F,'war',0,36,['9.559.55'+'9.55'],.56,.3);c.beat_(F,'shield',4,32,['..6..6'],.34,-.5)
    for i in range(0,36,4):c.strike(F,'bell',['D4','D4','D4','D4','G4','D4','G3','D4','A3'][i//4],i,0,.9,1.5,.3)
    for i in (0,4,12,20,28):c.swell(F,i,1.6,.45);c.tamtam(F,i,.45)
    for i,k in enumerate(['D2','C3','G2','D2']*9):c.timp(F,k if i<4 else midi('C2')+(chord(prog.split()[i])[2]-0)%12,i,0,.9,.7)
    c.roll(F,'A2',34,2,.3,1.,.8);return c

# ==================================================================== last
def last():
    """Isengard's own ending. The fortress sings and is not heard."""
    c=Cue('last',.2857143,7,30,key=-1,seed=30,seven=True);L,F=c.low,c.full
    A='D5 D5 D5 Gm Eb A5';R='Dm Bb Gm Ddim Eb Gm Db A';prog=' '.join([A,gait,R,gait])
    c.ost(L,'vc',prog,0,RIFF,36,.9);c.ost(L,'cb',prog,0,['0:9 . . 0:8 . 0:8 .','0:9 . 0:8 . 0:8 . .'],26,.9);iron(c,L,0,30,.64,hard=False)
    c.pad(L,'basso',prog,0,(37,44),.68,syll=['mo','o','ru','o']);c.tune(L,'tuba',GAIT,6,.72,-12,'marc');c.tune(L,'bone',GAIT,22,.72,-12,'marc')
    flee='D5/2 A4/1|Bb4/1 D5/2|Bb4/1.5 A4/.5 G4/1|Ab4/3|G4/1 Eb5/2|D5/1.5 C5/.5 Bb4/1|Ab4/2 F4/1|A4/3'
    c.tune(L,'maiden',flee,14,.72,0,syll=['a','o'],broad=True);c.pad(L,'vln2',R,14,(62,67),.42,art='trem');c.pad(L,'vln1',A,0,(74,81),.4,art='trem',shape=[(0,.4),(6,1.2)])
    for i in range(0,30,2):c.strike(L,'piano',chord(prog.split()[i])[2]+24,i,0,.95,.85)
    iron(c,F,0,30,1.04);c.beat_(F,'rope',0,30,['..77.77','.7.7.77'],.34,-.4);c.beat_(F,'gran',0,30,['9......','.......'],.8)
    for seat,up,v in(('bone',0,1.08),('tuba',-12,1.05),('horn',0,.95)):c.tune(F,seat,'D3/3 D3/2 D3/2|Eb3/2 D3/5|D3/3 D3/2 D3/2|Ab3/2 G3/2 D3/3|Eb3/3 G3/2 Bb3/2|A3/7',0,v,up,'marc')
    for seat,up in(('basso',0),('tenor',12),('alto',12)):c.tune(F,seat,'D3/3 D3/2 D3/2|Eb3/2 D3/5|D3/3 D3/2 D3/2|Ab3/2 G3/2 D3/3|Eb3/3 G3/2 Bb3/2|A3/7',0,1.02,up,'marc',CHANT)
    for b in(6,22):
        for seat,up,v in(('bone',0,1.1),('tuba',-12,1.06),('horn',12,.95)):c.tune(F,seat,GAIT,b,v,up,'marc')
        c.pad(F,'basso',gait,b,(37,44),1.04,syll=CHANT);c.pad(F,'tenor',gait,b,(49,56),1.,syll=CHANT);c.ost(F,'vln1',gait,b,['5:7 6:4 5:4 7:6 6:4 5:6 4:4','5:7 4:4 5:6 6:4 7:6 6:4 5:4'],62,.74);c.ost(F,'vln2',gait,b,RIFF,55,.7)
    c.pad(F,'alto',gait,6,(61,65),.84,syll=['ha','a']);c.tune(F,'trumpet',GAIT,22,.9,12,'marc');c.tune(F,'sop',GAIT,22,.92,24,'marc',CHANT);c.tune(F,'alto',GAIT,22,.9,12,'marc',CHANT)
    for seat,up,v in(('vln1',12,.95),('vln2',0,.9),('sop',0,.86),('trumpet',0,.7)):c.tune(F,seat,flee,14,v,up,broad=True,**(dict(syll=OPEN) if seat=='sop' else {}))
    c.tune(F,'bone','D3/3 D3/2 Eb3/2|F3/2 D3/5|G3/3 G3/2 Bb3/2|Ab3/2 F3/2 D3/3|Eb3/3 G3/2 Bb3/2|D4/2 Bb3/2 G3/3|Db3/3 F3/2 Ab3/2|A3/2 G3/2 E3/3',14,1.05,0,'marc');c.pad(F,'basso',R,14,(37,44),1.,syll=CHANT);c.pad(F,'tenor',R,14,(49,56),.95,syll=CHANT)
    c.bass(F,'cb',prog,0,.9,1);c.bass(F,'tuba',R,14,1.,1,art='marc')
    for i in (0,6,14,22):c.tamtam(F,i,.72);c.swell(F,i,1.8,.5)
    c.roll(F,'A2',4,2,.3,1.);c.roll(F,'A2',28,2,.4,1.);return c

# ================================================================ one-shots
def short(name,beat,bars,seed,key=0,tail=2.5,beats=3):return Cue(name,beat,beats,bars,key,seed,False,tail=tail)
def choirs(c,T,prog,bar,v,each=1,shape=None,syll=OPEN):
    for seat,ce in(('sop',(69,74)),('alto',(62,65)),('tenor',(54,58)),('basso',(43,50))):c.pad(T,seat,prog,bar,ce,v,each,syll=syll,shape=shape)
def triumph():
    c=short('triumph',.62,6,41);T=c.low;p='D G D/F# G A D'
    for seat,up,v in(('horn',0,1.05),('trumpet',0,.9),('vln1',12,1.),('vln2',12,.95)):c.tune(T,seat,'D4/1.5 A3/.5 D4/1|B4/2 G4/1|A4/1.5 G4/.5 F#4/1|G4/1 A4/1 B4/1|C#5/1 A4/1 E5/1|D5/3',0,v,up)
    choirs(c,T,p,0,.95);c.pad(T,'bone',p,0,(50,54,57),.92);c.pad(T,'vla',p,0,(57,62),.8);c.pad(T,'vc',p,0,(43,50),.85);c.bass(T,'cb',p,0,.85);c.bass(T,'tuba',p,0,.9)
    for i,k in enumerate(['D2','G2','F#2','G2','A2','D2']):c.timp(T,k,i,0,.95,.9);T.hit('drums',drum('great',5,i),c.at(i),.95)
    for i in range(6):c.strike(T,'bell',['D4','G3','D4','G3','A3','D4'][i],i,0,.9,1.2,.3)
    c.beat_(T,'war',0,5,['9.559.55'+'9.55'],.5,.3);c.roll(T,'D2',5,1,.9,.5,.8);c.swell(T,5,1.6,.6);c.tamtam(T,0,.5);c.tamtam(T,5,.7);return c
def conquered():
    c=short('conquered',.2857143,5,42,key=0,tail=3.2,beats=7);T=c.low
    text='D3/3 D3/2 Eb3/2|F3/2 Eb3/2 D3/3|D3/3 F3/2 Ab3/2|G3/2 Eb3/2 Db3/3|D3/7'
    for seat,up,v in(('bone',0,1.1),('tuba',-12,1.08),('horn',12,1.)):c.tune(T,seat,text,0,v,up,'marc',only=[0,1,2,3]);c.tune(T,seat,text,0,v,up,only=[4])
    for seat,up in(('basso',0),('tenor',12),('alto',12),('sop',24)):c.tune(T,seat,text,0,1.02 if up<20 else .85,up,'marc',CHANT)
    p='D5 Bb Ddim Eb D5';c.ost(T,'vc',p,0,RIFF,36,.95);c.bass(T,'cb',p,0,.95);iron(c,T,0,4,1.05);c.roll(T,'D2',4,1,1.,.6,.9)
    for t,v in((0,1.),(3,.8),(5,1.)):T.hit('drums',drum('great',5,t),c.at(4,t),v)
    T.hit('metal',anvil(0,5,1),c.at(4),.8,-.4);c.tamtam(T,0,.6);c.tamtam(T,4,1.);c.swell(T,4,1.6,.7);return c
def fallen():
    c=short('fallen',.9,5,43,tail=2.6);T=c.low;p='Dm Bb Gm A D5'
    c.tune(T,'maiden','A4/1 F5/2|E5/1 C5/1 D5/1|Bb4/2 A4/1|G4/1 E4/1 C#4/1|D4/3',0,.8,0,syll=['a','o'])
    c.tune(T,'vc','F3/3|D3/3|G3/2 Bb3/1|A3/3|A3/3',0,.72);c.pad(T,'vln2',p,0,(62,65),.5);c.pad(T,'vla',p,0,(53,57),.52);c.bass(T,'cb',p,0,.6)
    c.pad(T,'basso',p,0,(41,48),.55,syll=['mu','o']);c.pad(T,'alto',p,0,(60,64),.45,syll=['mu','o']);c.harp(T,p,0,[0,2,3,4,None,None],.45,38)
    for i in range(5):T.hit('drums',drum('great',3,i),c.at(i),.55);T.hit('drums',drum('great',2,i+1),c.at(i,2.5),.35)
    c.strike(T,'bell','D3',0,0,.6,.5,.3);c.strike(T,'bell','D3',4,0,.6,.5,.3);c.tamtam(T,0,.3,bright=.6);return c
def champion():
    c=short('champion',.5,2,44,tail=2.2,beats=4);T=c.low
    for seat,up,v in(('horn',0,1.),('trumpet',12-12,.85),('bone',-12,.95)):c.tune(T,seat,'D4/1 A4/1 G4/.5 A4/1.5|D5/4',0,v,up)
    choirs(c,T,'D5 D5',0,.9,syll=['ra','a']);c.pad(T,'vln1','D5 D5',0,(74,81),.8,art='trem',shape=[(0,.5),(1,1.2),(2,.7)]);c.bass(T,'cb','D5 D5',0,.9);c.bass(T,'tuba','D5 D5',0,.9)
    for t,v in((0,1.),(1,.7),(2,.8),(2.5,.7),(3,.8),(4,1.),(5.5,.7),(6,.8)):T.hit('drums',drum('great',int(3+2*v),int(t)),t*.5,v)
    c.swell(T,1,1.6,.6);c.tamtam(T,1,.7);c.roll(T,'D2',1,1,.9,.3,.7);return c
def rank():
    c=short('rank',.3,3,45,tail=2.,beats=4);T=c.low
    c.tune(T,'horn','A3/1 D4/1 E4/2|A4/4|A4/4',0,.92);c.pad(T,'vln1','D5 Dadd9 Dadd9',0,(74,81),.6,shape=[(0,.4),(1,1.),(3,.5)]);choirs(c,T,'D5 Dadd9 Dadd9',0,.6,syll=['mo','a','a'])
    for i,k in enumerate(['D3','A3','D4','E4','A4','D5','E5','A5']):c.strike(T,'harp',k,0,i*.5,.7,.9,-.4)
    c.strike(T,'bell','A4',1,0,.7,.6,.2);T.hit('drums',drum('great',4,1),c.at(1),.8);c.timp(T,'D2',1,0,.8,.8);return c
def won():
    c=short('won',.4,2,46,tail=1.8);T=c.low
    c.tune(T,'horn','D4/1 A3/.5 D4/1.5|A4/3',0,.98);c.tune(T,'trumpet','D4/1 A3/.5 D4/1.5|A4/3',0,.7);c.tune(T,'bone','D3/1 A2/.5 D3/1.5|D3/3',0,.92)
    choirs(c,T,'D5 D5',0,.62,syll=['do','a']);c.timp(T,'D2',0,0,.9,1.);c.timp(T,'A2',0,1,.8,.8);c.timp(T,'D2',1,0,1.,1.);T.hit('drums',drum('great',5,2),c.at(1),.9);c.tamtam(T,1,.4);return c
def lost():
    c=short('lost',.5,2,47,tail=1.8);T=c.low
    c.tune(T,'bone','D3/1 Db3/1 C3/1|Bb2/3',0,.82);c.tune(T,'tuba','D2/3|Bb1/3',0,.8);c.tune(T,'horn','A3/1 Ab3/1 F3/1|D3/3',0,.7);c.pad(T,'basso','D5 Bb',0,(38,45),.7,syll=['do','u']);c.bass(T,'cb','D5 Bb',0,.8,art='trem')
    T.hit('drums',drum('great',4,1),0,.9);T.hit('drums',drum('great',4,2),c.at(1),.9);c.tamtam(T,1,.4,bright=.6);return c
def turn():
    """The join between two cues. Its blow falls 1.5 s in."""
    c=short('turn',.5,1,48,tail=3.);T=c.low
    T.hit('metal',rise(1480),0,.95,.2);c.roll(T,'D2',0,1,.05,.7,.6);t=1.5
    T.hit('drums',drum('great',5,3),t,1.1);T.hit('drums',drum('gran',5,1),t,.8);T.hit('drums',drum('war',4,1),t+.01,.5,.3);T.hit('metal',tam(2),t,.5,-.2);return c

suite=dict(title=title,watch=watch,shields=wallward,iron=irontide,lantern=lantern,ruin=ruin,gap=gap,hornburg=retreat,hunt=hunt,door=sortie,dawn=dawn,last=last,
 triumph=triumph,conquered=conquered,fallen=fallen,champion=champion,rank=rank,won=won,lost=lost,turn=turn)
single={'title','watch','ruin','triumph','conquered','fallen','champion','rank','won','lost','turn'}
# Loudness before the game's own faders, LUFS. Calm layers sit under the full.
aim=dict(title=-16.5,watch=-20,ruin=-18.5,triumph=-13.5,conquered=-13.5,fallen=-17,champion=-14.5,rank=-17,won=-16,lost=-17,turn=-17)
# The long line of each full layer, by bar: where it holds back and where it breaks.
arcs=dict(shields=[(0,.85),(8,.78),(15,.95),(16,.88),(23.9,1.),(24,.7),(31,.95),(32,.6),(39.5,1.15),(40,1.12),(48,1.04)],
 iron=[(0,.8),(7,.95),(16,.88),(23.9,1.1),(24,.64),(28,.74),(32,1.22)],lantern=[(0,.6),(10,.8),(16,.96),(17,.76),(24,1.),(30,1.22)],
 gap=[(0,1.05),(7.9,1.05),(8,.84),(16,1.),(23.9,1.12),(24,.58),(31,.9),(36,1.22)],hornburg=[(0,.6),(4,.7),(12,.86),(20,1.),(27.9,1.05),(28,.86),(34,1.22),(36,.74)],
 hunt=[(0,.84),(8,1.),(15.9,1.),(16,.7),(23,.95),(24,1.02),(32,1.14)],door=[(0,.58),(8,.72),(16,.98),(23.9,1.),(24,.78),(32,1.28)],
 dawn=[(0,1.1),(4,.96),(12,.84),(19.9,.95),(20,.68),(27,1.05),(28,1.16),(36,1.1)],last=[(0,.84),(6,1.),(13.9,1.),(14,.7),(21.9,1.02),(22,1.1),(30,1.22)])
rate=dict(low=74,full=88)
def render(job):
    name,layer,again=job;began=time.time()
    c=suite[name]();T=c.low if layer!='full' else c.full
    file=name if name in single else name+'.'+layer
    keep=work/'raw'/(file+'.npy')
    # --master repeats only the last stage, from the mixes kept on disk.
    if again and keep.exists():raw=np.load(keep)
    else:
        raw=T.mix();keep.parent.mkdir(parents=True,exist_ok=True);np.save(keep,raw.astype('f4'))
    target=aim.get(name,-19. if layer=='low' else -15.8)
    y=master(raw,target,c.loop,drive=1. if layer=='low' else 1.15,
      arc=[(c.at(b),g) for b,g in arcs[name]] if layer=='full' else None)
    n=len(y)
    if c.loop:
        # The codec sees the music carry on past both ends of the loop.
        g=int(GUARD*SR);wave=np.concatenate((y[-g:],y,y[:g]))
    else:
        k=int(1.2*SR);y[-k:]*=(np.cos(np.linspace(0,np.pi,k))*.5+.5)[:,None].astype('f4');wave=y
    work.mkdir(parents=True,exist_ok=True)
    path=work/(file+'.f32');wave.astype('<f4').tofile(path)
    np.save(work/(file+'.npy'),y)
    sub.run([str(encoder),'-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','2','-i',str(path),'-c:a','libopus',
      '-b:a',f'{rate["low"] if layer=="low" or name in("watch","ruin") else rate["full"]}k','-vbr','on','-metadata','title=The Deep - '+file,'-metadata','artist=Rainward',str(out/(file+'.ogg'))],check=True)
    path.unlink()
    f,b=thirds(y);share=lambda lo,hi:float(10*np.log10(np.sum(10**(b[(f>=lo)&(f<hi)]/10))/np.sum(10**(b/10))))
    info=dict(cue=name,layer=layer,seconds=round(20. if name=='ruin' else n/SR,3),bar=round(c.bar,6),loop=c.loop,root=c.key,lufs=round(loudness(y),2),peak=round(20*np.log10(peak(y)),2),
      crest=round(float(20*np.log10(abs(y).max()/rms(y))),1),low=round(share(20,160),1),mid=round(share(160,1600),1),high=round(share(1600,16000),1),harsh=round(share(2000,5000),1),
      join=round(float(np.abs(y[0]-y[-1]).max()),4),kb=round((out/(file+'.ogg')).stat().st_size/1000),took=round(time.time()-began,1))
    print(' '.join(f'{k}={v}' for k,v in info.items()),flush=True)
    return file,info
def table_ts(rows):
    """The mixer's timing table. Loop files carry GUARD seconds on both sides."""
    lines=[]
    for name in suite:
        c=rows.get(name) or rows.get(name+'.low')
        layers=[name] if name in single else [name+'.low',name+'.full']
        lines.append(f" {name}:{{seconds:{c['seconds']},bar:{c['bar']},loop:{str(c['loop']).lower()},root:{c['root']},files:{json.dumps(layers).replace(' ','')}}},".replace('"',"'"))
    Path('src/audio/suite.ts').write_text("// Generated by tools/audio/score.py. Times in seconds, roots in semitones from D.\n"
      "export interface Piece {seconds:number;bar:number;loop:boolean;root:number;files:readonly string[]}\n"
      f"/** Loops carry this much extra music before the first bar and after the last. */\nexport const guard={GUARD}\n"
      "export const suite={\n"+'\n'.join(lines)+"\n} satisfies Record<string,Piece>\nexport type CueName=keyof typeof suite\n",encoding='utf8',newline='\n')
if __name__=='__main__':
    names=[a for a in sys.argv[1:] if not a.startswith('--')] or list(suite)
    n=int(next((a[7:] for a in sys.argv if a.startswith('--jobs=')),4))
    jobs=[(a,l,'--master' in sys.argv) for a in names for l in(['low'] if a in single else ['low','full'])]
    book=work/'suite.json';rows=json.loads(book.read_text()) if book.exists() else {}
    with ProcessPoolExecutor(n) as pool:
        for file,info in pool.map(render,jobs):rows[file]=info
    book.write_text(json.dumps(rows,indent=1))
    if all(k in rows or k+'.low' in rows for k in suite):table_ts(rows)
    print('Music',round(sum(v['kb'] for v in rows.values())/1000,2),'MB in',len(rows),'files')
