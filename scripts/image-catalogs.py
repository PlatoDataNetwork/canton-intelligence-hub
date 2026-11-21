"""Publish small route-specific catalogs and the legacy reader's image lookup."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
media = root / 'public/media'
images = json.loads((media / 'images.json').read_text())
for group, prefix in [('home', '/home-background'), ('deck', '/__l5e/'), ('tour', '/tour/'), ('research', '/canton/research/')]:
    (media / f'{group}.json').write_text(json.dumps({k:v for k,v in images.items() if k.startswith(prefix)}, separators=(',', ':')) + '\n')
logos = json.loads((media / 'logos.json').read_text())
research = json.loads((media / 'research.json').read_text())
(root / 'public/canton/images-data.js').write_text('window.CantonImageCatalog=' + json.dumps({**logos, **research}, separators=(',', ':')) + ';\n')