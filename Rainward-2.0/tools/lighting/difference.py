"""Read-only comparison of matched rendered frames in a chosen region.
From Rainward-2.0 run python tools/lighting/difference.py v1 court planar
Averages are on JPEG decoded sRGB bytes. They are descriptive, not perceptual scores.
"""
from pathlib import Path
import json, sys
from PIL import Image
import numpy as np

tag, scene, right = sys.argv[1:4]
plane = sys.argv[4] if len(sys.argv)>4 else "0"
kind = sys.argv[5] if len(sys.argv)>5 else "clip"
root = Path("work/lighting") / tag
pair = [root/("probe-balanced-"+plane+"-webgl"),root/("probe-high-"+plane+"-webgl" if right=="high" else right+"-balanced-"+plane+"-webgl")]
meta = [json.loads((p/(kind+".json")).read_text()) for p in pair]
assert meta[0]["source"] == meta[1]["source"]
assert all(not p["errors"] for p in meta)
a,b = [p["routes"][scene] for p in meta]
assert a["signature"] == b["signature"]
regions = {"central":(250,190,1670,921),"floor":(310,602,1630,906),"full":(0,0,1920,1080)}
if scene=="climb": regions["wall"]=(225,194,677,774)
values = {k:[] for k in regions}
out=[]
for f,g in zip(a["frames"],b["frames"],strict=True):
    with Image.open(pair[0]/f["file"]) as left_image, Image.open(pair[1]/g["file"]) as right_image:
        diff=np.abs(np.asarray(left_image,dtype=np.int16)-np.asarray(right_image,dtype=np.int16))
    d=diff.max(axis=2)
    for label,(x,y,X,Y) in regions.items():
        cut=d[y:Y,x:X]
        values[label].append([float(diff[y:Y,x:X,:].mean()),float(100*(cut>=8).mean()),float(100*(cut>=24).mean())])
    out.append([f["tick"],float(d.mean())])
print("Comparison",scene,right,len(out),"matched frames")
for label, v in values.items():
    print(label,"mean RGB delta / 255, percent max-channel delta >= 8 and >= 24",np.round(np.mean(v,axis=0),3))
print("Highest delta ticks",sorted(out,key=lambda f:-f[1])[:4])
