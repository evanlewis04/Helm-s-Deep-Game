"""Bake original periodic height fields into albedo/roughness and normal/AO maps.
Offline source tool only. Nothing is downloaded or sampled from a photograph.

Every surface is modelled the way it forms. Ashlar is split into facets, dressed
with a point chisel, chipped along its arrises and bedded in lime that has since
crumbled. Mud holds pebbles and boot prints. Planks carry knots, checks and nails.
Usage: python tools/forge_materials.py [name ...]"""
from pathlib import Path
import sys
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from PIL import Image
out=Path(__file__).resolve().parents[1]/'public'/'maps'
out.mkdir(exist_ok=True,parents=True)
cl=lambda v,a=0.,b=1.:np.clip(v,a,b)
def step(a,b,v):
    t=cl((v-a)/(b-a));return t*t*(3-2*t)
def mix(a,b,t):
    if np.ndim(a)>np.ndim(t):t=t[...,None]
    elif np.ndim(b)>np.ndim(t):t=t[...,None]
    return a+(b-a)*t
class Sheet:
    """One periodic tile. x runs right and y down, both 0 to 1."""
    def __init__(self,size,seed):
        self.n=size;self.r=np.random.default_rng(seed)
        self.y,self.x=(np.indices((size,size),dtype=np.float32)+.5)/size
        fy=np.fft.fftfreq(size)*size;fx=np.fft.rfftfreq(size)*size
        self.fy=fy[:,None];self.fx=fx[None,:]
    def noise(self,low,high=1e9,slope=1.,stretch=(1.,1.)):
        """Band-limited fractal noise, unit variance. stretch > 1 elongates that axis."""
        f=np.hypot(self.fx*stretch[0],self.fy*stretch[1])
        with np.errstate(divide='ignore'):gain=np.where(f>0,f**-(slope+1),0)
        gain=gain*(1/(1+(low/np.maximum(f,1e-6))**8))*np.exp(-(f/high)**2)
        q=np.fft.irfft2(np.fft.rfft2(self.r.standard_normal((self.n,self.n)))*gain,(self.n,self.n))
        return (q/q.std()).astype(np.float32)
    def cells(self,count,warp=0.,aspect=1.):
        """Nearest and second nearest feature: distances in cell widths, id, offset."""
        pts=self.r.random((count,2));pts[:,1]*=1/aspect
        tree=cKDTree(pts,boxsize=[1,1/aspect])
        wx=self.x+warp*self.noise(3,40,1.4);wy=self.y+warp*self.noise(3,40,1.4)
        q=np.stack([np.mod(wx,1),np.mod(wy/aspect,1/aspect)],-1).reshape(-1,2)
        d,i=tree.query(q,k=2,workers=4);s=np.sqrt(count*aspect)
        shape=(self.n,self.n)
        off=q-pts[i[:,0]];off[:,0]-=np.round(off[:,0]);off[:,1]-=np.round(off[:,1]*aspect)/aspect
        return (d[:,0]*s).reshape(shape).astype(np.float32),(d[:,1]*s).reshape(shape).astype(np.float32),i[:,0].reshape(shape),(off*s).reshape(*shape,2).astype(np.float32)
    def facets(self,count,tilt=1.,warp=.004,aspect=1.):
        """Split rock: each cell is a small plane broken off at its own angle."""
        one,two,i,off=self.cells(count,warp,aspect)
        a=self.r.normal(0,tilt,(count,2));lift=self.r.normal(0,.35,count)
        h=(off*a[i]).sum(-1)+lift[i]
        return h.astype(np.float32),cl((two-one)*3)
    def blur(self,v,s):return ndi.gaussian_filter(v,s,mode='wrap')
    def pack(self,name,rgb,height,rough,relief=1.,occlusion=1.,quality=88):
        """height is in texels. Occlusion is read from the relief at four scales."""
        n=self.n;g=lambda q,a:(np.roll(q,-1,axis=a)-np.roll(q,1,axis=a))*.5
        dx=-g(height,1)*relief;dy=g(height,0)*relief;inv=1/np.sqrt(dx*dx+dy*dy+1)
        ao=np.ones_like(height)
        for s,w in ((2,.2),(5,.13),(12,.07),(28,.035)):ao-=occlusion*w*cl((self.blur(height,s*n/1024)-height)*1024/n,-.6,4.)
        ao=cl(ao,.12,1)
        h=cl(.5+(height-height.mean())/(6.4*height.std()))
        nm=np.stack([.5+.5*dx*inv,.5+.5*dy*inv,ao,h],-1)
        al=np.concatenate([cl(rgb/255),cl(rough)[...,None]],-1)
        for sig,q in (('',al),('-n',nm)):
            Image.fromarray(np.rint(q*255).astype(np.uint8)).save(out/(name+sig+'.webp'),quality=quality,method=5,exact=True)
        print(name,rgb.reshape(-1,3).mean(0).round(1),'rough %.2f'%rough.mean(),'ao %.2f'%ao.mean(),flush=True)

