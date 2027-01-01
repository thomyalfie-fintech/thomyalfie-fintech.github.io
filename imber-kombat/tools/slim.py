# Publishes a friend's model with textures sized for a phone: python3 -I tools/slim.py <in.glb> <out.glb>
# colour: 2048 wide for the body, 1024 for clothes and hair. Relief and roughness: half of that.
import io, json, struct, sys
from PIL import Image
def slim(src, dst):
    d = open(src, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    tex = lambda t: (j['textures'][t['index']].get('extensions', {}).get('EXT_texture_webp', {}).get('source', j['textures'][t['index']].get('source'))) if t else None
    cap = {}; body = {p.get('material') for m in j['meshes'] for p in m['primitives'] if any(x.get('mesh') is not None and j['meshes'][x['mesh']] is m and x.get('name') == 'body' for x in j['nodes'])}
    for i, m in enumerate(j['materials']):
        p = m.get('pbrMetallicRoughness', {}); big = i in body
        for t, c in [(p.get('baseColorTexture'), 2048 if big else 1024), (m.get('emissiveTexture'), 512), (p.get('metallicRoughnessTexture'), 1024 if big else 512), (m.get('normalTexture'), 1024 if big else 512), (m.get('occlusionTexture'), 512)]:
            k = tex(t)
            if k is not None: cap[k] = max(cap.get(k, 0), c)
    img = {v['bufferView']: k for k, v in enumerate(j['images'])}; out = b''; mem = 0
    for i, v in enumerate(j['bufferViews']):
        o = v.get('byteOffset', 0); c = b[o:o + v['byteLength']]
        if i in img:
            im = Image.open(io.BytesIO(c)); k = img[i]; lim = cap.get(k, 1024)
            if max(im.size) > lim:
                s = lim / max(im.size); im = im.convert('RGBA' if 'A' in im.getbands() else 'RGB').resize((round(im.size[0] * s), round(im.size[1] * s)), Image.LANCZOS)
                q = io.BytesIO(); im.save(q, 'WEBP', quality=90, method=6, exact=True); c = q.getvalue(); j['images'][k]['mimeType'] = 'image/webp'
            mem += im.size[0] * im.size[1] * 16 / 3 / 1e6
        out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(c); out += c
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(dst, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + out)
    print(dst.split('/')[-1], f'{len(d) / 1e6:.1f} -> {(28 + len(js) + len(out)) / 1e6:.1f} MB, {mem:.0f} MB on the phone')
slim(*sys.argv[1:3])
