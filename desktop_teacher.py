"""Desktop entry point: Vui Hoc Tieu Hoc - Teacher App."""

from desktop_common import run_desktop_app


def main() -> None:
    run_desktop_app(
        app_mode="teacher",
        entry_html="teacher.html",
        title="Vui Học Tiểu Học — Giáo viên",
        width=1300,
        height=840,
    )


if __name__ == "__main__":
    main()