def stonework(name,courses,seed,base,joint,size=2048,hewn=1.,worn=0.,lime=1.):
    """courses: list of (height, [left edges]) in tile units. joint in metres-ish tile units."""
    s=Sheet(size,seed);n=size;r=s.r;k=n/1024
    wx=s.x+.0016*s.noise(5,60,1.1)+.00055*s.noise(50,320,.8);wy=s.y+.0014*s.noise(5,60,1.1)+.0005*s.noise(50,320,.8)
    wy=np.mod(wy,1);wx=np.mod(wx,1)
    top=np.cumsum([0]+[c[0] for c in courses]);top=top/top[-1]
    row=cl(np.searchsorted(top,wy,side='right')-1,0,len(courses)-1).astype(int)
    d=np.full((n,n),9.,np.float32);ident=np.zeros((n,n),int);u=np.zeros((n,n),np.float32);v=u.copy();wide=u.copy();tall=u.copy()
    total=0
    for j,(_,edges) in enumerate(courses):
        m=row==j;e=np.sort(np.mod(edges,1));q=wx[m]
        i=np.searchsorted(e,q,side='right')-1
        left=np.where(i<0,e[-1]-1,e[i]);right=np.where(i<0,e[0],np.append(e[1:],e[0]+1)[i])
        i=np.mod(i,len(e));w=right-left;h=top[j+1]-top[j]
        a=np.minimum(q-left,right-q);b=np.minimum(wy[m]-top[j],top[j+1]-wy[m])
        c=.012*(.5+r.random(len(e)*4)).reshape(-1,4)
        side=((q-left)>(right-q)).astype(int)+2*((wy[m]-top[j])>(top[j+1]-wy[m]))
        rad=c[i,side];p=np.maximum(rad-a,0);z=np.maximum(rad-b,0)
        d[m]=np.where((a<rad)&(b<rad),rad-np.hypot(p,z),np.minimum(a,b))
        ident[m]=total+i;u[m]=(q-left)/w-.5;v[m]=(wy[m]-top[j])/h-.5;wide[m]=w;tall[m]=h;total+=len(e)
    per=lambda a,b:r.uniform(a,b,total).astype(np.float32)[ident]
    # Chipped arrises: the outline retreats where a coarse flake crosses it.
    flake,_=s.facets(5200,.8,.003);bite=s.noise(14,150,.9)
    chip=cl(flake*.75+bite*.7-.95,0,2.4)
    edge=d-joint*per(.5,1.5)-.0021*chip-.0006*s.noise(60,400,.6)
    stone=step(0,.0012,edge)
    arris=step(0,.0065,edge)**.6
    big,_=s.facets(420,.85,.012);mid,midge=s.facets(2600,.75,.006);small,_=s.facets(15000,.6,.003)
    fine=s.noise(120,900,.35);grain=s.noise(300,1e4,0);swell=s.noise(6,40,1.3)
    # Point-chisel strokes lie at one angle per block, stronger on some.
    ang=per(-1.0,1.0)+np.where(per(0,1)>.5,.9,-.5);phase=per(0,60)
    run=(s.x*np.cos(ang)+s.y*np.sin(ang))*n/k
    stroke=np.maximum(0,np.sin(run*.36+phase+1.3*s.noise(18,120,1)))**2*step(-.3,.9,s.noise(16,130,.7)+per(-1.3,.6))
    pit=cl(-s.noise(90,420,.3)-1.35,0,1.6)*step(-.5,1.2,s.noise(7,50,1))
    tilt=(u*per(-1,1)+v*per(-1,1))*3.3
    crack=np.zeros_like(d);web=s.cells(60,.0075);line=1-step(.0,.017+.012*cl(s.noise(6,40,1)),web[1]-web[0]);crack=line*(per(0,1)>.76)*step(-.5,.5,s.noise(5,40,1.1))*stone
    face=hewn*(1.55*big+1.05*mid+.42*small)+.75*swell+.24*fine+.12*grain-1.05*stroke*hewn-2.4*pit-3.4*crack+tilt
    face*=1-.62*worn
    # Beds of lime stand a little back from the stone and have fallen out in places.
    lost=step(.1,1.1,s.noise(9,70,1.1)+(.3-lime))
    sand=s.noise(90,900,.2);bed=-6.4-5.2*lost+.95*sand+.8*s.noise(20,140,.8)
    pillow=1-(1-arris)**2
    height=np.where(stone>.5,7.2*pillow-4.6+face*(.35+.65*arris)+per(-1.4,1.4),bed)
    height=s.blur(height,.55*k)*k
    # Colour: quarry variation, iron stain, soot in the hollows, bruised pale edges.
    hue=per(0,1);warm=np.where(hue<.42,0,np.where(hue<.72,1,np.where(hue<.9,2,3)))
    tones=np.array([[-2,0,3],[4,1,-4],[-12,-10,-7],[8,2,-8]],np.float32)[warm.astype(int)]
    light=per(-15,15)+3.3*mid+5.6*small+3.5*fine+3.4*grain+6*swell-4*stroke-24*pit-34*crack
    vein=cl(1-np.abs(s.noise(4,60,1.5,(1,2.2)))*11)*(per(0,1)>.6);light+=17*vein*(.6+.4*fine)
    stain=step(.5,1.9,s.noise(5,60,1.2))
    rgb=np.asarray(base,np.float32)+tones+light[...,None]
    rgb=mix(rgb,rgb*[1.,.88,.74],stain*.36)
    hollow=height-s.blur(height,7*k);cav=cl(-hollow/(3.*k));ridge=cl(hollow/(2.6*k))
    rgb=rgb*(1-.42*cav)[...,None]+13*ridge[...,None]
    bruise=step(.002,.0042,edge)*(1-step(.0045,.0115,edge))*step(-.4,1.1,bite+.5*flake)
    rgb+=17*bruise[...,None]
    limes=np.array([112,106,94],np.float32)+(9*sand+6*s.noise(20,200,.6))[...,None]
    limes=mix(limes,np.array([41,39,35],np.float32),cl(lost*1.15))
    rgb=mix(limes,rgb,stone)
    near=1-step(0,.0052,edge);rgb*=(1-.3*near*stone)[...,None]
    # Crusts of pale and ochre lichen keep to the drier faces.
    one,two,li,_=s.cells(900,.004);grow=step(.55,1.7,s.noise(4,40,1.2));size_=r.random(900)[li]
    disc=(1-step(.16+.3*size_,.24+.32*size_,one+.09*s.noise(60,300,.6)))*grow*stone*(size_>.35)
    rgb=mix(rgb,np.where((size_>.8)[...,None],np.array([139,121,74],np.float32),np.array([139,143,131],np.float32))+9*fine[...,None],disc*.5)
    rough=.63+.05*fine+.05*mid*hewn+.11*cav-.05*ridge-.16*worn*arris+.09*(1-stone)+.05*disc
    s.pack(name,rgb,height,rough,1.0 if not worn else .9,.8)

