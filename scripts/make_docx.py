#!/usr/bin/env python3
"""Genera docs/documento.docx a partir de docs/documento.md.

El Markdown es la fuente única: este script traduce la estructura usada en el
documento (portada, títulos, tablas, figuras con pie, listas, bloques de código
y citas) a un archivo Word con estilos, para poder editarlo sin perder formato.
"""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SOURCE = DOCS / "documento.md"
OUTPUT = DOCS / "documento.docx"

BLUE = RGBColor(0x12, 0x39, 0x5F)
BLUE_SOFT = RGBColor(0x1F, 0x4E, 0x79)
GRAY = RGBColor(0x44, 0x44, 0x44)
MUTED = RGBColor(0x5A, 0x6A, 0x78)

INLINE = re.compile(r"(\*\*.+?\*\*|\*[^*\n]+?\*|\[[^\]]+\]\([^)]+\))")
CODE = re.compile(r"(`[^`\n]+`)")
ORDERED = re.compile(r"^(\d+)\.\s+(.*)$")
HEADING = re.compile(r"^(#{1,3})\s+(.*)$")


# --------------------------------------------------------------------------- #
# utilidades de formato
# --------------------------------------------------------------------------- #
def add_hyperlink(paragraph, text: str, url: str) -> None:
    part = paragraph.part
    rel_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), rel_id)
    run = OxmlElement("w:r")
    run_pr = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "1F4E79")
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    run_pr.append(color)
    run_pr.append(underline)
    run.append(run_pr)
    text_el = OxmlElement("w:t")
    text_el.text = text
    run.append(text_el)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


def add_runs(paragraph, text: str) -> None:
    """Agrega texto con negritas, cursivas, código y enlaces.

    El código en línea se separa antes de interpretar énfasis para que un
    asterisco que envuelve toda una línea (pies de tabla) no se trague los
    fragmentos entre acentos graves.
    """
    for part in CODE.split(text):
        if len(part) > 2 and part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = "Consolas"
            run.font.size = Pt(9)
        elif part:
            add_emphasis(paragraph, part)


def add_emphasis(paragraph, text: str) -> None:
    position = 0
    for match in INLINE.finditer(text):
        if match.start() > position:
            paragraph.add_run(text[position : match.start()])
        token = match.group(0)
        if token.startswith("**"):
            paragraph.add_run(token[2:-2]).bold = True
        elif token.startswith("["):
            label, url = re.match(r"\[([^\]]+)\]\(([^)]+)\)", token).groups()
            add_hyperlink(paragraph, label, url)
        else:
            paragraph.add_run(token[1:-1]).italic = True
        position = match.end()
    if position < len(text):
        paragraph.add_run(text[position:])


def shade(element, fill: str) -> None:
    properties = (
        element._tc.get_or_add_tcPr()
        if hasattr(element, "_tc")
        else element._p.get_or_add_pPr()
    )
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    properties.append(shd)


def add_bottom_border(paragraph, color: str = "C9D6E3", size: str = "6") -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), size)
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), color)
    borders.append(bottom)
    p_pr.append(borders)


def add_left_border(paragraph, color: str = "1F4E79", size: str = "18") -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    borders = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), size)
    left.set(qn("w:space"), "8")
    left.set(qn("w:color"), color)
    borders.append(left)
    p_pr.append(borders)


def add_page_field(paragraph, instruction: str) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = instruction
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(instr)
    run._r.append(end)


# --------------------------------------------------------------------------- #
# estilos y portada
# --------------------------------------------------------------------------- #
def configure_styles(document: Document) -> None:
    normal = document.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10.5)
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    normal.paragraph_format.line_spacing = 1.15
    normal.paragraph_format.space_after = Pt(4)

    for name, size, color in (
        ("Heading 1", 17, BLUE),
        ("Heading 2", 12.5, BLUE_SOFT),
        ("Heading 3", 11, BLUE_SOFT),
    ):
        style = document.styles[name]
        style.font.name = "Calibri"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = color
        style.paragraph_format.space_before = Pt(14 if name == "Heading 1" else 10)
        style.paragraph_format.space_after = Pt(5)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT

    for section in document.sections:
        section.page_width = Cm(21)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.2)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.2)
        section.right_margin = Cm(2.0)


