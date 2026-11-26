"""
Extract logos, photos, portraits and illustrations from the Host Arabia catalogue PDF
into ../assets and write ../assets/manifest.js for the website.

Usage (from the project folder):
    py -m pip install pymupdf pillow
    py tools/extract_assets.py "02_Catalogo Host_DEFINITIVO.pdf"
"""
import io
import json
import sys
from pathlib import Path

try:
    import pymupdf as fitz
except ImportError:
    import fitz  # older PyMuPDF

try:
    from PIL import Image, ImageChops
except ImportError:  # trimming is optional
    Image = None

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets"

# PDF page (1-based) -> company id, as in the catalogue index
COMPANIES = {
    8: "brivio", 9: "art-serf", 10: "pastry-culture", 11: "bendoni-inox", 12: "caffe-bonomi",
    13: "caffe-gioia", 14: "caffe-morandini", 15: "caffitaly", 16: "dvg", 17: "essequattro",
    18: "tre-spade", 19: "ggf", 20: "gusto-etna", 21: "intenso-caffe", 22: "molino-rachello",
    23: "moschella", 24: "onfire", 25: "studio-54", 26: "trismoka",
}
ART = {1: "cover", 2: "equipment", 6: "furniture", 7: "companies", 27: "catering", 31: "kitchens", 32: "back"}
PORTRAITS = {4: "ambassador", 5: "director"}

# logo area, as fractions of the page (x0, y0, x1, y1); Caffitaly has photos right under its logo
LOGO_BOX = (0.095, 0.205, 0.49, 0.335)
LOGO_BOX_OVERRIDE = {15: (0.095, 0.205, 0.49, 0.285)}


def rel_rect(page, box):
    r = page.rect
    return fitz.Rect(r.x0 + box[0] * r.width, r.y0 + box[1] * r.height,
                     r.x0 + box[2] * r.width, r.y0 + box[3] * r.height)


def render(page, clip, zoom, alpha=False):
    return page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), clip=clip, alpha=alpha)


def trim_white(png_bytes, pad=12):
    if Image is None:
        return png_bytes
    im = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    bg = Image.new("RGB", im.size, (255, 255, 255))
    diff = ImageChops.difference(im, bg).convert("L").point(lambda v: 255 if v > 18 else 0)
    box = diff.getbbox()
    if not box:
        return png_bytes
    x0, y0, x1, y1 = box
    im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def save_jpg(pix, path, quality=86):
    path.parent.mkdir(parents=True, exist_ok=True)
    if Image is not None:
        im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        im.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    else:
        pix.save(str(path), jpg_quality=quality)


def image_boxes(page):
    """Bounding boxes of raster images placed on the page (deduplicated)."""
    boxes = []
    for info in page.get_image_info():
        b = fitz.Rect(info["bbox"]) & page.rect
        if b.is_empty or b.width < 20 or b.height < 20:
            continue
        if not any(abs(b.x0 - o.x0) < 2 and abs(b.y0 - o.y0) < 2 and abs(b.x1 - o.x1) < 2 for o in boxes):
            boxes.append(b)
    return boxes


