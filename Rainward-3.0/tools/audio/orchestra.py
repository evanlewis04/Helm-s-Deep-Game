"""A synthetic orchestra, choir, war drums and hall for the Rainward score.
Nothing is sampled. Every player is an oscillator of his own with his own
bow or breath, vibrato and timing, seated on a stage in front of a fixed
body or vowel filter, so that vibrato moves the partials through resonances.
Used by tools/audio/score.py. Needs NumPy and SciPy.
"""
from functools import lru_cache
from types import SimpleNamespace as Bag
import numpy as np
import scipy.signal as dsp
import scipy.fft as fft
import scipy.ndimage as nd

SR=48000      # audio
CR=64         # samples in one control frame
TL=8192       # wavetable
LV=6          # brightness steps in a wavetable
BLOCK=384     # control frames handled at once, sized for the processor cache
tau=2*np.pi
ramp=np.arange(CR,dtype='f4')/CR
frame=CR/SR

def rms(y):return float(np.sqrt(np.mean(np.square(y,dtype='f8'))+1e-18))
def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
def midi(name):
    if not isinstance(name,str):return name
    n=12*(int(name[-1])+1)+[9,11,0,2,4,5,7][ord(name[0])-65]
    return n+name.count('#')-name[1:].count('b')
def hertz(key):return 440*2**((key-69)/12)
def curve(points,hz):
    f,db=np.array(points,float).T
    return np.interp(np.log(np.maximum(hz,1)),np.log(f),db)

