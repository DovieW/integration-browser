"""Build the local roster from explicitly selected unpacked installations."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

def extension_id(path):
    digest = hashlib.sha256(os.fsencode(path.resolve())).hexdigest()[:32]
    return ''.join(chr(97 + int(c, 16)) for c in digest)

def install(base, names):
    hub = base / 'hub'
    links = base / 'extensions'
    roster = {}
    if not names:
        raise ValueError('Supply at least one registered extension name')
    for name in names:
        if not re.fullmatch('[a-z0-9][a-z0-9-]*', name) or name == 'hub':
            raise ValueError('Invalid registration')
        path = (links / name).resolve(strict=True)
        manifest = json.loads((path / 'manifest.json').read_text())
        if 'key' in manifest or manifest.get('externally_connectable') != {'ids':[extension_id(hub)]}:
            raise ValueError(f'{name} must allow only this hub and use a path-based ID')
        roster[extension_id(path)] = name
    if len(roster) != len(names):
        raise ValueError('Repeated extension')
    if hub.is_symlink() or ((links/'hub').is_symlink() and (links/'hub').resolve()!=hub):
        raise ValueError('Unexpected hub path')
    with tempfile.TemporaryDirectory(dir=base) as tmp:
        stage = Path(tmp)/'hub'
        stage.mkdir()
        for name in ('index.html','style.css','manifest.json','panel.mjs','worker.mjs','health.mjs'):
            shutil.copyfile(Path(__file__).parent/'hub'/name, stage/name)
        (stage/'registry.mjs').write_text('export default '+json.dumps(roster)+';\n')
        if hub.exists():
            if not (hub/'registry.mjs').is_file():
                raise ValueError('Unexpected hub installation')
            backup = Path(tempfile.mkdtemp(prefix='previous-hub-', dir=base))/'hub'
            hub.rename(backup)
            print('Previous build:',backup)
        stage.rename(hub)
    if not (links/'hub').exists():
        (links/'hub').symlink_to(hub)
    print('Hub ID:',extension_id(hub))

if __name__ == '__main__':
    os.umask(0o077)
    base = Path.home()/'.local/share/integration-browser'
    if sys.argv[1:] == ['--id']:
        print(extension_id(base/'hub'))
    else:
        install(base, sys.argv[1:])