def rampart():
    r=np.random.default_rng(613);courses=[]
    for h in (1.08,.82,1.2,.93,1.05,.72,1.18,.96,1.12,.86):
        x=r.random();edges=[]
        while x<9:
            w=r.choice([.115,.155,.2,.235,.265],p=[.14,.24,.27,.21,.14])*r.uniform(.92,1.08)
            edges.append(x);x+=w
            if x-edges[0]>.93:break
        courses.append((h,edges))
    stonework('rampart',courses,1201,(114,111,106),.0021,size=1024 if DRAFT else 2048)
def flagstone():
    # Seven by eight: Stonework.block() cuts single slabs out of this grid.
    old=lambda q:np.mod(np.sin(q*12.9898+78.233)*43758.545,1.);r=np.random.default_rng(88);courses=[]
    for j in range(8):
        shift=(j%2)*.42+old(j)*.25
        courses.append((r.uniform(.93,1.07),[(i-shift+r.uniform(-.085,.085))/7 for i in range(7)]))
    stonework('flagstone',courses,977,(112,111,106),.0017,hewn=.52,worn=.62,lime=-.05,size=1024 if DRAFT else 2048)
def shale():
    s=Sheet(1024,4410);n=1024
    bed,_=s.facets(150,1.15,.009,.34);ledge,_=s.facets(900,1.05,.005,.4);chip,_=s.facets(6500,.8,.003,.7)
    strata=s.noise(5,220,.8,(9.,1.));fold=s.noise(3,30,1.5)
    one,two,_,_=s.cells(70,.011,.45);crack=1-step(0,.045,two-one)*step(-.3,.6,s.noise(3,30,1.2))
    fine=s.noise(110,700,.3);grain=s.noise(260,1e4,0)
    h=3.4*bed+2.3*ledge+.85*chip+1.25*strata+.9*fold+.27*fine+.14*grain-3.6*crack
    h=s.blur(h,.5)
    hollow=h-s.blur(h,8);cav=cl(-hollow/4);ridge=cl(hollow/3.5)
    light=5*strata+4*ledge+5*chip+4*fine+3*grain+4*fold-20*crack
    cool=step(-1,1.3,s.noise(3,24,1.4)+.4*strata)
    rgb=mix(np.array([106,101,94],np.float32)+light[...,None],np.array([99,102,103],np.float32)+light[...,None],cool)
    rgb=rgb*(1-.45*cav)[...,None]+15*ridge[...,None]
    s.pack('shale',rgb,h,.7+.05*fine+.09*cav-.05*ridge,.92,.62)