def add_cover(document: Document, title: str, subtitle: str, meta: dict[str, str]) -> None:
    for _ in range(3):
        document.add_paragraph()

    heading = document.add_paragraph()
    heading.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = heading.add_run(title)
    run.bold = True
    run.font.size = Pt(25)
    run.font.color.rgb = BLUE
    heading.paragraph_format.space_after = Pt(6)

    if subtitle:
        sub = document.add_paragraph()
        sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = sub.add_run(subtitle)
        run.italic = True
        run.font.size = Pt(14)
        run.font.color.rgb = MUTED
        sub.paragraph_format.space_after = Pt(18)

    rule = document.add_paragraph()
    rule.paragraph_format.space_after = Pt(24)
    add_bottom_border(rule, color="12395F", size="12")

    label = document.add_paragraph()
    label.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = label.add_run("TALLER FINAL · SIMULACIÓN DE COMPUTADORES")
    run.bold = True
    run.font.size = Pt(10)
    run.font.color.rgb = MUTED
    label.paragraph_format.space_after = Pt(26)

    for key in ("Asignatura", "Programa", "Docente", "Integrantes", "Fecha"):
        if key not in meta:
            continue
        line = document.add_paragraph()
        line.alignment = WD_ALIGN_PARAGRAPH.CENTER
        line.paragraph_format.space_after = Pt(3)
        key_run = line.add_run(f"{key}: ")
        key_run.bold = True
        key_run.font.size = Pt(11)
        value_run = line.add_run(meta[key])
        value_run.font.size = Pt(11)

    repository = document.add_paragraph()
    repository.alignment = WD_ALIGN_PARAGRAPH.CENTER
    repository.paragraph_format.space_before = Pt(26)
    key_run = repository.add_run("Repositorio: ")
    key_run.bold = True
    key_run.font.size = Pt(9.5)
    add_hyperlink(
        repository,
        "github.com/FranciscoJavierQuiroga/Proyecto_Simulacion",
        "https://github.com/FranciscoJavierQuiroga/Proyecto_Simulacion",
    )

    document.add_page_break()


def add_footer(document: Document) -> None:
    for section in document.sections:
        section.different_first_page_header_footer = True
        footer = section.footer
        paragraph = footer.paragraphs[0]
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = paragraph.add_run("Cúpula de Hierro Naval · ")
        run.font.size = Pt(8)
        run.font.color.rgb = MUTED
        prefix = paragraph.add_run("Página ")
        prefix.font.size = Pt(8)
        prefix.font.color.rgb = MUTED
        add_page_field(paragraph, "PAGE")
        middle = paragraph.add_run(" de ")
        middle.font.size = Pt(8)
        middle.font.color.rgb = MUTED
        add_page_field(paragraph, "NUMPAGES")


