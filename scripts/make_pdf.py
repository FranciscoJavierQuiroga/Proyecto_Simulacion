from __future__ import annotations

import subprocess
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"

CSS = """
@page { size: A4; margin: 18mm 16mm; }
body { font-family: 'DejaVu Sans', Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1a1a1a; }
h1 { font-size: 19pt; color: #12395f; border-bottom: 2px solid #12395f; padding-bottom: 4px; }
h2 { font-size: 14pt; color: #12395f; margin-top: 22px; border-bottom: 1px solid #c9d6e3; }
h3 { font-size: 11.5pt; color: #1f4e79; margin-top: 16px; }
p, li { text-align: justify; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 8pt; }
th, td { border: 1px solid #8ea6bd; padding: 3px 4px; vertical-align: top; }
th { background: #dbe7f2; text-align: left; }
tr:nth-child(even) td { background: #f4f8fc; }
code { background: #eef1f4; padding: 1px 3px; border-radius: 3px; font-size: 9pt; }
pre { background: #f4f6f8; border: 1px solid #d6dee6; border-radius: 4px; padding: 8px; overflow-x: auto; font-size: 9pt; }
pre code { background: none; }
img { max-width: 100%; display: block; margin: 10px auto; }
em { color: #444; }
blockquote { border-left: 4px solid #1f4e79; margin: 10px 0; padding: 4px 12px; background: #eef4fb; }
"""


def build() -> None:
    source = DOCS / "documento.md"
    text = source.read_text(encoding="utf-8")
    html_body = markdown.markdown(
        text,
        extensions=["tables", "fenced_code", "sane_lists", "toc"],
    )
    html = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>Simulacion Cupula de Hierro Naval</title>
<style>{CSS}</style></head><body>{html_body}</body></html>"""
    html_path = DOCS / "documento.html"
    html_path.write_text(html, encoding="utf-8")

    pdf_path = DOCS / "documento.pdf"
    subprocess.run(
        [
            "chromium",
            "--headless",
            "--no-sandbox",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={pdf_path}",
            html_path.as_uri(),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"PDF generado: {pdf_path}")


if __name__ == "__main__":
    build()