def earth():
    s=Sheet(1024,7117);n=1024;r=s.r
    lump=s.noise(6,70,1.05);clod,_=s.facets(1500,.6,.008);fine=s.noise(60,600,.45);grain=s.noise(240,1e4,0)
    h=2.7*lump+.8*clod+.62*fine+.22*grain
    # Boot prints: heel and sole pressed in, with a low rim of squeezed mud.
    press=np.zeros((n,n),np.float32)
    for i in range(34):
        cx,cy,a=r.random(),r.random(),r.normal(1.57,.55)
        dx=np.mod(s.x-cx+.5,1)-.5;dy=np.mod(s.y-cy+.5,1)-.5
        p=(dx*np.cos(a)+dy*np.sin(a))*8.2;q=(-dx*np.sin(a)+dy*np.cos(a))*8.2
        sole=np.hypot(cl(np.abs(p-.045)-.075,0,9),q)-(.05+.011*np.sin(p*18));heel=np.hypot(p+.125,q)-.037
        z=np.minimum(sole,heel);press+=r.uniform(.6,1.1)*(-3.4*(1-step(-.018,.004,z))+1.15*np.exp(-((z-.017)/.014)**2))
    h+=press
    # Two sizes of half-buried stone. Pebbles are domes with their own tone.
    shade=np.zeros((n,n),np.float32);mask=shade.copy();col=np.zeros((n,n,3),np.float32)
    for count,keep,dome in ((420,.2,3.8),(3600,.17,1.6)):
        one,_,i,_=s.cells(count,.004);size=r.uniform(.2,.44,count)[i];there=(r.random(count)<keep)[i]
        t=cl(1-(one/size)**2);m=there*step(0,.16,t);h=np.where(there&(t>0),np.maximum(h,h*.35+dome*np.sqrt(t)*1.5+.35*fine),h)
        tone=np.array([[118,113,104],[96,99,101],[128,112,92],[82,79,76]],np.float32)[r.integers(0,4,count)[i]]
        col=mix(col,tone+(7*fine+5*grain)[...,None],m);mask=np.maximum(mask,m)
    h=s.blur(h,.55);wet=step(.1,1.5,-lump-.16*press*-1)
    hollow=h-s.blur(h,9);cav=cl(-hollow/3.4);ridge=cl(hollow/3)
    mud=np.array([92,78,61],np.float32)+(9*fine+5*grain+8*lump+6*clod)[...,None]
    mud=mix(mud,np.array([106,95,77],np.float32)+(8*fine)[...,None],step(.2,1.6,s.noise(3,40,1.2)))
    straw=cl(s.noise(40,500,.1,(1.,9.))-2.1)*1.3+cl(s.noise(40,500,.1,(9.,1.))-2.2)*1.2
    rgb=mix(mix(mud,np.array([148,129,88],np.float32),cl(straw)),col,mask)
    rgb=rgb*(1-.45*cav)[...,None]*(1-.3*wet)[...,None]+11*ridge[...,None]
    s.pack('earth',rgb,h,.74+.05*fine-.34*wet-.07*mask,.98,.6)
