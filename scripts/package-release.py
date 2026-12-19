"""Build standalone, reproducible release archives without repository credentials."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def package(root, output, paths):
    entries = {}
    for path in paths:
        for file in [path, *path.rglob('*')]:
            if file.is_symlink() or not (file.is_dir() or file.is_file()):
                raise ValueError(file)
            if file.is_file():
                entries[file.relative_to(root).as_posix()] = file
    with ZipFile(output, 'x') as archive:
        for name, file in sorted(entries.items()):
            info = ZipInfo(name)  # fixed timestamp, normalized permissions
            info.external_attr = (0o100755 if file.stat().st_mode & 0o111 else 0o100644) << 16
            archive.writestr(info, file.read_bytes(), ZIP_DEFLATED)
    with ZipFile(output) as archive:
        for name, file in entries.items():
            if archive.read(name) != file.read_bytes():
                raise ValueError(name)
    return hashlib.sha256(output.read_bytes()).hexdigest()


version = json.loads(Path('package.json').read_text())['version']
if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
    raise ValueError(version)
destination = Path(sys.argv[1])
destination.mkdir()
hashes = {}
with TemporaryDirectory() as temp:
    native = Path(temp) / 'native'
    subprocess.run(['node', 'scripts/build.mjs', native], check=True)
    for host in ['codex', 'claude-code', 'codebuddy', 'skills']:
        if host in ('codex', 'claude-code'):
            root = native
            market = '.agents/plugins' if host == 'codex' else '.claude-plugin'
            paths = [root / market / 'marketplace.json', root / 'plugins' / host / 'pstack']
        else:
            root = Path(temp) / host
            subprocess.run(['node', 'scripts/build.mjs', root, host], check=True)
            paths = [root]
        if host == 'skills':
            required = root / 'skills/tdd/SKILL.md'
        else:
            manifest = root / ('.agents/plugins' if host == 'codex' else '.claude-plugin') / 'marketplace.json'
            source = json.loads(manifest.read_text())['plugins'][0]['source']
            if (source['path'] if host == 'codex' else source) != f'./plugins/{host}/pstack':
                raise ValueError(manifest)
            required = root / 'plugins' / host / 'pstack/skills/tdd/SKILL.md'
        if not required.is_file():
            raise ValueError(required)
        name = f'pstack-{host}-v{version}.zip'
        hashes[name] = package(root, destination / name, paths)
print('hashes=' + json.dumps(hashes, separators=(',', ':')))
