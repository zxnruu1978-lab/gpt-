# For a different workspace, edit the two /workspace/mlrx output paths below.
# MLRX // Morpho. Handmade lofts over interpolating splines; no imported assets.
# Run this in the dedicated Blender MCP project scene.
import bpy, math, bmesh
from math import sin, cos, pi, sqrt
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.scene.name="MLRX – Morpho"
bpy.context.preferences.filepaths.save_version=0
mats={}
for label,color,metallic,roughness in [('Iridium',(0.89,0.9,0.92,1),1,0.137),('Onyx',(0.043,0.04,0.044,1),.85,.21),('Vermilion',(1,.023,.009,1),.6,.15)]:
    mat=bpy.data.materials.get(label) or bpy.data.materials.new(label)
    mat.diffuse_color=color
    mat.metallic=metallic
    mat.roughness=roughness
    mats[label]=mat
coords,faces,indices=[],[],[]
def begin():
    coords.clear()
    faces.clear()
    indices.clear()
def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(coords,[],faces)
    for m in mats.values(): mesh.materials.append(m)
    for face,mid in zip(mesh.polygons,indices):
        face.material_index=mid
        face.use_smooth=True
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
def spline(points,i,t):
    a=points[max(0,i-1)]
    b=points[i]
    c=points[i+1]
    d=points[min(len(points)-1,i+2)]
    return [v+.5*t*(w-u+t*((2*u-5*v+4*w-z)+t*((z-u)+3*(v-w)))) for u,v,w,z in zip(a,b,c,d)]
