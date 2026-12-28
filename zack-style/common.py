import bpy,math,numpy as np
from mathutils import Vector
import os
OUT=os.environ.get('OUTD','/tmp/claude-0/s/556634776287/scratchpad/out/')
def reset(w=720,h=1280,sp=3):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=sp;c.use_adaptive_sampling=False
    c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE';c.denoising_prefilter='FAST';c.denoising_quality='BALANCED';c.max_bounces=6;c.diffuse_bounces=2;c.glossy_bounces=2;c.transparent_max_bounces=32;c.transmission_bounces=2
    c.use_light_tree=False;c.caustics_reflective=c.caustics_refractive=False;c.sample_clamp_indirect=3
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.use_persistent_data=True;s.view_settings.view_transform='Standard';s.view_settings.look='None';return s
def world(top=(.13,.38,.80),bot=(.72,.87,.98),amb=.55):
    w=bpy.data.worlds.new('w');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;n=t.nodes;L=t.links;o=n['World Output']
    tc=n.new('ShaderNodeTexCoord');sp=n.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Window'],sp.inputs[0]);r=n.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color=(*bot,1);r.color_ramp.elements[1].color=(*top,1);L.new(sp.outputs[1],r.inputs[0])
    b1=n.new('ShaderNodeBackground');L.new(r.outputs[0],b1.inputs[0]);b2=n['Background'];b2.inputs[0].default_value=(.75,.87,1,1);b2.inputs[1].default_value=amb
    lp=n.new('ShaderNodeLightPath');mx=n.new('ShaderNodeMixShader');L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);L.new(b2.outputs[0],mx.inputs[1]);L.new(b1.outputs[0],mx.inputs[2]);L.new(mx.outputs[0],o.inputs[0])
def look(o,p,t): o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
def light(p,t,e,size,col=(1,1,1)):
    d=bpy.data.lights.new('l','AREA');d.energy=e;d.size=size;d.color=col;o=bpy.data.objects.new('l',d);bpy.context.collection.objects.link(o);look(o,p,t);return o
def cam(lens=50):
    d=bpy.data.cameras.new('c');d.lens=lens;d.sensor_fit='VERTICAL';d.sensor_height=36;d.clip_start=.001;o=bpy.data.objects.new('c',d);bpy.context.collection.objects.link(o);bpy.context.scene.camera=o;return o
def ease(x,a=0,b=1): x=max(0,min(1,(x-a)/(b-a)));return x*x*(3-2*x)
def lerp(a,b,x): return np.asarray(a,float)*(1-x)+np.asarray(b,float)*x
def shot(path): bpy.context.scene.render.filepath=path;bpy.ops.render.render(write_still=True)
def metal(name='magnet'):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Metallic'].default_value=1;b.inputs['Base Color'].default_value=(.78,.8,.84,1);b.inputs['Roughness'].default_value=.16;return m
def ball(r,m,p=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=r,location=p);o=bpy.context.object;bpy.ops.object.shade_smooth();o.data.materials.append(m);return o
