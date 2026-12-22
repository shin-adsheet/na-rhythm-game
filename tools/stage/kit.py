import bpy, math, random, sys, os
from mathutils import Vector, Matrix, Euler
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; OBJ=HERE+'../../public/rh/assets/obj/'
FONT=HERE+'mochiy.ttf'      # Google Fonts の Mochiy Pop One（置いてから使う）
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global _mats,_font; _mats={}; _sph.clear(); _font=bpy.data.fonts.load(FONT)
def lin(h):
    if isinstance(h,(tuple,list)): return tuple(h[:3])
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def mat(col,rough=.6,metal=0,emit=0,ecol=None,spec=.5,trans=0,coat=0,name=None):
    k=(str(col),rough,metal,emit,str(ecol),spec,trans,coat)
    if k in _mats: return _mats[k]
    m=bpy.data.materials.new(name or 'm'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*lin(col),1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=(*lin(ecol or col),1); b.inputs['Emission Strength'].default_value=emit
    _mats[k]=m; return m
def imgmat(path,emit=0,rough=.5,extend='REPEAT'):
    m=bpy.data.materials.new('img'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(path); t.extension=extend
    b.inputs['Roughness'].default_value=rough
    if emit:
        b.inputs['Base Color'].default_value=(0,0,0,1); nt.links.new(t.outputs['Color'],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=emit
    else: nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    return m
def beam_mat(col,strength=1.0,axis_len=1.0):
    """光の筋：先へ行くほど・ふちほど消える円すい（発光＋透明）"""
    m=bpy.data.materials.new('beam'); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; n.clear(); L=nt.links.new
    o=n.new('ShaderNodeOutputMaterial'); mix=n.new('ShaderNodeMixShader'); tr=n.new('ShaderNodeBsdfTransparent'); em=n.new('ShaderNodeEmission')
    em.inputs['Color'].default_value=(*lin(col),1); em.inputs['Strength'].default_value=strength
    tc=n.new('ShaderNodeTexCoord'); sep=n.new('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],sep.inputs[0])
    lw=n.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value=.35
    inv=n.new('ShaderNodeMath'); inv.operation='SUBTRACT'; inv.inputs[0].default_value=1; L(lw.outputs['Facing'],inv.inputs[1])
    pw=n.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.2; L(inv.outputs[0],pw.inputs[0])
    pz=n.new('ShaderNodeMath'); pz.operation='POWER'; pz.inputs[1].default_value=1.6; L(sep.outputs['Z'],pz.inputs[0])
    mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L(pw.outputs[0],mu.inputs[0]); L(pz.outputs[0],mu.inputs[1])
    mu2=n.new('ShaderNodeMath'); mu2.operation='MULTIPLY'; mu2.inputs[1].default_value=.5; mu2.use_clamp=True; L(mu.outputs[0],mu2.inputs[0])
    L(mu2.outputs[0],mix.inputs[0]); L(tr.outputs[0],mix.inputs[1]); L(em.outputs[0],mix.inputs[2]); L(mix.outputs[0],o.inputs[0])
    return m
def link(o,m=None):
    bpy.context.scene.collection.objects.link(o)
    if m is not None: o.data.materials.append(m)
    return o
def box(x,y,z,sx,sy,sz,m,bev=.02,rot=(0,0,0),seg=3):
    """中心 x,y 底 z の箱"""
    me=bpy.data.meshes.new('b'); v=[(a*sx/2,b*sy/2,c*sz/2) for a in(-1,1) for b in(-1,1) for c in(-1,1)]
    f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('b',me); link(o,m); o.location=(x,y,z+sz/2); o.rotation_euler=rot
    if bev:
        md=o.modifiers.new('bv','BEVEL'); md.width=min(bev,sx*.45,sy*.45,sz*.45); md.segments=seg
        for p in me.polygons: p.use_smooth=True
        md.harden_normals=True
    return o
def cyl(p0,p1,r,m,seg=20,r2=None,caps=True):
    p0,p1=Vector(p0),Vector(p1); d=p1-p0; L=d.length; r2=r if r2 is None else r2
    vs=[];fs=[]
    for i in range(seg):
        a=2*math.pi*i/seg; vs.append((r*math.cos(a),r*math.sin(a),0)); vs.append((r2*math.cos(a),r2*math.sin(a),L))
    for i in range(seg): j=(i+1)%seg; fs.append((2*i,2*j,2*j+1,2*i+1))
    if caps: fs.append(tuple(2*i for i in reversed(range(seg)))); fs.append(tuple(2*i+1 for i in range(seg)))
    me=bpy.data.meshes.new('c'); me.from_pydata(vs,[],fs); me.update()
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    o=bpy.data.objects.new('c',me); link(o,m); o.location=p0; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y'); return o
_sph={}
def sph(x,y,z,r,m,sub=3,scale=(1,1,1)):
    """球。形は使い回す（1 つずつ作ると、数が多いとき遅い）"""
    k=(sub,m.name)
    if k not in _sph or k[1] not in bpy.data.materials:
        nu,nv=16*max(1,sub-1),8*max(1,sub-1); vs=[(0,0,1)]; fs=[]
        for j in range(1,nv):
            p=math.pi*j/nv
            for i in range(nu): t=2*math.pi*i/nu; vs.append((math.sin(p)*math.cos(t),math.sin(p)*math.sin(t),math.cos(p)))
        vs.append((0,0,-1)); L=len(vs)-1
        for i in range(nu): fs.append((0,1+i,1+(i+1)%nu)); fs.append((L,1+(nv-2)*nu+(i+1)%nu,1+(nv-2)*nu+i))
        for j in range(nv-2):
            for i in range(nu): q,w=1+j*nu+i,1+j*nu+(i+1)%nu; fs.append((q,q+nu,w+nu,w))
        me=bpy.data.meshes.new('sph'); me.from_pydata(vs,[],fs); me.polygons.foreach_set('use_smooth',[True]*len(fs)); me.materials.append(m); me.update(); _sph[k]=me
    o=bpy.data.objects.new('sph',_sph[k]); link(o); o.location=(x,y,z); o.scale=(r*scale[0],r*scale[1],r*scale[2]); return o
def torus(x,y,z,R,r,m,rot=(0,0,0),seg=64):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,major_segments=seg,minor_segments=12,location=(x,y,z),rotation=rot); o=bpy.context.object
    for p in o.data.polygons: p.use_smooth=True
    o.data.materials.append(m); return o
def quad(p,m,uv=True):
    me=bpy.data.meshes.new('q'); me.from_pydata(p,[],[(0,1,2,3)]); 
    u=me.uv_layers.new(); 
    for i,c in enumerate([(0,0),(1,0),(1,1),(0,1)]): u.data[i].uv=c
    me.update(); return link(bpy.data.objects.new('q',me),m)
def text(s,x,y,z,size,m,depth=.02,rot=(math.pi/2,0,0),bev=.004,align='CENTER'):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=_font; c.size=size; c.extrude=depth; c.bevel_depth=bev; c.align_x=align; c.align_y='CENTER'
    o=bpy.data.objects.new('t',c); link(o,m); o.location=(x,y,z); o.rotation_euler=rot; return o
def neon(s,x,y,z,size,col,power=14,tube=.018,rot=(math.pi/2,0,0)):
    """ネオン管の文字（輪郭を管にする）"""
    c=bpy.data.curves.new('n','FONT'); c.body=s; c.font=_font; c.size=size; c.fill_mode='NONE'; c.bevel_depth=tube; c.align_x='CENTER'; c.align_y='CENTER'
    o=bpy.data.objects.new('n',c); link(o,mat('#000000',emit=min(power,24)*.16,ecol=col)); o.location=(x,y,z); o.rotation_euler=rot; return o
PAL={'wood':'#b98a62','woodDark':'#7a5238','metal':'#aab0c0','metalMedium':'#6e7488','metalDark':'#3a3f52','carpet':'#8f7bd6','carpetDarker':'#6c5ab0','carpetWhite':'#f1ebff','lamp':'#fff2cc','plant':'#5fae72','glass':'#9fd6ff','_defaultMat':'#d9d6e6','fur':'#c58f5a','white':'#f4f4fa','red':'#e5566d','green':'#5fae72','brown':'#9a6b45','brownDark':'#6e4a30','brownDarkest':'#4a3222','brownLight':'#c39a6b','purple':'#8a63d2','purpleLight':'#b99af0','orange':'#f59e42','yellow':'#ffd84d','greyLight':'#cfd3df'}
def kenney(name,x,y,z=0,s=2.0,rz=0,pal=None,emit=None,bev=.0):
    """家具：置いた所が底面のまん中になるように"""
    vs=[];groups={};cur='_defaultMat'
    for l in open(OBJ+name+'.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': vs.append((float(p[1]),-float(p[3]),float(p[2])))
        elif p[0]=='usemtl': cur=p[1]
        elif p[0]=='f': groups.setdefault(cur,[]).append([int(q.split('/')[0])-1 for q in p[1:]])
    lo=[min(c) for c in zip(*vs)]; hi=[max(c) for c in zip(*vs)]
    vs=[(a-(lo[0]+hi[0])/2,b-(lo[1]+hi[1])/2,c-lo[2]) for a,b,c in vs]
    me=bpy.data.meshes.new(name); faces=[];mi=[];o=bpy.data.objects.new(name,me)
    seen=set()
    for i,(k,f) in enumerate(groups.items()):
        # 裏表で 2 枚重なっている面・つぶれた面をのぞく（重なっていると真っ黒になる）
        g=[]
        for q in f:
            key=frozenset(tuple(round(c,4) for c in vs[v]) for v in q)
            if len(key)<3 or key in seen: continue
            seen.add(key); g.append(q)
        f=g
        col=(pal or {}).get(k,PAL.get(k,'#cccccc')); e=(emit or {}).get(k,0)
        me.materials.append(mat(col,.55 if k not in('metal','metalDark','metalMedium') else .35,0,emit=e)); faces+=f; mi+=[i]*len(f)
    me.from_pydata(vs,[],faces); me.polygons.foreach_set('material_index',mi); me.shade_flat(); me.update(); link(o)
    md=o.modifiers.new('w','WELD'); md.merge_threshold=.0005
    md=o.modifiers.new('d','DECIMATE'); md.decimate_type='DISSOLVE'; md.angle_limit=math.radians(1); md.delimit={'MATERIAL'}
    md=o.modifiers.new('bv','BEVEL'); md.width=.006; md.segments=2; md.limit_method='ANGLE'; md.angle_limit=math.radians(40); md.use_clamp_overlap=True
    o.location=(x,y,z); o.scale=(s,s,s); o.rotation_euler=(0,0,math.radians(rz)); return o
def area(x,y,z,sx,sy,power,col,target=None,rot=None,vis=False,spread=None):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=lin(col)
    if spread: l.spread=math.radians(spread)
    o=bpy.data.objects.new('a',l); link(o); o.location=(x,y,z)
    if target is not None: o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(target)-Vector((x,y,z))).to_track_quat('-Z','Y')
    elif rot: o.rotation_euler=rot
    o.visible_camera=vis; return o
def point(x,y,z,power,col,r=.05):
    l=bpy.data.lights.new('p','POINT'); l.energy=power; l.color=lin(col); l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); link(o); o.location=(x,y,z); o.visible_camera=False; return o
def spot(x,y,z,target,power,col,ang=35,blend=.6,r=.05):
    l=bpy.data.lights.new('s','SPOT'); l.energy=power; l.color=lin(col); l.spot_size=math.radians(ang); l.spot_blend=blend; l.shadow_soft_size=r
    o=bpy.data.objects.new('s',l); link(o); o.location=(x,y,z); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(Vector(target)-Vector((x,y,z))).to_track_quat('-Z','Y'); o.visible_camera=False; return o
def truss(p0,p1,w=.3,m=None,step=None,r=.02):
    """四角いトラス"""
    m=m or mat('#8d93a8',.35,.8); p0,p1=Vector(p0),Vector(p1); d=(p1-p0); L=d.length; d.normalize()
    up=Vector((0,0,1)) if abs(d.z)<.9 else Vector((0,1,0)); a=d.cross(up).normalized(); b=a.cross(d).normalized()
    c=[a*w/2+b*w/2,-a*w/2+b*w/2,-a*w/2-b*w/2,a*w/2-b*w/2]
    for q in c: cyl(p0+q,p1+q,r,m,8)
    n=max(1,round(L/(step or w))); 
    for i in range(n):
        t0,t1=p0+d*(L*i/n),p0+d*(L*(i+1)/n)
        for k in range(4):
            q0,q1=c[k],c[(k+1)%4]
            cyl(t0+(q0 if i%2 else q1),t1+(q1 if i%2 else q0),r*.55,m,6)
def par(x,y,z,target,col,power=0,s=1,beam=0,bw=.18,bs=1.2,lens=30):
    """灯体＋レンズの光＋（あれば）光の筋"""
    P=Vector((x,y,z)); d=(Vector(target)-P); L=d.length; d.normalize()
    cyl(P-d*.14*s,P+d*.14*s,.1*s,mat('#1b1d28',.4,.6),18); cyl(P+d*.141*s,P+d*.15*s,.085*s,mat('#ffffff',emit=lens,ecol=col),18)
    if power: spot(*(P+d*.2*s),target,power,col,ang=30)
    if beam:
        far=P+d*(.16*s+beam); near=P+d*.16*s
        o=cyl(far,near,.08*s+beam*bw,beam_mat(col,bs),40,r2=.07*s,caps=False)
        o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=True
def speaker(x,y,z,w=.9,h=1.3,d=.8,rz=0,cones=2):
    body=mat('#16171f',.55); R=Euler((0,0,math.radians(rz))).to_matrix()
    b=box(x,y,z,w,d,h,body,.03,rot=(0,0,math.radians(rz)))
    for i in range(cones):
        cz=z+h*(i+.5)/cones; r=min(w,h/cones)*.38; f=R@Vector((0,-d/2-.002,0)); n=R@Vector((0,-1,0)); c=Vector((x,y,cz))+f
        cyl(c,c+n*.03,r*1.12,mat('#2c2e3c',.4,.4),36); cyl(c+n*.012,c+n*.034,r*.95,mat('#0d0e14',.7),36,r2=r*.92); cyl(c+n*.02,c+n*.05,r*.36,mat('#3b3e52',.3,.5),24)
def cam(portrait,vfov,horizon,pos,look_x=0,res=None):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
    W,H=res; sc.render.resolution_x=W; sc.render.resolution_y=H
    c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=12/math.tan(math.radians(vfov)/2)
    o.location=pos; o.rotation_euler=(math.pi/2,0,look_x)
    c.shift_y=(horizon-.5)*(1 if H>=W else 1)     # horizon：上から何割か
    c.clip_end=5000; return o
def world(col,strength=1,col2=None):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*lin(col),1); b.inputs[1].default_value=strength
def render(path,spp=64,view='AgX',look='AgX - Medium High Contrast',exposure=0,bounces=6,clamp=6):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.03
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=bounces; c.diffuse_bounces=3; c.glossy_bounces=3; c.transparent_max_bounces=24; c.sample_clamp_indirect=clamp
    c.caustics_reflective=False; c.caustics_refractive=False
    sc.view_settings.view_transform=view
    try: sc.view_settings.look=look
    except Exception as e: print('look',e)
    sc.view_settings.exposure=exposure
    sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.render.image_settings.file_format='PNG'; sc.render.filepath=path; sc.render.use_persistent_data=False
    bpy.ops.render.render(write_still=True)
