"""Bake original periodic height fields into albedo/roughness and normal/AO maps.
Offline source tool only. Nothing is downloaded or sampled from a photograph."""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from PIL import Image
out=Path(__file__).resolve().parents[1]/'public'/'maps'
out.mkdir(exist_ok=True,parents=True)
R=np.random.default_rng(1113097)
N=1024
y,x=(np.indices((N,N),dtype=np.float32)+.5)/N
cl=lambda v:np.clip(v,0,1)
def noise(n,m=0,xx=x,yy=y,smooth=3):
    a=R.standard_normal((n,m or n),dtype=np.float32)
    return ndi.map_coordinates(a,(yy*n,xx*(m or n)),order=smooth,mode='grid-wrap')
def fbm(l,h,g=.55,xx=x,yy=y):
    return sum(g**(i-l)*noise(2**i,xx=xx,yy=yy,smooth=3 if i<8 else 1) for i in range(l,h+1))
def value(seed):
    return np.mod(np.sin(seed.astype(np.float64)*12.9898+78.233)*43758.545,1.).astype(np.float32)
def grad(q,n):
    return (np.roll(q,-1,axis=n)-np.roll(q,1,axis=n))*.5
def pack(name,base,height,rough,ao,relief=1.):
    dx=-grad(height,1)*relief;dy=grad(height,0)*relief
    inv=1/np.sqrt(dx*dx+dy*dy+1)
    n=np.stack([.5+.5*dx*inv,.5+.5*dy*inv,cl(ao),cl(.5+(height-np.mean(height))*.083)],-1)
    a=np.concatenate([cl(base/255.),cl(rough)[:,:,None]],axis=2)
    for sig,q in [('',a),('-n',n)]:
        im=Image.fromarray(np.rint(q*255).astype(np.uint8))
        im.save(out/(name+sig+'.webp'),quality=93,method=5,exact=True)
    print(name, np.mean(base),flush=True)
grain=R.normal(0,1,(N,N)).astype(np.float32)
coarse=fbm(2,8,.65)
stone=fbm(4,9,.64)
chips=fbm(6,9,.76)
pits=cl(-noise(440,540,smooth=1)-1.04)
def masonry(name,cols,rows,offset,scale,base,layers=.3):
    w=(x+stone*.0022*scale+chips*.0012*scale)*cols
    h=(y+stone*.0018*scale+chips*.00094*scale)*rows
    row=np.floor(h)
    w+=np.mod(row,2)*offset+value(np.mod(row,rows))*.25
    col=np.floor(w)
    key=np.mod(col,cols)+31*np.mod(row,rows)
    seed=value(key+4)
    a=(.5-np.abs(w-col-.5))*N/cols
    b=(.5-np.abs(h-row-.5))*N/rows
    d=np.minimum(a,b)-1.8*scale-cl(chips+stone-1.35)*3.4*scale
    corner=np.minimum(1,(a+b)/17)
    face=cl(d/(6.1*scale+seed*6))*corner
    joint=cl((d+.85)/1.5)
    slab=1.-np.exp(-np.maximum(0,d)*.287)
    crag=cl(-stone*.8-.7)*cl(chips+.5)
    quartz=cl(1-np.abs(coarse*1.3+stone*.36)*16)
    bands=noise(205,8,yy=y+stone*.0034)
    texture=coarse*.4+stone*.95+chips*.66+grain*.31+bands*layers
    water=cl(.35-coarse*.32-texture*.07-face*.21)
    light=(seed-.5)*32+texture*7+pits*-23+quartz*8-crag*13
    edge=cl(1.-np.abs(d-2.4)/1.95)*14
    shift=(value(key+9)-.5)*17
    facecolor=np.stack([light+shift,light+.33*shift,light-.5*shift],-1)+base
    rgb=(joint[:,:,None]*facecolor+(1-joint[:,:,None])*(48+7*chips[:,:,None]))*(.86+.14*face[:,:,None])+edge[:,:,None]
    rgb*=1.-.19*water[:,:,None]
    height=slab*4.7+face*1.6+texture*.35+chips*.18+grain*.12-crag*.68-pits*.89+seed*1.4
    ao=.51+.30*slab+.19*face-pits*.17+texture*.025
    rough=.48+.12*texture+.19*(1-slab)-water*.36+pits*.2
    pack(name,rgb,height,rough,ao,.73)
masonry('rampart',5,10,.48,1.08,[119,116,109],.41)
masonry('flagstone',7,8,.42,.73,[110,111,107],.15)
def natural(name,base,fine=1):
    strata=noise(95,5,yy=y+.058*coarse+.004*chips)
    crag=cl(-chips*.6-.5)
    topo=stone*.42+coarse*.76+strata*.35+grain*.16
    height=topo*2+chips*.38+grain*.19-pits*.43-crag*.6
    color=topo*14+chips*6+grain*2.8-crag*12
    rgb=base+np.stack([color+coarse*4,color,color-coarse*4],-1)
    pack(name,rgb,height,.69+topo*.15,.84+.09*topo+.02*chips,fine)
natural('shale',[104,103,99],.84)
def earth():
    mud=fbm(2,8,.68)
    fleck=cl(chips-1.65)
    wet=cl(.34-mud*.65-chips*.17)
    gravel=cl(noise(197,215,smooth=2)-.75)
    track=cl(1-np.abs(np.sin(x*2*np.pi*3+coarse*.32))/.27)
    grit=chips*.7+stone*.68+grain*.5
    val=(grit*7+mud*11+gravel*23+fleck*13-wet*16-track*8)
    rgb=[93,80,63]+np.stack((val+coarse*5,val+coarse*2,val-coarse*2),-1)
    pack('earth',rgb,(grit*.55+gravel*1.4)*(1.-.87*wet)+mud*.87-track*1.86,.66+.09*grit-.54*wet,.88+.08*grit,.94)
earth()
def wood():
    twist=fbm(2,7,.52)*.008
    grainflow=noise(8,404,xx=x+twist)+noise(18,210,xx=x+twist)*.9+noise(4,82,xx=x+twist)
    v=(x+.00085*chips)*9
    split=cl((.5-np.abs(v%1-.5))*60-1.3)
    plank=value(np.floor(v)%9)-.5
    knots=cl(1.-np.abs(noise(6,22))*3.)
    l=grainflow*8+coarse*8+chips*3+plank*25-knots*9+grain*3
    rgb=([117,78,46]+np.stack((l,l*.83,l*.71),-1))*(.36+.64*split[:,:,None])
    pack('oak',rgb,grainflow*.35+chips*.11+split*4+grain*.09,.48+grainflow*.039,.74+.23*split,.83)
wood()
def metal():
    score=noise(32,432,yy=y+x)
    pock=cl(chips-1.3)
    scuff=noise(310,4)
    l=10*coarse+stone*7+chips*4+score*3+grain*3-pock*19+scuff*2
    rgb=[116,112,106]+np.stack((l,l,l),-1)
    pack('iron',rgb,stone*.28+chips*.1+scuff*.08+score*.094-pock*.46,.33+.051*chips+.04*stone,.94-.17*pock,.74)
metal()

