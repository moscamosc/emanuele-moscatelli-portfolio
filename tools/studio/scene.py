import bpy, bmesh, math, random
from mathutils import Vector, Matrix
R=math.radians
def V(x,y,z): return Vector((x,-z,y))      # coordinate three.js (y in alto, z verso chi guarda) -> Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; col=sc.collection
GROUPS={}                                   # atlante -> oggetti
def add(ob,group):
    if ob.name not in col.objects: col.objects.link(ob)
    GROUPS.setdefault(group,[]).append(ob); return ob
def apply(ob):
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data=me; return ob
def bevel(ob,w,seg=3):
    if w: m=ob.modifiers.new('b','BEVEL'); m.width=w; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=R(35); m.harden_normals=False
    for p in ob.data.polygons: p.use_smooth=False
    return ob
# ── materiali ──
def mat(name,color,rough=.6,metal=0,noise=0,nscale=8,bump=0,bscale=60,emit=0,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    c=tuple(((int(color[i:i+2],16)/255)+.055)/1.055 if int(color[i:i+2],16)>10 else int(color[i:i+2],16)/255/12.92*1 for i in (1,3,5))
    c=tuple(x**2.4 if int(color[i:i+2],16)>10 else x for x,i in zip(c,(1,3,5)))
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Specular IOR Level'].default_value=spec
    if emit: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=emit
    g=nt.nodes.new('ShaderNodeNewGeometry')
    if noise:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=nscale; n.inputs['Detail'].default_value=8; n.inputs['Roughness'].default_value=.65; nt.links.new(g.outputs['Position'],n.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.7; r.inputs['To Min'].default_value=1-noise; r.inputs['To Max'].default_value=1+noise
        nt.links.new(n.outputs['Fac'],r.inputs['Value'])
        mul=nt.nodes.new('ShaderNodeVectorMath'); mul.operation='SCALE'; mul.inputs[0].default_value=c; nt.links.new(r.outputs['Result'],mul.inputs['Scale']); nt.links.new(mul.outputs['Vector'],b.inputs['Base Color'])
    if bump:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=6; nt.links.new(g.outputs['Position'],n.inputs['Vector'])
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.01; nt.links.new(n.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    return m
PLASTER=mat('plaster','#b9b3a8',.95,noise=.07,nscale=1.3,bump=.35,bscale=9)
CEIL=mat('ceil','#a9a49b',.95)
CONC=mat('concrete','#6f6a64',.5,noise=.28,nscale=1.1,bump=.12,bscale=14)
LAM=mat('laminate','#c4370f',.42,noise=.05,nscale=3)
BLACK=mat('black','#17171a',.5)
BLACKM=mat('blackmetal','#1d1d20',.38,metal=.6)
STEEL=mat('steel','#9a9a9e',.3,metal=1)
IRON=mat('iron','#cfcabd',.5,noise=.04)
OAK=mat('oak','#9a6b41',.5,noise=.22,nscale=5)
PAPER=mat('paper','#ffffff',.9)
FRAME=mat('frame','#1b1715',.5)
BIRCH=mat('birch','#b98f63',.55,noise=.15,nscale=7)
CONE=mat('cone','#202022',.8); RUB=mat('rubber','#0c0c0d',.55)
WIN=mat('window','#35312d',.5)
BEZ=mat('bezel','#0d0d0f',.6)
# ── primitive ──
def box(w,h,d,x,y,z,m,bv=.004,group='cab',rx=0,ry=0,seg=3):
    me=bpy.data.meshes.new('box'); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('box',me); me.materials.append(m); o.location=V(x,y,z); o.rotation_euler=(rx,0,ry); return add(bevel(o,bv,seg),group)
def cyl(r1,r2,h,x,y,z,m,group='props',seg=40,bv=0,axis='y',rx=0,ry=0):
    me=bpy.data.meshes.new('cyl'); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r1,radius2=r2,depth=h); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('cyl',me); me.materials.append(m); o.location=V(x,y,z)
    o.rotation_euler=(R(90) if axis=='z' else rx,R(90) if axis=='x' else 0,ry); bevel(o,bv)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    return add(o,group)
def plane(corners,m,group):
    me=bpy.data.meshes.new('pl'); me.from_pydata([V(*c) for c in corners],[],[list(range(len(corners)))]); me.materials.append(m); return add(bpy.data.objects.new('pl',me),group)
def tube(pts,r,m,group='props',res=10,cyclic=False):
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; cu.resolution_u=res; s=cu.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyclic
    for bp,p in zip(s.bezier_points,pts): bp.co=V(*p); bp.handle_left_type=bp.handle_right_type='AUTO'
    o=bpy.data.objects.new('tube',cu); cu.materials.append(m); col.objects.link(o); bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n=bpy.data.objects.new('tube',me); bpy.data.objects.remove(o)
    for p in me.polygons: p.use_smooth=True
    return add(n,group)
# ── stanza ──
X0,X1,ZB,ZF,H=-4.6,5.2,-4.15,7.0,3.9
plane([(X0,0,ZF),(X1,0,ZF),(X1,0,ZB),(X0,0,ZB)],CONC,'floor')
plane([(X0,0,ZB),(X1,0,ZB),(X1,H,ZB),(X0,H,ZB)],PLASTER,'back')
plane([(X1,0,ZB),(X1,0,ZF),(X1,H,ZF),(X1,H,ZB)],PLASTER,'room')
plane([(X1,0,ZF),(X0,0,ZF),(X0,H,ZF),(X1,H,ZF)],PLASTER,'room')
plane([(X0,H,ZB),(X1,H,ZB),(X1,H,ZF),(X0,H,ZF)],CEIL,'room')
# parete sinistra con vano finestra
W0,W1,WY0,WY1=-1.75,1.85,.95,3.25
for a in ([(X0,0,ZF),(X0,0,W1),(X0,H,W1),(X0,H,ZF)],[(X0,0,W0),(X0,0,ZB),(X0,H,ZB),(X0,H,W0)],[(X0,0,W1),(X0,0,W0),(X0,WY0,W0),(X0,WY0,W1)],[(X0,WY1,W1),(X0,WY1,W0),(X0,H,W0),(X0,H,W1)]): plane(a,PLASTER,'room')
D=.28
for a in ([(X0,WY0,W1),(X0,WY0,W0),(X0-D,WY0,W0),(X0-D,WY0,W1)],[(X0,WY1,W0),(X0,WY1,W1),(X0-D,WY1,W1),(X0-D,WY1,W0)],[(X0,WY0,W0),(X0,WY1,W0),(X0-D,WY1,W0),(X0-D,WY0,W0)],[(X0,WY1,W1),(X0,WY0,W1),(X0-D,WY0,W1),(X0-D,WY1,W1)]): plane(a,PLASTER,'room')
zc,yc=(W0+W1)/2,(WY0+WY1)/2
for i in range(5): box(.05,WY1-WY0,.05 if i%4 else .09,X0-.2,yc,W0+(W1-W0)*i/4,WIN,.004,'room')
for i in range(4): box(.05,.045 if i%3 else .09,W1-W0,X0-.2,WY0+(WY1-WY0)*i/3,zc,WIN,.004,'room')
box(.34,.035,W1-W0+.1,X0-.06,WY0-.01,zc,IRON,.006,'room')
# battiscopa
for i in range(10): box((X1-X0)/10,.09,.018,X0+(X1-X0)*(i+.5)/10,.045,ZB+.009,WIN,0,'props'); box(.018,.09,ZF-ZB,X1-.009,.045,(ZB+ZF)/2,WIN,.003,'room')
# ── radiatore in ghisa ──
for i in range(13):
    x=-3.75+i*.062
    for dz in (0,.07): cyl(.019,.019,.56,x,.42,ZB+.075+dz,IRON,'props',14)
    for y in (.13,.71): box(.056,.075,.13,x,y,ZB+.11,IRON,.02,'props')
tube([(-3.80,.13,ZB+.11),(-3.92,.13,ZB+.11),(-3.95,.05,ZB+.11),(-3.95,-.05,ZB+.11)],.014,IRON)
tube([(-3.80,.71,ZB+.11),(-3.95,.71,ZB+.11),(-3.99,.5,ZB+.08),(-3.99,-.05,ZB+.08)],.014,IRON)
cyl(.024,.028,.05,-3.86,.71,ZB+.14,PAPER,'props',20,.004,'z')
# ── diffusore da studio su stativo ──
sx,sz,a=2.55,-3.3,R(-24)
def spk(dx,dy,dz): q=Matrix.Rotation(a,3,'Z')@Vector((dx,-dz,0)); return sx+q.x,dy,sz-q.y
box(.30,.02,.34,sx,.01,sz,BLACKM,.004,'props',ry=a); box(.24,.015,.26,sx,.985,sz,BLACKM,.003,'props',ry=a)
for dx in (-.05,.05): q=spk(dx,.5,0); cyl(.019,.019,.96,*q,BLACKM,'props',20)
box(.31,.50,.33,*spk(0,1.245,0),BIRCH,.006,'props',ry=a); box(.29,.48,.012,*spk(0,1.245,.168),BLACK,.004,'props',ry=a)
def disc(dy,r,m,dz,th,r2=None): x,y,z=spk(0,dy,dz); o=cyl(r,r2 or r,th,x,y,z,m,'props',56,0); o.rotation_euler=(R(90),0,a); return o
def ring(dy,R0,r,m,dz):
    me=bpy.data.meshes.new('tor'); bm=bmesh.new(); n,k=56,12; vs=[[bm.verts.new(((R0+r*math.cos(2*math.pi*j/k))*math.cos(2*math.pi*i/n),(R0+r*math.cos(2*math.pi*j/k))*math.sin(2*math.pi*i/n),r*math.sin(2*math.pi*j/k))) for j in range(k)] for i in range(n)]
    for i in range(n):
        for j in range(k): bm.faces.new((vs[i][j],vs[(i+1)%n][j],vs[(i+1)%n][(j+1)%k],vs[i][(j+1)%k])).smooth=True
    bm.to_mesh(me); bm.free(); me.materials.append(m); o=bpy.data.objects.new('ring',me); x,y,z=spk(0,dy,dz); o.location=V(x,y,z); o.rotation_euler=(R(90),0,a); add(o,'props')
disc(1.17,.118,STEEL,.175,.006); ring(1.17,.094,.012,RUB,.181); disc(1.17,.088,CONE,.180,.008,.03)
disc(1.17,.032,RUB,.186,.010,.022); disc(1.39,.052,STEEL,.175,.006); disc(1.39,.026,CONE,.181,.01,.012); ring(1.39,.034,.006,RUB,.18)
# ── sgabello in rovere ──
def stool(x,z,rot):
    cyl(.165,.165,.032,x,.625,z,OAK,'props',56,.008)
    for i in range(4):
        t=rot+i*math.pi/2; c,s=math.cos(t),math.sin(t); tube([(x+c*.10,.61,z+s*.10),(x+c*.145,.31,z+s*.145),(x+c*.19,.0,z+s*.19)],.0145,OAK)
    cyc=[(x+math.cos(t)*.158,.235,z+math.sin(t)*.158) for t in [i*math.pi/6 for i in range(12)]]; tube(cyc,.007,BLACKM,cyclic=True)
stool(1.42,-2.35,.5)
# ── stampe incorniciate appoggiate al muro (le copertine arrivano nel sito) ──
PR=[]
def printframe(name,s,x,dz,tilt,yaw=0):
    th=.028; cy=s/2*math.cos(tilt); z=ZB+dz+s/2*math.sin(tilt)
    M=Matrix.Translation(V(x,cy+.004,z))@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(-tilt,4,'X')
    def part(w,h,dx,dy,dep,off,m,bv,g):
        o=box(w,h,dep,0,0,0,m,bv,g); o.matrix_world=M@Matrix.Translation((dx,-off,dy)); return o
    f=.022
    for dx in (-1,1): part(f,s,dx*(s/2-f/2),0,th,0,FRAME,.002,'props')
    for dy in (-1,1): part(s-2*f,f,0,dy*(s/2-f/2),th,0,FRAME,.002,'props')
    part(s-.02,s-.02,0,0,.004,-.010,FRAME,0,'props')
    h=(s-2*f)/2; me=bpy.data.meshes.new(name); me.from_pydata([(-h,0,-h),(h,0,-h),(h,0,h),(-h,0,h)],[],[(0,1,2,3)]); me.materials.append(PAPER)
    uv=me.uv_layers.new(name='cover'); 
    for l,c in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=c
    o=bpy.data.objects.new(name,me); o.matrix_world=M@Matrix.Translation((0,-.002,0)); add(o,'prints'); PR.append(o)
printframe('print0',.98,-1.72,.05,R(9)); printframe('print1',.78,-2.42,.20,R(12),R(3)); printframe('print2',.62,-1.25,.36,R(15),R(-5))
# ── cabinato ──
CX,CZ=0,-3.1; W=.78; T=.028
pts=[(.02,.07),(.90,.07),(.90,.84),(1.04,.965),(1.04,1.03),(.64,1.075),(.5,1.64),(.56,1.665),(.56,1.99),(.10,1.99),(.02,1.90)]
def side(s):
    me=bpy.data.meshes.new('side'); x0=s*W/2; x1=s*(W/2+T)
    vs=[(x0,b,a) for a,b in pts]+[(x1,b,a) for a,b in pts]; n=len(pts)
    fs=[list(range(n)),list(range(2*n-1,n-1,-1))]+[[i,i+n,(i+1)%n+n,(i+1)%n] for i in range(n)]
    me.from_pydata([V(x,y,CZ+z) for x,y,z in vs],[],fs); me.materials.append(LAM); me.materials.append(BLACK)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); ve=[e for e in bm.edges if abs(e.verts[0].co.x-e.verts[1].co.x)>.01]
    bmesh.ops.bevel(bm,geom=ve,offset=.03,segments=8,affect='EDGES',profile=.5)
    for f in bm.faces: f.material_index=0 if abs(f.normal.x)>.5 else 1
    le=[e for e in bm.edges if len(e.link_faces)==2 and e.link_faces[0].material_index!=e.link_faces[1].material_index]
    bmesh.ops.bevel(bm,geom=le,offset=.005,segments=3,affect='EDGES',profile=.5,material=1)
    for f in bm.faces: f.smooth=abs(f.normal.x)<.5
    bm.to_mesh(me); bm.free(); add(bpy.data.objects.new('side',me),'cab')
side(-1); side(1)
c=lambda w,h,d,x,y,z,m,bv=.003,**k: box(w,h,d,CX+x,y,CZ+z,m,bv,**k)
c(W,1.85,.02,0,1.0,.04,BLACK); c(W,.018,.46,0,1.975,.33,LAM)
c(W-.02,.10,.02,0,.05,.80,BLACK)                                    # zoccolo rientrato
c(W,.755,.02,0,.465,.872,LAM,.002)                                  # pannello frontale
for x in (-.36,.36):
    for y in (.13,.80): cyl(.008,.008,.004,CX+x,y,CZ+.884,BLACKM,'cab',20,.0015,'z')
# sportello gettoniera: cornice, anta, serratura, due bocchette
c(.30,.40,.012,0,.43,.886,BLACKM,.004); c(.268,.368,.012,0,.43,.893,BLACK,.003)
c(.225,.145,.012,0,.50,.901,BLACKM,.004)
c(.17,.085,.02,0,.315,.897,BEZ,.006); c(.19,.105,.008,0,.315,.899,BLACKM,.004); c(.15,.065,.012,0,.315,.901,BEZ,.004)
cyl(.011,.011,.012,CX+.098,.408,CZ+.902,STEEL,'cab',24,.002,'z')
for x in (-.135,.135):
    for y in (.25,.61): cyl(.005,.005,.004,CX+x,y,CZ+.894,STEEL,'cab',16,.001,'z')
# pannello comandi
def tilted(w,h,d,ox,oy,oz,m,bv,py,pz,rx,g='cab'):
    M=Matrix.Translation(V(CX,py,CZ+pz))@Matrix.Rotation(rx,4,'X'); o=box(w,h,d,0,0,0,m,bv,g); o.matrix_world=M@Matrix.Translation((ox,-oz,oy)); return o
tilted(W,.035,.40,0,0,0,BLACK,.003,1.035,.84,.17)
c(W,.10,.02,0,.90,.90,BLACK,.002,rx=0)
c(W,.02,.16,0,.965,.82,BLACK,.002)
# vano schermo: pannello nero, cornice inclinata
sxr=-.2415
tilted(W,.64,.02,0,0,-.028,BEZ,.0,1.355,.57,sxr)
for w,h,x,y in ((W,.055,0,.277),(W,.055,0,-.277),(.062,.50,-.359,0),(.062,.50,.359,0)): tilted(w,h,.03,x,y,-.006,BEZ,.006,1.355,.57,sxr)
# cappello: sottoscocca con griglia altoparlanti, cassonetto luminoso
c(W,.02,.10,0,1.66,.525,BLACK,.002); c(W,.335,.02,0,1.82,.50,BLACK,.0)
c(W,.022,.03,0,1.978,.548,BLACKM,.003); c(W,.022,.03,0,1.668,.548,BLACKM,.003)
for x in (-.379,.379): c(.022,.30,.03,x,1.823,.548,BLACKM,.003)
# frontalino retroilluminato e schermo: illuminano la scena, nel sito sono elementi vivi
LIVE=[]
def live(w,h,M,strength,colr):
    me=bpy.data.meshes.new('live'); me.from_pydata([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[],[(0,1,2,3)]); m=bpy.data.materials.new('live'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=(*colr,1); b.inputs['Emission Strength'].default_value=strength
    me.materials.append(m); o=bpy.data.objects.new('live',me); o.matrix_world=M; col.objects.link(o); LIVE.append(o); return o
live(W-.06,.288,Matrix.Translation(V(CX,1.823,CZ+.556)),1.6,(1,.86,.68))
live(.64,.48,Matrix.Translation(V(CX,1.355,CZ+.57))@Matrix.Rotation(sxr,4,'X')@Matrix.Translation((0,-.002,0)),.55,(.35,.42,.9))
# cavo di alimentazione che va alla presa
tube([(.25,.12,CZ+.02),(.34,.02,CZ-.12),(.62,.007,-3.55),(.95,.007,-3.25),(1.22,.007,-3.62),(1.45,.007,-3.95),(1.62,.02,ZB+.04),(1.66,.14,ZB+.03),(1.66,.27,ZB+.035)],.0055,RUB)
box(.118,.08,.012,1.66,.30,ZB+.006,PAPER,.004,'props'); box(.04,.032,.034,1.66,.285,ZB+.03,RUB,.006,'props')
# ── luce ──
def look(o,frm,to): o.location=V(*frm); o.rotation_euler=(V(*to)-V(*frm)).to_track_quat('-Z','Y').to_euler()
sun=bpy.data.lights.new('sun','SUN'); sun.energy=11; sun.angle=R(.9); sun.color=(1,.70,.43); so=bpy.data.objects.new('sun',sun); col.objects.link(so); look(so,(-4.8,2.1,.1),(1.35,1.02,-4.15))
sky=bpy.data.lights.new('sky','AREA'); sky.shape='RECTANGLE'; sky.size=W1-W0; sky.size_y=WY1-WY0; sky.energy=95; sky.color=(.62,.76,1); ko=bpy.data.objects.new('sky',sky); col.objects.link(ko); look(ko,(X0-.32,yc,zc),(3,yc-.6,zc)); ko.visible_camera=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.0
# ── resa ──
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=8; cy.diffuse_bounces=5; cy.sample_clamp_indirect=6; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03; cy.caustics_reflective=cy.caustics_refractive=False
sc.render.threads_mode='AUTO'; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
cam=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cam); col.objects.link(co); sc.camera=co; cam.sensor_fit='VERTICAL'
