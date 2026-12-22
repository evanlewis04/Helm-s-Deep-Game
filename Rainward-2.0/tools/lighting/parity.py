"""Inspect matched WebGL/WebGPU light-space depth and camera frames.
Run proof.mjs depth and/or scout with probe:balanced:0,probe:balanced:0:webgpu
for matching routes first. Then run python tools/lighting/parity.py trial depth
or python tools/lighting/parity.py trial scout.
"""
from pathlib import Path
from PIL import Image
import numpy as np
import json, sys

out=Path('work/lighting')/sys.argv[1]
mode=sys.argv[2] if len(sys.argv)>2 else 'depth'
preset=sys.argv[3] if len(sys.argv)>3 else 'balanced'
pair=[out/('probe-'+preset+'-0-'+backend) for backend in ('webgl','webgpu')]
meta=[json.loads((p/(mode+'.json')).read_text()) for p in pair]
assert meta[0]['source']==meta[1]['source']
sides=[m['config']['targets'][0][1] for m in meta]
assert sides[0]==sides[1]
n=sides[0]
results={}
for scene in sorted(set(meta[0]['routes'])&set(meta[1]['routes'])):
    a,b=[m['routes'][scene] for m in meta]
    assert a['signature']==b['signature']
    info=results[scene]={'signature':a['signature']}
    if mode=='depth':
        d=[]
        for p in pair:
            z=np.fromfile(p/(scene+'.rgba'),dtype=np.uint8).reshape(n,n,4)
            assert z[:,:,3].min()==255
            z=z.astype(np.int32)
            d.append(z[:,:,0]*255+z[:,:,1])
        diff=np.abs(d[1]-d[0])
        info['depth']={
            'median codes': [float(np.median(x)) for x in d],
            'mean error codes': float(diff.mean()),
            'mean error after Y flip':float(np.abs(d[1][::-1]-d[0]).mean()),
            'within one code percent':float(100*(diff<=1).mean()),
            'large depth discrepancy percent':float(100*(diff>=44).mean())}
        print(scene,info['depth'])
    stats=[]
    for f,g in zip(a['frames'],b['frames'],strict=True):
        with Image.open(pair[0]/f['file']) as gl,Image.open(pair[1]/g['file']) as gpu:
            rgb=np.asarray(gpu,dtype=np.int16)-np.asarray(gl,dtype=np.int16)
        err=np.abs(rgb)
        stats.append([float(err.mean()),float(rgb.mean()),float(100*(err.max(axis=2)>=8).mean())])
    info['frames']=len(stats)
    info['rgb difference'],info['signed difference'],info['percent >=8']=np.mean(stats,axis=0).tolist()
    print(scene,len(stats),'frames, mean absolute, signed and percent >=8',np.round(np.mean(stats,axis=0),4))
assert results
assert all(not m['errors'] for m in meta), 'See recorded browser errors before evaluating equivalence'
record={'build':meta[0]['source'],'apis':[m['config']['api'] for m in meta],'shadowSize':n,'results':results}
(out/('parity-'+mode+'-'+preset+'.json')).write_text(json.dumps(record,indent=2))