# --------------------------------------------------------------------------- #
# bloques del documento
# --------------------------------------------------------------------------- #
def add_code(document: Document, code: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(6)
    paragraph.paragraph_format.left_indent = Cm(0.3)
    paragraph.paragraph_format.line_spacing = 1.0
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = paragraph.add_run(code)
    run.font.name = "Consolas"
    run.font.size = Pt(8.5)
    shade(paragraph, "F2F4F6")


def add_caption(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    paragraph.paragraph_format.space_before = Pt(2)
    paragraph.paragraph_format.space_after = Pt(12)
    add_runs(paragraph, text)
    for run in paragraph.runs:
        run.font.size = Pt(9)
        run.font.color.rgb = GRAY
        if run.font.name != "Consolas":
            run.italic = True


def add_image(document: Document, relative: str) -> None:
    path = (DOCS / relative).resolve()
    if not path.is_file():
        raise FileNotFoundError(f"No se encontró la figura: {path}")
    document.add_picture(str(path), width=Cm(15.5))
    document.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    document.paragraphs[-1].paragraph_format.space_before = Pt(6)


def add_table(document: Document, rows: list[str]) -> None:
    grid = [[cell.strip() for cell in row.strip().strip("|").split("|")] for row in rows]
    if len(grid) < 2:
        return
    header = grid[0]
    body = grid[2:]
    columns = len(header)

    table = document.add_table(rows=1, cols=columns)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True

    for index, text in enumerate(header):
        cell = table.rows[0].cells[index]
        cell.text = ""
        paragraph = cell.paragraphs[0]
        paragraph.paragraph_format.space_after = Pt(0)
        paragraph.paragraph_format.line_spacing = 1.0
        paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        add_runs(paragraph, text)
        for run in paragraph.runs:
            run.bold = True
            run.font.size = Pt(8)
        shade(cell, "DBE7F2")

    header_properties = table.rows[0]._tr.get_or_add_trPr()
    repeat = OxmlElement("w:tblHeader")
    repeat.set(qn("w:val"), "true")
    header_properties.append(repeat)

    for row in body:
        cells = table.add_row().cells
        for index in range(columns):
            text = row[index] if index < len(row) else ""
            cell = cells[index]
            cell.text = ""
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(0)
            paragraph.paragraph_format.line_spacing = 1.0
            paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
            add_runs(paragraph, text)
            for run in paragraph.runs:
                run.font.size = Pt(8)

    document.add_paragraph().paragraph_format.space_after = Pt(0)


def add_quote(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.left_indent = Cm(0.5)
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.paragraph_format.space_after = Pt(6)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
    add_runs(paragraph, text)
    for run in paragraph.runs:
        run.italic = True
    add_left_border(paragraph)
    shade(paragraph, "EEF4FB")


def add_rule(document: Document) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(2)
    paragraph.paragraph_format.space_after = Pt(2)
    add_bottom_border(paragraph)


def add_bullet(document: Document, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.left_indent = Cm(0.7)
    paragraph.paragraph_format.first_line_indent = Cm(-0.7)
    paragraph.paragraph_format.space_after = Pt(2)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(0.7))
    paragraph.add_run("•\t")
    add_runs(paragraph, text)


def add_ordered(document: Document, number: int, text: str) -> None:
    paragraph = document.add_paragraph()
    paragraph.paragraph_format.left_indent = Cm(0.8)
    paragraph.paragraph_format.first_line_indent = Cm(-0.8)
    paragraph.paragraph_format.space_after = Pt(2)
    paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(0.8))
    paragraph.add_run(f"{number}.\t")
    add_runs(paragraph, text)


def add_body(document: Document, lines: list[str], start: int) -> None:
    index = start
    total = len(lines)

    while index < total:
        raw = lines[index]
        stripped = raw.strip()

        if not stripped:
            index += 1
            continue

        if stripped.startswith("```"):
            index += 1
            code: list[str] = []
            while index < total and not lines[index].strip().startswith("```"):
                code.append(lines[index])
                index += 1
            add_code(document, "\n".join(code))
            index += 1
            continue

        if stripped == "---":
            add_rule(document)
            index += 1
            continue

        heading = HEADING.match(stripped)
        if heading:
            level = len(heading.group(1))
            style = "Heading 1" if level <= 2 else "Heading 2"
            paragraph = document.add_paragraph(style=style)
            add_runs(paragraph, heading.group(2))
            index += 1
            continue

        if stripped.startswith("|"):
            rows: list[str] = []
            while index < total and lines[index].strip().startswith("|"):
                rows.append(lines[index].strip())
                index += 1
            add_table(document, rows)
            continue

        image = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)", stripped)
        if image:
            add_image(document, image.group(2))
            index += 1
            if index < total and lines[index].strip().startswith("*"):
                caption: list[str] = []
                while index < total:
                    piece = lines[index].strip()
                    caption.append(piece.strip("*"))
                    index += 1
                    if piece.endswith("*"):
                        break
                add_caption(document, caption[0] if len(caption) == 1 else " ".join(caption))
            continue

        if stripped.startswith(">"):
            quote: list[str] = []
            while index < total and lines[index].strip().startswith(">"):
                quote.append(lines[index].strip()[1:].strip())
                index += 1
            add_quote(document, " ".join(quote))
            continue

        # Pie de tabla: una línea envuelta en asteriscos (puede ocupar varias).
        if (
            len(stripped) > 2
            and stripped.startswith("*")
            and not stripped.startswith("**")
        ):
            parts = [stripped]
            index += 1
            while index < total and not parts[-1].rstrip().endswith("*"):
                parts.append(lines[index].strip())
                index += 1
            caption = " ".join(parts).strip()
            if caption.startswith("*"):
                caption = caption[1:]
            if caption.endswith("*"):
                caption = caption[:-1]
            add_caption(document, caption)
            continue

        ordered = ORDERED.match(stripped)
        if ordered:
            number = int(ordered.group(1))
            text = ordered.group(2)
            index += 1
            while (
                index < total
                and lines[index].startswith("  ")
                and lines[index].strip()
                and not ORDERED.match(lines[index].strip())
            ):
                text += " " + lines[index].strip()
                index += 1
            add_ordered(document, number, text)
            continue

        if stripped.startswith("- "):
            text = stripped[2:]
            index += 1
            while (
                index < total
                and lines[index].startswith("  ")
                and lines[index].strip()
                and not lines[index].strip().startswith("- ")
            ):
                text += " " + lines[index].strip()
                index += 1
            add_bullet(document, text)
            continue

        text = stripped
        index += 1
        while index < total:
            following = lines[index]
            candidate = following.strip()
            if not candidate:
                break
            if (
                candidate.startswith(("#", "|", ">", "```", "- ", "![", "---"))
                or ORDERED.match(candidate)
            ):
                break
            text += " " + candidate
            index += 1
        paragraph = document.add_paragraph()
        add_runs(paragraph, text)


# --------------------------------------------------------------------------- #
def build() -> None:
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    if not lines:
        raise SystemExit("El documento Markdown está vacío.")

    raw_title = lines[0].lstrip("# ").strip()
    title, _, subtitle = raw_title.partition(":")

    meta: dict[str, str] = {}
    for line in lines[:12]:
        match = re.match(r"^-\s+\*\*(.+?):\*\*\s*(.+)$", line.strip())
        if match:
            meta[match.group(1)] = match.group(2)

    body_start = next(
        (position for position, line in enumerate(lines) if line.startswith("## ")),
        len(lines),
    )

    document = Document()
    configure_styles(document)
    add_cover(document, title.strip(), subtitle.strip(), meta)
    add_footer(document)
    add_body(document, lines, body_start)

    document.core_properties.title = raw_title
    document.core_properties.author = meta.get("Integrantes", "Cúpula de Hierro Naval")
    document.core_properties.subject = "Taller Final de Simulación de Computadores"
    document.core_properties.language = "es-CO"

    document.save(OUTPUT)
    print(f"DOCX generado: {OUTPUT}")


if __name__ == "__main__":
    build()
