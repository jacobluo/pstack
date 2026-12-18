"""Verify GitHub's tarball as data. Do not extract or execute its contents."""
import hashlib
import subprocess
import sys
import tarfile

revision, archive = sys.argv[1:]
tree = subprocess.check_output(["git", "ls-tree", "-rz", revision])
expected = {}
for entry in tree.split(b"\0")[:-1]:
    meta, path = entry.split(b"\t", 1)
    mode, kind, oid = meta.split()
    if kind != b"blob" or mode not in (b"100644", b"100755"):
        raise ValueError(path)
    expected[path.decode()] = (oid.decode(), mode == b"100755")
with tarfile.open(archive) as package:
    for item in package:
        if item.isdir():
            continue
        path = item.name.partition("/")[2]
        if not item.isfile() or path not in expected:
            raise ValueError(item.name)
        data = package.extractfile(item).read()
        oid = hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()
        if (oid, bool(item.mode & 0o111)) != expected.pop(path):
            raise ValueError(path)
if expected:
    raise ValueError("Archive missing " + next(iter(expected)))
with open(archive, "rb") as stream:
    print("归档 SHA-256", hashlib.sha256(stream.read()).hexdigest())
