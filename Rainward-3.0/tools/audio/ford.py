"""Rainward 3 · Rain at the Ford · original music for four synchronous stems.
Render with python tools/audio/ford.py [ground march signal crown] from the root.
No input sounds, samples, soundfonts, or MIDI. Needs NumPy, SciPy, and FFmpeg
with libopus (FFMPEG variable, executable on PATH, or local work/codec).
The ensemble plays a 32-bar round in 12/8 at dotted quarter = 80.
"""
from pathlib import Path
from functools import lru_cache
import os, sys, shutil, subprocess as sub
import numpy as np
import scipy.signal as dsp

sr=32000
tick=.25
seconds=96
samples=seconds*sr
tau=2*np.pi
out=Path('public/music')
out.mkdir(exist_ok=True,parents=True)
tmp=Path('work/orchestra')
tmp.mkdir(exist_ok=True,parents=True)
encoder=os.getenv('FFMPEG') or shutil.which('ffmpeg') or next(Path('work/codec').rglob('ffmpeg*.exe'),None)
rng=np.random.default_rng(35)
room=None

def clock(length):
    return np.arange(round(length*sr))/sr

def filt(wave,lo,hi,order=2):
    return dsp.sosfilt(dsp.butter(order,[lo,hi],fs=sr,btype='bandpass',output='sos'),wave,axis=0)

def rms(y):
    return np.sqrt(np.mean(y*y)+1e-16)

def mid(name):
    if type(name)!=str:return name
    return 12*(int(name[-1])+1)+[9,11,0,2,4,5,7][ord(name[0])-65]+name.count('#')-name.count('b')

def pitch(key):
    return 440*2**((mid(key)-69)/12)

def put(sound,start,gain,pan=0):
    # Wrap attacks, release and room across the 96 s splice.
    offset=round(sr*start)%samples
    pan=np.clip(pan,-.98,.98)
    n=min(samples-offset,len(sound))
    for i,a in enumerate((np.sqrt(.5-.5*pan),np.sqrt(.5+.5*pan))):
        track[offset:offset+n,i]+=a*gain*sound[:n]
        if n<len(sound):track[:len(sound)-n,i]+=a*gain*sound[n:]

# Each player gets a different set of body resonances, phase and upper rolloff.
@lru_cache(maxsize=1200)
def table(family,key,player):
    random=np.random.default_rng(37*player+668*mid(key)+sum(map(ord,family)))
    f=pitch(key)
    k=np.arange(1,int(10800/f)+1)
    hz=k*f
    def formant(c,w):
        return np.exp(-.5*((hz-c)/w)**2)
    if family=='brass':
        spectrum=(.47+1.03*formant(509,335)+1.7*formant(909,303)+.6*formant(1430,470))*k**-.66
        spectrum*=1/(1+(hz/2133)**4)
        phi=.34*k+random.normal(0,.18,len(k))
    elif family in ['choir','altos']:
        x=1.11 if family=='altos' else 1
        spectrum=(.29+2*formant(513*x,152)+1.43*formant(887*x,115)+.68*formant(2270*x,233)+.48*formant(3220,264))*k**-.96
        spectrum*=1/(1+(hz/3900)**6)
        phi=.8*k+random.normal(0,.26,len(k))
    elif family=='reed':
        spectrum=(.11+1.13*formant(850,388)+.41*formant(2150,590))*k**-1.19
        spectrum[k%2==0]*=.42
        phi=random.uniform(-1,1,len(k))
    else:
        # The four bowed sections share resonances, not identical spectra.
        spectrum=(.54+.42*formant(327,91)+.66*formant(493,157)+.78*formant(815,230)+1.02*formant(2125,633)+1.26*formant(2985,283))*k**-.83
        spectrum*=1/(1+(hz/(4260 if family=='bow' else 2820))**4)
        phi=random.uniform(-np.pi,np.pi,len(k))
    spectrum*=random.uniform(.68,1.22,len(k))
    data=np.zeros(2049,dtype=complex)
    data[k]=np.exp(phi*1j)*spectrum
    raw=np.fft.irfft(data)
    return np.hstack((raw,raw[0]))/rms(raw)

