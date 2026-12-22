"""Create Rainward-3.0.zip in the project parent or verify a release in place."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

BASE = Path(__file__).resolve().parents[1]
FOLDER = 'Rainward-3.0'
MANIFEST = 'SHA256SUMS.txt'
FILES = '''Armoury.html Cast-gallery.html Developer.html Siege-gallery.html Field-studies.html Rainward-3.0.html
ASSETS.md HANDOFF.md README.md STATUS.md Play.cmd package.json package-lock.json
index.html serve.mjs tsconfig.json vite.config.ts'''.split()
TREES = ('dist', 'evidence', 'public', 'reports', 'src', 'tests', 'tools')
PACKED = {'.ogg', '.mp4', '.png', '.webp', '.jpg', '.woff2', '.woff'}
SKIP = {'__pycache__', 'node_modules', 'work', 'maptrial', 'legacy'}
# The clips were filmed on the first 3.0 build, before the character overhaul.
# STATUS.md says so. Replace this value after recording them again.
FILMED = '2b5b59626a338f1daa84b22f874f641afaad72768a892fb28ad34a99133c850a'
CLIPS = {'The-breach': 550, 'Across-the-line': 455, 'First-light': 528}


def check(condition, description):
    if not condition:
        raise ValueError(description)


def local(name):
    p = PurePosixPath(name)
    check(not p.is_absolute() and '..' not in p.parts and '\\' not in name
          and ':' not in name and name == p.as_posix(), 'Invalid path ' + name)
    file = BASE / name
    check(file.resolve().is_relative_to(BASE) and not file.is_symlink(), 'External file ' + name)
    return file


def inventory():
    files = set(FILES)
    for directory in TREES:
        for file in (BASE / directory).rglob('*'):
            path = file.relative_to(BASE)
            if not file.is_file() or any(i.startswith('.') or i in SKIP for i in path.parts):
                continue
            if file.suffix.lower() in ('.pyc', '.log', '.tmp', '.bak') or file.name == 'Thumbs.db':
                continue
            files.add(path.as_posix())
    check(len({name.lower() for name in files}) == len(files), 'Case-insensitive name collision')
    return sorted(files)


def hash_stream(stream):
    digest = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        digest.update(chunk)
    return digest.hexdigest()


def checksums(names):
    result = {}
    for name in names:
        with local(name).open('rb') as stream:
            result[name] = hash_stream(stream)
    return result


def content_checks(hashes):
    for name in ['STATUS.md', 'README.md', 'ASSETS.md', 'HANDOFF.md', 'reports/Results.md']:
        source = local(name)
        for target in re.findall(r'\]\(([^)]+)\)', source.read_text(encoding='utf-8')):
            url = urlsplit(target)
            if url.scheme or not url.path:
                continue
            rel = (source.parent / unquote(url.path)).resolve().relative_to(BASE).as_posix()
            check(rel in hashes or rel == MANIFEST or any(n.startswith(rel + '/') for n in hashes),
                  'Broken release link ' + name + ' -> ' + target)
    for title, frames in CLIPS.items():
        report = json.loads(local('reports/after/' + title + '.json').read_text(encoding='utf-8'))
        check(report['build'] in (hashes['Rainward-3.0.html'], FILMED), 'Wrong clip build ' + title)
        check(report['delivery']['sha256'] == hashes['evidence/' + title + '.mp4'], 'Clip changed ' + title)
        check(report['matched'] == report['frames'] == report['delivery']['frameCheck'] == frames,
              'Unmatched clip frames ' + title)
    gallery = json.loads(local('reports/verified/book/report.json').read_text(encoding='utf-8'))
    check(not gallery['errors'] and len(gallery['clips']) == 3 and gallery['media'] >= 350, 'Gallery incomplete')
    for path in re.findall(r'url\(([^)]+)\)', local('tools/book/field.css').read_text(encoding='utf-8')):
        if not path.startswith('data:'):
            name = (BASE / 'tools/book' / path).resolve().relative_to(BASE).as_posix()
            check(name in hashes, 'Missing local gallery dependency ' + name)
    for asset in [p for p in hashes if p.startswith('public/')]:
        check(hashes[asset] == hashes.get('dist/' + asset[7:]), 'Stale production asset ' + asset)


def verify():
    lines = local(MANIFEST).read_text(encoding='utf-8').splitlines()
    expected = {}
    for line in lines:
        digest, name = line.split('  ', 1)
        check(re.fullmatch('[0-9a-f]{64}', digest) and name not in expected, 'Bad manifest')
        expected[name] = digest
    check(all(name in expected for name in FILES), 'Missing release files')
    current = checksums(expected)
    for name, digest in expected.items():
        check(current[name] == digest, 'Changed file ' + name)
    content_checks(current)
    print('Verified', len(current), 'files and all clip and gallery records.')


def build(output):
    check(output.suffix == '.zip' and not output.exists(), 'Select a new .zip destination')
    check(not output.resolve().is_relative_to(BASE), 'Save the archive outside the release folder')
    hashes = checksums(inventory())
    content_checks(hashes)
    manifest = ''.join(value + '  ' + name + '\n' for name, value in hashes.items()).encode('utf-8')
    local(MANIFEST).write_bytes(manifest)
    hashes[MANIFEST] = hashlib.sha256(manifest).hexdigest()
    staging = output.with_suffix('.zip.part')
    print('Packing', len(hashes), 'files into', output.name, flush=True)
    with ZipFile(staging, 'x', compression=ZIP_DEFLATED, compresslevel=5) as archive:
        for name in sorted(hashes):
            path = local(name)
            method = ZIP_STORED if path.suffix.lower() in PACKED else ZIP_DEFLATED
            archive.write(path, FOLDER + '/' + name, compress_type=method)
    with ZipFile(staging, 'r') as archive:
        check(archive.namelist() == sorted(FOLDER + '/' + name for name in hashes), 'Archive path mismatch')
        for name, expected in hashes.items():
            with archive.open(FOLDER + '/' + name) as entry:
                check(hash_stream(entry) == expected, 'Archive hash mismatch ' + name)
    staging.rename(output)
    with output.open('rb') as stream:
        print('Verified every ZIP entry and CRC.', output.stat().st_size, 'bytes. SHA-256', hash_stream(stream))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true', help='Verify extracted files against the manifest')
    parser.add_argument('--output', type=Path, default=BASE.parent / (FOLDER + '.zip'))
    args = parser.parse_args()
    try:
        if args.verify:
            verify()
        else:
            build(args.output)
    except (OSError, ValueError, KeyError) as exc:
        sys.exit(str(exc))
