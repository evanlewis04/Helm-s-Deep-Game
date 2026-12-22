"""Compare browser captures made by renderers.mjs, without changing them.
    python tools/playtest/appearance.py chrome
Requires Pillow and NumPy. The checks catch missing material batches, not
differences in play or performance. Compare only like settings and frames.
"""
from pathlib import Path
import sys
import json
import numpy as np
from PIL import Image

name = sys.argv[1] if len(sys.argv)>1 else 'chrome'
assert name in ('chrome','edge')
folder = Path('work') / ('renderers-'+name)
reference = Path('work/r4-renderer')
report = Path('reports/studies')
current = json.loads((report / ('renderers-'+name+'.json')).read_text(encoding='utf8'))
assert not current['errors']
assert len(current['compilation']) == 42
assert not any(x.get('validation') or any(m['type']=='error' for m in x['messages']) for x in current['compilation'])
tests = {r['key']: r['frames'] for r in current['tests']}

def compare(a,b):
    def rgb(path):
        with Image.open(path) as im: return np.array(im.convert('RGB'),dtype=np.int16)
    x,y = rgb(a),rgb(b)
    assert x.shape == y.shape
    error = np.abs(x-y)
    # A mean can hide missing geometry. Inspect the worst local region too.
    h,w=x.shape[:2]
    dw,dh=w//32,h//24
    tile = error[:dh*24,:dw*32].reshape(24,dh,32,dw,3).mean(axis=(1,3,4))
    Y,X=np.unravel_index(np.argmax(tile),tile.shape)
    return dict(mean=round(float(error.mean()),5),maxChannelOver24Pct=round(float((error.max(axis=2)>24).mean()*100),5),
                highestTileMean=round(float(tile.max()),5),peakXY=[int(X*dw),int(Y*dh)],width=w,height=h)

result={'method':'High FXAA, seed 137, scripted manual ticks. Each RGB channel is a byte decoded from a browser JPEG. Mean absolute error, percent of pixels differing by over 24 in any channel, and top-left corner of the worst tile on a 32 by 24 grid. Includes the HUD. Small errors can come from rounding, lighting or compression. No speed inference.',
        'browser':current['channel'],'version':current['version'],'pairs':{}}
for i,phase in enumerate(('wall','breach','dawn')):
    for k in ['phase','role','tick','canvas','visible','background','samples']:
        assert tests['webgl-high-fxaa'][i][k] == tests['webgpu-high-fxaa'][i][k]
    suffix='-high-fxaa-'+phase+'.jpg'
    pair=result['pairs'][phase]=compare(folder/('webgl'+suffix),folder/('webgpu'+suffix))
    print(phase,pair)
if name=='chrome' and (reference/'webgpu-high-fxaa-dawn.jpg').exists():
    result['trialPairs']={p:compare(reference/('webgl-high-fxaa-'+p+'.jpg'),reference/('webgpu-high-fxaa-'+p+'.jpg')) for p in result['pairs']}
    result['webglStability']={file.stem:compare(file,folder/file.name) for file in reference.glob('webgl-*.jpg')}
    print('Trial',result['trialPairs'])
    print('WebGL largest mean',max(v['mean'] for v in result['webglStability'].values()))
(report/('appearance-'+name+'.json')).write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
assert all(v['mean']<4 and v['maxChannelOver24Pct']<5 for v in result['pairs'].values())

