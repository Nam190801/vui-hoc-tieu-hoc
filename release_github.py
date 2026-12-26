"""One-command release script: bump version, build apps + installers, push & publish GitHub Release.

Usage:
  python release_github.py 1.1.0 --notes "Thêm bài học mới"
  python release_github.py --notes "Phát hành lại bản hiện tại"
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def find_exe(name: str, fallbacks: list[str]) -> str:
    found = shutil.which(name)
    if found:
        return found
    for fb in fallbacks:
        if Path(fb).exists():
            return fb
    raise FileNotFoundError(f"Không tìm thấy {name}. Hãy cài đặt trước khi phát hành.")


def update_version_py(new_ver: str) -> None:
    vp = ROOT / "version.py"
    txt = vp.read_text(encoding="utf-8")
    new_txt, n = re.subn(r'APP_VERSION\s*=\s*"[^"]+"', f'APP_VERSION = "{new_ver}"', txt, count=1)
    if n != 1:
        raise RuntimeError("Không cập nhật được APP_VERSION trong version.py")
    vp.write_text(new_txt, encoding="utf-8")


def read_version_py() -> str:
    txt = (ROOT / "version.py").read_text(encoding="utf-8")
    m = re.search(r'APP_VERSION\s*=\s*"([^"]+)"', txt)
    if not m:
        raise RuntimeError("Không đọc được APP_VERSION trong version.py")
    return m.group(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build & publish Vui Học Tiểu Học release to GitHub")
    parser.add_argument("version", nargs="?", help="Phiên bản mới (VD: 1.1.0). Bỏ trống để giữ version hiện tại.")
    parser.add_argument("--notes", default="", help="Ghi chú thay đổi cho bản cập nhật")
    parser.add_argument("--skip-build", action="store_true", help="Bỏ qua bước build exe/installer")
    args = parser.parse_args()

    git = find_exe("git", [r"C:\Program Files\Git\cmd\git.exe", str(Path.home() / r"AppData\Local\Programs\Git\cmd\git.exe")])
    gh = find_exe("gh", [r"C:\Program Files\GitHub CLI\gh.exe"])

    if args.version:
        clean_ver = args.version.strip().lstrip("vV")
        if not re.match(r"^\d+\.\d+\.\d+$", clean_ver):
            raise SystemExit("Phiên bản phải có dạng X.Y.Z (VD: 1.1.0)")
        update_version_py(clean_ver)
    version = read_version_py()
    tag = f"v{version}"
    notes = args.notes.strip() or f"Bản cập nhật {tag} cho Vui Học Tiểu Học (Học sinh & Giáo viên)."

    if not args.skip_build:
        subprocess.run([sys.executable, "build_desktop.py"], cwd=str(ROOT), check=True)
        subprocess.run([sys.executable, "build_installer.py"], cwd=str(ROOT), check=True)

    student_setup = ROOT / "dist" / "installer" / "VuiHoc_HocSinh_Setup.exe"
    teacher_setup = ROOT / "dist" / "installer" / "VuiHoc_GiaoVien_Setup.exe"
    if not student_setup.exists() or not teacher_setup.exists():
        raise SystemExit("Thiếu file Setup.exe trong dist/installer/")

    # Commit & push any changes
    subprocess.run([git, "add", "-A"], cwd=str(ROOT), check=True)
    status = subprocess.run([git, "status", "--porcelain"], cwd=str(ROOT), capture_output=True, text=True, check=True)
    if status.stdout.strip():
        subprocess.run([git, "commit", "-m", f"Release {tag}"], cwd=str(ROOT), check=True)
    subprocess.run([git, "push", "origin", "main"], cwd=str(ROOT), check=True)

    # Create or update release
    check_rel = subprocess.run([gh, "release", "view", tag], cwd=str(ROOT), capture_output=True)
    if check_rel.returncode == 0:
        subprocess.run(
            [gh, "release", "upload", tag, str(student_setup), str(teacher_setup), "--clobber"],
            cwd=str(ROOT),
            check=True,
        )
        print(f"\nDONE! Updated assets on GitHub Release {tag}")
    else:
        subprocess.run(
            [
                gh,
                "release",
                "create",
                tag,
                str(student_setup),
                str(teacher_setup),
                "--title",
                f"Vui Học Tiểu Học {tag}",
                "--notes",
                notes,
            ],
            cwd=str(ROOT),
            check=True,
        )
        print(f"\nDONE! Published GitHub Release {tag}")


if __name__ == "__main__":
    main()