# Each knot defines lateral position, height, half-width and relief.
def blade(path,thickness=.43,twist=.26,mat=0,steps=6,n=16,flute=.075):
    base=len(coords)
    def face(xs):
        faces.append(xs)
        indices.append(mat)
    last=(len(path)-1)*steps
    seq=[spline(path,min(j//steps,len(path)-2),j/steps-min(j//steps,len(path)-2)) for j in range(last+1)]
    for j,(x,z,w,y) in enumerate(seq):
        xp,zp=seq[min(last,j+1)][:2]
        xm,zm=seq[max(0,j-1)][:2]
        scale=max(.00001,math.hypot(xp-xm,zp-zm))
        dx,dz=(zp-zm)/scale,(xm-xp)/scale
        t=j/last
        roll=twist*sin(4.4*t-.9)
        for k in range(n):
            angle=2*pi*k/n
            a=cos(angle)
            b=sin(angle)
            radius=max(.001,w)
            crown=b*thickness*(1+flute*cos(6*angle+.8*sin(5*t)))
            offset=radius*(a*cos(roll)-crown*sin(roll))
            depth=radius*(a*sin(roll)+crown*cos(roll))
            v=x+dx*offset
            h=z+dz*offset
            # Swept-back wing tips and curved ventral surfaces.
            d=y+depth+(.115*v*v-.36*v+.08*h*h if is_wing else 0)
            coords.append((sign*v,-d,h))
            if j:
                p=base+j*n+k
                q=base+j*n+(k+1)%n
                face((p-n,q-n,q,p))
    face(tuple(reversed(range(base,base+n))))
    face(tuple(range(base+last*n,base+(last+1)*n)))
def wire(path,mat=0):
    blade(path, .93,0,mat,6,9,0)
def stud(x,z,d,rx,rz,ry,mat=0):
    blade([(x,z+rz*cos(t*pi/10),rx*sin(t*pi/10),d) for t in range(11)],ry/rx,0,mat,2,18,0)
is_wing=True
for sign in [1,-1]:
    begin()
    # Forewing. A long ascending blade, cut by a returning hook and venation.
    blade([(.05,.13,.02,0),(.52,.67,.22,.07),(1.39,1.42,.39,.2),(2.28,1.86,.35,.08),(3.36,2.14,.19,-.12),(4.5,2.95,0,-.34)],.53,.39)
    blade([(.52,.64,.0,.16),(1.18,1.03,.22,.13),(1.97,1.24,.33,-.03),(2.94,1.48,.23,-.2),(3.52,1.88,.15,-.11),(4.5,2.95,0,-.34)],.45,-.38)
    blade([(1.79,1.01,0,-.18),(2.7,1.07,.15,-.05),(3.27,1.25,.25,-.06),(3.55,1.73,.14,-.12),(3.91,2.34,0,-.27)],.55,.65)
    blade([(.06,.05,0,.03),(.79,.4,.24,.1),(1.67,.67,.35,.02),(2.64,.71,.21,.08),(3.02,1.09,.12,-.07),(3.36,1.92,0,-.27)],.59,.41)
    blade([(.3,.15,0,.25),(1.16,.33,.15,.23),(1.86,.28,.21,.15),(2.47,.29,.12,.02),(3.04,.59,.19,.04),(3.91,1.18,0,-.29)],.52,-.35)
    blade([(1.5,.18,0,.18),(2.2,.06,.14,.12),(2.77,.04,.14,.1),(3.47,.36,0,-.14)],.49,.42)
    blade([(.43,.59,.0,.32),(1.19,1.6,.12,.23),(1.96,2.15,.095,.1),(2.84,2.55,0,.1)],.65,.42)
    wire([(.29,.25,.0,.17),(.84,1.15,.04,.29),(1.52,1.97,.024,.17),(2.23,2.5,0,.05)])
    wire([(.3,.33,.0,.32),(1.5,1.34,.07,.45),(2.32,1.76,.045,.36),(3.44,2.19,0,-.06)])
    wire([(1.64,.81,0,.2),(2.58,.84,.05,.22),(3.21,1.07,.03,.13),(3.56,1.34,0,-.14)])
    # Hindwing / swallowtail.
    blade([(.09,.07,0,.06),(.62,-.13,.27,.12),(1.59,-.3,.34,-.03),(2.33,-.31,.27,-.11),(3.17,-.53,0,-.31)],.59,-.39)
    blade([(.17,.05,0,.15),(.8,-.4,.31,.06),(1.74,-.8,.34,.06),(2.38,-.88,.21,-.06),(2.97,-.83,0,-.2)],.55,.53)
    blade([(.13,.16,0,.11),(.51,-.44,.22,.28),(1.25,-1.13,.35,.21),(1.96,-1.51,.27,.05),(2.54,-1.43,0,-.03)],.62,-.43)
    blade([(1.32,-.35,0,.03),(2.06,-.66,.08,.28),(2.26,-1.22,.16,.04),(2.0,-1.82,.12,.0),(2.04,-2.36,0,-.25)],.58,.59)
    blade([(.14,.02,0,.29),(.34,-.7,.2,.29),(.94,-1.52,.38,.07),(1.33,-2.13,.21,.2),(1.24,-2.76,.09,.19),(.95,-3.47,0,-.05)],.54,.6)
    blade([(.48,-.58,0,.19),(.62,-1.25,.17,.22),(1.02,-1.98,.17,.16),(1.14,-2.71,0,.13)],.56,.36)
    blade([(1.07,-1.22,0,.19),(1.66,-1.73,.16,.03),(1.69,-2.18,.093,-.07),(1.42,-2.66,0,-.13)],.68,.64)
    wire([(.26,-.1,.02,.36),(.89,-1.02,.054,.4),(1.74,-1.69,.06,.28),(2.55,-1.82,0,-.3)])
    wire([(.15,.16,.01,.23),(.93,-.36,.06,.36),(1.97,-.65,.045,.37),(2.84,-.86,0,-.1)])
    blade([(.54,-.74,0,.12),(.42,-1.25,.062,.1),(.48,-1.81,0,.02)],.82)
    # Tiny raised metal setting details
    for x,z,d,s in [(2.33,1.08,.22,.11),(2.72,1.21,.13,.065),(2.7,.03,.17,.06),(1.72,-1.21,.26,.115),(1.49,-1.11,.45,.055)]:
        stud(x,z,d,s,s*.86,s)
    finish('Right' if sign==1 else 'Left')
begin()
is_wing=False
for sign in [1,-1]:
    wire([(.07,.55,.045,.16),(.3,1.1,.037,.24),(.48,1.69,.026,.13),(.83,2.17,.029,-.03),(1.38,2.46,0,.01)])
    blade([(.3,1.14,0,.24),(.5,1.76,.048,.12),(.87,2.27,.063,-.08),(1.38,2.46,0,.01)],.61)
    wire([(.04,.44,.03,.17),(.22,.96,.027,.1),(.27,1.47,.015,.05),(.48,1.97,0,.04)])
    blade([(.05,-.28,0,.22),(.27,.01,.14,.26),(.3,.4,.09,.21),(.68,.93,0,.16)],.81)
    stud(.124,.57,.226,.083,.12,.091,2)
    blade([(.12,-.12,0,.37),(.21,-.4,.062,.33),(.18,-.69,.05,.26),(.24,-1.14,0,.02)],.7)
sign=1
stud(0,.55,.11,.21,.23,.19)
stud(0,.10,.08,.28,.48,.29,1)
blade([(0,.64,0,.34),(0,.31,.177,.33),(0,.04,.165,.36),(0,-.39,0,.38)],.54,.11)
blade([(0,.31,0,.43),(0,.13,.064,.47),(0,-.17,0,.46)],.58,0,2)
blade([(0,-.14,.06,.1),(0,-.4,.21,.06),(0,-.89,.114,.05),(0,-1.3,.09,.08),(0,-2.08,0,.12)],.84,.12,1)
for j in range(8):
    r=.19-.017*j
    z=-.38-.155*j
    blade([(0,z+.11,.64*r,.13),(0,z,r,.14),(0,z-.16,.32*r,.18)],.84,.11,0,5,14,.019)
blade([(0,-1.31,0,.17),(0,-1.57,.083,.16),(0,-2.17,0,.26)],.91)
finish("Thorax")
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath='/workspace/mlrx/model/Morpho.blend')
bpy.ops.export_scene.gltf(filepath='/workspace/mlrx/public/art/morpho.glb',export_format='GLB',export_normals=True,export_yup=True)
print([(obj.name,len(obj.data.vertices)) for obj in bpy.context.scene.objects])
