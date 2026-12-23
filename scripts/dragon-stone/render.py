"""Step 2 of the dragon stone: renders maps.npz from gen.py with Blender (pip install bpy), using the light and camera of build-art.py.

Run in the folder with maps.npz: python3 render.py. Writes r-moss.png, r-clean.png and r-lit.png, about 35 s each.
The three pictures in assets/game/story (stone-moss, stone-clean, stone-lit) are these, cut to 720 x 1054 and saved as webp;
the lit one also got a soft glow round the flame and the letters, added by hand in Pillow.
"""
import os
import bpy,sys,math,numpy as np
from mathutils import Vector
ART=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'build-art.py')
src=open(ART).read().split('if __name__ == "__main__":')[0]
sys.argv=['x'];__file__=ART;sys.path.insert(0,os.path.dirname(ART))
exec(compile(src,__file__,'exec'))
M=np.load('maps.npz');S=M['S'];H,W=S.shape
def build(sc,which,lit):
    h=M[which+'_h'];col=M[which+'_c']**2.2;em=M[which+'_e']**2.2
    jj,ii=np.meshgrid(np.arange(W),np.arange(H))
    v=np.stack([(jj/W-.5)*2,-h,(H-1-ii)/W*2],-1).reshape(-1,3).astype(np.float32)
    idx=(ii*W+jj);ok=(S[:-1,:-1]&S[1:,:-1]&S[:-1,1:]&S[1:,1:])
    q=np.stack([idx[:-1,:-1][ok],idx[1:,:-1][ok],idx[1:,1:][ok],idx[:-1,1:][ok]],-1)
    used=np.zeros(H*W,bool);used[q.ravel()]=True;remap=np.cumsum(used)-1;v=v[used];q=remap[q]
    me=bpy.data.meshes.new('stone');me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel())
    me.loops.add(q.size);me.loops.foreach_set('vertex_index',q.ravel().astype(np.int32))
    me.polygons.add(len(q));me.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(len(q),4,np.int32))
    me.polygons.foreach_set('use_smooth',np.ones(len(q),bool));me.update();me.validate()
    for name,arr in (('col',col),('emit',em)):
        a=me.color_attributes.new(name,'FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([arr.reshape(-1,3)[used],np.ones((len(v),1))],1).astype(np.float32).ravel())
    m=bpy.data.materials.new('s');m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.82
    a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='col';nt.links.new(a.outputs['Color'],b.inputs['Base Color'])
    e=nt.nodes.new('ShaderNodeAttribute');e.attribute_name='emit';nt.links.new(e.outputs['Color'],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=2.2 if lit else 0
    me.materials.append(m);o=bpy.data.objects.new('stone',me);sc.collection.objects.link(o);o.rotation_euler=(math.radians(-5),0,0);return o
for name,which,lit in (('clean','clean',0),('lit','clean',1),('moss','moss',0)):
    if name!='lit': continue
    sc=stage();o=build(sc,which,lit)
    sun=bpy.data.objects['sun'];sun.rotation_euler=Vector((-.75,-.62,.8)).to_track_quat('Z','Y').to_euler();sun.data.energy=3.4;sun.data.angle=.2
    if lit: sun.data.energy=2.3;sc.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));cam.data.type='ORTHO';view=Vector((.2,-1,.46)).normalized()
    cam.rotation_euler=view.to_track_quat('Z','Y').to_euler();sc.collection.objects.link(cam);sc.camera=cam
    cam.data.ortho_scale=2.95;cam.location=Vector((0.02,-.2,1.3))+view*8;sc.render.resolution_x,sc.render.resolution_y=900,1150
    cam.data.ortho_scale=2.86
    sc.cycles.samples=40;snap(sc,f'r-{name}.png');print('done',name,flush=True)