def desk(family,start,key,length,v,pan=0,players=4,accent=0):
    # Slight differences of timing and pitch are independent across desks.
    is_horn=family=='brass'
    is_voice=family in ['choir','altos']
    att=.49 if is_voice else .127 if is_horn else .055 if family=='reed' else .23 if family=='bow' else .026
    att=min(att,length*.33)
    tail=min(.36,length*.4) if is_voice else min(.23,length*.3)
    speed=.0029 if is_horn else .0059 if is_voice else .0047
    t=clock(length+tail)
    for i in range(players):
        early=.009 if length<.65 else .035
        lag=rng.normal(0,early)
        pos=pan+rng.uniform(-.32,.32)
        cents=(i/max(1,players-1)-.5)*9+rng.normal(0,1.63)
        if players==1:cents=0
        x=t/(length+tail)
        va=t*tau*rng.uniform(4.46,5.73)+rng.uniform(0,6)+.27*np.sin(t*9)
        vibrato=np.sin(va)*speed*np.minimum(t/.23,1)
        slide=(.042 if is_horn else .015)*np.exp(-t/max(.015,att*.43))
        wander=.0025*np.sin(t*5+rng.uniform(0,6))+.0018*np.cos(va*.41)
        phase=np.cumsum(pitch(key)*2**(cents/1200)*(1+vibrato+wander-slide))/sr
        posi=(phase+rng.uniform(0,1))%1*4096
        idx=posi.astype('int32')
        cycle=table(family,mid(key),i)
        a=cycle[idx]
        wave=a+(cycle[idx+1]-a)*(posi-idx)
        hair=filt(rng.normal(0,1,len(t)),1490,5470)
        wave+=hair*((.043 if is_horn else .055 if is_voice else .095)+.22*np.exp(-t/.06))
        wave=filt(wave,32,rng.uniform(5150,6900) if family=='bow' else rng.uniform(3110,4710))
        amp=np.sin(1.5708*np.minimum(1,t/(att*rng.uniform(.73,1.22))))**1.4
        amp*=np.minimum(1,(1-x)*(length+tail)/(tail+.12*length))**1.51
        amp*=(.68+.32*np.sin(np.pi*x)+.044*np.sin(va)+.066*np.cos(va*.76))
        if accent:amp*=1+accent*np.exp(-t/(.13*length))-.19*accent*x
        if family=='pluck':amp*=np.exp(-t/(.36*length))
        put(amp*wave,start+lag,v/np.sqrt(players),pos)

def thunder(at,level=1,kind=0,pan=0):
    # War drum, rope drum and small tabor. The skin drops in pitch.
    t=clock((1.8,1.17,.51)[kind])
    f=(53,83,146)[kind]*rng.uniform(.932,1.053)
    phase=f*tau*(t+.024*(1-np.exp(-t/.036)))
    wave=np.zeros_like(t)
    for j,(harm,amp) in enumerate([(1,1.3),(1.45,.52),(1.79,.49),(2.64,.35),(3.49,.22),(7.4,.09)]):
        wave+=amp*np.exp(-t*(3.72+j*3)*(1+.34*kind))*np.sin(harm*phase)
    rustle=rng.normal(0,1,len(t))
    wave+=filt(rustle,279,1890)*1.65*np.exp(-t*18)
    wave+=filt(rustle,1308,6960)*(.69+kind*.46)*np.exp(-t*(88-kind*29))
    put(wave*np.minimum(1,t/.0024),at+rng.normal(0,.008),level,pan)

def metal(at,weight,reverse=False):
    t=clock(3.25)
    wave=filt(rng.normal(0,1,len(t)),2710,12300,3)
    for f in (811,1224,1533,1703,2317,2789,2979,3614,4340):
        wave+=.09*np.sin(t*f*tau+rng.uniform(0,6))
    wave*=np.exp(-t*1.36)*np.minimum(t/.048,1)
    put(wave[::-1] if reverse else wave,at-len(t)/sr if reverse else at,weight,.25 if reverse else -.34)

def chime(at,key,level,pos):
    t=clock(5.8)
    f=pitch(key)
    wave=np.zeros_like(t)
    for j,(harm,amp) in enumerate([(1,1.23),(1.998,.47),(2.01,.33),(2.94,.19),(4.05,.18),(6.13,.05)]):
        wave+=amp*np.exp(-t*(1.25+.45*j))*np.sin(t*tau*f*harm)
    put(wave*np.minimum(t/.009,1),at,level,pos)

# Actual voicings. Bass, cello divider, tenors, altos, first desk.
chords={
 'd':'D2 A2 D3 F3 A3','o':'D2 D3 A3 D4 E4','s':'D2 A2 D3 G3 A3',
 'B':'Bb1 F2 D3 F3 Bb3','C':'C2 G2 E3 G3 C4','c':'C2 G2 D3 G3 Bb3',
 'g':'G1 D2 Bb2 D3 G3','F':'F2 C3 F3 A3 C4','a':'A1 E2 C3 E3 A3',
 'p':'A1 F2 A2 D3 F3','A':'A1 E2 C#3 G3 A3','G':'G1 D2 B2 D3 G3',
 'D':'D2 A2 D3 F#3 A3','e':'C2 A2 C3 F3 A3'
}
rounds='odBcgpcs'+'deBgpagd'+'BCdFggcA'+'dBCGBCsD'
assert len(rounds)==32
def voicing(bar):
    return list(map(mid,chords[rounds[bar]].split()))

