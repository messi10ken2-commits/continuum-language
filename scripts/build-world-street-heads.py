"""Bake two low-cost crowd faces from the same clothed CC0 models as the learner.

blender -b --factory-startup -t 1 --python scripts/build-world-street-heads.py

Uses the World models already in public/world-tokyo/people (Quaternius Standard,
CC0; see their SOURCES.md). No downloads or texture copies. Units in the packed
output are millimetres relative to the eye line. JavaScript adds dynamic eye,
hair and skin colours, clothing and other accessories. Blender 4.3.2.
"""
import base64
import json
from pathlib import Path
import struct
import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[1]


def source(variant):
    data = (ROOT / "public/world-tokyo/people" / (variant + ".glb")).read_bytes()
    offset = 20 + struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:offset])
    buffer = data[offset+8:]

    def values(attribute):
        accessor = doc["accessors"][attribute]
        view = doc["bufferViews"][accessor["bufferView"]]
        start = accessor.get("byteOffset", 0) + view.get("byteOffset", 0)
        fmt = {5126: "<fff", 5123: "<H", 5125: "<I"}[accessor["componentType"]]
        stride = view.get("byteStride", struct.calcsize(fmt))
        return [struct.unpack_from(fmt, buffer, start + i*stride)
                for i in range(accessor["count"])]

    def component(mesh_id):
        primitive = doc["meshes"][mesh_id]["primitives"][0]
        positions = values(primitive["attributes"]["POSITION"])
        indices = [n for n, in values(primitive["indices"])]
        triangles = [indices[i:i+3] for i in range(0, len(indices), 3)]
        return positions, triangles

    return component


def simplify(component, mesh_id, eye_y, target):
    positions, faces = component(mesh_id)
    # Keep only the head and neck, excluding arms and hands from skin.
    if mesh_id == 2:
        faces = [face for face in faces if all(
            abs(positions[i][0]) < .143 and positions[i][1] > eye_y - .157
            for i in face)]
    mesh = bpy.data.meshes.new("head")
    mesh.from_pydata(positions, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00014)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("crowd", mesh)
    bpy.context.scene.collection.objects.link(obj)
    modifier = obj.modifiers.new("Mobile silhouette", "DECIMATE")
    modifier.ratio = min(1, target / len(mesh.polygons))
    modifier.use_collapse_triangulate = True
    obj = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    result = obj.to_mesh()
    poly = [tuple(f.vertices) for f in result.polygons]
    assert all(len(f) == 3 for f in poly)
    output = bytearray(struct.pack("<HH", len(result.vertices), len(poly)))
    for vertex in result.vertices:
        x, y, z = vertex.co
        y -= eye_y
        # The source's neck spreads into shoulders not present in this rig.
        # Bring the cut rim inside its collar so head turns never expose a fin.
        if mesh_id == 2 and y < -.061:
            blend = max(0, min(1, (-y-.061)/.041))
            x += (max(-.038, min(.038, x)) - x) * blend
            back = max(-.054, z)
            front = min(.017, z) if y < -.102 else z
            z += ((back if z < 0 else front) - z) * blend
            y = max(y, -.114)
        output.extend(struct.pack("<hhh", round(x*1000), round(y*1000), round(z*1000)))
    for t in poly:
        output.extend(struct.pack("<HHH", *t))
    print(mesh_id, len(result.vertices), len(poly))
    obj.to_mesh_clear()
    return output


def make():
    arrays = []
    for variant, eyeline in [("traveller", 1.695), ("resident", 1.652)]:
        component = source(variant)
        # Face, hair, brows. Eyes and mouth are small posed runtime details.
        encoded = b"".join(simplify(component, i, eyeline, target)
                           for i, target in [(2, 526), (3, 327), (0, 48)])
        arrays.append(base64.b64encode(encoded).decode("ascii"))
    text = "// Blender 4.3.2. Run scripts/build-world-street-heads.py; Quaternius, CC0.\n"
    text += "// See public/world-tokyo/people/SOURCES.md for the original models.\n"
    text += "export const streetHeads = " + json.dumps(arrays, indent=2) + ";\n"
    (ROOT / "continuum-world-street-heads.mjs").write_text(text)


make()
