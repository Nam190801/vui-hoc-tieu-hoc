"""Shared helpers for Vui Hoc Tieu Hoc Desktop Apps (Student & Teacher).

Both executables share a single JSON data file located next to the apps
(`data/shared_data.json`), so Teacher assignments/lessons/notes and Student
quiz submissions stay seamlessly in sync without any external server.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import mimetypes
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from version import APP_VERSION, GITHUB_REPO, INSTALLER_ASSETS

_TTS_CACHE: dict[tuple[str, str], bytes] = {}
_TTS_LOCK = threading.Lock()


def fetch_tts_mp3(text: str, lang: str = "en") -> bytes | None:
    """Fetch & cache crisp MP3 pronunciation for English/Vietnamese."""
    clean_text = (text or "").strip()[:180]
    if not clean_text:
        return None
    short_lang = "vi" if str(lang).lower().startswith("vi") else "en"
    key = (short_lang, clean_text)
    with _TTS_LOCK:
        if key in _TTS_CACHE:
            return _TTS_CACHE[key]
    qs = urllib.parse.urlencode({"ie": "UTF-8", "client": "gtx", "tl": short_lang, "q": clean_text})
    url = f"https://translate.googleapis.com/translate_tts?{qs}"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            if resp.status == 200:
                audio = resp.read()
                if audio:
                    with _TTS_LOCK:
                        if len(_TTS_CACHE) > 250:
                            _TTS_CACHE.clear()
                        _TTS_CACHE[key] = audio
                    return audio
    except Exception:
        return None
    return None


def get_bundle_dir() -> Path:
    """Folder containing bundled HTML/CSS/JS assets."""
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


def _parse_version(ver: str) -> tuple[int, ...]:
    nums = re.findall(r"\d+", str(ver or ""))
    return tuple(int(n) for n in nums[:3]) if nums else (0, 0, 0)


def get_shared_data_dir() -> Path:
    """Writable per-user folder preserved cleanly across app upgrades."""
    if getattr(sys, "frozen", False):
        local_app = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
        data_dir = Path(local_app) / "VuiHocTieuHoc" / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        # One-time seamless migration from legacy portable exe_dir/data
        legacy_dir = Path(sys.executable).resolve().parent / "data"
        if legacy_dir.exists() and legacy_dir != data_dir:
            for item in ("firebase_config.json", "gemini_key.txt", "session_student.json", "session_teacher.json", "shared_data.json"):
                src = legacy_dir / item
                dst = data_dir / item
                if src.exists() and not dst.exists():
                    try:
                        shutil.copy2(src, dst)
                    except OSError:
                        pass
        return data_dir
    data_dir = Path(__file__).resolve().parent / "data"
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir


class DesktopBridgeAPI:
    """JS-callable API exposed via pywebview (`window.pywebview.api`)."""

    def __init__(self, app_mode: str) -> None:
        self.app_mode = app_mode
        self.data_file = get_shared_data_dir() / "shared_data.json"
        self.session_file = get_shared_data_dir() / f"session_{app_mode}.json"
        self.api_key_file = get_shared_data_dir() / "gemini_key.txt"
        self.firebase_cfg_file = get_shared_data_dir() / "firebase_config.json"
        self._lock = threading.Lock()
        self._update_state: dict[str, Any] = {
            "state": "idle",
            "progress": 0,
            "message": "",
        }

    def get_app_mode(self) -> str:
        return self.app_mode

    def get_app_version(self) -> str:
        return APP_VERSION

    def get_update_status(self) -> str:
        with self._lock:
            return json.dumps(self._update_state, ensure_ascii=False)

    def _set_update_state(self, state: str, progress: int = 0, message: str = "") -> None:
        with self._lock:
            self._update_state = {"state": state, "progress": progress, "message": message}

    def check_for_update(self) -> str:
        """Check GitHub Releases latest version for this app mode."""
        api_url = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
        asset_name = INSTALLER_ASSETS.get(self.app_mode, "VuiHoc_HocSinh_Setup.exe")
        req = urllib.request.Request(
            api_url,
            headers={
                "User-Agent": f"VuiHocTieuHoc/{APP_VERSION}",
                "Accept": "application/vnd.github+json",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=7) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"HTTP {resp.status}")
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return json.dumps(
                    {"ok": True, "hasUpdate": False, "currentVersion": APP_VERSION, "latestVersion": APP_VERSION},
                    ensure_ascii=False,
                )
            return json.dumps(
                {"ok": False, "hasUpdate": False, "currentVersion": APP_VERSION, "error": f"HTTP {e.code}"},
                ensure_ascii=False,
            )
        except Exception as e:
            return json.dumps(
                {"ok": False, "hasUpdate": False, "currentVersion": APP_VERSION, "error": str(e)},
                ensure_ascii=False,
            )

        tag = str(data.get("tag_name") or "").strip()
        latest_ver = tag.lstrip("vV") or APP_VERSION
        has_update = _parse_version(latest_ver) > _parse_version(APP_VERSION)
        assets = data.get("assets") or []
        matched = next((a for a in assets if a.get("name") == asset_name), None)
        download_url = str(matched.get("browser_download_url") or "") if matched else ""
        asset_size = int(matched.get("size") or 0) if matched else 0

        return json.dumps(
            {
                "ok": True,
                "hasUpdate": bool(has_update and download_url),
                "currentVersion": APP_VERSION,
                "latestVersion": latest_ver,
                "releaseName": str(data.get("name") or f"v{latest_ver}"),
                "notes": str(data.get("body") or "").strip()[:400],
                "releaseUrl": str(data.get("html_url") or f"https://github.com/{GITHUB_REPO}/releases"),
                "downloadUrl": download_url,
                "assetName": asset_name,
                "assetSize": asset_size,
            },
            ensure_ascii=False,
        )

    def download_and_install_update(self, download_url: str, asset_name: str = "") -> str:
        """Download matching Inno Setup installer from GitHub Releases and silently upgrade."""
        expected_prefix = f"https://github.com/{GITHUB_REPO}/releases/download/"
        if not str(download_url or "").startswith(expected_prefix):
            return json.dumps({"ok": False, "error": "Địa chỉ tải cập nhật không hợp lệ."}, ensure_ascii=False)
        safe_name = Path(asset_name or INSTALLER_ASSETS.get(self.app_mode, "VuiHoc_Update_Setup.exe")).name
        if not safe_name.lower().endswith(".exe"):
            safe_name = "VuiHoc_Update_Setup.exe"

        with self._lock:
            if self._update_state.get("state") in ("downloading", "launching"):
                return json.dumps({"ok": True, "started": False}, ensure_ascii=False)
            self._update_state = {"state": "downloading", "progress": 1, "message": "Đang kết nối tới GitHub..."}

        def _worker() -> None:
            tmp_dir = Path(tempfile.gettempdir()) / "VuiHoc_Update"
            tmp_dir.mkdir(parents=True, exist_ok=True)
            target = tmp_dir / safe_name
            part = tmp_dir / f"{safe_name}.part"
            try:
                req = urllib.request.Request(
                    download_url,
                    headers={"User-Agent": f"VuiHocTieuHoc/{APP_VERSION}"},
                )
                with urllib.request.urlopen(req, timeout=60) as resp:
                    total = int(resp.headers.get("Content-Length") or 0)
                    done = 0
                    with open(part, "wb") as fh:
                        while True:
                            chunk = resp.read(65536)
                            if not chunk:
                                break
                            fh.write(chunk)
                            done += len(chunk)
                            if total > 0:
                                pct = min(98, max(1, int(done * 100 / total)))
                                mb_done = done / (1024 * 1024)
                                mb_tot = total / (1024 * 1024)
                                self._set_update_state("downloading", pct, f"Đang tải... {mb_done:.1f} / {mb_tot:.1f} MB ({pct}%)")
                            else:
                                mb_done = done / (1024 * 1024)
                                self._set_update_state("downloading", 50, f"Đang tải... {mb_done:.1f} MB")

                if not part.exists() or part.stat().st_size < 1_000_000:
                    raise RuntimeError("Tệp cài đặt tải về không đầy đủ.")
                with open(part, "rb") as fh:
                    if fh.read(2) != b"MZ":
                        raise RuntimeError("Tệp tải về không phải bộ cài đặt Windows hợp lệ.")
                os.replace(part, target)

                self._set_update_state("launching", 100, "Đang cài đặt và tự động mở lại ứng dụng...")
                time.sleep(0.5)

                flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) | getattr(subprocess, "DETACHED_PROCESS", 0)
                subprocess.Popen(
                    [str(target), "/SILENT", "/CLOSEAPPLICATIONS", "/AUTORESTART=1"],
                    creationflags=flags,
                    close_fds=True,
                )
                time.sleep(0.8)
                os._exit(0)
            except Exception as e:
                try:
                    if part.exists():
                        part.unlink()
                except OSError:
                    pass
                self._set_update_state("error", 0, f"Lỗi tải cập nhật: {e}")

        threading.Thread(target=_worker, daemon=True).start()
        return json.dumps({"ok": True, "started": True}, ensure_ascii=False)

    def open_external_url(self, url: str) -> bool:
        if str(url or "").startswith("https://"):
            webbrowser.open(url)
            return True
        return False

    def get_data_path(self) -> str:
        return str(self.data_file)

    def load_shared_data(self) -> str:
        with self._lock:
            if not self.data_file.exists():
                return ""
            try:
                return self.data_file.read_text(encoding="utf-8")
            except OSError:
                return ""

    def save_shared_data(self, payload_json: str) -> bool:
        """Atomically persist shared app state to `data/shared_data.json`."""
        with self._lock:
            try:
                parsed: Any = json.loads(payload_json)
                tmp = self.data_file.with_suffix(".tmp")
                tmp.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")
                os.replace(tmp, self.data_file)
                return True
            except Exception:
                return False

    def reset_shared_data(self) -> bool:
        with self._lock:
            try:
                if self.data_file.exists():
                    self.data_file.unlink()
                return True
            except OSError:
                return False

    def load_api_key(self) -> str:
        with self._lock:
            if not self.api_key_file.exists():
                return ""
            try:
                return self.api_key_file.read_text(encoding="utf-8").strip()
            except OSError:
                return ""

    def save_api_key(self, key: str) -> bool:
        with self._lock:
            try:
                cleaned = (key or "").strip()
                if cleaned:
                    self.api_key_file.write_text(cleaned, encoding="utf-8")
                elif self.api_key_file.exists():
                    self.api_key_file.unlink()
                return True
            except OSError:
                return False

    def load_firebase_config(self) -> str:
        with self._lock:
            if not self.firebase_cfg_file.exists():
                return ""
            try:
                return self.firebase_cfg_file.read_text(encoding="utf-8").strip()
            except OSError:
                return ""

    def save_firebase_config(self, cfg_json: str) -> bool:
        with self._lock:
            try:
                parsed: Any = json.loads(cfg_json)
                if parsed and parsed.get("databaseURL"):
                    self.firebase_cfg_file.write_text(
                        json.dumps(parsed, ensure_ascii=False, indent=2),
                        encoding="utf-8",
                    )
                elif self.firebase_cfg_file.exists():
                    self.firebase_cfg_file.unlink()
                return True
            except Exception:
                return False

    def load_session(self) -> str:
        with self._lock:
            if not self.session_file.exists():
                return ""
            try:
                return self.session_file.read_text(encoding="utf-8").strip()
            except OSError:
                return ""

    def save_session(self, session_json: str) -> bool:
        with self._lock:
            try:
                parsed: Any = json.loads(session_json)
                tmp = self.session_file.with_suffix(".tmp")
                tmp.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")
                os.replace(tmp, self.session_file)
                return True
            except Exception:
                return False

    def speak_text(self, text: str, lang: str = "en-US") -> bool:
        """Offline fallback using Windows native SAPI speech synthesizer."""
        clean = (text or "").replace("'", "''").strip()[:200]
        if not clean:
            return False

        def _worker() -> None:
            try:
                ps = (
                    "Add-Type -AssemblyName System.Speech; "
                    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                    "$s.Rate = -1; "
                    f"$s.Speak('{clean}')"
                )
                flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
                subprocess.run(
                    ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
                    timeout=10,
                    creationflags=flags,
                    check=False,
                )
            except Exception:
                pass

        threading.Thread(target=_worker, daemon=True).start()
        return True


def start_local_asset_server(asset_dir: Path, preferred_port: int = 0) -> tuple[ThreadingHTTPServer, int]:
    """Serve bundled static files on a fixed loopback port (so WebView2 localStorage persists!)."""
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")

    class QuietAssetHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            super().__init__(*args, directory=str(asset_dir), **kwargs)

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path == "/api/tts":
                qs = urllib.parse.parse_qs(parsed.query)
                text = (qs.get("q") or [""])[0]
                lang = (qs.get("lang") or ["en"])[0]
                mp3 = fetch_tts_mp3(text, lang)
                if mp3:
                    self.send_response(200)
                    self.send_header("Content-Type", "audio/mpeg")
                    self.send_header("Content-Length", str(len(mp3)))
                    self.send_header("Cache-Control", "public, max-age=86400")
                    self.end_headers()
                    self.wfile.write(mp3)
                else:
                    self.send_response(503)
                    self.end_headers()
                return
            super().do_GET()

        def end_headers(self) -> None:
            parsed_path = urllib.parse.urlparse(getattr(self, "path", "")).path
            if parsed_path != "/api/tts":
                self.send_header("Cache-Control", "no-store, must-revalidate")
                self.send_header("Pragma", "no-cache")
            super().end_headers()

        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

    try:
        server = ThreadingHTTPServer(("127.0.0.1", preferred_port), QuietAssetHandler)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), QuietAssetHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def run_desktop_app(app_mode: str, entry_html: str, title: str, width: int, height: int) -> None:
    import webview

    asset_dir = get_bundle_dir()
    preferred_port = 18765 if app_mode == "student" else 18766
    server, port = start_local_asset_server(asset_dir, preferred_port)
    api = DesktopBridgeAPI(app_mode)
    url = f"http://127.0.0.1:{port}/{entry_html}"

    try:
        webview.create_window(
            title=title,
            url=url,
            js_api=api,
            width=width,
            height=height,
            min_size=(900, 640),
            text_select=True,
        )
        webview.start(debug=False)
    finally:
        server.shutdown()
        server.server_close()
