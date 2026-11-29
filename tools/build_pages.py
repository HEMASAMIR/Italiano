"""
Render every catalogue page (trimmed, no crop marks) to assets/pages/ and write assets/book.js
with clickable areas: index entries -> page, e-mails -> mailto, websites -> https, phones -> tel.

    py tools/build_pages.py "02_Catalogo Host_DEFINITIVO.pdf"
"""
import json
import re
import sys
from pathlib import Path

try:
    import pymupdf as fitz
except ImportError:
    import fitz

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "pages"
WIDTH = 3000  # rendered page width in px (sharp when zoomed)


def rel(r, trim):
    return {k: round(v, 5) for k, v in dict(
        x=(r.x0 - trim.x0) / trim.width, y=(r.y0 - trim.y0) / trim.height,
        w=r.width / trim.width, h=r.height / trim.height).items()}


def fill_white_edges(im, max_frac=0.03):
    """Where the trim box leaves a thin white sliver beside a full-bleed colour page,
    extend the neighbouring column/row of the page over it. White pages are left untouched."""
    w, h = im.size
    px = im.load()
    lim = int(w * max_frac)

    def col_white(x):
        return sum(sum(px[x, y]) for y in range(0, h, 7)) / (len(range(0, h, 7)) * 3) > 247

    def row_white(y):
        return sum(sum(px[x, y]) for x in range(0, w, 7)) / (len(range(0, w, 7)) * 3) > 247

    for xs, step in ((range(0, lim), 1), (range(w - 1, w - 1 - lim, -1), -1)):
        white = [x for x in xs if col_white(x)]
        if white and len(white) < lim and white[0] == xs[0]:
            edge = max(white) + 1 if step == 1 else min(white) - 1
            if not col_white(edge):
                for x in white:
                    for y in range(h):
                        px[x, y] = px[edge, y]
    for ys, step in ((range(0, lim), 1), (range(h - 1, h - 1 - lim, -1), -1)):
        white = [y for y in ys if row_white(y)]
        if white and len(white) < lim and white[0] == ys[0]:
            edge = max(white) + 1 if step == 1 else min(white) - 1
            if not row_white(edge):
                for y in white:
                    for x in range(w):
                        px[x, y] = px[x, edge]


def main(pdf):
    doc = fitz.open(pdf)
    OUT.mkdir(parents=True, exist_ok=True)
    pages, titles = [], {}

    # page titles for the index / tooltips (company name is the big title on each company page)
    toc_page = doc[2]
    toc_lines = [l.strip() for l in toc_page.get_text().split("\n") if l.strip()]

    for i, page in enumerate(doc):
        trim = page.trimbox
        zoom = WIDTH / trim.width
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=trim)
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        fill_white_edges(im)
        name = f"p{i + 1:02d}.jpg"
        im.save(OUT / name, "JPEG", quality=92, subsampling=0, optimize=True, progressive=True)

        links = []
        text = page.get_text()
        # e-mails
        for em in sorted(set(re.findall(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", text))):
            for r in page.search_for(em):
                links.append({**rel(r, trim), "href": "mailto:" + em, "title": em})
        # websites
        for w in sorted(set(re.findall(r"www\.[\w.-]+(?:/[\w/-]*)?", text))):
            for r in page.search_for(w):
                links.append({**rel(r, trim), "href": "https://" + w, "title": w, "ext": True})
        # phone numbers (+39 … / +966 …)
        for ph in sorted(set(re.findall(r"\+\d[\d ]{7,}\d", text))):
            num = re.sub(r"\D", "", ph)
            for r in page.search_for(ph):
                links.append({**rel(r, trim), "href": "tel:+" + num, "title": ph})
        entry = {"src": f"assets/pages/{name}", "links": links}
        if not text.strip():
            entry["blank"] = True  # notes pages: shorter time in auto-play
        pages.append(entry)

    # index page (p3): each row -> its page
    p3, trim = doc[2], doc[2].trimbox
    W = p3.rect.width
    entries = []
    for line in toc_lines:
        pass
    words_all = p3.get_text("words")  # x0,y0,x1,y1,word,block,line,wno
    ws = [(x0, y0, x1, y1, w) for x0, y0, x1, y1, w, *_ in words_all]
    rows = []
    for num in ws:
        if not num[4].isdigit():
            continue
        side = num[0] > W * 0.5
        # words on the same baseline (±3pt) and the same column as the page number
        row = [w for w in ws if abs(w[3] - num[3]) < 3 and (w[0] > W * 0.5) == side and w[0] >= num[0]]
        rows.append(row)
    for words in rows:
        words.sort()
        first = words[0][4]
        if not first.isdigit():
            continue
        target = int(first)
        label = " ".join(w[4] for w in words[1:])
        if not label or not (1 <= target <= len(doc)):
            continue
        x0 = words[0][0] - 2
        y0 = min(w[1] for w in words) - 4
        y1 = max(w[3] for w in words) + 4
        x1 = x0 + 0.255 * W  # full width of the underlined row
        r = fitz.Rect(x0, y0, x1, y1)
        pages[2]["links"].append({**rel(r, trim), "page": target, "title": label})
        entries.append({"page": target, "title": label})
        titles[target] = label

    for n, p in enumerate(pages, 1):
        if n in titles:
            p["title"] = titles[n]

    book = {"count": len(pages), "ratio": round(doc[0].trimbox.height / doc[0].trimbox.width, 5),
            "toc": sorted(entries, key=lambda e: e["page"]), "pages": pages}
    (ROOT / "assets" / "book.js").write_text(
        "/* generated by tools/build_pages.py */\nwindow.BOOK = " + json.dumps(book, ensure_ascii=False, indent=1) + ";\n",
        encoding="utf-8")
    print(f"{len(pages)} pages -> {OUT}")
    print("index links:", ", ".join(f"{e['page']}:{e['title']}" for e in book["toc"]))
    print("links per page:", {n: len(p["links"]) for n, p in enumerate(pages, 1) if p["links"]})


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1])
