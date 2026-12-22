"""Rainward 3 · original physical foley, war cries, and the sluice explosion.
Python 3 + NumPy + SciPy + FFmpeg. The output is one locally bundled sheet
with silent guards between cues. All sounds here are generated from scratch.
"""
import numpy as np
import scipy.signal as dsp
import subprocess as sub
from pathlib import Path
import json
from ford import sr,tau,encoder,filt,tmp,out,clock,desk,hall,thunder,rms
import ford

r=np.random.default_rng(1668)
u=r.uniform
stack=[]
cuts={}
def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def put(t,w,amp=1,pan=0):
    k=round(t*sr)
    left=min(len(w),len(track)-k)
    if left<1:return
    phi=(pan+1)*np.pi*.25
    track[k:k+left]+=w[:left,None]*np.array([np.cos(phi),np.sin(phi)])*amp
def add(name,secs,play,drive=1,space=0):
    global track
    track=np.zeros((int(sr*secs),2))
    ford.track=track
    play()
    x=track
    if space:
        padded=np.zeros((round(sr*(secs+4)),2))
        padded[:len(x)]=x
        save=ford.samples
        ford.samples=len(padded)
        x+=space*hall(padded)[:len(x)]
        ford.samples=save
    x=filt(x,28,12000)
    x=np.tanh(x*drive/np.percentile(abs(x),99.93))
    x*=.89/(np.max(abs(x))+1e-6)
    x[:32]*=smooth(np.arange(32)[:,None]/32)
    k=min(int(.037*sr),len(x)//4)
    x[-k:]*=smooth(np.arange(k)[::-1,None]/k)
    guard=np.zeros((round(.05*sr),2))
    stack.append(guard)
    cuts[name]=[round(sum(map(len,stack))/sr,6),round(len(x)/sr,6)]
    stack.append(x)
    print(name,'%0.3f'%rms(x),flush=True)
def grain(t,len_s,hz,end,vol,attack=.005,q=2.4,pos=0,tail=5.4):
    a=clock(len_s)
    d=a/len_s
    sig=np.zeros_like(a)
    for hz2,weight in ((hz,1-d),(end,d)):
        lo=max(20,hz2/q)
        hi=min(15000,hz2*q)
        w=filt(r.standard_normal(len(a)),lo,hi)
        sig+=w*weight/rms(w)
    env=np.minimum(a/attack,1)*np.exp(-d*tail)*np.minimum(1,(len_s-a)/.027)
    put(t,sig*env,vol,pos)
def bell(t,hz,seconds,amt,pan=0,factor=1,shift=.021):
    a=clock(seconds)
    phase=hz*tau*(a+(factor-1)*shift*(1-np.exp(-a/shift)))
    put(t,np.sin(phase)*np.exp(-a*6/seconds)*np.minimum(a/.0017,1),amt,pan)
def chip(t,force,key,pos=0,stone=False):
    for j,f in enumerate(([1,1.46,2.67,3.18,5.48] if stone else [1,2.29,3.14,4.16])):
        bell(t,f*key,u(.035,.113) if stone else u(.044,.131),force/(1+j*.23),pos,1.02)
    grain(t,.07,key*1.64,key,force*1.13,.00059,2.73,pos)
def beads(at,duration,count,lo,hi,gain=1,stone=False):
    for _ in range(count):
        delay=duration*r.random()**1.6
        x=u(-.86,.86)
        f=u(lo,hi)
        v=u(.17,1)*gain*(1-.71*delay/duration)
        chip(at+delay,v,f,x,stone)
        if stone and r.random()<.36:
            chip(at+delay+u(.023,.094),v*.36,f*1.11,x,True)
def body(t,v=1,pos=0):
    grain(t,.29,468,125,v,.002,3.11,pos)
    bell(t,116,.35,v,pos,1.85)
    bell(t,64,.45,v*.85,pos,1.39)
    grain(t,.113,2640,370,v*.71,.001,3,pos)
def wet(t,v=1,pos=0):
    grain(t,.205,1690,5100,.69*v,.018,3.3,pos)
    grain(t+.052,.15,3400,1480,.45*v,.024,1.92,pos)
    for j in range(15):
        q=t+u(0,.168)
        h=u(649,3300)
        bell(q,h,u(.014,.045),v*u(.13,.31),pos+u(-.06,.06),.58,.004)
def shiver():
    # A wool sleeve slides on a gambeson, then keys and rings drop back.
    for k,x in enumerate([-.13,.21]):
        grain(k*.068,.242,1170,490,.62,.062,3.11,x,3.78)
        grain(k*.055,.24,4200,2140,.29,.069,1.52,x,4.9)
def mail():
    for j in range(19):
        t=r.random()**1.59*.194
        x=u(-.46,.46)
        for v,h in zip([.79,.6,.28],[1809,3140,4890]):
            bell(t,h*u(.81,1.29),u(.029,.108),v*u(.37,.97),x)
        grain(t,.048,4900,3770,.37,.001,2,x)
def mud():
    body(0,.63)
    wet(.004,1.14)
    grain(.09,.27,241,670,.48,.024,2.78,.15)
    grain(.089,.23,643,1289,.55,.013)
def boot():
    chip(.002,1.16,189,-.07,True)
    grain(.006,.193,1610,345,.81,.0038)
    chip(.065,.38,349,.13,True)
    beads(.044,.138,8,546,1381,.136,True)
def plank():
    chip(.002,1.04,174)
    chip(.021,.61,290)
    grain(0,.172,440,180,.59)
    bell(.011,111,.366,.83)
    for i in range(9):
        bell(.045+i*.013,409+i*21,.063,.136)
def ladder():
    body(.029,.89)
    chip(.009,1.4,143,-.34)
    chip(.064,1.12,263,.46)
    beads(.056,.27,26,233,952,.29)
    for t,hz in [(.088,441),(.123,451),(.233,892),(.24,1033)]:
        bell(t,hz,.494,.35,-.43)
    grain(.114,.56,1960,488,.48,.051)
    chip(.324,.48,169)
def gate():
    chip(.001,.91,105)
    body(.011,.92)
    grain(.017,.69,132,73,.52,.022,2.47)
    bell(.029,47,.96,1.42,0,1.27)
    beads(.03,.38,18,124,419,.27)
    for t in np.cumsum(u(.005,.021,47)):
        h=(259-175*t)*u(.93,1.05)
        bell(t,h,.193,.33,.32)
        bell(t,h*2.32,.154,.17,.32)
    beads(.47,.32,11,650,961,.096,True)
    chip(.7,.36,102,-.23)

def pull():
    grain(.0,.439,681,1908,.389,.079,2.76,.32,1.65)
    grain(.052,.353,3422,3989,.151,.1,1.99,.25,1.65)
    for t in np.cumsum(u(.004,.029,20)):
        h=(264+291*t)*u(.73,1.24)
        bell(t,h,.061,.246,.28,.91)
        bell(t,h*3.75,.061,.135,.37,.96)
def loose():
    grain(.0,.105,1431,214,1.43,.001,4.34)
    for j in range(1,13):
        f=216*r.uniform(.935,1.057)*j*(1+j*.003)
        bell(.0,f,.369/(1+.2*j),.88/j**.38,u(-.3,.3),1.038,.008)
    grain(.019,.29,4220,1420,1.17,.017,2.33,.11,3.63)
    grain(.0,.196,1678,287,.87,.009,2.24,-.13)
    bell(.005,136,.18,.89,-.17,1.35)
def stuck():
    body(.0,1.05)
    grain(.006,.16,2540,319,1.08,.009)
    wet(.011,.46)
    chip(.008,.64,317)
    for j,h in enumerate([868,1577,2462]):
        bell(.014,h,.268,.23/(1+j))
    bell(.035,164,.197,.52,.08,.85)
def shield():
    chip(0,.92,293,.09)
    chip(.018,.6,207)
    bell(.022,167,.434,1.09,-.15,1.05)
    bell(.012,1056,.346,.36,.24)
    bell(.012,1611,.452,.27,.24)
    beads(.003,.126,13,441,1867,.22)
def stone():
    chip(.0,.73,691,0,True)
    grain(.0,.139,1493,721,.52)
    bell(.005,2471,.261,.66,.21,1.22)
    beads(.013,.321,14,690,1559,.26,True)
def ember():
    grain(.0,1.38,2139,5883,.5,.28,2.43,0,.76)
    for j in range(85):
        t=u(0,1.3)
        grain(t,.024,u(1406,4096),3309,t*.65,.001,1.94,u(-.57,.57))
def concussion():
    # Snaps before the pressure reaches the listener. The second wave is
    # reflected by the keep and loses most of the high frequencies.
    grain(.0,.31,4250,1016,2.76,.0013,3.36)
    grain(.007,.68,1135,411,2.03,.004,2.98)
    bell(.008,161,1.29,2.46,0,1.58,.037)
    for dt,amp,pos in [(.019,1,0),(.083,.83,-.36),(.116,.73,.36),(.319,.46,.67),(.463,.36,-.69),(.857,.23,.29)]:
        bell(dt,43,2.28,amp*3.37,pos,2.81,.122)
        bell(dt,64,1.31,amp*2,pos,1.76,.08)
        grain(dt,1.79,352,107,2.1*amp,.017,3.49,pos)
        grain(dt,3.74,103,59,1.49*amp,.052,1.95,pos,4)
        grain(dt,1.29,1482,522,amp*.59,.041,4,pos)
    grain(1.63,2.61,81,42,.34,.118,1.82,.15)
def rubble():
    # Outward rush, large lintels, falling gravel, diminishing rebound.
    for i in range(2):
        grain(.018,2.53,891,392,.68,.09,4.6,(-1)**i*.8,3.7)
    for i in range(31):
        x=u(-.95,.95)
        t=u(.084,2.58)
        v=(1-t*.21)*u(.19,.88)
        body(t,v,x)
        chip(t,v,u(86,237),x,True)
        chip(t+u(.117,.32),v*.42,u(188,391),x,True)
    beads(.02,2.59,182,174,1290,.37,True)
    beads(.61,3.71,178,238,1160,.21,True)
    beads(2.54,2.36,52,437,1543,.083,True)
    for i in range(2):
        grain(.83,3.74,562,1534,.36,.24,4.81,(-1)**i*.84,3.6)
        grain(.37,3.46,215,122,.47,.17,3.81,(-1)**i*.49,3.26)
def voices(group):
    # Formant-filtered glottal pulses. No words, recordings, or identities.
    for j in range([14,8,5][group]):
        delay=u(.0,[.85,.53,.19][group])
        pos=u(-.81,.81)
        dur=u(.43,1.41)
        x=clock(dur)
        a=x/dur
        base=u(97,209)
        pitch=base*(1.03-.36*a+.31*np.sin(a*np.pi)+.054*np.sin(x*tau*9.11)+.039*np.sin(x*tau*23))
        jitter=r.standard_normal(len(x))*.218
        pulse=np.cumsum(pitch*(1+jitter))/sr
        throat=dsp.sawtooth(pulse*tau,.12)+r.standard_normal(len(x))*.157
        cry=np.zeros_like(x)
        tone=[[(749,145,1),(1330,146,.73),(2470,206,.31)],[(477,128,.94),(930,167,.86),(2350,219,.24)],[(692,152,1.13),(1843,218,.68),(2630,240,.21)]][(group+j//3)%3]
        size=u(.88,1.18)
        for h,w,v in tone:
            b,d=dsp.iirpeak(h*size,h/w,fs=sr)
            cry+=v*dsp.lfilter(b,d,throat)
        cry+=filt(throat,129,482)*.16
        env=smooth(a/u(.08,.28))*smooth((1-a)/u(.25,.73))*(1+.14*np.sin(x*61.8))
        put(delay,cry*env,u(.43,1),pos)
def edge(glancing):
    # Vibrating lengths of blade after a cut, with a rasp of sliding metal,
    # a short double impact on plate and the scales rattling down again.
    scale=1.32 if glancing else .89
    for j,(freq,decay,level) in enumerate([(417,.31,.36),(772,.34,.54),(1189,.51,.61),(1231,.431,.37),(1958,.81,.46),(2763,.603,.46),(3610,.347,.36),(5371,.196,.23)]):
        bell(.003,freq*scale,decay,level,-.14,1.013,.008)
        bell(.008,freq*scale*u(1.008,1.046),decay*.61,level*.61,.19,1.01,.007)
    grain(.0,.112,3221,711,.91,.001)
    grain(.004,.236,3467,2151,.714,.031,2.18,.123)
    grain(.024,.266,1811,4930,.477,.051,1.81,-.192)
    grain(.0,.237,667,178,.94,.004,2.97)
    if not glancing:
        body(.009,1.22)
    for i in range(16):
        t=.044+r.random()**1.6*.157
        bell(t,u(980,4450),u(.019,.081),u(.19,.48),u(-.43,.41))
def call():
    for t,k,seconds,dyn in [(0,'A2',1.12,.74),(1.04,'D3',3.61,1)]:
        desk('brass',t+.12,k,seconds,dyn,-.32,4,.46)
        desk('brass',t+.18,k,seconds-.07,dyn*.67,.47,3,.24)
        grain(t,seconds,136,364,.34,.18,2,.27)
        bell(t+.14,73.42 if t else 55,seconds,.39,.1,1.03)

for key,length,make,drive,room in [
 ('sleeve',.34,shiver,.61,0),('mail',.34,mail,.82,0),('mud',.42,mud,.87,0),
 ('stoneStep',.39,boot,.88,0),('woodStep',.39,plank,.87,0),
 ('hook',.91,ladder,1.18,.21),('oak',1.56,gate,1.14,.26),
 ('tension',.46,pull,.8,0),('release',.57,loose,.91,0),
 ('pierce',.48,stuck,1.13,0),('catch',.54,shield,1.1,0),
 ('skip',.57,stone,.89,0),('hiss',1.4,ember,.97,0),
 ('boom',4.71,concussion,1.39,.19),('rockfall',5.2,rubble,1.07,.29),
 ('ranks',3.17,lambda:voices(0),.89,.68),('answer',2.91,lambda:voices(1),.98,.62),
 ('cry',2.07,lambda:voices(2),.86,.44),('warhorn',6.34,call,.89,.59),
 ('shear',.69,lambda:edge(False),1.45,.13),('ring',.86,lambda:edge(True),1.26,.22)]:
    add(key,length,make,drive,room)
stack.append(np.zeros((int(sr*.05),2)))
raw=tmp/'foley.f32'
np.concatenate(stack).astype('<f4').tofile(raw)
sub.run([str(encoder),'-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','2','-i',str(raw),
         '-c:a','libopus','-b:a','132k','-ar','48000','-metadata','title=Rainward effects sheet',str(out/'foley.ogg')],check=True)
Path('src/audio/cuts.ts').write_text('// Generated by tools/audio/foley.py. Times in seconds.\nexport const cuts='+json.dumps(cuts,indent=1)+' as const\nexport type Cut=keyof typeof cuts\n',encoding='utf8')
