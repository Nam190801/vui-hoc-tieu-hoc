"""Desktop entry point: Vui Hoc Tieu Hoc - Student App."""

from desktop_common import run_desktop_app


def main() -> None:
    run_desktop_app(
        app_mode="student",
        entry_html="student.html",
        title="Vui Học Tiểu Học — Học sinh",
        width=1240,
        height=820,
    )


if __name__ == "__main__":
    main()