# ---------------------------------------------------------------- sources
def partials(kind,f,b):
    k=np.arange(1,min(TL//2-1,int(15000/f))+1)
    hz=k*f
    if kind=='bow':
        a=k**-(1.42-.42*b)*(.3+.7*np.abs(np.sin(np.pi*k*.117))/(np.pi*.117)**.5)
        a=a/(1+(hz/(1900+4300*b))**2)
    elif kind=='horn':
        a=k**-.1/(1+(hz/(250+1050*b**1.35))**(3.1-.5*b))
    elif kind=='bone':
        a=k**-.1/(1+(hz/(270+2150*b**1.5))**(2.9-.7*b))
    elif kind=='trumpet':
        a=k**-.1/(1+(hz/(480+2900*b**1.3))**(2.9-.6*b))
    elif kind=='voice':
        a=k**-(1.92-.55*b)
    elif kind=='flute':
        a=np.array([1,.42+.3*b,.2+.2*b,.07,.045,.02,.012])[:len(k)]
        a=np.pad(a,(0,len(k)-len(a)))
    return k,a

@lru_cache(maxsize=600)
def table(kind,key):
    f=hertz(key)
    r=np.random.default_rng(key*31+len(kind))
    out=np.empty((LV,TL),'f4')
    wobble=None
    for j in range(LV):
        k,a=partials(kind,f,j/(LV-1))
        if wobble is None:
            # A stick-slip bow stays near a sawtooth. Air columns disperse.
            wobble=r.normal(0,.16 if kind=='bow' else .5,len(k))+.21*k**.5
        z=np.zeros(TL//2+1,complex)
        z[k]=a*np.exp(1j*(wobble-np.pi/2))
        w=np.fft.irfft(z)
        out[j]=w/rms(w)
    return out.ravel()

# ------------------------------------------------- bodies, bells and vowels
bodies={
 'violin':([(100,-34),(185,-14),(270,0),(450,3),(700,0),(1000,.5),(1500,-3),(2400,1),(3100,0),(4400,-9),(7000,-20),(12000,-36)],5),
 'viola':([(80,-30),(125,-9),(215,1),(380,3),(620,0),(1000,-1),(1600,-4),(2300,-1),(3200,-5),(5000,-16),(9000,-32)],5),
 'cello':([(40,-24),(66,-5),(110,2),(190,3),(330,0),(650,0),(1000,-3),(2000,-3),(3000,-8),(5000,-20),(10000,-38)],5),
 'bass':([(30,-26),(40,-15),(55,-7),(75,-1),(110,3),(160,3),(300,2),(600,-2),(1200,-6),(2500,-12),(5000,-30)],4),
 'fiddle':([(120,-30),(190,-9),(275,2),(430,4),(560,1),(900,1),(1300,-3),(2300,2),(3000,1),(4300,-8),(7000,-18),(12000,-34)],6),
 'horn':([(50,-12),(110,-1),(340,4),(620,2),(1000,-3),(2000,-10),(4000,-24),(9000,-46)],1.6),
 'bone':([(40,-8),(90,0),(230,1),(480,3),(900,1),(1500,0),(2400,-4),(4000,-14),(8000,-34)],1.4),
 'tuba':([(30,-16),(55,-4),(110,3),(240,2),(480,0),(900,-6),(1800,-15),(4000,-34)],1.4),
 'trumpet':([(150,-12),(300,-4),(700,0),(1200,3),(2100,0),(3300,-6),(6000,-18),(12000,-40)],1.4),
 'flute':([(150,-14),(260,0),(900,1),(2000,-1),(4000,-8),(9000,-30)],2),
}
# Frequency, level and width of each formant for a man. Women are scaled up.
vowels={
 'a':[(690,0,85),(1120,-3,95),(2520,-17,150),(3050,-19,170),(3600,-25,240)],
 'o':[(440,0,70),(800,-7,85),(2450,-25,150),(2950,-26,170),(3600,-34,240)],
 'u':[(320,0,60),(690,-15,80),(2350,-34,150),(2900,-35,170),(3600,-42,240)],
 'e':[(470,0,70),(1680,-10,110),(2480,-14,150),(3100,-20,180),(3700,-28,240)],
 'm':[(235,0,70),(1050,-24,150),(2200,-34,200),(2900,-40,250)],
}
vowel_level={'a':1.,'o':.94,'u':.8,'e':.92,'m':.5}

def impulse(db,taps=8192):
    """Minimum-phase impulse for a magnitude given on taps/2+1 bins."""
    c=np.fft.irfft(np.maximum(db,-90)*np.log(10)/20)
    c[1:taps//2]*=2;c[taps//2+1:]=0
    h=np.fft.irfft(np.exp(np.fft.rfft(c)))
    h*=np.minimum(1,(taps-np.arange(taps))/2048)
    return h.astype('f4')

def reference(kind,h,keys):
    # Unit loudness for a middle note, so that the seating gains mean something.
    H=np.abs(np.fft.rfft(h));v=[]
    for key in keys:
        k,a=partials(kind,hertz(key),.55)
        i=np.minimum((k*hertz(key)*len(h)/SR).astype(int),len(H)-1)
        v.append(np.sum((a*H[i])**2)/np.sum(a*a))
    return np.sqrt(np.mean(v))

@lru_cache(maxsize=90)
def body(kind,shape,seed,keys):
    hz=np.fft.rfftfreq(8192,1/SR)
    points,ripple=bodies[shape]
    db=curve(points,hz)
    # Dense wood modes. The peaks turn vibrato into shimmer.
    r=np.random.default_rng(seed*97+len(shape))
    octave=np.linspace(0,11,1100)
    grain=nd.gaussian_filter1d(r.normal(0,1,1100),2.6)+.9*nd.gaussian_filter1d(r.normal(0,1,1100),9)
    grain*=ripple/np.std(grain)*.62
    db=db+np.interp(np.log2(np.maximum(hz,20)/20),octave,grain)
    h=impulse(db)
    return h/reference(kind,h,keys)

@lru_cache(maxsize=60)
def mouth(vowel,scale,seed,keys):
    hz=np.fft.rfftfreq(8192,1/SR)
    r=np.random.default_rng(seed*13+ord(vowel))
    def shape(v):
        m=np.full(len(hz),10**(-44/20))
        for f,db,w in vowels[v]:
            f*=scale*r.uniform(.965,1.035);w=w*scale*1.15
            m=m+10**(db/20)*w/np.sqrt((hz-f)**2+w*w)
        return 20*np.log10(m)-np.maximum(0,hz-5200)/420
    h=impulse(shape(vowel))
    base=impulse(shape('a'))
    return h/reference('voice',h,keys)*vowel_level[vowel] if vowel!='m' else h/reference('voice',base,keys)*vowel_level['m']

# ----------------------------------------------------------- seating and men
def section(source,shape,n,desks,pan,depth,gain,keys,spread=.16,cents=7,att=.07,rel=.14,scatter=.014,
            vib=(5.5,19),glide=.055,air=.034,lo=.12,hi=.95,scale=1.,dip=.3):
    return Bag(**locals())
seats=dict(
 vln1=section('bow','violin',12,3,-.56,.34,1.25,(69,76),.17),
 vln2=section('bow','violin',10,3,-.24,.42,1.08,(64,71),.15),
 vla=section('bow','viola',9,3,.2,.42,1.02,(55,62),.14,vib=(5.3,17)),
 vc=section('bow','cello',9,3,.5,.36,1.2,(43,53),.15,vib=(5.,17),att=.075),
 cb=section('bow','bass',7,2,.68,.42,1.25,(31,40),.1,cents=5,vib=(4.4,9),att=.09,air=.022),
 horn=section('horn','horn',6,2,-.36,.66,1.14,(53,62),.13,cents=6,att=.05,rel=.13,scatter=.01,vib=(4.8,5),glide=.05,air=.018,dip=.42),
 trumpet=section('trumpet','trumpet',3,1,.14,.62,0.98,(67,74),.08,cents=5,att=.032,rel=.1,scatter=.008,vib=(5.2,5),glide=.03,air=.016,dip=.5),
 bone=section('bone','bone',5,2,.4,.62,1.15,(48,57),.1,cents=6,att=.042,rel=.12,scatter=.009,vib=(4.6,2),glide=.045,air=.02,dip=.5),
 tuba=section('bone','tuba',3,1,.54,.62,1.1,(34,43),.06,cents=5,att=.055,rel=.14,scatter=.009,vib=(4.4,2),glide=.05,air=.018,dip=.45),
 sop=section('voice','',12,2,-.42,.8,0.88,(69,76),.3,cents=11,att=.13,rel=.22,scatter=.026,vib=(5.6,34),glide=.09,air=.05,scale=1.19,dip=.24),
 alto=section('voice','',10,2,-.12,.8,0.78,(62,69),.26,cents=11,att=.13,rel=.22,scatter=.026,vib=(5.4,29),glide=.09,air=.05,scale=1.13,dip=.24),
 tenor=section('voice','',10,2,.18,.8,0.84,(55,64),.28,cents=11,att=.11,rel=.2,scatter=.024,vib=(5.3,27),glide=.08,air=.045,scale=1.03,dip=.27),
 basso=section('voice','',12,2,.44,.8,0.86,(43,52),.28,cents=11,att=.11,rel=.2,scatter=.024,vib=(4.9,22),glide=.08,air=.045,scale=.94,dip=.3),
 fiddle=section('bow','fiddle',1,1,-.16,.2,.95,(69,76),0,cents=2,att=.06,rel=.12,scatter=.008,vib=(5.7,29),glide=.085,air=.055,lo=.2,hi=.9,dip=.22),
 flute=section('flute','flute',1,1,.12,.36,.8,(72,79),0,cents=2,att=.06,rel=.13,scatter=.006,vib=(5.1,11),glide=.05,air=.06,dip=.2),
 maiden=section('voice','',1,1,.04,.52,1.,(69,76),0,cents=2,att=.16,rel=.3,scatter=.01,vib=(5.4,38),glide=.12,air=.035,scale=1.16,dip=.16),
 solohorn=section('horn','horn',1,1,-.3,.56,0.88,(57,64),0,cents=2,att=.06,rel=.16,scatter=.006,vib=(4.7,5),glide=.06,air=.02,dip=.3),
)

@lru_cache(maxsize=4)
def hiss(kind):
    r=np.random.default_rng(5+kind)
    x=r.normal(0,1,SR*11+kind*4099).astype('f4')
    lo,hi=((1300,7200),(500,6500),(1800,9000))[kind]
    x=dsp.sosfilt(dsp.butter(2,[lo,hi],fs=SR,btype='bandpass',output='sos'),x).astype('f4')
    return x/rms(x)

def noisewalk(r,n,hz):
    """Slow unit-variance drift with energy up to hz."""
    m=int(n*frame*hz)+6
    x=np.interp(np.linspace(0,m-4,n),np.arange(m),r.normal(0,1.25,m))
    return x

class Track:
    """Collects phrases by seat, then renders one seat at a time to stay small."""
    def __init__(s,seconds,loop=True,seed=1,tail=4.):
        s.loop=loop;s.seconds=seconds
        s.n=int(round((seconds if loop else seconds)*SR))
        s.jobs={};s.hits={};s.seed=seed
        s.gain={};s.r=np.random.default_rng(seed)
    def play(s,seat,notes,vel=1.,art='leg',n=None,swell=None,**kw):
        """notes: (start, key, length, strength[, syllable]) in seconds."""
        notes=[tuple(x)+(1.,)*(4-len(x)) if len(x)<4 else tuple(x) for x in notes]
        if notes:s.jobs.setdefault(seat,[]).append((sorted(notes,key=lambda q:q[0]),vel,art,n,swell,kw))
    def hit(s,group,wave,at,level=1.,pan=0.):
        s.hits.setdefault(group,[]).append((wave,at,level,pan))
    # ---- writing into a buffer that wraps
    def put(s,buf,i,w):
        n=len(buf)
        if s.loop:
            i%=n
            while len(w):
                m=min(n-i,len(w));buf[i:i+m]+=w[:m];w=w[m:];i=0
        else:
            if i<0:w=w[-i:];i=0
            m=min(n-i,len(w))
            if m>0:buf[i:i+m]+=w[:m]
    def sing(s,seat,q,buses,job,r):
        notes,vel,art,count,swell,kw=job
        voice=q.source=='voice'
        n=count or q.n
        t0=notes[0][0]-.2;t1=max(a+d for a,_,d,*_ in notes)+q.rel*3+.35
        m=int(np.ceil((t1-t0)/frame))+1
        ct=t0+np.arange(m)*frame
        keys=np.array([x[1] for x in notes],float)
        tab=table(q.source,int(round(max(keys)-2)) if len(notes)>1 else int(round(keys[0])))
        short=art in('spic','pizz');solo=n==1
        arc=np.interp(ct,[a for a,_ in swell],[b for _,b in swell]) if swell else None
        for p in range(n):
            lag=r.normal(0,q.scatter*.6)
            det=(p/max(1,n-1)-.5)*q.cents*1.7+r.normal(0,q.cents*.35)
            if solo:det=0
            pitch=np.full(m,keys[0]);env=np.zeros(m);vib=np.zeros(m);edge=np.zeros(m);rasp=np.zeros(m)
            mix={}
            taste=r.uniform(.8,1.2);last=-9
            for i,note in enumerate(notes):
                a,key,d,v=note[:4]
                jit=r.normal(0,q.scatter*(.45 if short else 1))
                on=a+lag+jit;off=a+d+lag+r.normal(0,q.scatter)
                tied=i>0 and a-last<.04 and art=='leg'
                nxt=art=='leg' and i+1<len(notes) and notes[i+1][0]-(a+d)<.04
                if i:
                    g=(q.glide*r.uniform(.7,1.25)*(1.5 if abs(key-keys[i-1])>4 and solo else 1) if tied else .012)
                    c=int((on-t0)/frame);w=max(2,int(g/frame))
                    lo=max(0,c-w//2);hi=min(m,lo+w)
                    pitch[lo:hi]+=(key-keys[i-1])*smooth(np.arange(hi-lo)/w);pitch[hi:]+=key-keys[i-1]
                if not tied and q.source in('horn','bone','trumpet','voice'):
                    # Lips and throats find the note from just below it.
                    lo=max(0,int((on-t0)/frame));hi=min(m,lo+int(.3/frame))
                    pitch[lo:hi]-=(.32 if voice else .22)*r.uniform(.3,1.3)*np.exp(-np.arange(hi-lo)*frame/.055)
                if art=='spic':at,re,hold=.011,.05,min(d*.9,.17)
                elif art=='pizz':at,re,hold=.004,.03,min(d,.9)
                elif art=='marc':at,re,hold=max(.018,q.att*.5),q.rel*.7,d*.88
                else:at,re,hold=q.att*r.uniform(.8,1.25)*(1.35-.5*min(1.2,v*vel)),q.rel,d
                at=min(at,max(.008,d*.4))
                end=(on+hold) if art!='leg' else off+(.03 if nxt else 0)
                lo=max(0,int((on-at*(.5 if tied else 0)-t0)/frame));hi=min(m,int((end+re-t0)/frame)+1)
                x=ct[lo:hi]-on
                if hi-lo<2:last=a+d;continue
                w=smooth((x+(at*.5 if tied else 0))/at)*smooth((end+re-ct[lo:hi])/re)
                if art=='spic':w=w*(.25+.75*np.exp(-np.maximum(x,0)/.075))
                elif art=='pizz':w=w*np.exp(-np.maximum(x,0)/(.11+22/hertz(key)))
                elif art=='marc':w=w*(.66+.5*np.exp(-np.maximum(x,0)/.13))
                elif d>1.1:
                    # A long note breathes. Never hold it flat like an organ.
                    w=w*(.72+.38*np.sin(np.pi*np.clip(x/d,0,1)**.8))
                else:w=w*(1+.16*np.exp(-np.maximum(x,0)/.1))
                if tied:w=w*(1-q.dip*np.exp(-((x-.005)/.032)**2))
                env[lo:hi]=np.maximum(env[lo:hi]*(1 if tied else .0),0)+w*v if tied else np.maximum(env[lo:hi],w*v)
                vib[lo:hi]=np.maximum(vib[lo:hi],smooth((x-.1)/(.42 if d>.6 else .3))*(d>.24)*(.65+.35*min(1.3,v)))
                attack=np.exp(-np.maximum(x,0)/(.018 if short else .045))*(x>-.02)
                rasp[lo:hi]+=attack*v*(1. if not tied else .3)
                edge[lo:hi]=np.maximum(edge[lo:hi],v*(.82+.3*attack) if q.source!='bone' and q.source!='trumpet' else
                    v*(.74+.34*smooth(x/.09)-.1*smooth((x-.3)/1.2)))
                if voice:
                    syl=note[4] if len(note)>4 else kw.get('vowel','a')
                    vow=syl[-1]
                    a0=max(0,lo-int(.02/frame));b0=min(m,hi+int(.1/frame))
                    xx=ct[a0:b0]-on
                    gate=smooth((xx+.04)/.08)*(1 if i+1>=len(notes) else smooth((notes[i+1][0]+lag-ct[a0:b0]+.04)/.08))
                    if a0>=b0:last=a+d;continue
                    soft=syl[0] in 'mnlrvdg' and len(syl)>1
                    opening=np.exp(-np.maximum(xx,0)/(.085 if soft else .05))*(.9 if not tied or soft else .25)
                    for name,weight in ((vow,gate*(1-opening)),('m' if soft else 'u',gate*opening)):
                        if name not in mix:mix[name]=np.zeros(m)
                        mix[name][a0:b0]+=weight
                    if syl[0] in 'ktsh' and len(syl)>1 and p%2==0:
                        L=int(SR*(.045 if syl[0] in 'kt' else .09))
                        z=np.arange(L)/L
                        z=hiss(1)[(j:=int(r.integers(0,SR*8))):j+L]*np.exp(-4*z)*np.minimum(1,z*12)*v*vel*(.5 if syl[0]=='k' else .34)
                        k0='e' if 'e' in buses[p%q.desks] or True else 'a'
                        s.put(s.bus(buses,p%q.desks,k0),int((on-.02)*SR),z/np.sqrt(n))
                last=a+d
            flutter=noisewalk(r,m,7);slow=noisewalk(r,m,1.1)
            rate=q.vib[0]*taste**.4*(1+.07*noisewalk(r,m,.8))
            ph=np.cumsum(rate)*frame*tau+r.uniform(0,tau)
            depth=q.vib[1]*taste*vib*kw.get('vib',1.)
            cents=det+depth*np.sin(ph)+slow*(1.8 if solo else 3.2)+flutter*(1.2 if q.source!='voice' else 2.6)
            hz=hertz(pitch+cents/100)
            loud=env*vel
            if arc is not None:loud=loud*arc
            amp=np.power(np.maximum(loud,0),1.35)*(1+(.05 if solo else .085)*flutter+.09*np.sin(ph+1.1)*vib)
            if art=='trem':
                bow=np.cumsum(r.uniform(11.4,13.8)*(1+.1*slow))*frame*np.pi
                amp*=.38+.75*np.abs(np.sin(bow));rasp+=.55*np.abs(np.sin(bow))**6*env
            bright=np.clip(q.lo+(q.hi-q.lo)*np.minimum(1.25,edge*vel*(arc if arc is not None else 1))*(.86+.14*np.minimum(1,env))+.03*flutter,0,.999)*(LV-1)
            bright*=np.clip(.35+env*1.2,0,1)
            amp=(amp/np.sqrt(n)*(3.1 if short else 1.25 if art=='marc' else 1)).astype('f4')
            grit=(np.minimum(rasp,1.6)*.9+env*.6)*q.air*vel*(1.5 if solo else 1)/np.sqrt(n)*kw.get('air',1.)
            grit=grit.astype('f4')
            inc=hz*frame;base=np.concatenate(([r.uniform(0,1)],r.uniform(0,1)+np.cumsum((inc[1:]+inc[:-1])*.5)))
            base[0]=base[1]-inc[0]
            base=np.concatenate(([base[1]],base[1]+np.cumsum((inc[1:]+inc[:-1])*.5)))
            noise=hiss(0 if q.source=='bow' else 1);nl=len(noise)
            desk=p%q.desks
            for b0 in range(0,m-1,BLOCK):
                b1=min(m-1,b0+BLOCK)
                A=amp[b0:b1+1]
                if A.max()<1e-5:continue
                i0=inc[b0:b1].astype('f4')[:,None];di=(inc[b0+1:b1+1]-inc[b0:b1]).astype('f4')[:,None]
                ph0=(base[b0:b1]%1).astype('f4')[:,None]
                idx=((ph0+ramp*(i0+.5*di*ramp))*TL).astype('i4')&(TL-1)
                B0=bright[b0:b1];B1=bright[b0+1:b1+1]
                lv=np.minimum(B0,B1).astype('i4');lv=np.minimum(lv,LV-2)
                f0=np.clip(B0-lv,0,1).astype('f4')[:,None];f1=np.clip(B1-lv,0,1).astype('f4')[:,None]
                idx+=(lv*TL)[:,None].astype('i4')
                lowt=tab[idx];idx+=TL
                w=lowt+(tab[idx]-lowt)*(f0+(f1-f0)*ramp)
                w*=A[:-1,None]+(A[1:]-A[:-1])[:,None]*ramp
                where=int(round(t0*SR))+b0*CR
                G=grit[b0:b1+1]
                j=(where*7+p*50021)%(nl-(b1-b0)*CR)
                gust=noise[j:j+(b1-b0)*CR].reshape(-1,CR)*(G[:-1,None]+(G[1:]-G[:-1])[:,None]*ramp)
                w+=gust
                if voice:
                    for name,weight in mix.items():
                        W=weight[b0:b1+1].astype('f4')
                        if W.max()<1e-3:continue
                        s.put(s.bus(buses,desk,name),where,(w*(W[:-1,None]+(W[1:]-W[:-1])[:,None]*ramp)).ravel())
                else:s.put(s.bus(buses,desk,'x'),where,w.ravel())
    def bus(s,buses,desk,name):
        if name not in buses[desk]:buses[desk][name]=np.zeros(s.n,'f4')
        return buses[desk][name]
    # ---- everything through the hall and out in stereo
    def mix(s,only=None,wet=1.):
        size=s.n if s.loop else fft.next_fast_len(s.n+SR//2)
        dry=[np.zeros(size//2+1,'c8') for _ in '12'];room=[np.zeros(size//2+1,'c8') for _ in '12']
        hz=fft.rfftfreq(size,1/SR).astype('f4')
        def seat(X,pan,depth,gain):
            pan=float(np.clip(pan,-.95,.95))
            # Level, arrival time and the air between the desk and the ears.
            lag=pan*.00034
            air=1/np.sqrt(1+(hz/(15000-9000*depth))**2)
            near=gain*(1.02-.55*depth);far=gain*(.24+.62*depth)*wet
            for c,(g,sign) in enumerate(((np.sqrt(.5-.5*pan*.86),1),(np.sqrt(.5+.5*pan*.86),-1))):
                dry[c]+=(X*air*np.exp(-1j*tau*hz*max(0,lag*sign))*near*g).astype('c8')
                room[c]+=(X*air*(far*g)).astype('c8')
        for number,(name,jobs) in enumerate(sorted(s.jobs.items())):
            if only and name not in only:continue
            q=seats[name];buses=[{} for _ in range(q.desks)]
            r=np.random.default_rng(s.seed*1000+sum(map(ord,name)))
            for job in jobs:s.sing(name,q,buses,job,r)
            for d,group in enumerate(buses):
                total=None
                for kind,buf in group.items():
                    h=mouth(kind,q.scale*(1+.03*(d-.5)),d+len(name)*3,q.keys) if q.source=='voice' else body(q.source,q.shape,d+len(name)*5,q.keys)
                    X=fft.rfft(buf,size)*fft.rfft(h,size)
                    total=X if total is None else total+X
                    group[kind]=None
                if total is None:continue
                place=q.pan+(d/max(1,q.desks-1)-.5)*2*q.spread if q.desks>1 else q.pan
                seat(total,place,q.depth,q.gain*s.gain.get(name,1.))
        for name,hits in s.hits.items():
            if only and name not in only:continue
            depth,gain=chest[name]
            groups={}
            for wave,at,level,pan in hits:
                p=round(pan*4)/4
                if p not in groups:groups[p]=np.zeros(s.n,'f4')
                s.put(groups[p],int(round(at*SR)),(wave*level).astype('f4'))
            for p,buf in groups.items():seat(fft.rfft(buf,size),p,depth,gain*s.gain.get(name,1.))
        L=hall(size)
        out=[dry[c]+room[c]*L[c][0]+room[1-c]*L[c][1] for c in (0,1)]
        y=np.stack([fft.irfft(x,size)[:s.n] for x in out],1).astype('f4')
        return y
# Depth on the stage and the level of each group of instruments that are hit.
chest=dict(drums=(.44,5.),metal=(.6,4.6),pluck=(.34,3.),room=(.8,6.))

# --------------------------------------------------------------------- hall
@lru_cache(maxsize=2)
def hall(size):
    """Stone hall, about 3 s in the middle. Both walls answer each side."""
    r=np.random.default_rng(1621);n=int(3.9*SR);t=np.arange(n)/SR
    bands=[(20,90,2.5),(90,180,3.1),(180,360,3.2),(360,720,3.),(720,1450,2.7),(1450,2900,2.15),(2900,5800,1.45),(5800,14000,.8)]
    out=[]
    for ear in (0,1):
        pair=[]
        for path in (0,1):
            h=np.zeros(n)
            for lo,hi,rt in bands:
                x=r.normal(0,1,n)
                x=dsp.sosfiltfilt(dsp.butter(2,[lo,min(hi,SR*.45)],fs=SR,btype='bandpass',output='sos'),x)
                h+=x*np.exp(-6.91*t/rt)
            h*=smooth((t-.024-.006*path)/.06)
            h/=np.sqrt(np.sum(h*h))
            early=np.zeros(n)
            for k in range(17):
                dt=.011+.004*path+.078*(k/17)**1.25+r.uniform(-.002,.002)
                early[int(dt*SR)]+=r.choice([-1,1])*.3*np.exp(-dt/.05)*(1 if path==0 else .72)
            early=dsp.sosfilt(dsp.butter(1,[140,5200],fs=SR,btype='bandpass',output='sos'),early)
            h=h*(.86 if path==0 else .55)+early
            pair.append(fft.rfft(h.astype('f4'),size))
        out.append(pair)
    return out

# ----------------------------------------------- struck and plucked things
def stored(f):
    """Struck sounds are costly and used by every cue, so keep them on disk."""
    import hashlib,inspect,os
    from pathlib import Path
    mark=hashlib.md5(inspect.getsource(f).encode()).hexdigest()[:8]
    def get(*key):
        folder=Path(os.getenv('SCORE_WORK','work/score'))/'struck';path=folder/('-'.join([f.__name__,mark,*map(str,key)])+'.npy')
        try:return np.load(path)
        except Exception:pass
        y=f(*key);folder.mkdir(parents=True,exist_ok=True)
        try:
            part=path.with_suffix(f'.{os.getpid()}.npy');np.save(part,y);part.replace(path)
        except OSError:pass
        return y
    return lru_cache(maxsize=400)(get)
def clock(seconds):return np.arange(int(seconds*SR))/SR
def band(x,lo,hi,order=2):
    return dsp.sosfilt(dsp.butter(order,[lo,hi],fs=SR,btype='bandpass',output='sos'),x)
def modes(t,f,table,r,bend=0.,tau0=.03):
    y=np.zeros(len(t))
    phase=f*(t+bend*tau0*(1-np.exp(-t/tau0)))
    for ratio,amp,decay in table:
        if f*ratio>19000:continue
        y+=amp*np.exp(-t/decay)*np.sin(tau*ratio*phase+r.uniform(0,.6))
    return y

@stored
def drum(kind,step,take):
    """step 0..5 is how hard. Several men strike a little apart."""
    r=np.random.default_rng([len(kind),ord(kind[0]),step,take])
    v=.25+.15*step
    length,f,men=dict(great=(2.0,57,3),war=(1.5,74,4),rope=(.8,132,4),tabor=(.42,212,4),gran=(2.8,43,1),shield=(.5,176,9))[kind]
    out=np.zeros(int((length+.06)*SR));t=clock(length)
    for man in range(men):
        g=f*r.uniform(.965,1.035)
        if kind=='shield':
            y=modes(t,g*r.uniform(.8,1.25),[(1,.8,.05),(1.72,.6,.045),(2.61,.5,.05),(3.9,.36,.06),(5.3,.25,.05),(8.6,.16,.04)],r)
            y+=.9*band(r.normal(0,1,len(t)),500,4200)*np.exp(-t/.014)
        else:
            long=dict(great=.4,war=.27,rope=.13,tabor=.06,gran=.72)[kind]
            skin=[(1,1.,long),(1.594,.52,long*.52),(2.136,.4,long*.4),(2.296,.28,long*.35),(2.653,.27,long*.3),(2.918,.2,long*.25),(3.5,.16,long*.2),(4.06,.11,long*.17),(5.1,.08,long*.13)]
            y=modes(t,g,skin,r,bend=.42*v if kind!='gran' else .16*v,tau0=.026)
            # The wooden shell and the flat of the stick.
            y+=.2*v*modes(t,g*3.7,[(1,1,.07),(1.41,.7,.05),(2.2,.4,.035)],r)
            slap=band(r.normal(0,1,len(t)),180 if f<90 else 420,1700 if f<90 else 3600)
            y+=slap*(1.9*v+.1)*np.exp(-t/(.024 if kind!='gran' else .05))
            if kind!='gran':y+=band(r.normal(0,1,len(t)),1800,6400)*.55*v*v*np.exp(-t/.0055)
        y*=np.minimum(1,t/(.0012 if kind!='gran' else .006))
        y=np.tanh(y*(.8+.7*v))*r.uniform(.8,1.1)
        lag=int(abs(r.normal(0,.0075))*SR);out[lag:lag+len(y)]+=y
    out*=smooth((len(out)-np.arange(len(out)))/(.08*SR))
    out/=np.sqrt(np.sum(out*out)/SR)*np.sqrt(9)
    return (out*v**1.25*.95).astype('f4')
@stored
def anvil(size,step,take):
    r=np.random.default_rng(size*77+step*7+take)
    t=clock(1.5);v=.3+.14*step
    f=(523,664,842)[size]
    y=modes(t,f,[(1,.8,.21),(1.47,.75,.3),(2.09,.7,.34),(2.76,.5,.24),(3.31,.36,.2),(4.55,.24*v,.14),(6.1,.14*v,.08),(8.2,.09*v,.05)],r)
    y+=.35*modes(t,f*1.006,[(1.47,.75,.26),(2.09,.6,.3)],r)
    y+=.6*modes(t,143,[(1,1,.035),(1.7,.8,.03)],r)
    y+=band(r.normal(0,1,len(t)),900,5200)*.9*np.exp(-t/.007)
    y*=np.minimum(1,t/.0008)*smooth((1.5-t)/.2)
    y/=np.sqrt(np.sum(y*y)/SR)*3
    return (y*v**1.2*.7).astype('f4')
@stored
def tam(take,bright=1.):
    """A tam-tam blooms: low modes first, the shimmer half a second later."""
    r=np.random.default_rng(900+take);t=clock(5.2);y=np.zeros(len(t))
    for _ in range(110):
        f=np.exp(r.uniform(np.log(74),np.log(5200)));u=np.log2(f/74)/6.1
        y+=np.sin(tau*f*t+r.uniform(0,tau))*(1-np.exp(-t/(.004+.42*u*u)))*np.exp(-t/(2.1-1.35*u))*(1-.72*u*(2-bright))*r.uniform(.4,1)
    y+=band(r.normal(0,1,len(t)),1500,6500)*2.1*bright*(1-np.exp(-t/.3))*np.exp(-t/.8)
    y*=smooth((5.2-t)/1.2);y/=np.sqrt(np.sum(y*y)/SR)*2
    return (y*.55).astype('f4')
@stored
def rise(ms,take=0):
    """Rolled cymbal and skins drawing up to a downbeat."""
    r=np.random.default_rng(300+take);n=int(ms*SR/1000);t=np.arange(n)/SR;u=t/t[-1]
    y=band(r.normal(0,1,n),2100,8200)*.5+band(r.normal(0,1,n),700,2400)*.35
    y*=(1+.35*np.sin(tau*13*t+np.sin(tau*3*t)))*u**2.6*smooth((1-u)/.03)
    return (y*.4).astype('f4')
@stored
def pluck(kind,key,step):
    r=np.random.default_rng(key*9+step);f=hertz(key)
    v=.3+.14*step
    if kind=='harp':
        t=clock(min(3.6,1.4+420/f));y=np.zeros(len(t))
        for k in range(1,int(min(26,9500/f))+1):
            y+=np.sin(tau*f*k*(1+.00006*k*k)*t+r.uniform(0,1))*abs(np.sin(np.pi*k*.22))*k**-(1.75-.45*v)*np.exp(-t*(.75+f/420)*(k**.62))
        y+=band(r.normal(0,1,len(t)),300,2600)*.12*np.exp(-t/.008)
    elif kind=='piano':
        t=clock(4.2);y=np.zeros(len(t))
        for k in range(1,int(min(48,6500/f))+1):
            fk=f*k*np.sqrt(1+.00028*k*k)
            for d in (-.35,.4):
                y+=np.sin(tau*(fk+d*.4)*t+r.uniform(0,1))*k**-(1.35-.5*v)*np.exp(-t*(.42+.15*k**.9))*(abs(np.sin(np.pi*k*.13))+.1)
        y+=band(r.normal(0,1,len(t)),90,900)*.5*np.exp(-t/.02)
    elif kind=='bell':
        t=clock(6.5)
        y=modes(t,f,[(.5,.55,3.2),(1,.9,2.6),(1.2,.6,1.7),(1.5,.28,1.4),(2,.75,1.5),(2.67,.3,.8),(3.01,.25,.7),(4.1,.22,.5),(5.4,.12,.3)],r)
    elif kind=='timp':
        t=clock(2.6)
        y=modes(t,f,[(1,1,.62),(1.504,.62,.5),(1.99,.35,.4),(2.44,.22,.3),(2.89,.13,.24),(.62,.2,.09)],r,bend=.03,tau0=.03)
        y+=band(r.normal(0,1,len(t)),120,1500)*.8*v*np.exp(-t/.017)
    t=np.arange(len(y))/SR
    y=y*np.minimum(1,t/.0015)*smooth((t[-1]-t)/.3)
    y/=np.sqrt(np.sum(y*y)/SR)*2
    return (y*v**1.2*.62).astype('f4')

# --------------------------------------------------------------- mastering
@lru_cache(maxsize=2)
def weighting(size):
    """BS.1770 K-weighting, applied in the frequency domain."""
    hz=np.maximum(fft.rfftfreq(size,1/SR),1e-3)
    b,a=[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]
    c,d=[1,-2,1],[1,-1.99004745483398,.99007225036621]
    return np.abs(dsp.freqz(b,a,hz,fs=SR)[1]*dsp.freqz(c,d,hz,fs=SR)[1]).astype('f4')
def loudness(y):
    """Integrated loudness with both gates."""
    n=len(y);w=weighting(n)
    k=np.stack([fft.irfft(fft.rfft(y[:,c])*w,n) for c in range(2)],1)
    p=np.concatenate(([0],np.cumsum(np.sum(k*k,1,dtype='f8'))))
    win,hop=int(.4*SR),int(.1*SR)
    i=np.arange(0,max(1,n-win),hop);z=(p[np.minimum(i+win,n)]-p[i])/win
    z=z[z>10**(-6.931)]
    if not len(z):return -99.
    z=z[z>np.mean(z)*.1]
    return float(-.691+10*np.log10(np.mean(z)))
def thirds(y):
    n=len(y);P=sum(np.abs(fft.rfft(y[:,c]))**2 for c in (0,1));hz=fft.rfftfreq(n,1/SR)
    f=31.5*2**(np.arange(0,28)/3)
    return f,np.array([10*np.log10(P[(hz>=c*2**(-1/6))&(hz<c*2**(1/6))].sum()/n+1e-9) for c in f])
# The long-term balance of a large orchestra in a warm hall, by third octaves.
balance=[(31,-16),(40,-10),(50,-6),(63,-3.4),(100,-1.6),(200,-.4),(315,0),(500,-.6),(800,-2.2),(1250,-4),(2000,-7),(3150,-11),(5000,-16.5),(8000,-23.5),(16000,-40)]
def peak(y):
    return float(max(np.abs(dsp.resample_poly(y[i:i+SR*8],4,1,axis=0)).max() for i in range(0,len(y),SR*8)))
def master(y,target,loop=True,correct=6.,drive=1.,ceiling=-1.6,arc=None):
    """arc is the conductor's own line, (second, gain), drawn after the levelling."""
    n=len(y);hz=fft.rfftfreq(n,1/SR)
    f,now=thirds(y);want=curve(balance,f)
    gap=want-now;gap-=np.average(gap,weights=(f>80)&(f<2500))
    gap=np.clip(nd.gaussian_filter1d(gap,1.3)*.85,-correct,correct)
    g=10**(np.interp(np.log(np.maximum(hz,20)),np.log(f),gap)/20)/np.sqrt(1+(27/np.maximum(hz,1e-3))**6)
    # Air. The bodies close down early, so lift what bow, breath and bronze leave above 4 kHz.
    g=g*10**(3.5/20/(1+(4200/np.maximum(hz,1))**4))
    y=np.stack([fft.irfft(fft.rfft(y[:,c])*g,n) for c in (0,1)],1)
    mode='wrap' if loop else 'nearest'
    # One slow hand on the fader, then tape, then a look-ahead limiter.
    level=np.sqrt(nd.uniform_filter1d(np.mean(y*y,1),int(.3*SR),mode=mode)+1e-12)
    level=nd.gaussian_filter1d(level[::480],8,mode=mode).astype('f4')
    ref=np.percentile(level,70)
    gain=np.where(level>ref,(level/ref)**-.3,1)
    gain=np.interp(np.arange(n),np.arange(len(gain))*480,gain).astype('f4')
    y=(y*gain[:,None]).astype('f4')
    if arc:
        line=np.interp(np.arange(0,n,480)/SR,*zip(*arc))
        line=nd.gaussian_filter1d(line,7,mode=mode)
        y*=np.interp(np.arange(n),np.arange(len(line))*480,line).astype('f4')[:,None]
    push=10**((target-loudness(y))/20)
    for _ in range(5):
        x=np.tanh(y*(push*1.1*drive))/(1.1*drive)
        # Peaks are read at twice the rate, the gain is steered every 24 samples.
        m=n//24*24;top=np.max(np.abs(dsp.resample_poly(x[:m].astype('f4'),2,1,axis=0)).reshape(m//24,96),1)
        lim=10**(ceiling/20)
        need=np.minimum(1,lim/np.maximum(top,1e-9))
        need=nd.minimum_filter1d(need,13,mode=mode)
        need=nd.gaussian_filter1d(nd.uniform_filter1d(need,9,mode=mode),2,mode=mode)
        need=np.interp(np.arange(n),np.arange(m//24)*24+12,need).astype('f4')
        out=x*need[:,None]
        miss=target-loudness(out)
        if abs(miss)<.1:break
        push*=10**(miss/20)
    p=peak(out)
    if p>10**(-1.2/20):out*=10**(-1.2/20)/p
    return out.astype('f4')