# A distance call in fifths, asymmetric answer falling on the third pulse.
# One cell per bar. Pitch with duration in eighth notes, dots are rests.
call=[
 '.9 A3/2 D4/1', 'F4/5 E4/1 D4/3 A3/3','Bb3/6 D4/4 F4/2','G4/8 D4/4',
 'D4/4 C4/2 Bb3/3 D4/3','A3/7 F3/2 A3/3','G3/6 .3 C4/2 D4/1','A3/9 .3',
 'D4/4 F4/1 E4/1 D4/3 F4/3','A4/6 G4/3 F4/3','F4/3 D4/6 Bb3/3','G3/9 .3',
 'A3/3 D4/3 F4/4 E4/2','E4/2 C4/5 A3/2 E4/3','D4/6 Bb3/4 G3/2','D4/8 .4',
 '.6 F3/3 Bb3/3','C4/6 E4/5 D4/1','A3/3 F3/3 A3/3 D4/3','C4/4 A3/2 F3/6',
 'G3/5 D4/1 D4/5 C4/1','Bb3/9 G3/3','C4/3 G4/7 E4/2','E4/6 C#4/3 A3/3',
 'D4/2 F4/1 A4/6 F4/3','F4/4 D4/2 Bb3/3 D4/3','G4/5 E4/1 C4/6','D4/8 B3/2 D4/2',
 'Bb3/3 F4/6 D4/3','G4/5 E4/1 G4/3 A4/3','A4/6 G4/4 E4/2','F#4/4 E4/2 D4/6'
]
def line(bar):
    start=bar*3
    offset=0
    for item in call[bar].split():
        if item.startswith('.'):
            offset+=int(item[1:])
            continue
        key,len8=item.split('/')
        yield start+offset*tick, mid(key), int(len8)*tick
        offset+=int(len8)
    assert offset==12,(bar,offset)

def ground(i,a,c):
    gain=.84+.14*np.sin(i*1.41)
    fifth=c[0]+7
    desk('bow',a,c[0],3.05,.68*gain,.04,4)
    desk('bow',a+.05,c[1],2.98,.31,-.23,3)
    if i%8 not in (2,5):
        desk('choir',a-.08,c[2],3.14,.44,.21,6)
        desk('altos',a+.27,c[4],2.69,.16,-.43,5)
    if i%8 in [2,3,4,5]:
        desk('bow',a+.06,c[3],2.94,.37,-.38,5)
    if i%4==0 or i%8==3:
        chime(a+1.53,c[4]+12,.39,rng.uniform(-.75,.75))
    if i%4==0:
        thunder(a,1.11,0,-.54)
        thunder(a+1.04,.43,0,.48)
    if i%8 in [6,7]:
        for t,p,l in line(i):
            desk('reed',t,p+12,l,.146,.24,1)

