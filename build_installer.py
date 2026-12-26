"""Build Windows Setup installers (.exe) using Inno Setup 6."""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

from version import APP_VERSION

ROOT = Path(__file__).resolve().parent


def find_iscc() -> Path:
    found = shutil.which("iscc")
    if found:
        return Path(found)
    candidates = [
        Path.home() / "AppData" / "Local" / "Programs" / "Inno Setup 6" / "ISCC.exe",
        Path(r"C:\Program Files (x86)\Inno Setup 6\ISCC.exe"),
        Path(r"C:\Program Files\Inno Setup 6\ISCC.exe"),
    ]
    for c in candidates:
        if c.exists():
            return c
    raise FileNotFoundError("Không tìm thấy Inno Setup 6 (ISCC.exe). Hãy cài bằng: winget install JRSoftware.InnoSetup")


def compile_iss(iscc: Path, iss_name: str, version: str) -> Path:
    iss_path = ROOT / iss_name
    cmd = [str(iscc), f"/DMyAppVersion={version}", str(iss_path)]
    print(f"Compiling {iss_name} (v{version}) ...")
    subprocess.run(cmd, cwd=str(ROOT), check=True)
    out_name = "VuiHoc_HocSinh_Setup.exe" if "student" in iss_name else "VuiHoc_GiaoVien_Setup.exe"
    return ROOT / "dist" / "installer" / out_name


def main() -> None:
    iscc = find_iscc()
    out_dir = ROOT / "dist" / "installer"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Ensure executables exist
    for exe in ("VuiHoc_HocSinh.exe", "VuiHoc_GiaoVien.exe"):
        if not (ROOT / "dist" / exe).exists():
            raise FileNotFoundError(f"Thiếu {ROOT / 'dist' / exe}. Hãy chạy build_desktop.py trước.")

    s_out = compile_iss(iscc, "installer_student.iss", APP_VERSION)
    t_out = compile_iss(iscc, "installer_teacher.iss", APP_VERSION)
    print(f"\nDONE! Installers ready:\n- {s_out}\n- {t_out}")


if __name__ == "__main__":
    main()