def oak():
    s=Sheet(1024,3303);r=s.r;planks=9
    v=(s.x+.0012*s.noise(3,40,1.2,(1,3.)))*planks;i=np.floor(v).astype(int)%planks;f=v-np.floor(v)
    gap=np.minimum(f,1-f)/planks*1024
    bend=np.zeros_like(s.x);ring=np.zeros_like(s.x);knot=np.zeros_like(s.x)
    for k in range(15):
        c=(r.integers(0,planks)+r.uniform(.25,.75))/planks;y0=r.random();w=r.uniform(.006,.0125)
        dx=s.x-c;dy=(np.mod(s.y-y0+.5,1)-.5)/2.1;q=np.hypot(dx,dy)
        mine=i==int(c*planks)
        # The grain parts around a knot and closes again above and below it.
        bend+=mine*np.sign(dx)*w*1.5*np.exp(-(q/(w*2.6))**2);knot=np.maximum(knot,mine*(1-step(w*.72,w*1.05,q)));ring+=mine*np.exp(-(q/(w*1.4))**2)*np.sin(q*2600)
    across=(s.x-bend)*1024+r.uniform(0,900,planks)[i]
    slow=s.noise(2,60,1.1,(1.,7.))
    late=.5+.5*np.sin(across*.62+3.4*slow+1.9*np.sin(across*.071))
    fibre=s.noise(120,2e3,.25,(1.,30.));pore=cl(s.noise(150,2e3,0,(1.,16.))-1.25)
    check=cl(s.noise(24,400,.3,(1.,24.))-2.05)*2.2
    seam=step(1.1,4.2,gap);round_=step(0,11,gap)**.5
    tone=r.uniform(-1,1,planks)[i];cup=(f-.5)**2*r.uniform(-7,7,planks)[i]
    h=5.2*round_*seam+1.1*late**2+.75*fibre-1.5*pore-3.6*check+cup+.8*ring*(1-knot)+1.2*knot+r.uniform(-1.6,1.6,planks)[i]
    iron=np.zeros_like(h);bleed=iron.copy()
    for k in range(planks):
        for y0 in (.13,.63):
            for o in (.3,.7):
                dx=(s.x-(k+o+r.uniform(-.05,.05))/planks)*1024;dy=(np.mod(s.y-y0-r.uniform(-.012,.012)+.5,1)-.5)*1024
                q=np.hypot(dx,dy);iron=np.maximum(iron,1-step(4.2,5.4,q));h+=1.7*cl(1-(q/5.6)**2)-1.4*np.exp(-((q-7)/2.2)**2)
                bleed=np.maximum(bleed,np.exp(-(dx/(3+.05*np.abs(dy)))**2)*np.exp(-cl(dy,0,999)/62)*(dy>-4))
    h=s.blur(h,.45);l=13*late-19*pore+8*fibre+15*tone+5*slow-46*check
    brown=np.array([112,82,56],np.float32)+l[...,None]*np.array([1,.86,.7],np.float32);silver=np.array([113,107,97],np.float32)+l[...,None]*.85
    rgb=mix(brown,silver,cl(.36+.3*slow+.26*tone+.2*s.noise(4,60,1.1)))
    rgb=mix(rgb,np.array([58,38,25],np.float32)+(9*fibre)[...,None]+16*ring[...,None],knot*.85)
    rgb=mix(rgb,np.array([47,34,27],np.float32),bleed*.55);rgb=mix(rgb,np.array([72,66,62],np.float32)+(6*fibre)[...,None],iron)
    rgb*=(.17+.83*seam)[...,None]
    s.pack('oak',rgb,h,.63+.07*fibre-.07*late+.1*pore-.13*iron,.9,.55)
def grit():
    """Close detail for every mineral surface. RG slope, B height, A dry crust."""
    s=Sheet(1024,5150);n=1024
    a,_=s.facets(5200,.8,.004);b,_=s.facets(30000,.7,.002);fine=s.noise(90,1200,.2);grain=s.noise(300,1e4,0)
    pit=cl(-s.noise(70,500,.2)-1.15,0,1.7);h=s.blur(1.2*a+.8*b+.5*fine+.3*grain-2.3*pit,.45)
    g=lambda q,k:(np.roll(q,-1,axis=k)-np.roll(q,1,axis=k))*.5
    crust=cl(.5+.2*s.noise(5,300,.75))
    q=np.stack([cl(.5-.32*g(h,1)),cl(.5+.32*g(h,0)),cl(.5+h*.13),crust],-1)
    Image.fromarray(np.rint(q*255).astype(np.uint8)).save(out/'grit-n.webp',quality=84,method=5,exact=True);print('grit',flush=True)
# iron.webp is shared with every suit of armour and keeps its first bake.
DRAFT='--draft' in sys.argv
jobs={f.__name__:f for f in (rampart,flagstone,shale,earth,oak,grit)}
if __name__=='__main__':
    for name in [a for a in sys.argv[1:] if a!='--draft'] or jobs:jobs[name]()
