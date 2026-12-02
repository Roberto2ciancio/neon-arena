"""
Importa la mappa "Ostia Lido Centro" (GLB con collisioni COL_) nel gioco.

  python scripts/import-ostia.py <cartella estratta dello zip>

Produce:
  public/assets/maps/ostia-lido/ostia-lido.glb   sola grafica, texture JPEG, nodi COL_ e Spawn tolti
  src/game/ostiaLidoData.ts                      collisioni e punti utili nel sistema del gioco

Sistema del gioco: assi della stazione (x lungo i binari, z verso il piazzale), ruotato di 45° rispetto al
modello e spostato di OFFSET_Z, così l'area giocabile è centrata nell'origine. Nessun file scaricato: lavora
solo sul contenuto dello zip.
"""
import io, json, math, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
OUT_GLB = ROOT / 'public/assets/maps/ostia-lido/ostia-lido.glb'
OUT_TS = ROOT / 'src/game/ostiaLidoData.ts'
OFFSET_Z = 22.0
LIMIT = 70.0
# Le collisioni fuori dal confine non servono (il confine ferma tutto); quelle a cavallo si tagliano.
# Pezzi tolti dalla grafica: marchi reali delle aziende di trasporto (le livree restano anonime).
DROP_MESH_PREFIX = ('Autobus_ATAC_Livrea_bus_blu',
                    # Piazzale schematico del modello (lastra unica, recinzione e pensiline generiche):
                    # il gioco lo ridisegna dai dati OSM reali in `ostiaPiazzale.ts`.
                    'Piazzale_e_arredi')
# Autobus spostati sulle corsie vere (m, assi di gioco): il rosso stava sull'isola delle fermate.
MOVE_NODES = {'Autobus_ATAC': (0.0, 0.0, 4.0), 'COL_Autobus_ATAC': (0.0, 0.0, 4.0),
              # Il blu stava sul marciapiede: va sulla strada di servizio davanti alla facciata.
              'Autobus_COTRAL': (0.0, 0.0, 4.0), 'COL_Autobus_COTRAL': (0.0, 0.0, 4.0)}
# Mesh in cui le lettere del marchio sono fuse con la carrozzeria: resta solo la scatola più grande.
KEEP_LARGEST_BOX = ('Autobus_COTRAL_Livrea_bus_blu',)

def read_glb(path):
    data = path.read_bytes()
    json_len = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + json_len])
    bin_start = 20 + json_len
    bin_len = struct.unpack_from('<I', data, bin_start)[0]
    return gltf, data[bin_start + 8:bin_start + 8 + bin_len]

def node_matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix'], dtype=float).reshape(4, 4).T
    m = np.eye(4)
    x, y, z, w = node.get('rotation', [0, 0, 0, 1])
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m[:3, :3] = r * np.array(node.get('scale', [1, 1, 1]))
    m[:3, 3] = node.get('translation', [0, 0, 0])
    return m

gltf, binary = read_glb(SRC / 'ostia-lido-centro.glb')
nodes = gltf['nodes']
parent = {child: index for index, node in enumerate(nodes) for child in node.get('children', [])}
for node in nodes:
    shift = next((v for k, v in MOVE_NODES.items() if node.get('name', '').startswith(k)), None)
    if shift is None:
        continue
    if 'matrix' in node:
        for axis in range(3): node['matrix'][12 + axis] += shift[axis]
    else:
        node['translation'] = [a + b for a, b in zip(node.get('translation', [0, 0, 0]), shift)]
station = next(i for i, n in enumerate(nodes) if n.get('name') == 'Stazione_Lido_Centro')
# Dal modello al gioco: si annulla la rotazione della stazione e si centra l'area.
TO_GAME = np.linalg.inv(node_matrix(nodes[station]))
TO_GAME[2, 3] -= OFFSET_Z
YAW = math.atan2(-node_matrix(nodes[station])[2, 0], node_matrix(nodes[station])[0, 0])

def world(index):
    m = node_matrix(nodes[index])
    while index in parent:
        index = parent[index]
        m = node_matrix(nodes[index]) @ m
    return TO_GAME @ m

def positions_of(primitive):
    accessor = gltf['accessors'][primitive['attributes']['POSITION']]
    view = gltf['bufferViews'][accessor['bufferView']]
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return np.frombuffer(binary, dtype=np.float32, count=accessor['count'] * 3, offset=offset).reshape(-1, 3).astype(float)

def positions(mesh_index):
    accessor = gltf['accessors'][gltf['meshes'][mesh_index]['primitives'][0]['attributes']['POSITION']]
    view = gltf['bufferViews'][accessor['bufferView']]
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return np.frombuffer(binary, dtype=np.float32, count=accessor['count'] * 3, offset=offset).reshape(-1, 3).astype(float)