def main(pdf_path):
    doc = fitz.open(pdf_path)
    manifest = {"companies": {}, "portraits": {}, "art": {}, "brand": {}}

    # brand peach, sampled from the cover margin
    p1 = doc[0]
    px = render(p1, rel_rect(p1, (0.45, 0.04, 0.46, 0.05)), 1)
    r, g, b = px.pixel(0, 0)[:3]
    manifest["peach"] = "#%02X%02X%02X" % (r, g, b)

    # full-page illustrations
    for pno, key in ART.items():
        if pno > len(doc):
            continue
        page = doc[pno - 1]
        path = OUT / "art" / f"{key}.jpg"
        pix = render(page, page.rect, 2)
        if Image is not None:
            # crop away the print bleed / crop marks: keep the bounding box of the peach field
            im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            peach = tuple(int(manifest["peach"][i:i + 2], 16) for i in (1, 3, 5))
            px_, (w, h) = im.load(), im.size
            is_peach = lambda p: all(abs(a - b) < 16 for a, b in zip(p, peach))
            # sample a few rows/columns well inside the page; the peach field's extent is the trim box
            xs = [x for y in (h // 10, h // 2, h * 9 // 10) for x in range(w) if is_peach(px_[x, y])]
            ys = [y for x in (w // 10, w // 2, w * 9 // 10) for y in range(h) if is_peach(px_[x, y])]
            if xs and ys:
                m = 14  # a little extra so no crop-mark specks survive at the corners
                im = im.crop((min(xs) + m, min(ys) + m, max(xs) - m, max(ys) - m))
            path.parent.mkdir(parents=True, exist_ok=True)
            im.save(path, "JPEG", quality=84, optimize=True, progressive=True)
        else:
            save_jpg(pix, path, 84)
        manifest["art"][key] = f"assets/art/{key}.jpg"

    # the cover emblem (six discs + the six sector words), cut from the cover itself
    emb = render(p1, rel_rect(p1, (0.200, 0.365, 0.800, 0.925)), 4)
    emb.save(str(OUT / "art" / "emblem.png"))
    manifest["art"]["emblem"] = "assets/art/emblem.png"

    # partner logos strip (cover header) and ITA centenary logo (index page)
    strip = render(p1, rel_rect(p1, (0.105, 0.095, 0.64, 0.155)), 4)
    (OUT / "brand").mkdir(parents=True, exist_ok=True)
    strip.save(str(OUT / "brand" / "partners.png"))
    manifest["brand"]["partners"] = "assets/brand/partners.png"
    if len(doc) >= 3:
        p3 = doc[2]
        png = trim_white(render(p3, rel_rect(p3, (0.095, 0.095, 0.37, 0.195)), 4).tobytes("png"))
        (OUT / "brand" / "ita100.png").write_bytes(png)
        manifest["brand"]["ita100"] = "assets/brand/ita100.png"

    # logos printed beside the welcome letters and on the back cover
    extra_logos = {
        "ministry": (4, (0.300, 0.165, 0.495, 0.232)),   # Ministero degli Affari Esteri (p4)
        "ita": (5, (0.285, 0.165, 0.400, 0.232)),        # ITA (p5)
        "ita_back": (32, (0.095, 0.680, 0.205, 0.748)),  # ITA on the peach back cover (p32)
    }
    for key, (pno, box) in extra_logos.items():
        if pno > len(doc):
            continue
        pg = doc[pno - 1]
        png = trim_white(render(pg, rel_rect(pg, box), 5).tobytes("png"))
        (OUT / "brand" / f"{key}.png").write_bytes(png)
        manifest["brand"][key] = f"assets/brand/{key}.png"

    # portraits
    for pno, key in PORTRAITS.items():
        page = doc[pno - 1]
        H, W = page.rect.height, page.rect.width
        cands = [b for b in image_boxes(page) if b.x0 < 0.35 * W and b.y1 < 0.5 * H and b.height > 0.1 * H]
        if not cands:
            continue
        box = max(cands, key=lambda b: b.width * b.height)
        save_jpg(render(page, box, 4), OUT / "portraits" / f"{key}.jpg", 88)
        manifest["portraits"][key] = f"assets/portraits/{key}.jpg"

    # companies: logo + photos
    for pno, cid in COMPANIES.items():
        page = doc[pno - 1]
        H, W = page.rect.height, page.rect.width
        entry = {"photos": []}

        logo_box = rel_rect(page, LOGO_BOX_OVERRIDE.get(pno, LOGO_BOX))
        png = trim_white(render(page, logo_box, 5).tobytes("png"))
        (OUT / "logos").mkdir(parents=True, exist_ok=True)
        (OUT / "logos" / f"{cid}.png").write_bytes(png)
        entry["logo"] = f"assets/logos/{cid}.png"

        min_y = logo_box.y1 - 2
        photos = [b for b in image_boxes(page)
                  if b.y0 >= min_y and b.height > 0.12 * H and b.width > 0.12 * W]
        photos.sort(key=lambda b: (round(b.y0 / 20), b.x0))
        for i, box in enumerate(photos, 1):
            path = OUT / "photos" / f"{cid}-{i}.jpg"
            save_jpg(render(page, box, 3.2), path, 86)
            entry["photos"].append(f"assets/photos/{cid}-{i}.jpg")

        manifest["companies"][cid] = entry
        print(f"p{pno:>2} {cid:<16} logo ✓  photos: {len(entry['photos'])}")

    js = "/* generated by tools/extract_assets.py */\nwindow.ASSETS = " + json.dumps(manifest, indent=2, ensure_ascii=False) + ";\n"
    (OUT / "manifest.js").write_text(js, encoding="utf-8")
    print(f"\nDone → {OUT / 'manifest.js'}  (peach {manifest['peach']})")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1])
