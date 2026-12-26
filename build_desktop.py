"""Generate cute .ico icons (pure Python, zero deps) and build both .exe desktop apps."""

from __future__ import annotations

import struct
import subprocess
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def make_png(size: int, bg_rgb: tuple[int, int, int], accent_rgb: tuple[int, int, int]) -> bytes:
    """Create a simple crisp rounded-square owl icon as PNG bytes."""
    r_bg, g_bg, b_bg = bg_rgb
    r_ac, g_ac, b_ac = accent_rgb
    cx = cy = size / 2.0
    rad = size * 0.24

    def inside_rounded(x: int, y: int) -> bool:
        m = size * 0.08
        if x < m or y < m or x >= size - m or y >= size - m:
            return False
        dx = max(m + rad - x, 0, x - (size - m - rad - 1))
        dy = max(m + rad - y, 0, y - (size - m - rad - 1))
        return (dx * dx + dy * dy) <= rad * rad

    def dist(x: float, y: float, px: float, py: float) -> float:
        return ((x - px) ** 2 + (y - py) ** 2) ** 0.5

    rows = bytearray()
    for y in range(size):
        rows.append(0)  # PNG filter type 0
        for x in range(size):
            if not inside_rounded(x, y):
                rows.extend((0, 0, 0, 0))
                continue
            # Slight vertical gradient
            t = y / size
            cr = min(255, int(r_bg + (255 - r_bg) * (1 - t) * 0.18))
            cg = min(255, int(g_bg + (255 - g_bg) * (1 - t) * 0.18))
            cb = min(255, int(b_bg + (255 - b_bg) * (1 - t) * 0.18))
            # Owl eyes
            lx, rx, ey = size * 0.36, size * 0.64, size * 0.44
            if dist(x, y, lx, ey) < size * 0.14 or dist(x, y, rx, ey) < size * 0.14:
                if dist(x, y, lx + size * 0.015, ey) < size * 0.065 or dist(x, y, rx + size * 0.015, ey) < size * 0.065:
                    cr, cg, cb = 30, 41, 59
                else:
                    cr, cg, cb = 255, 255, 255
            # Beak triangle
            elif size * 0.52 <= y <= size * 0.65 and abs(x - cx) <= (size * 0.65 - y) * 0.72:
                cr, cg, cb = r_ac, g_ac, b_ac
            # Smile arc
            elif size * 0.68 <= y <= size * 0.78 and abs(dist(x, y, cx, size * 0.56) - size * 0.20) < size * 0.032 and abs(x - cx) < size * 0.18:
                cr, cg, cb = 255, 255, 255
            rows.extend((cr, cg, cb, 255))

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")


def write_ico(path: Path, bg_rgb: tuple[int, int, int], accent_rgb: tuple[int, int, int]) -> None:
    sizes = [32, 64, 128]
    pngs = [make_png(s, bg_rgb, accent_rgb) for s in sizes]
    header = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    entries = bytearray()
    for s, blob in zip(sizes, pngs):
        b_size = s if s < 256 else 0
        entries.extend(struct.pack("<BBBBHHII", b_size, b_size, 0, 0, 1, 32, len(blob), offset))
        offset += len(blob)
    path.write_bytes(header + bytes(entries) + b"".join(pngs))


def build_exe(name: str, entry_script: str, entry_html: str, icon_path: Path) -> None:
    sep = ";"
    assets = [entry_html, "styles.css", "sound.js", "data.js", "question_bank_gen.js", "extra_subjects.js", "firebase_sync.js", "app.js"]
    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--windowed",
        f"--name={name}",
        f"--icon={icon_path}",
    ]
    for asset in assets:
        cmd.append(f"--add-data={ROOT / asset}{sep}.")
    cmd.append(str(ROOT / entry_script))
    print(f"Building {name}.exe ...")
    subprocess.run(cmd, cwd=str(ROOT), check=True)


def main() -> None:
    icons_dir = ROOT / "build_icons"
    icons_dir.mkdir(exist_ok=True)
    student_ico = icons_dir / "student.ico"
    teacher_ico = icons_dir / "teacher.ico"
    write_ico(student_ico, (37, 99, 235), (255, 183, 3))   # Blue owl for Student
    write_ico(teacher_ico, (5, 150, 105), (255, 183, 3))   # Green owl for Teacher

    build_exe("VuiHoc_HocSinh", "desktop_student.py", "student.html", student_ico)
    build_exe("VuiHoc_GiaoVien", "desktop_teacher.py", "teacher.html", teacher_ico)

    # Create shared data folder next to exes
    (ROOT / "dist" / "data").mkdir(parents=True, exist_ok=True)
    print("\nDONE! Built both standalone executables in:", ROOT / "dist")


if __name__ == "__main__":
    main()