def min_area_rect(points):
    """Rettangolo orientato più piccolo che contiene i punti (pinze rotanti sull'involucro convesso)."""
    pts = sorted(set(map(tuple, np.round(points, 3))))
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0: lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0: upper.pop()
        upper.append(p)
    hull = np.array(lower[:-1] + upper[:-1])
    best = None
    for i in range(len(hull)):
        edge = hull[(i + 1) % len(hull)] - hull[i]
        angle = math.atan2(edge[1], edge[0])
        c, s = math.cos(angle), math.sin(angle)
        local = hull @ np.array([[c, -s], [s, c]])
        lo, hi = local.min(0), local.max(0)
        area = (hi - lo).prod()
        if best is None or area < best[0]:
            center = np.array([[c, s], [-s, c]]).T @ ((lo + hi) / 2)
            best = (area, center, hi - lo, angle)
    polygon_area = 0.5 * abs(sum(hull[i][0] * hull[(i + 1) % len(hull)][1] - hull[(i + 1) % len(hull)][0] * hull[i][1] for i in range(len(hull))))
    return best, polygon_area

solids, notes = [], []
for index, node in enumerate(nodes):
    name = node.get('name', '')
    if not name.startswith('COL_') or 'mesh' not in node or name == 'COL_Terreno':
        continue
    points = positions(node['mesh'])
    m = world(index)
    game = (m[:3, :3] @ points.T).T + m[:3, 3]
    y0, y1 = game[:, 1].min(), game[:, 1].max()
    (area, center, size, angle), hull_area = min_area_rect(game[:, [0, 2]])
    xs, zs = game[:, 0], game[:, 2]
    if xs.min() >= LIMIT or xs.max() <= -LIMIT or zs.min() >= LIMIT or zs.max() <= -LIMIT:
        continue
    if name == 'COL_Rampa_ingresso':
        notes.append(f'rampa sostituita da gradini: x {game[:, 0].min():.2f}..{game[:, 0].max():.2f} z {game[:, 2].min():.2f}..{game[:, 2].max():.2f} y {y0:.2f}..{y1:.2f}')
        continue
    if name.startswith('COL_Edificio') and area > 0 and hull_area / area < 0.8:
        notes.append(f'{name}: pianta concava o irregolare ({hull_area / area:.2f}), usato il rettangolo')
    # Rotazione sul proprio centro come `Turn`: stesso verso di Object3D.rotation.y.
    rotation = -angle
    # Pezzi dritti (banchine, pensiline): rettangolo nel mondo, tagliato al confine.
    turned = (rotation + math.pi / 4) % (math.pi / 2) - math.pi / 4
    if abs(turned) < 1e-3:
        x0, x1 = max(xs.min(), -LIMIT), min(xs.max(), LIMIT)
        z0, z1 = max(zs.min(), -LIMIT), min(zs.max(), LIMIT)
        center, size, rotation = np.array([(x0 + x1) / 2, (z0 + z1) / 2]), np.array([x1 - x0, z1 - z0]), 0.0
    elif max(abs(xs).max(), abs(zs).max()) > LIMIT:
        # Ruotato e a cavallo del confine: resta la parte interna, nel verso dell'edificio, accorciata
        # dal lato lontano finché tutti gli spigoli stanno dentro (le facciate verso il gioco restano dove sono).
        c, s = math.cos(angle), math.sin(angle)
        flat = game[:, [0, 2]]
        local = np.stack([flat[:, 0] * c + flat[:, 1] * s, -flat[:, 0] * s + flat[:, 1] * c], axis=1)
        bounds = [local[:, 0].min(), local[:, 0].max(), local[:, 1].min(), local[:, 1].max()]
        def corners(b):
            return [(u * c - v * s, u * s + v * c) for u in b[:2] for v in b[2:]]
        for _ in range(400):
            outside = [p for p in corners(bounds) if max(abs(p[0]), abs(p[1])) > LIMIT]
            if not outside:
                break
            # Accorcia il lato il cui centro è più lontano dall'origine.
            sides = [abs(bounds[0]), abs(bounds[1]), abs(bounds[2]), abs(bounds[3])]
            k = int(np.argmax(sides))
            bounds[k] += 0.25 if k % 2 == 0 else -0.25
        if bounds[1] - bounds[0] < 1 or bounds[3] - bounds[2] < 1:
            notes.append(f'{name}: ruotato e quasi tutto fuori dal confine, escluso')
            continue
        u, v = (bounds[0] + bounds[1]) / 2, (bounds[2] + bounds[3]) / 2
        center, size = np.array([u * c - v * s, u * s + v * c]), np.array([bounds[1] - bounds[0], bounds[3] - bounds[2]])
        notes.append(f'{name}: ruotato e a cavallo del confine, tenuta la parte interna {size[0]:.1f}x{size[1]:.1f}')
    solids.append(dict(id=name[4:].lower().replace('_', '-'), x=round(center[0], 3), z=round(center[1], 3), width=round(size[0], 3), depth=round(size[1], 3), minY=round(max(0.0, y0), 3), maxY=round(y1, 3), rotation=round(rotation, 5)))

