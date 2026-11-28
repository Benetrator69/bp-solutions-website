"""L1: GLB nach dem Blender-Export verkleinern (KHR_mesh_quantization), ohne Blender, nur numpy.

    python glb_pack.py <ein.glb> [<aus.glb>]        # ohne <aus.glb>: ueberschreibt <ein.glb>

- Normalen float32 -> int8 normiert (3 Byte + 1 Fuellbyte statt 12 Byte; Fehler <= 1/127)
- Texturkoordinaten float32 -> uint16 normiert, wenn alle Werte in [0, 1] liegen (Lightmap-UVs immer; Fehler <= 1/65535,
  bei 2048 px Atlas also 0,03 Texel); sonst bleiben sie float32
- Positionen und Indizes bleiben unveraendert (Positionen wuerden eine Knotenskalierung brauchen)
- Alle Accessoren einer Art teilen sich einen bufferView (Blender schreibt je Accessor einen, ca. 220 kB JSON),
  min/max nur noch bei POSITION (Pflicht laut glTF), JSON ohne Leerzeichen
three.js (GLTFLoader) liest KHR_mesh_quantization und normierte Attribute direkt.
"""
import json
import struct
import sys

import numpy as np

FLOAT, BYTE, UBYTE, SHORT, USHORT, UINT = 5126, 5120, 5121, 5122, 5123, 5125
DTYPE = {FLOAT: np.float32, BYTE: np.int8, UBYTE: np.uint8, SHORT: np.int16, USHORT: np.uint16, UINT: np.uint32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
ARRAY, ELEMENT = 34962, 34963
EXT = 'KHR_mesh_quantization'


def read_glb(data):
    magic, version, _ = struct.unpack_from('<III', data, 0)
    if magic != 0x46546C67 or version != 2:
        raise ValueError('kein GLB 2.0')
    jlen, _ = struct.unpack_from('<II', data, 12)
    gltf = json.loads(data[20:20 + jlen])
    off = 20 + jlen
    binary = b''
    if off < len(data):
        blen, _ = struct.unpack_from('<II', data, off)
        binary = data[off + 8:off + 8 + blen]
    return gltf, binary


def read_accessor(gltf, binary, i):
    """Werte eines Accessors als float- bzw. Ganzzahl-Array (normierte Typen wie im glTF-Standard dekodiert)."""
    a = gltf['accessors'][i]
    view = gltf['bufferViews'][a['bufferView']]
    dt = np.dtype(DTYPE[a['componentType']])
    n = NCOMP[a['type']]
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', dt.itemsize * n)
    raw = np.frombuffer(binary, np.uint8, count=stride * (a['count'] - 1) + dt.itemsize * n, offset=start)
    rows = np.lib.stride_tricks.as_strided(raw, shape=(a['count'], dt.itemsize * n), strides=(stride, 1))
    vals = np.ascontiguousarray(rows).view(dt).reshape(a['count'], n)
    if a.get('normalized'):
        vals = np.maximum(vals.astype(np.float64) / np.iinfo(dt).max, -1.0) if dt.kind == 'i' else vals / np.iinfo(dt).max
    return vals[:, 0] if n == 1 else vals


def _usage(gltf):
    use = {}
    for mesh in gltf.get('meshes', []):
        for prim in mesh['primitives']:
            for name, i in prim['attributes'].items():
                use.setdefault(i, name)
            if 'indices' in prim:
                use.setdefault(prim['indices'], 'INDICES')
            if prim.get('targets'):
                raise ValueError('Morph-Ziele werden nicht unterstuetzt')
    return use


def _encode(name, a, vals):
    """-> (bytes je Element, komponententyp, normiert?, gruppe, stride) fuer einen Accessor."""
    if name == 'NORMAL' and a['componentType'] == FLOAT:
        q = np.clip(np.round(vals * 127.0), -127, 127).astype(np.int8)
        padded = np.zeros((len(q), 4), np.int8)
        padded[:, :3] = q
        return padded.tobytes(), BYTE, True, ('normal', ARRAY, 4)
    if name.startswith('TEXCOORD') and a['componentType'] == FLOAT and vals.size and vals.min() >= 0.0 and vals.max() <= 1.0:
        q = np.round(vals * 65535.0).astype(np.uint16)
        return q.tobytes(), USHORT, True, ('uv16', ARRAY, None)
    target = ELEMENT if name == 'INDICES' else ARRAY
    return np.ascontiguousarray(vals.astype(DTYPE[a['componentType']])).tobytes(), a['componentType'], a.get('normalized', False), ('raw%d' % target, target, None)


def pack(gltf, binary):
    if any('sparse' in a for a in gltf.get('accessors', [])):
        raise ValueError('sparse Accessoren werden nicht unterstuetzt')
    use = _usage(gltf)
    groups = {}            # schluessel -> [bytearray, target, stride]
    placed = {}            # accessor -> (schluessel, offset)
    accessors = []
    for i, a in enumerate(gltf['accessors']):
        a = dict(a)
        name = use.get(i, 'OTHER')
        vals = read_accessor(gltf, binary, i)
        if a.get('normalized') and name != 'OTHER':
            raise ValueError('Accessor %d ist schon normiert' % i)
        data, comp, normalized, (key, target, stride) = _encode(name, a, vals.reshape(a['count'], -1))
        buf = groups.setdefault(key, [bytearray(), target, stride])[0]
        placed[i] = (key, len(buf))
        buf += data
        buf += b'\0' * (-len(buf) % 4)
        a['componentType'] = comp
        a.pop('byteOffset', None)
        if normalized:
            a['normalized'] = True
        if name != 'POSITION':
            a.pop('min', None)
            a.pop('max', None)
        accessors.append(a)
    # bufferViews ohne Accessor (z. B. eingebettete Bilder) bleiben einzeln erhalten
    used_views = {a['bufferView'] for a in gltf['accessors']}
    out = bytearray()
    views, keymap = [], {}
    for key, (buf, target, stride) in groups.items():
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(buf), 'target': target}
        if stride:
            v['byteStride'] = stride
        keymap[key] = len(views)
        views.append(v)
        out += buf
        out += b'\0' * (-len(out) % 4)
    remap = {}
    for vi, v in enumerate(gltf.get('bufferViews', [])):
        if vi in used_views:
            continue
        nv = dict(v)
        nv['byteOffset'] = len(out)
        out += binary[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        out += b'\0' * (-len(out) % 4)
        remap[vi] = len(views)
        views.append(nv)
    for i, a in enumerate(accessors):
        key, off = placed[i]
        a['bufferView'] = keymap[key]
        if off:
            a['byteOffset'] = off
    for img in gltf.get('images', []):
        if 'bufferView' in img:
            img['bufferView'] = remap[img['bufferView']]
    g = dict(gltf)
    g['accessors'], g['bufferViews'], g['buffers'] = accessors, views, [{'byteLength': len(out)}]
    if any(a.get('normalized') for a in accessors):
        g['extensionsUsed'] = sorted(set(g.get('extensionsUsed', [])) | {EXT})
        g['extensionsRequired'] = sorted(set(g.get('extensionsRequired', [])) | {EXT})
    return g, bytes(out)


def write_glb(gltf, binary):
    js = json.dumps(gltf, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    binary += b'\0' * (-len(binary) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    return (struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js
            + struct.pack('<II', len(binary), 0x004E4942) + binary)


def pack_bytes(data):
    return write_glb(*pack(*read_glb(data)))


def pack_file(src, dst=None):
    with open(src, 'rb') as f:
        data = f.read()
    out = pack_bytes(data)
    with open(dst or src, 'wb') as f:
        f.write(out)
    print('GLB_PACK %s: %d -> %d Byte' % (dst or src, len(data), len(out)))
    return len(data), len(out)


if __name__ == '__main__':
    pack_file(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
