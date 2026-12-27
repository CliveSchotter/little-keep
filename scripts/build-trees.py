"""Draws the trees that are no pines, the same way as the buildings: birch, oak, maple, willow, fairy and bare.

  python3 scripts/build-trees.py birch

It needs `pip install bpy pillow`. Each goes to assets/game/trees/<name>.webp, as tall as the pines.
"""
import importlib.util
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
name=sys.argv[1]; sys.argv=sys.argv[:1]
import bpy, bmesh
from mathutils import Vector, Matrix
sp=importlib.util.spec_from_file_location("art",HERE / "build-art.py"); art=importlib.util.module_from_spec(sp); sp.loader.exec_module(art)
art.C.update(bk="#F1EADB",bkd="#4A3B33",tr="#8A5730",g1="#E8C83E",g2="#D3AE2C",g3="#F4DE68",o1="#93B53E",o2="#7A9C34",o3="#B5CC55",m1="#E0692A",m2="#C24A22",m3="#F29A3C",
 w1="#7FA04A",w2="#68893E",w3="#A0BC62",f1="#E88BC8",f2="#C06AD0",f3="#FFC1E4",ft="#7C5BA8",bt="#7A6C70",sn="#F2F6FC")
r=random.Random(name)
sc=art.stage(); sc.cycles.samples=24
def limb(m,a,b,r0,r1):
    a,b=Vector(a),Vector(b); d=b-a
    o=art.cyl(m,0,0,0,r0,d.length,r1,seg=10,bevel=0)
    o.matrix_world=Matrix.Translation(a+d/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
def crown(cols,z,R,H,n,s):
    for i in range(n):
        u=r.uniform(-1,1); a=r.uniform(0,math.tau); k=(1-u*u)**.5
        x,y=R*k*math.cos(a),R*k*math.sin(a); zz=z+H*u
        o=art.ball(cols[0] if u<-.2 else cols[1] if r.random()<.5 else cols[2], x,y,zz,s*r.uniform(.8,1.15),.88,line=.02)
    art.ball(cols[0],0,0,z,min(R,H)*1.02,1.0*H/min(R,H) if H<R*1.6 else 1.5,line=.02)
if name=='birch':
    limb('bk',(0,0,0),(0.03,0,2.0),.13,.08)
    for i in range(8): art.box('bkd',.08*r.choice((-1,1))+.02,-.09,.15+i*.21,.1,.06,.035,line=0)
    crown(('g2','g1','g3'),2.35,.62,1.15,46,.34)
elif name=='oak':
    limb('tr',(0,0,0),(0,0,1.2),.22,.15); limb('tr',(0,0,.8),(.5,-.2,1.5),.1,.06); limb('tr',(0,0,.8),(-.5,.2,1.5),.1,.06)
    crown(('o2','o1','o3'),2.05,1.05,.8,50,.42)
elif name=='maple':
    limb('tr',(0,0,0),(0,0,1.3),.19,.12)
    crown(('m2','m1','m3'),2.2,.88,1.0,50,.38)
elif name=='willow':
    limb('tr',(0,0,0),(.05,0,1.5),.22,.15)
    crown(('w2','w1','w3'),2.35,.85,.45,24,.4)
    for i in range(46):
        a=i/46*math.tau; R=.8+.3*r.random(); L=r.uniform(.9,1.7)
        for k in range(6):
            art.ball(r.choice(('w1','w3','w2')),R*(1+.06*k)*math.cos(a),R*(1+.06*k)*math.sin(a),2.35-L*k/5,.17-.018*k,1.35,line=.012)
elif name=='fairy':
    limb('ft',(0,0,0),(.12,0,.8),.2,.13); limb('ft',(.12,0,.8),(-.1,0,1.5),.13,.1)
    crown(('f2','f1','f3'),2.15,.85,.8,46,.36)
    for i in range(14):
        a=r.uniform(0,math.tau); art.ball('glass',.95*math.cos(a),.95*math.sin(a),r.uniform(1.6,2.8),.06,line=0)
elif name=='bare':
    def grow(p,d,l,w,n):
        q=p+d*l; limb('bt',p,q,w,w*.65)
        art.ball('sn',*(p.lerp(q,.6)+Vector((0,0,w*.7))),w*1.1,.6,line=0)
        if n:
            for s in range(3 if n>2 else 2):
                e=(d+Vector((r.uniform(-.8,.8),r.uniform(-.8,.8),r.uniform(0,.4)))).normalized(); grow(q,e,l*.72,w*.62,n-1)
    grow(Vector((0,0,0)),Vector((0,0,1)),1.0,.17,4)
art.frame_up(sc,577); OUT = HERE.parent / "assets/game/trees" / f"{name}.webp"
art.snap(sc, OUT.with_suffix(".png"))
from PIL import Image
Image.open(OUT.with_suffix(".png")).convert("RGBA").save(OUT, quality=88)
OUT.with_suffix(".png").unlink()
