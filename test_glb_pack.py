"""Tests fuer glb_pack.py (L1). Laufen mit Blenders Python (hat numpy):

    /Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13 -m unittest test_glb_pack -v
"""
import json
import struct
import unittest

import numpy as np

from glb_pack import pack_bytes, read_glb, read_accessor

FLOAT, USHORT, UINT, BYTE = 5126, 5123, 5125, 5120


def make_glb(uv0, extra_accessor_fields=None):
    """Kleines GLB: ein Dreieck, Normalen, zwei UV-Ebenen, Indizes (je Accessor ein eigener bufferView, wie Blender)."""
    pos = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0.5]], np.float32)
    nrm = np.array([[0, 0, 1], [0.6, 0, 0.8], [-0.70710677, 0.70710677, 0]], np.float32)
    uv1 = np.array([[0.1, 0.2], [0.9, 0.25], [0.5, 0.999]], np.float32)
    idx = np.array([0, 1, 2], np.uint16)
    blobs, views, accs = [], [], []
    for arr, typ, comp, target in ((pos, 'VEC3', FLOAT, 34962), (nrm, 'VEC3', FLOAT, 34962), (uv0, 'VEC2', FLOAT, 34962),
                                   (uv1, 'VEC2', FLOAT, 34962), (idx, 'SCALAR', USHORT, 34963)):
        off = sum(len(b) for b in blobs)
        data = arr.tobytes()
        data += b'\0' * (-len(data) % 4)
        blobs.append(data)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes, 'target': target})
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
        if typ != 'SCALAR':
            a['min'] = arr.min(0).tolist()
            a['max'] = arr.max(0).tolist()
        a.update(extra_accessor_fields or {})
        accs.append(a)
    binary = b''.join(blobs)
    gltf = {'asset': {'version': '2.0'}, 'extensionsUsed': ['KHR_materials_emissive_strength'],
            'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'probe'}],
            'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, 'TEXCOORD_1': 3}, 'indices': 4}]}],
            'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(binary)}]}
    js = json.dumps(gltf).encode()
    js += b' ' * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(binary)
    return (struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js
            + struct.pack('<II', len(binary), 0x004E4942) + binary), (pos, nrm, uv0, uv1, idx)


class PackTest(unittest.TestCase):
    def roundtrip(self, uv0):
        src, (pos, nrm, uv0, uv1, idx) = make_glb(uv0)
        out = pack_bytes(src)
        gltf, binary = read_glb(out)
        prim = gltf['meshes'][0]['primitives'][0]
        get = lambda i: read_accessor(gltf, binary, i)
        return src, out, gltf, prim, get, (pos, nrm, uv0, uv1, idx)

    def test_werte_bleiben_innerhalb_der_quantisierung(self):
        src, out, gltf, prim, get, (pos, nrm, uv0, uv1, idx) = self.roundtrip(np.array([[0, 0], [1, 0], [0.5, 1]], np.float32))
        np.testing.assert_array_equal(get(prim['attributes']['POSITION']), pos)
        np.testing.assert_array_equal(get(prim['indices']), idx)
        self.assertLess(np.abs(get(prim['attributes']['NORMAL']) - nrm).max(), 1 / 127 + 1e-6)
        self.assertLess(np.abs(get(prim['attributes']['TEXCOORD_1']) - uv1).max(), 1 / 65535 + 1e-6)
        self.assertLess(np.abs(get(prim['attributes']['TEXCOORD_0']) - uv0).max(), 1 / 65535 + 1e-6)

    def test_kodierung_und_erweiterung(self):
        src, out, gltf, prim, get, _ = self.roundtrip(np.array([[0, 0], [1, 0], [0.5, 1]], np.float32))
        acc = gltf['accessors']
        self.assertEqual(acc[prim['attributes']['NORMAL']]['componentType'], BYTE)
        self.assertTrue(acc[prim['attributes']['NORMAL']]['normalized'])
        self.assertEqual(acc[prim['attributes']['TEXCOORD_1']]['componentType'], USHORT)
        self.assertIn('KHR_mesh_quantization', gltf['extensionsUsed'])
        self.assertIn('KHR_mesh_quantization', gltf['extensionsRequired'])
        self.assertIn('KHR_materials_emissive_strength', gltf['extensionsUsed'])
        self.assertLess(len(out), len(src))

    def test_uv_ausserhalb_0_1_bleibt_float(self):
        _, _, gltf, prim, get, (_, _, uv0, _, _) = self.roundtrip(np.array([[0, 0], [2.5, 0], [0.5, -1]], np.float32))
        self.assertEqual(gltf['accessors'][prim['attributes']['TEXCOORD_0']]['componentType'], FLOAT)
        np.testing.assert_array_equal(get(prim['attributes']['TEXCOORD_0']), uv0)

    def test_ausrichtung_nach_gltf_regeln(self):
        _, _, gltf, prim, _, _ = self.roundtrip(np.array([[0, 0], [1, 0], [0.5, 1]], np.float32))
        for a in gltf['accessors']:
            view = gltf['bufferViews'][a['bufferView']]
            self.assertEqual((view.get('byteOffset', 0) + a.get('byteOffset', 0)) % 4, 0)
        nview = gltf['bufferViews'][gltf['accessors'][prim['attributes']['NORMAL']]['bufferView']]
        self.assertEqual(nview['byteStride'], 4)       # 3 Byte je Normale, auf 4 aufgefuellt
        # nur POSITION behaelt min/max (Pflicht laut glTF), die anderen sparen JSON
        for k, i in prim['attributes'].items():
            self.assertEqual('min' in gltf['accessors'][i], k == 'POSITION', k)


if __name__ == '__main__':
    unittest.main()
