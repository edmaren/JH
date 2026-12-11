#!/usr/bin/env python3
"""Compiles the app, leaves every file at 777 and packs PPSA98520.zip in the project root.

    npm run release                                  # build, chmod 777, PPSA98520.zip
    npm run release -- --ip 192.168.1.90             # ...and deploy the folder to the PS5 over FTP
    npm run release -- --skip-build                  # only chmod + pack what ps5-react/dist holds
    npm run release -- --ip 192.168.1.90 --skip-build

The zip holds just the app folder, PPSA98520/, with the entries already at 777: that is what the
in-app updater downloads (asset name PPSA98520.zip) and what you copy to /data/homebrew. The
deploy sends the same folder over FTP and sets SITE CHMOD 777 on each directory and file, since
files uploaded over FTP arrive as 0644/0755 and an eboot.bin that is not executable will not start.
The release tag is the VERSION of app/version.js (v1.0.1).
"""
import argparse
import ftplib
import hashlib
import os
import re
import stat
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = "PPSA98520"
DIST = ROOT / "ps5-react" / "dist" / APP
REMOTE = f"/data/homebrew/{APP}"


def read_version():
    text = (ROOT / "app" / "version.js").read_text()
    m = re.search(r'\bvar VERSION = "([^"]+)"', text)
    if not m:
        sys.exit("error: VERSION not found in app/version.js")
    return m.group(1)


def build():
    print("==> bash packaging/build.sh --no-package", flush=True)
    result = subprocess.run(["bash", str(ROOT / "packaging/build.sh"), "--no-package"], cwd=ROOT)
    if result.returncode != 0:
        sys.exit(f"error: the build failed (exit code {result.returncode}); no zip was made")


def chmod_all():
    if not (DIST / "eboot.bin").is_file():
        sys.exit(f"error: {DIST / 'eboot.bin'} is missing: build first (drop --skip-build)")
    count = 0
    for path in [DIST, *DIST.rglob("*")]:
        if not path.is_symlink():
            path.chmod(0o777)
            count += 1
    print(f"==> chmod 777 on {count} entries of {DIST}")


def pack():
    out = ROOT / f"{APP}.zip"
    out.unlink(missing_ok=True)
    count = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in sorted(DIST.rglob("*")):
            name = f"{APP}/{path.relative_to(DIST).as_posix()}"
            if path.is_dir():
                info = zipfile.ZipInfo(name + "/")
                info.external_attr = (stat.S_IFDIR | 0o777) << 16 | 0x10
                zf.writestr(info, b"")
            elif path.is_file():
                info = zipfile.ZipInfo.from_file(path, name)
                info.external_attr = (stat.S_IFREG | 0o777) << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                with path.open("rb") as src, zf.open(info, "w") as dst:
                    while chunk := src.read(1 << 20):
                        dst.write(chunk)
                count += 1
    return out, count


def ftp_chmod(ftp, path):
    try:
        ftp.sendcmd(f"SITE CHMOD 777 {path}")
    except ftplib.all_errors:
        pass


def ftp_mkdirs(ftp, path):
    cur = ""
    for part in path.strip("/").split("/"):
        cur += "/" + part
        try:
            ftp.mkd(cur)
        except ftplib.error_perm:
            pass
        ftp_chmod(ftp, cur)


def upload_atomic(ftp, local, remote):
    """Sent under a temporary name, then swapped in: a file the running app holds open answers
    "550 Text file busy" to a direct STOR, but it can be deleted and replaced."""
    folder, name = remote.rsplit("/", 1)
    temporary = f"{folder}/.{name}.upload"
    for path in (temporary,):
        try:
            ftp.sendcmd(f"DELE {path}")
        except ftplib.error_perm:
            pass
    with local.open("rb") as src:
        ftp.storbinary(f"STOR {temporary}", src, blocksize=1 << 20)
    try:
        ftp.sendcmd(f"DELE {remote}")
    except ftplib.error_perm:
        pass
    ftp.rename(temporary, remote)


def deploy(ip, port):
    print(f"==> deploy to ftp://{ip}:{port}{REMOTE}/", flush=True)
    files = sorted(p for p in DIST.rglob("*") if p.is_file())
    # eboot.bin last, so a half-sent folder never has a new binary with old data.
    files.sort(key=lambda p: p.name == "eboot.bin")
    ftp = ftplib.FTP()
    ftp.connect(ip, port, timeout=30)
    ftp.login()
    ftp.voidcmd("TYPE I")
    ftp_mkdirs(ftp, REMOTE)
    made = {REMOTE}
    for index, local in enumerate(files, 1):
        relative = local.relative_to(DIST).as_posix()
        remote = f"{REMOTE}/{relative}"
        folder = remote.rsplit("/", 1)[0]
        if folder not in made:
            ftp_mkdirs(ftp, folder)
            made.add(folder)
        print(f"==> [{index}/{len(files)}] {relative}", flush=True)
        upload_atomic(ftp, local, remote)
        ftp_chmod(ftp, remote)
    try:
        ftp.quit()
    except (EOFError, OSError):
        pass
    print(f"Deployment complete: ftp://{ip}:{port}{REMOTE}/")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--skip-build", action="store_true", help="do not build; pack ps5-react/dist as it is")
    ap.add_argument("--ip", help="PS5 address: after packing, deploy the app folder to it over FTP")
    ap.add_argument("--port", type=int, default=2121, help="FTP port of the PS5 (default 2121)")
    args = ap.parse_args()

    version = read_version()
    print(f"javierhelicon-Store {version}")
    if not args.skip_build:
        build()
    chmod_all()
    out, count = pack()
    print(f"==> {out}  ({count} files, {out.stat().st_size / 1e6:.1f} MB)")
    print(f"    sha256 {hashlib.sha256(out.read_bytes()).hexdigest()}")
    if args.ip:
        deploy(args.ip, args.port)
    print(f"    publish: gh release create v{version} {out.name} --title \"v{version}\" --generate-notes --latest")


main()