def march(i,a,c):
    tier=i//8
    accent=1.22 if i%4==0 else 1
    gain=[1,.91,.75,1.09][tier]
    thunder(a,2.06*accent*gain,0,-.06)
    thunder(a+.03,.73*gain,1,-.61)
    thunder(a+1.5,1.56*gain,1,.35)
    if i%8 in [1,4,5,7]:
        for j,x in enumerate([2,5,8,9,11]):
            if i%2 or j%2:thunder(a+x*tick,.57*gain,2,.39-.23*j)
    if tier!=2:
        thunder(a+2.25,1.18*gain,0,.26)
        if i%2:
            thunder(a+.75,1.24*gain,1,-.26)
            thunder(a+1.25,.84*gain,2,.61)
        if i%4==3:
            thunder(a+2.48,.71,1,-.38)
            thunder(a+2.74,1.41,1,.21)
    if i%8==0:metal(a,.44)
    if i%8==7:metal(a+3,.27,True)
    desk('bow',a,c[0],1.28,.4*gain,.1,3,.38)
    pattern=[[0,2,1,0,2,1,0,2,1,0,1,2],[0,1,2,3,2,1,0,2,1,3,2,1],
             [0,None,None,1,None,2,0,None,None,1,None,2],[0,0,2,1,2,1,0,0,2,1,2,3]][tier]
    for j,k in enumerate(pattern):
        if k==None:continue
        if j==10 and i%4==3:continue
        strength=[1.17,.51,.72][j%3]*(1.17 if j in [0,6] else 1)
        desk('pluck',a+j*tick,c[k]+(12 if k==0 else 0),.33 if j%3==0 else .217,.54*strength*gain,-.27,3,.73)
        if j%3==0 and i%4!=0:
            desk('pluck',a+j*tick+.032,c[(j//3)%2+2]+12,.32,.22*gain,.45,3,.58)
    if tier==3 and i%2==1:
        for j in (1,4,7,10):
            desk('bow',a+j*tick,c[4-(j%2)]+12,.39,.17,.57,3,.23)

def signal(i,a,c):
    # A low answer over the second half of each group.
    power=[.97,.82,.56,1.17][i//8]
    desk('brass',a-.02,c[1],1.55 if i%2 else 2.97,.36*power,.3,3,.37)
    if i%8 not in [3,4]:
        desk('choir',a,c[2],3.16,.38,.42,5)
        desk('choir',a+.12,c[3],2.73,.24,-.11,4)
    else:
        desk('bow',a,c[4]+12,3.05,.23,.22,4)
    if i%8 in [0,1,2,5,6,7] or i>=24:
        for t,p,l in line(i):
            desk('brass',t,p-12,l*.97,.46*power,-.41,4,.19)
            desk('bow',t+.04,p,l*1.02,.28*power,-.2,4,.09)
    if i%4 in [2,3]:
        for j in range(4):
            desk('bow',a+j*.75,c[3-(j%2)],.71,.27,.46,3,.22)
    if i%8==6:metal(a+6,.36,True)

def crown(i,a,c):
    attack=1.15 if i%8 in [0,1,4] else .93
    for t,p,l in line(i):
        desk('brass',t,p,l*.956,.51*attack,-.08,5,.33)
        desk('bow',t,p+12,l*1.02,.185*attack,-.41,6)
        if i>=16 or i%4==1:desk('altos',t+.057,p,l,.26*attack,.47,6)
    desk('bow',a,c[0],3.07,.43,.0,4)
    desk('brass',a+.051,c[2],2.9,.19,.45,3)
    desk('altos',a,c[4],3.1,.29,-.24,6)
    desk('bow',a,c[3]+12,3.07,.217,.61,4)
    if i%4 in [0,3]:
        chime(a,c[2]+12,.27,-.57)
        chime(a+.032,c[4]+12,.19,.5)
    if i%8 in [3,4,7]:
        answer=[c[3],c[2],c[4],c[3]]
        for j,key in enumerate(answer):
            desk('reed',a+j*.75,key+12,.74,.145,.53,1)
    if i%4==0:
        metal(a,.41)
        thunder(a,1.66,0,-.2)
        thunder(a+.071,.69,1,.24)
    if i%8==7:metal(a+3,.28,True)

def hall(x):
    y=np.zeros_like(x)
    r=np.random.default_rng(1621)
    t=clock(3.75)
    for i in [0,1]:
        e=r.normal(0,1,len(t))*np.minimum(1,t/.08)*np.exp(-t*2.31)
        e[t<.032]=0
        e/=np.linalg.norm(e)
        for dt,v in zip([.037,.052,.079,.142,.224],[.29,.21,-.185,-.143,.11]):
            e[round(sr*(dt+r.uniform(-.004,.004)))]=v
        u=dsp.oaconvolve(.69*x[:,i]+.31*x[:,1-i],e)
        u[:len(u)-samples]+=u[samples:]
        y[:,i]=u[:samples]
    return filt(y,104,5610)
def render(kind):
    global track, rng
    rng=np.random.default_rng(222+sum(map(ord,kind)))
    track=np.zeros((samples,2),dtype='f')
    part=dict(ground=ground,march=march,signal=signal,crown=crown)[kind]
    print('Rendering',kind,flush=True)
    for i in range(32):
        assert list(line(i))
        part(i,i*3,voicing(i))
    wet=hall(track)
    track+=wet*(.34 if kind=='march' else .61)
    # Circular bandlimit with no silence added at the join.
    track=filt(np.concatenate((track[-sr:],track)),29,12400,2)[sr:]
    track=np.tanh(track*.157/rms(track))
    track*=.125/rms(track)
    print(kind,'peak %.4f RMS %.4f join %.5f'%(abs(track).max(),rms(track),np.max(abs(track[0]-track[-1]))),flush=True)
    raw=tmp/(kind+'.f32')
    track.astype('<f4').tofile(raw)
    sub.run([str(encoder),'-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','2','-i',str(raw),
             '-c:a','libopus','-b:a','112k','-ar','48000','-vbr','constrained',
             '-metadata','title=Rain at the Ford - '+kind,'-metadata','artist=Rainward',str(out/(kind+'.ogg'))],check=True)

if __name__=='__main__':
    for stem in (sys.argv[1:] or ['ground','march','signal','crown']):render(stem)
