import sys; exec(open('/home/claude/blender/scene.py').read())
import os; OUT='/home/claude/blender/out/'; os.makedirs(OUT,exist_ok=True)
look(co,(0,1.40,.95),(0,1.04,-2.6)); cam.angle_y=R(46)
# piano dei comandi: grafica viva, luce precalcolata
def pan():
    M=Matrix.Translation(V(CX,1.035,CZ+.84))@Matrix.Rotation(.17,4,'X'); w,d=(W-.004)/2,.197
    me=bpy.data.meshes.new('panel'); me.from_pydata([(-w,-d,0),(w,-d,0),(w,d,0),(-w,d,0)],[],[(0,1,2,3)]); me.materials.append(PAPER); uv=me.uv_layers.new(name='cover')
    for l,c in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=c
    o=bpy.data.objects.new('panel',me); o.matrix_world=M@Matrix.Translation((0,0,.0186)); add(o,'prints')
if len(sys.argv)>3 or True: pan()
bpy.context.view_layer.update()
S=float(sys.argv[2]); SP=int(sys.argv[3]); want=sys.argv[1].split(',')
SIZE={'floor':(2048,2048),'back':(3072,1216),'room':(1024,1024),'cab':(2048,2048),'props':(2048,2048),'prints':(1024,1024)}
final={}
for g,obs in GROUPS.items():
    for o in obs:
        if o.modifiers: apply(o)
        o.data=o.data.copy() if o.data.users>1 else o.data; o.data.transform(o.matrix_world); o.matrix_world=Matrix()
    if g=='prints': objs=obs
    else:
        bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active=obs[0]
        if len(obs)>1: bpy.ops.object.join()
        ob=obs[0]; ob.name=g; objs=[ob]
    if g in('cab','props'):
        bm=bmesh.new(); bm.from_mesh(objs[0].data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.normal.y>.6 or (f.normal.z<-.95 and f.calc_center_median().z<.02)],context='FACES'); bm.to_mesh(objs[0].data); bm.free()
    if g!='prints':
        for l in list(objs[0].data.uv_layers): objs[0].data.uv_layers.remove(l)
    for o in objs:
        uv=o.data.uv_layers.get('bake') or o.data.uv_layers.new(name='bake'); o.data.uv_layers.active=uv
    if g in('floor','back'):
        for l,c in zip(objs[0].data.uv_layers['bake'].data,[(0,0),(1,0),(1,1),(0,1)]): l.uv=c
    else:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=R(60),island_margin=.0015 if g!='prints' else .02,scale_to_bounds=False); 
        bpy.ops.object.mode_set(mode='OBJECT')
    final[g]=objs
print('VERT',{g:sum(len(o.data.vertices) for o in os_) for g,os_ in final.items()},flush=True)
cy.samples=SP; cy.use_adaptive_sampling=False
bk=sc.render.bake; bk.view_from='ACTIVE_CAMERA'; bk.margin=6; bk.use_clear=True
for g in want:
    if g=='glb': continue
    objs=final[g]; w,h=[max(64,int(v*S)) for v in SIZE[g]]; img=bpy.data.images.new(g,w,h,float_buffer=True)
    for m in bpy.data.materials:
        if m.node_tree:
            nt=m.node_tree; n=nt.nodes.get('BK') or nt.nodes.new('ShaderNodeTexImage'); n.name='BK'; n.image=img; n.select=True; nt.nodes.active=n
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    import time; t=time.time(); bpy.ops.object.bake(type='COMBINED',use_clear=True,margin=6)
    img.save_render(OUT+g+'.png',scene=sc); print('BAKED',g,w,h,round(time.time()-t),'s',flush=True)
if 'glb' in want:
    bpy.ops.object.select_all(action='DESELECT')
    for os_ in final.values():
        for o in os_: 
            o.select_set(True); o.data.materials.clear()
    bpy.ops.export_scene.gltf(filepath=OUT+'studio.glb',use_selection=True,export_materials='NONE',export_yup=True,export_normals=True,export_texcoords=True); print('GLB',os.path.getsize(OUT+'studio.glb'))
