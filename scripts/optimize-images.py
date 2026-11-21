"""Build responsive WebP assets without changing original download files.

Run after replacing tour screenshots, deck pictures or deep-dive charts.
The CLI uploads variants; content fingerprints make subsequent runs incremental.
"""
import concurrent.futures
import hashlib
import io
import json
import argparse
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
POINTERS = ROOT / 'src/assets/responsive'
MANIFEST = ROOT / 'public/media/images.json'
HOST = 'https://canton-ecosystem-compass.lovable.app'


def inputs():
    yield '/home-background', ROOT / 'src/assets/infinity-mark.webp.asset.json', [640, 1280, 1920], 82
    yield '/home-background-mobile', ROOT / 'src/assets/infinity-mark.webp.asset.json', [480, 720], 82
    for p in sorted((ROOT / 'src/assets/deck').glob('s-*.jpg.asset.json')):
        source = json.loads(p.read_text())['url']
        yield source, p, [240, 640, 1280, 1920], 86
    for p in sorted((ROOT / 'public/tour').rglob('*.png')):
        yield '/' + str(p.relative_to(ROOT / 'public')), p, [640, 1280, 1920], 86
    for p in sorted((ROOT / 'public/tour/thumbs').rglob('*.webp')):
        yield '/' + str(p.relative_to(ROOT / 'public')), p, [240, 480], 84
    for p in sorted((ROOT / 'public/canton/research/img').glob('*.png')):
        yield '/' + str(p.relative_to(ROOT / 'public')), p, [480, 960], 90


def convert(item):
    key, path, widths, quality = item
    if isinstance(path, str):
        data = subprocess.check_output(['curl', '-fsSL', '--max-time', '15', '-A', 'Mozilla/5.0', path])
        if b'<svg' in data[:2000]:
            return key, None  # Keep lightweight scalable vectors as vectors.
    elif path.name.endswith('.asset.json'):
        pointer = json.loads(path.read_text())
        # Browser-like user agent is required by the asset host.
        url = HOST + pointer['url'] if pointer['url'].startswith('/') else pointer['url']
        data = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '-A', 'Mozilla/5.0', url])
    else:
        data = path.read_bytes()
    fingerprint = hashlib.sha256(data + f'webp-v1-{widths}-{quality}'.encode()).hexdigest()[:16]
    slug = hashlib.sha256(key.encode()).hexdigest()[:12]
    cache = POINTERS / f'{slug}-{fingerprint}.json'
    if cache.exists():
        return key, json.loads(cache.read_text())
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert('RGBA')
    if key == '/home-background-mobile':
        image = ImageOps.fit(image, (720, 1080), Image.Resampling.LANCZOS)
    width, height = image.size
    # WebP has a 16383px side limit; very tall full-page captures stay proportional.
    max_width = min(width, int(16380 * width / max(height, 1)))
    target_widths = sorted(set(min(w, max_width) for w in widths))
    variants = []
    for w in target_widths:
        h = max(1, round(height * w / width))
        with tempfile.TemporaryDirectory(prefix='canton-image-') as temporary:
            target = Path(temporary) / f'{slug}-{fingerprint}-{w}.webp'
            image.resize((w, h), Image.Resampling.LANCZOS).save(target, 'WEBP', quality=quality, method=6)
            pointer_path = POINTERS / (target.name + '.asset.json')
            if not pointer_path.exists():
                # Keep the returned pointer verbatim, rather than constructing CDN metadata.
                with pointer_path.open('w') as output:
                    subprocess.run(['lovable-assets', 'create', '--file', str(target), '--filename', target.name], stdout=output, check=True)
            pointer = json.loads(pointer_path.read_text())
            variants.append({'width': w, 'height': h, 'url': pointer['url'], 'bytes': pointer['size']})
    entry = {'width': width, 'height': height, 'originalBytes': len(data), 'variants': variants}
    cache.write_text(json.dumps(entry, separators=(',', ':')))
    return key, entry


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--logos', action='store_true')
    args = parser.parse_args()
    POINTERS.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    result = {}
    if args.logos:
        projects = json.loads((ROOT / 'public/canton/data/registry.json').read_text())['projects']
        urls = sorted({p['logo'] for p in projects if (p.get('logo') or '').startswith('https://')})
        jobs = [(u, u, [48, 96, 192], 86) for u in urls]
        MANIFEST = ROOT / 'public/media/logos.json'
    else:
        jobs = list(inputs())
    def safely(item):
        try:
            return convert(item)
        except Exception as error:
            if not args.logos:
                raise
            print(f'Kept original logo: {item[0]} ({type(error).__name__})', flush=True)
            return item[0], None
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for key, entry in pool.map(safely, jobs):
            if entry is None:
                continue
            result[key] = entry
            print(f'{len(result)}/{len(jobs)} {key}', flush=True)
            # Keep checkpoints outside the watched app to avoid hundreds of preview rebuilds.
            checkpoint = Path(tempfile.gettempdir()) / ('canton-logo-progress.json' if args.logos else 'canton-image-progress.json')
            checkpoint.write_text(json.dumps(result, separators=(',', ':')) + '\n')
    MANIFEST.write_text(json.dumps(result, separators=(',', ':')) + '\n')
    print(f'Generated {sum(len(x["variants"]) for x in result.values())} variants for {len(result)} images')
    if not args.logos:
        for group, match in [('home', lambda k: k.startswith('/home-background')), ('deck', lambda k: k.startswith('/__l5e/')), ('tour', lambda k: k.startswith('/tour/')), ('research', lambda k: k.startswith('/canton/research/'))]:
            (ROOT / f'public/media/{group}.json').write_text(json.dumps({k: v for k, v in result.items() if match(k)}, separators=(',', ':')) + '\n')