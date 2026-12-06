/* Host Arabia 2026 · Italian Companies — single-page catalogue
   Hash routes:  #/  #/welcome/:id  #/index  #/companies  #/company/:id  #/contacts
   Autoplay:     ?autoplay=1 (or ?kiosk=1) starts the automatic tour on load        */
(function () {
  "use strict";

  const C = window.CATALOG;
  const A = window.ASSETS || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const br = (s) => esc(s).split("\n").join("<br>");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // brand colours are fixed in css/styles.css (exact values from the PDF)

  /* ---------------------------------------------------------------
     Icons
  --------------------------------------------------------------- */
  const I = {
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    mail: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.2 1.8.8c-.2 1-1 1.7-2 1.7A6 6 0 0 1 8 9.2c0-1 .7-1.8 1.7-2l.8 1.8z"/></svg>',
    card: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 16c.7-1.6 2-2.4 3.5-2.4s2.8.8 3.5 2.4M15 10h3M15 13h3"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'
  };

  /* ---------------------------------------------------------------
     Rosette — the catalogue's six-disc concentric emblem
  --------------------------------------------------------------- */
  let rosId = 0;
  function rosette({ words = false, cls = "", stroke = 6, label = "" } = {}) {
    const id = "ros" + ++rosId;
    const R = 100, rings = [1, 0.76, 0.52, 0.28];
    const peach = "var(--peach)", green = "var(--green)";
    const centers = Array.from({ length: 6 }, (_, i) => {
      const a = (-90 + i * 60) * Math.PI / 180;
      return [+(R * Math.cos(a)).toFixed(2), +(R * Math.sin(a)).toFixed(2)];
    });
    const disc = (i, extra = "") => {
      const [x, y] = centers[i];
      return `<g class="ros-disc" style="--i:${i}" ${extra}>` +
        rings.map((k, j) => `<circle cx="${x}" cy="${y}" r="${(R * k - (j ? 0 : 0)).toFixed(2)}" fill="${j === 0 ? peach : "none"}" stroke="${green}" stroke-width="${stroke}"/>`).join("") +
        `</g>`;
    };
    const [x5, y5] = centers[5];
    // Re-draw discs 0 and 1 above disc 5 (inside it) so the six overlap like a pinwheel
    const mask = `<mask id="${id}m" maskUnits="userSpaceOnUse" x="-260" y="-260" width="520" height="520">
        <circle cx="${x5}" cy="${y5}" r="${R + stroke}" fill="#fff"/><circle r="${stroke * 1.7}" fill="#000"/></mask>`;
    let body = centers.map((_, i) => disc(i)).join("");
    body += `<g mask="url(#${id}m)">${disc(0, 'data-copy=""')}${disc(1, 'data-copy=""')}</g>`;
    body += `<circle r="${stroke * 1.9}" fill="${green}"/>`;

    let wordsSvg = "", vb = "-206 -206 412 412";
    if (words) {
      vb = "-262 -262 524 524";
      const r = 222;
      const t = C.event.themes;
      const offsets = [6, 20.5, 35.5, 52, 66.5, 83.5];
      wordsSvg = `<g class="ros-words"><path id="${id}p" fill="none" d="M0,-${r} a${r},${r} 0 1,1 0,${2 * r} a${r},${r} 0 1,1 0,-${2 * r}"/>` +
        t.map((w, i) => `<text font-size="19" letter-spacing=".5"><textPath href="#${id}p" startOffset="${offsets[i]}%">${esc(w)}</textPath></text>`).join("") +
        `</g>`;
    }
    return `<svg class="rosette ${cls}" viewBox="${vb}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>
      <defs>${mask}</defs><g class="ros-body">${body}</g>${wordsSvg}</svg>`;
  }

  /* ---------------------------------------------------------------
     Assets (produced by tools/extract_assets.py → assets/manifest.js)
  --------------------------------------------------------------- */
  const asset = {
    logo: (id) => A.companies?.[id]?.logo || null,
    photos: (id) => A.companies?.[id]?.photos || [],
    portrait: (id) => A.portraits?.[id] || null,
    art: (k) => A.art?.[k] || null,
    brand: (k) => A.brand?.[k] || null
  };

  /* ---------------------------------------------------------------
     Page sequence
  --------------------------------------------------------------- */
  const pages = [
    // same order as the printed catalogue (the blank notes pages 28–30 are left out)
    { route: "/", kind: "cover", dur: 10000 },
    { route: "/hotel-equipment", kind: "divider", art: "equipment", label: "hotel equipment", dur: 10000 },
    { route: "/index", kind: "index", dur: 15000 },
    ...C.welcomes.map((w) => ({ route: "/welcome/" + w.id, kind: "welcome", data: w, dur: 15000 })),
    { route: "/hotel-furniture", kind: "divider", art: "furniture", label: "hotel furniture", dur: 10000 },
    { route: "/companies", kind: "divider", art: "companies", label: "Italian companies", count: true, dur: 10000 },
    ...C.companies.map((c, i) => ({ route: "/company/" + c.id, kind: "company", data: c, no: i + 1, dur: c.description.join(" ").length > 900 ? 15000 : 10000 })),
    { route: "/catering", kind: "divider", art: "catering", label: "catering", dur: 10000 },
    { route: "/notes/28", kind: "notes", page: 28, dur: 5000 },
    { route: "/notes/29", kind: "notes", page: 29, dur: 5000 },
    { route: "/notes/30", kind: "notes", page: 30, dur: 5000 },
    { route: "/professional-kitchens", kind: "divider", art: "kitchens", label: "professional kitchens", dur: 10000 },
    { route: "/contacts", kind: "divider", art: "back", label: "Italian Trade Agency", dur: 10000 }
  ];
  const routeIndex = (r) => pages.findIndex((p) => p.route === r);
  const sectorCount = (s) => C.companies.filter((c) => c.sector === s).length;

  /* ---------------------------------------------------------------
     Helpers
  --------------------------------------------------------------- */
  const telHref = (t) => "tel:" + t.replace(/[^\d+]/g, "");
  const waHref = (t) => "https://wa.me/" + t.replace(/\D/g, "");
  const webHref = (w) => "https://" + w.replace(/^https?:\/\//, "");
  const reveal = (d) => `class="rv" style="--d:${d}"`;
  const lnk = (href, icon, text, ext) =>
    `<a class="lnk" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${I[icon]}<span>${esc(text)}</span></a>`;

  function partnersMarkup() {
    const img = asset.brand("partners");
    if (img) return `<img src="${esc(img)}" alt="Ministero degli Affari Esteri e della Cooperazione Internazionale · ITA Italian Trade Agency · OpportunItaly">`;
    return `
      <div class="partner"><div><span class="partner__tri"></span>Ministero degli Affari Esteri<br>e della Cooperazione Internazionale</div></div>
      <div class="partner partner--ita"><div><i>I</i><b>TA</b><small>ITALIAN TRADE AGENCY</small></div></div>
      <span class="partner__sep"></span>
      <div class="partner partner--opp"><span>Opportun<em>Italy</em></span></div>`;
  }

  /* ---------------------------------------------------------------
     Views
  --------------------------------------------------------------- */
  function viewCover() {
    return `<section class="page cover" aria-labelledby="cover-title">
      <div class="cover__partners rv" style="--d:0">${partnersMarkup()}</div>
      <div class="cover__copy">
        <span class="cover__rule rv-line" style="--d:2"></span>
        <div>
          <h1 id="cover-title" class="cover__title"><span ${reveal(2)}>${esc(C.event.title)}</span><span class="rv" style="display:block;--d:3">${esc(C.event.year)}</span></h1>
          <p class="cover__date rv" style="--d:4">${esc(C.event.dates)}</p>
        </div>
      </div>
      <div class="cover__art rv" style="--d:3">${asset.art("emblem")
        ? `<img class="cover__emblem" src="${esc(asset.art("emblem"))}" alt="hospitality · hotel equipment · professional kitchens · catering · event management · hotel furniture">`
        : rosette({ words: true, cls: "bloom", label: "Host Arabia 2026" })}</div>
    </section>`;
  }

  function viewWelcome(w) {
    const portrait = asset.portrait(w.id);
    const ordinal = C.welcomes.indexOf(w) + 1;
    return `<section class="page letter" aria-labelledby="w-${w.id}">
      <div class="letter__grid">
        <aside class="letter__side">
          <div class="letter__rule rv-line"></div>
          <div class="portrait rv" style="--d:1">${portrait ? `<img src="${esc(portrait)}" alt="${esc(w.name)}">` : `<div class="portrait__ph">${rosette()}</div>`}</div>
          <div class="signature rv" style="--d:2"><b>${esc(w.name)}</b><span>${br(w.role)}</span>
            ${(() => {
              const lg = asset.brand(w.id === "ambassador" ? "ministry" : "ita");
              return lg
                ? `<div class="org org--logo"><img src="${esc(lg)}" alt="${esc(w.org)}"></div>`
                : `<div class="org"><span class="partner__tri" style="width:40px"></span>${esc(w.org)}</div>`;
            })()}
          </div>
          ${w.id === "director" ? `
          <div class="ita-box rv" style="--d:3">
            <h3>ITALIAN TRADE AGENCY</h3>
            <p>${esc(C.ita.office)}<br>
              <a href="${esc(telHref(C.ita.telHref))}">Tel. ${esc(C.ita.tel)}</a><br>
              c/o Ambasciata d’Italia a<br>MJPH+3G8, Al Safarat<br>P.O.BOX 94324 11693, RIYADH<br>
              <a href="${esc(webHref(C.ita.web))}" target="_blank" rel="noopener">${esc(C.ita.web)}</a></p>
          </div>` : ""}
        </aside>
        <article class="letter__body">
          <div class="letter__rule rv-line"></div>
          <div class="kicker rv" style="--d:1"><span>${w.page}</span> ${esc(w.kicker)}</div>
          ${w.heading ? `<h2 id="w-${w.id}" class="rv" style="--d:2">${esc(w.heading)}</h2>` : `<h2 id="w-${w.id}" class="sr-only">${esc(w.kicker)}</h2>`}
          ${w.body.map((p, i) => `<p ${reveal(3 + Math.min(i, 6))}>${esc(p)}</p>`).join("")}
          <div class="signature rv" style="--d:9"><b>${esc(w.name)}</b><span>${br(w.role)}</span></div>
        </article>
      </div>
    </section>`;
  }

  function viewIndex() {
    const sectors = Object.entries(C.sectors);
    const ita100 = asset.brand("ita100");
    return `<section class="page index" aria-labelledby="idx-title">
      <div class="index__grid">
        <div class="index__head">
          <h1 id="idx-title" class="sr-only">index</h1>
          ${ita100 ? `<div class="ita100 rv" style="--d:1"><img src="${esc(ita100)}" alt="ITA — 1926–2026 — A century of promoting Made in Italy worldwide"></div>` : ""}
          <ul class="toc rv" style="--d:2">
            ${C.welcomes.map((w) => `<li><a href="#/welcome/${w.id}"><span>${w.page}</span><span>${esc(w.kicker)}</span></a></li>`).join("")}
          </ul>
        </div>
        <div>
          <h2 class="list__label rv" style="--d:1">ITALIAN COMPANIES</h2>
          <ol class="list">
            ${C.companies.map((c, i) => `<li data-sector="${c.sector}" data-q="${esc((c.name + " " + c.legal.split("\n").join(" ") + " " + c.address.join(" ") + " " + c.description.join(" ") + " " + (c.tagline || "")).toLowerCase())}" ${reveal(2 + Math.min(i, 14) * 0.5)}>
              <a class="row" href="#/company/${c.id}" data-peek="${c.id}">
                <span class="row__no">${c.page}</span>
                <span class="row__name">${esc(c.name)}</span>
                <span></span>
                <span class="row__go">${I.arrow}</span>
              </a></li>`).join("")}
          </ol>
        </div>
        <div class="index__word" aria-hidden="true"><span>index</span></div>
      </div>
      <div class="peek" aria-hidden="true"><div class="peek__img"></div><div class="peek__logo"></div></div>
    </section>`;
  }

  function viewDivider(p) {
    const art = asset.art(p.art);
    return `<section class="page divider" aria-label="${esc(p.label)}">
      <div class="divider__art rv">${art ? `<img src="${esc(art)}" alt="${esc(p.label)}">` : rosette({ cls: "bloom spin-slow" })}</div>
      ${art ? "" : `<div class="divider__word rv" style="--d:3"><span>${esc(p.label)}</span></div>`}
    </section>`;
  }

  function viewNotes(p) {
    const topLines = Array.from({ length: 7 }, () => "<i></i>").join("");
    return `<section class="page notes" aria-label="Notes page ${p.page}">
      <div class="notes__sheet">
        <div class="notes__head">
          <div class="notes__top">${topLines}</div>
          <div class="notes__mark">${rosette({ stroke: 5 })}</div>
        </div>
        <div class="notes__lines"></div>
        <div class="pagefoot"><a href="#/index" style="text-decoration:none">index</a><span class="pg">${p.page}</span></div>
      </div>
    </section>`;
  }

  function viewCompany(c, no) {
    const logo = asset.logo(c.id);
    const photos = asset.photos(c.id);
    const i = C.companies.indexOf(c);
    const prev = C.companies[(i - 1 + C.companies.length) % C.companies.length];
    const next = C.companies[(i + 1) % C.companies.length];
    const long = c.description.join(" ").length > 900;
    const k = c.contact;
    const gallery = photos.length
      ? `<button class="gallery__main" type="button" aria-label="Enlarge photo"><img src="${esc(photos[0])}" alt="${esc(c.name)}"></button>
         ${photos.length > 1 ? `<div class="gallery__thumbs">${photos.map((p, j) => `<button type="button" data-src="${esc(p)}" aria-label="Photo ${j + 1}" aria-current="${j === 0}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}`
      : `<div class="gallery__main" style="cursor:default"><div class="ph">${rosette()}</div></div>`;

    return `<section class="page company" aria-labelledby="co-${c.id}">
      <div class="company__inner">
        <div class="company__top">
          <div></div>
          <div>
            <h1 id="co-${c.id}" class="company__name rv" style="--d:1">${esc(c.name)}</h1>
          </div>
        </div>
        <div class="rules"><i class="rv-line" style="--d:2"></i><i class="rv-line" style="--d:3"></i></div>
        <div class="gallery gallery--center rv" style="--d:3">${gallery}</div>
        <div class="company__body">
          <div class="logo-card rv" style="--d:3">${logo ? `<img src="${esc(logo)}" alt="${esc(c.name)} logo">` : `<span class="wordmark"><b>${esc(c.name)}</b>${c.since ? `<small>since ${esc(c.since)}</small>` : "<small>Made in Italy</small>"}</span>`}</div>
          <div class="desc ${long ? "is-long" : ""}">
            ${c.description.map((p, j) => `<p ${reveal(4 + j)}>${esc(p)}</p>`).join("")}
          </div>
        </div>

        <div class="contact rv" style="--d:6">
          <div>
            <h3>${br(c.legal)}</h3>
            <p>${c.address.map(esc).join("<br>")}</p>
            <div class="contact__links">
              ${lnk(telHref(c.tel), "phone", "Tel. " + c.tel)}
              ${lnk("mailto:" + c.email, "mail", c.email)}
              ${lnk(webHref(c.web), "web", c.web, true)}
            </div>
          </div>
          <div class="contact-card">
            <h4>contact person</h4>
            <p style="font-size:20px;font-weight:400;margin-bottom:6px">${esc(k.name)}</p>
            <div class="contact__links">
              ${lnk("mailto:" + k.email, "mail", k.email)}
              ${lnk(telHref(k.phone), "phone", k.phone)}
            </div>
          </div>
        </div>

        <nav class="pn" aria-label="Company navigation">
          <a href="#/company/${prev.id}" aria-label="${esc(prev.name)}"><small>←</small><span>${esc(prev.name)}</span></a>
          <a href="#/company/${next.id}" aria-label="${esc(next.name)}"><small>→</small><span>${esc(next.name)}</span></a>
        </nav>
        <div class="pagefoot"><a href="#/index" style="text-decoration:none">index</a><span class="pg">${c.page}</span></div>
      </div>
    </section>`;
  }

  function leavesSvg() {
    const n = 6, s = 80, cells = [];
    let k = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const x = c * s + s / 2, y = r * s + s / 2, rot = (r + c) % 2 ? 45 : -45;
      cells.push(`<g transform="translate(${x} ${y}) rotate(${rot})"><g class="leaf" style="--i:${k++}">
        <path d="M-40 0 Q0 -26 40 0 Q0 26 -40 0Z"/><path d="M-40 0 L40 0" stroke="var(--peach)" stroke-width="5"/></g></g>`);
    }
    const t = C.event.themes;
    const words = [
      [t[0], 205, -8, -70], [t[1], 395, 70, 30], [t[2], 400, 400, 25],
      [t[3], 330, 470, 85], [t[4], -70, 380, -30], [t[5], -60, 100, -30]
    ];
    return `<svg viewBox="-110 -50 700 600" aria-hidden="true">${cells.join("")}
      ${words.map(([w, x, y, r]) => `<text transform="translate(${x} ${y}) rotate(${r})">${esc(w)}</text>`).join("")}</svg>`;
  }

  function viewContacts() {
    const it = C.ita;
    const arts = [].map((k) => [k, asset.art(k)]).filter(([, v]) => v);
    return `<section class="page" aria-labelledby="ita-title">
      <div class="back">
        <div class="leaves rv">${leavesSvg()}</div>
        <div class="back__card">
          <p class="kicker rv"><span>ITA</span> ICE Riyad</p>
          <h2 id="ita-title" class="rv" style="--d:1">Meet Italy at<br>Host Arabia 2026</h2>
          <p class="lead rv" style="--d:2">For meetings with the Italian companies and information on the Italian participation, contact the Italian Trade Agency office in Riyadh.</p>
          <div class="back__rule rv-line" style="--d:3"></div>
          <div class="rv" style="--d:4">
            ${asset.brand("ita_back") ? `<img class="back__logo" src="${esc(asset.brand("ita_back"))}" alt="ITA — Italian Trade Agency">` : ""}
            <h3>${esc(it.name)}</h3>
            <p>${esc(it.office)}<br>
              <a class="lnk" style="text-decoration:none" href="${esc(telHref(it.telHref))}">Tel. ${esc(it.tel)}</a><br>
              ${it.address.map(esc).join("<br>")}<br>
              <a href="${esc(webHref(it.web))}" target="_blank" rel="noopener">${esc(it.web)}</a></p>
          </div>
          <div class="cover__cta rv" style="--d:5">
            <a class="btn btn--solid" href="#/index">All companies ${I.arrow}</a>
            <a class="btn btn--green" href="#/">Back to cover</a>
          </div>
          <p class="back__credit rv" style="--d:6">Catalogue design ${esc(it.credit)}</p>
        </div>
      </div>
      ${arts.length ? `<div class="wrap" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px;padding-bottom:60px">${arts.map(([k, v], j) => `<figure class="rv" style="--d:${7 + j};margin:0"><img src="${esc(v)}" alt="" loading="lazy" style="width:100%;aspect-ratio:1;object-fit:cover"><figcaption style="color:var(--red);font-size:14px;margin-top:8px">${esc({ equipment: "hotel equipment", furniture: "hotel furniture", catering: "catering", kitchens: "professional kitchens" }[k])}</figcaption></figure>`).join("")}</div>` : ""}
    </section>`;
  }

  /* ---------------------------------------------------------------
     Router & transitions
  --------------------------------------------------------------- */
  const view = $("#view");
  let current = -1, rendering = false;

  function currentRoute() {
    const h = location.hash.replace(/^#/, "") || "/";
    return h;
  }

  function render(idx, dir) {
    const p = pages[idx];
    let html = "";
    switch (p.kind) {
      case "cover": html = viewCover(); break;
      case "welcome": html = viewWelcome(p.data); break;
      case "index": html = viewIndex(); break;
      case "divider": html = viewDivider(p); break;
      case "notes": html = viewNotes(p); break;
      case "company": html = viewCompany(p.data, p.no); break;
      case "contacts": html = viewContacts(); break;
    }
    view.innerHTML = html;
    const page = view.firstElementChild;
    if (dir < 0) page.classList.add("dir-back");
    window.scrollTo(0, 0);
    document.body.dataset.tone = ["cover", "divider"].includes(p.kind) ? "peach" : "paper";
    document.title = (p.kind === "company" ? p.data.name + " · " : p.kind === "welcome" ? p.data.name + " · " : "") + "Host Arabia 2026 · Italian Companies";
    $$(".topnav a").forEach((a) => a.classList.toggle("is-active",
      (a.dataset.nav === "index" && (p.kind === "index" || p.kind === "company" || (p.kind === "divider" && p.count))) ||
      (a.dataset.nav === "welcome" && p.kind === "welcome") ||
      (a.dataset.nav === "contacts" && p.kind === "contacts")));
    $("#pager").textContent = `${pad(idx + 1)} / ${pad(pages.length)}`;
    bindPage(p);
    current = idx;
    if (!playing) view.focus({ preventScroll: true });
    player.restart();
  }

  function go() {
    let idx = routeIndex(currentRoute());
    if (idx < 0) { location.replace("#/"); return; }
    if (idx === current) return;
    const dir = current < 0 ? 1 : idx > current ? 1 : -1;
    const old = view.firstElementChild;
    if (old && current >= 0 && !reduceMotion) {
      old.classList.add("is-leaving");
      rendering = true;
      setTimeout(() => { rendering = false; render(routeIndex(currentRoute()), dir); }, 450);
    } else render(idx, dir);
  }

  const goTo = (idx) => { location.hash = "#" + pages[(idx + pages.length) % pages.length].route; };
  const step = (d) => { if (!rendering) goTo(current + d); };

  /* ---------------------------------------------------------------
     Per-page behaviours
  --------------------------------------------------------------- */
  function bindPage(p) {
    if (p.kind === "index") bindIndex();
    if (p.kind === "company") bindCompany(p.data);
    $$("[data-action=tour]", view).forEach((b) => b.addEventListener("click", () => { player.play(); step(1); }));
  }

  function bindIndex() {

    // hover preview card
    const peek = $(".peek", view), img = $(".peek__img", view), lg = $(".peek__logo", view);
    if (!window.matchMedia("(hover: hover)").matches) return;
    $$(".row", view).forEach((r) => {
      const id = r.dataset.peek, c = C.companies.find((x) => x.id === id);
      r.addEventListener("mouseenter", () => {
        const ph = asset.photos(id)[0], logo = asset.logo(id);
        if (!ph && !logo) return;
        img.style.display = ph ? "" : "none";
        if (ph) img.style.backgroundImage = `url("${ph}")`;
        lg.innerHTML = logo ? `<img src="${esc(logo)}" alt="">` : `<span>${esc(c.name)}</span>`;
        peek.classList.add("is-on");
      });
      r.addEventListener("mouseleave", () => peek.classList.remove("is-on"));
      r.addEventListener("mousemove", (e) => { peek.style.left = e.clientX + 140 + "px"; peek.style.top = e.clientY + 100 + "px"; });
    });
  }

  function bindCompany(c) {
    const main = $(".gallery__main img", view);
    const mainBtn = $("button.gallery__main", view);
    if (main) {
      const fit = () => mainBtn.classList.toggle("is-tall", main.naturalHeight > main.naturalWidth * 1.15);
      main.complete ? fit() : main.addEventListener("load", fit);
      mainBtn.addEventListener("click", () => openLightbox(main.src));
      $$(".gallery__thumbs button", view).forEach((b) => b.addEventListener("click", () => {
        main.style.opacity = 0;
        setTimeout(() => { main.src = b.dataset.src; main.style.opacity = 1; }, 220);
        $$(".gallery__thumbs button", view).forEach((x) => x.setAttribute("aria-current", x === b));
      }));
    }
    $$("[data-vcard]", view).forEach((b) => b.addEventListener("click", () => downloadVCard(c)));
    // hide broken images gracefully
    $$("img", view).forEach((im) => im.addEventListener("error", () => {
      const holder = im.closest(".logo-card");
      if (holder) holder.innerHTML = `<span class="wordmark"><b>${esc(c.name)}</b><small>Made in Italy</small></span>`;
      else im.style.visibility = "hidden";
    }));
  }

  function downloadVCard(c) {
    const k = c.contact;
    const parts = k.name.split(" ");
    const last = parts.pop(), first = parts.join(" ");
    const v = [
      "BEGIN:VCARD", "VERSION:3.0",
      `N:${last};${first};;;`, `FN:${k.name}`,
      `ORG:${c.legal.split("\n").join(" ").replace(/[;,]/g, " ")}`,
      `TEL;TYPE=CELL:${k.phone.replace(/\s/g, "")}`,
      `TEL;TYPE=WORK:${c.tel.replace(/\s/g, "")}`,
      `EMAIL;TYPE=WORK:${k.email}`,
      `URL:${webHref(c.web)}`,
      `ADR;TYPE=WORK:;;${c.address.join(" ").replace(/[;,]/g, " ")};;;;Italy`,
      "NOTE:Host Arabia 2026 · Italian Trade Agency",
      "END:VCARD"
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([v], { type: "text/vcard" }));
    a.download = `${k.name.replace(/\s+/g, "_")}_${c.id}.vcf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------------------------------------------------------------
     Lightbox
  --------------------------------------------------------------- */
  const lb = $("#lightbox");
  function openLightbox(src) { $("img", lb).src = src; lb.hidden = false; player.hold(); }
  function closeLightbox() { lb.hidden = true; }
  lb.addEventListener("click", closeLightbox);

  /* ---------------------------------------------------------------
     Auto-play (kiosk tour): advances pages, scrolls long pages gently,
     pauses on any user interaction and resumes after a quiet period.
  --------------------------------------------------------------- */
  let playing = false;
  const bar = $("#progress");
  const player = (() => {
    let start = 0, raf = 0, heldUntil = 0, scrollFrom = 0;
    const RESUME_AFTER = 25000;
    function tick() {
      const t = performance.now();
      if (!playing) return;
      if (t < heldUntil) return;
      if (!start) { start = t; scrollFrom = window.scrollY; }
      const dur = pages[current]?.dur || 9000;
      const k = Math.min(1, (t - start) / dur);
      bar.style.transform = `scaleX(${k})`;
      // gentle auto-scroll between 20% and 85% of the page time
      const max = document.documentElement.scrollHeight - innerHeight;
      if (max > 40) {
        const s = Math.max(0, Math.min(1, (k - 0.2) / 0.65));
        const e = s < .5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
        window.scrollTo(0, scrollFrom + (max - scrollFrom) * e);
      }
      if (k >= 1) { start = 0; step(1); }
    }
    return {
      play() { playing = true; document.body.classList.add("is-playing"); heldUntil = 0; start = 0; $("#btnPlay").setAttribute("aria-label", "Pause automatic tour"); if (!raf) { raf = 1; (function loop() { tick(); requestAnimationFrame(loop); })(); } },
      stop() { playing = false; document.body.classList.remove("is-playing"); bar.style.transform = "scaleX(0)"; $("#btnPlay").setAttribute("aria-label", "Start automatic tour"); },
      toggle() { playing ? this.stop() : this.play(); },
      restart() { start = 0; bar.style.transform = "scaleX(0)"; },
      hold() { if (playing) { heldUntil = performance.now() + RESUME_AFTER; start = 0; bar.style.transform = "scaleX(0)"; } }
    };
  })();

  /* ---------------------------------------------------------------
     Global input
  --------------------------------------------------------------- */
  $("#btnPrev").addEventListener("click", () => step(-1));
  $("#btnNext").addEventListener("click", () => step(1));
  $("#btnPlay").addEventListener("click", () => player.toggle());
  $("#btnMenu").addEventListener("click", () => { location.hash = "#/index"; });

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    if (e.key === "Escape" && !lb.hidden) return closeLightbox();
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); step(-1); }
    else if (e.key === " " && !e.target.matches("button, a")) { e.preventDefault(); player.toggle(); }
    else if (e.key.toLowerCase() === "i") location.hash = "#/index";
    else if (e.key === "Home") goTo(0);
  });

  // user activity → hold the tour, idle cursor in kiosk
  let idleT;
  const activity = (e) => {
    document.body.classList.remove("is-idle");
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add("is-idle"), 3000);
    if (e && e.type !== "mousemove" && !e.target.closest?.(".controls")) player.hold();
  };
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((t) => addEventListener(t, activity, { passive: true }));
  addEventListener("mousemove", () => activity(), { passive: true });

  // swipe left/right between pages
  let sx = 0, sy = 0;
  addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && lb.hidden) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  // mini rosette in top bar
  $$("[data-rosette=mini]").forEach((el) => (el.innerHTML = rosette({ stroke: 9 })));

  addEventListener("hashchange", go);
  go();

  // auto-play is ON by default; ?autoplay=0 opens the site paused
  const params = new URLSearchParams(location.search);
  if (params.get("autoplay") !== "0") player.play();
})();