# Identificatori unici: i pezzi ripetuti (colonne, pilastri) prendono un numero.
seen = {}
for solid in solids:
    seen[solid['id']] = seen.get(solid['id'], 0) + 1
count = {}
for solid in solids:
    if seen[solid['id']] > 1:
        count[solid['id']] = count.get(solid['id'], 0) + 1
        solid['id'] = f"{solid['id']}-{count[solid['id']]}"

spawns = {}
for index, node in enumerate(nodes):
    if node.get('name', '').startswith('Spawn_Player_'):
        p = world(index)[:3, 3]
        spawns[node['name'][13:].lower()] = [round(p[0], 2), round(p[2], 2)]

# ---- GLB di sola grafica
index_overrides = {}
for node in nodes:
    if node.get('name') not in KEEP_LARGEST_BOX or 'mesh' not in node:
        continue
    for primitive in gltf['meshes'][node['mesh']]['primitives']:
        points = positions_of(primitive)
        accessor = gltf['accessors'][primitive['indices']]
        view = gltf['bufferViews'][accessor['bufferView']]
        dtype = {5123: np.uint16, 5125: np.uint32}[accessor['componentType']]
        start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        indices = np.frombuffer(binary, dtype=dtype, count=accessor['count'], offset=start)
        boxes = len(points) // 24
        volume = [np.prod(points[i * 24:(i + 1) * 24].max(0) - points[i * 24:(i + 1) * 24].min(0)) for i in range(boxes)]
        body = int(np.argmax(volume))
        triangles = indices.reshape(-1, 3)
        kept = triangles[(triangles // 24 == body).all(axis=1)].astype(dtype).reshape(-1)
        assert sum(1 for a in gltf['accessors'] if a.get('bufferView') == accessor['bufferView']) == 1
        index_overrides[accessor['bufferView']] = kept.tobytes()
        accessor['count'] = int(kept.size)
        accessor.pop('min', None); accessor.pop('max', None); accessor.pop('byteOffset', None)
        notes.append(f"{node['name']}: tolte {boxes - 1} scatole del marchio, resta la carrozzeria")
keep_roots = [i for i in gltf['scenes'][0]['nodes'] if not nodes[i].get('name', '').startswith('COL_')]
def drop(index):
    name = nodes[index].get('name', '')
    return name.startswith(('COL_', 'Spawn_')) or name.startswith(DROP_MESH_PREFIX)
for node in nodes:
    if 'children' in node:
        node['children'] = [c for c in node['children'] if not drop(c)]
        if not node['children']: del node['children']
root = {'name': 'Ostia_Lido', 'children': keep_roots, 'matrix': TO_GAME.T.reshape(-1).tolist()}
nodes.append(root)
gltf['scenes'][0]['nodes'] = [len(nodes) - 1]

# Compattazione: restano solo nodi raggiungibili dalla scena e i dati che usano.
reachable, stack = [], [len(nodes) - 1]
while stack:
    index = stack.pop()
    reachable.append(index)
    stack.extend(nodes[index].get('children', []))
reachable.sort()
node_map = {old: new for new, old in enumerate(reachable)}
gltf['nodes'] = nodes = [nodes[i] for i in reachable]
for node in nodes:
    if 'children' in node: node['children'] = [node_map[c] for c in node['children']]
gltf['scenes'][0]['nodes'] = [node_map[gltf['scenes'][0]['nodes'][0]]]
def compact(key, used):
    used = sorted(set(used))
    mapping = {old: new for new, old in enumerate(used)}
    gltf[key] = [gltf[key][i] for i in used]
    return mapping
mesh_map = compact('meshes', [n['mesh'] for n in nodes if 'mesh' in n])
for node in nodes:
    if 'mesh' in node: node['mesh'] = mesh_map[node['mesh']]
primitives = [p for mesh in gltf['meshes'] for p in mesh['primitives']]
material_map = compact('materials', [p['material'] for p in primitives if 'material' in p])
for p in primitives:
    if 'material' in p: p['material'] = material_map[p['material']]
accessor_map = compact('accessors', [a for p in primitives for a in [*p['attributes'].values(), *([p['indices']] if 'indices' in p else [])]])
for p in primitives:
    p['attributes'] = {k: accessor_map[v] for k, v in p['attributes'].items()}
    if 'indices' in p: p['indices'] = accessor_map[p['indices']]
texture_refs = []
for material in gltf['materials']:
    pbr = material.get('pbrMetallicRoughness', {})
    for ref in (pbr.get('baseColorTexture'), pbr.get('metallicRoughnessTexture'), material.get('normalTexture'), material.get('occlusionTexture'), material.get('emissiveTexture')):
        if ref: texture_refs.append(ref)
texture_map = compact('textures', [r['index'] for r in texture_refs])
for r in texture_refs: r['index'] = texture_map[r['index']]
image_map = compact('images', [t['source'] for t in gltf['textures']])
for t in gltf['textures']: t['source'] = image_map[t['source']]
view_map = compact('bufferViews', [a['bufferView'] for a in gltf['accessors'] if 'bufferView' in a] + [i['bufferView'] for i in gltf['images']])
for item in gltf['accessors'] + gltf['images']:
    if 'bufferView' in item: item['bufferView'] = view_map[item['bufferView']]
index_overrides = {view_map[old]: raw for old, raw in index_overrides.items() if old in view_map}

# Texture: PNG → JPEG (colore q82, normali q90, ruvidità q80); riscritte in un nuovo buffer.
image_views = {img['bufferView']: i for i, img in enumerate(gltf['images'])}
role = {}
for material in gltf['materials']:
    pbr = material.get('pbrMetallicRoughness', {})
    for key, kind in ((pbr.get('baseColorTexture'), 'color'), (pbr.get('metallicRoughnessTexture'), 'rough'), (material.get('normalTexture'), 'normal')):
        if key: role[gltf['textures'][key['index']]['source']] = kind
chunks, views = [], []
def append(raw):
    offset = sum(len(c) for c in chunks)
    chunks.append(raw)
    pad = (-len(raw)) % 4
    if pad: chunks.append(b'\0' * pad)
    return offset
for index, view in enumerate(gltf['bufferViews']):
    raw = binary[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
    if index in index_overrides: raw = index_overrides[index]
    if index in image_views:
        image = gltf['images'][image_views[index]]
        kind = role.get(image_views[index], 'color')
        picture = Image.open(io.BytesIO(raw)).convert('RGB')
        out = io.BytesIO()
        picture.save(out, 'JPEG', quality={'color': 82, 'normal': 90, 'rough': 80}[kind], subsampling=0 if kind == 'normal' else 2)
        raw = out.getvalue()
        image['mimeType'] = 'image/jpeg'
    new_view = dict(view)
    new_view['byteOffset'] = append(raw)
    new_view['byteLength'] = len(raw)
    views.append(new_view)
gltf['bufferViews'] = views
body = b''.join(chunks)
gltf['buffers'] = [{'byteLength': len(body)}]
# Il materiale delle collisioni non serve più.
text = json.dumps(gltf, separators=(',', ':')).encode()
text += b' ' * ((-len(text)) % 4)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
with OUT_GLB.open('wb') as handle:
    handle.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(body)))
    handle.write(struct.pack('<II', len(text), 0x4E4F534A) + text)
    handle.write(struct.pack('<II', len(body), 0x004E4942) + body)

lines = [
    '// Generato da scripts/import-ostia.py: non modificare a mano.',
    '/** Collisioni del modello di Ostia Lido Centro nel sistema del gioco (rotazione sul centro, come `Turn`). */',
    'export interface ModelSolid { id: string; x: number; z: number; width: number; depth: number; minY: number; maxY: number; rotation: number }',
    '',
    f'export const OSTIA_MODEL_URL = \'/assets/maps/ostia-lido/ostia-lido.glb\'',
    f'/** Spostamento applicato al modello (m): l\'area giocabile è centrata nell\'origine. */',
    f'export const OSTIA_OFFSET_Z = {OFFSET_Z}',
    f'export const OSTIA_SPAWNS: Record<string, readonly [number, number]> = {json.dumps(spawns)}',
    'export const OSTIA_SOLIDS: readonly ModelSolid[] = [',
    *[f"  {{ id: '{s['id']}', x: {s['x']}, z: {s['z']}, width: {s['width']}, depth: {s['depth']}, minY: {s['minY']}, maxY: {s['maxY']}, rotation: {s['rotation']} }}," for s in solids],
    ']',
    '',
]
OUT_TS.write_text('\n'.join(lines), encoding='utf-8')
print(f'solidi {len(solids)}, glb {OUT_GLB.stat().st_size / 1e6:.1f} MB')
for note in notes: print(' -', note)
