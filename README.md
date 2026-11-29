# Host Arabia 2026 · Italian Companies

Website for the Italian Trade Agency (ICE Riyad) catalogue *Host Arabia 2026*, 7–9.12.2026.
Every text, logo, photo and colour on the site is taken from the printed catalogue.

## Pages (same order as the catalogue)

Cover → hotel equipment → index → Ambassador of Italy welcome → Director of ICE agency welcome →
hotel furniture → Italian companies → the 19 companies (pages 8–26) → catering → professional kitchens → back cover

The blank notes pages (28–30) are not included.

## Use

- Open `index.html` in a browser. No server is needed.
- Pages advance automatically. The green button (or the Space key) pauses and plays.
  `index.html?autoplay=0` opens the site paused.
- Move between pages with ← → (the buttons or the keyboard) or by swiping on mobile.
- In the index, click a company to open its page.
- `book.html` shows the catalogue page by page, exactly as the PDF. Zoom with the magnifier buttons, + / − keys, or a double-click on the page.

## Brand values (taken from the PDF)

| | |
|---|---|
| Red | `#E61620` |
| Green | `#02A63B` |
| Peach | `#FDD6C3` |
| Text | `#231F20` |
| Font | DM Sans Regular (optical size 9) |

## Structure

```
index.html        main site
book.html         page-by-page catalogue viewer (as the PDF, with zoom)
css/              styles.css (site) · book.css (viewer)
js/               data.js (all catalogue text) · app.js (site) · book.js (viewer)
assets/           logos, photos, portraits, illustrations, page images
tools/            scripts that extract the assets from the catalogue PDF
```

## Rebuilding the images from the PDF

```
py -m pip install pymupdf pillow
py tools/extract_assets.py "02_Catalogo Host_DEFINITIVO.pdf"
py tools/build_pages.py "02_Catalogo Host_DEFINITIVO.pdf"
```

The PDF itself is not stored in this repository.
