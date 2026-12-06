/* Host Arabia 2026 — page-by-page catalogue viewer
   Pages come from assets/book.js (built by tools/build_pages.py), exactly as in the PDF.
   URL:  index.html#8  opens page 8 · index.html?autoplay=1 starts the automatic tour */
(function () {
  "use strict";
  const B = window.BOOK;
  const N = B.pages.length;
  const INDEX_PAGE = 3;
  const PEACH_PAGES = new Set([1, 2, 6, 7, 27, 31, 32]);
  const BOTTOM_ALIGN_PAGES = new Set([31]); // stove illustration bleeds to the bottom edge
  const PAGE_TIME = 10000;         // ms per page in auto-play
  const BLANK_TIME = 10000;        // notes pages (no text)
  const RESUME_AFTER = 20000;      // auto-play resumes after this long without input

  const $ = (id) => document.getElementById(id);
  const sheet = $("sheet"), book = $("book"), bar = $("progress");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let current = 0, busy = false;

  $("total").textContent = N;

  /* ---------- page titles ---------- */
  const titleOf = (n) => {
    const p = B.pages[n - 1];
    if (p.title) return p.title;
    if (n === 1) return "Host Arabia 2026";
    if (n === INDEX_PAGE) return "Index";
    if (n === N) return "Italian Trade Agency";
    return "";
  };

  /* ---------- build one page element ---------- */
  function pageEl(n) {
    const p = B.pages[n - 1];
    const el = document.createElement("div");
    el.className = "page";
    const hots = p.links.map((l) => {
      const style = `left:${l.x * 100}%;top:${l.y * 100}%;width:${l.w * 100}%;height:${l.h * 100}%`;
      if (l.page) return `<a class="hot hot--toc" href="#${l.page}" style="${style}" title="${esc(l.title)} — page ${l.page}" aria-label="${esc(l.title)}, page ${l.page}"></a>`;
      return `<a class="hot" href="${esc(l.href)}" style="${style}" title="${esc(l.title)}"${l.ext ? ' target="_blank" rel="noopener"' : ""}></a>`;
    }).join("");
    el.innerHTML = `<img src="${p.src}" alt="Catalogue page ${n}${titleOf(n) ? " — " + esc(titleOf(n)) : ""}" draggable="false">${hots}`;
    return el;
  }

  const cache = {};
  function preload(n) {
    if (n < 1 || n > N || cache[n]) return;
    const im = new Image();
    im.src = B.pages[n - 1].src;
    cache[n] = im;
  }

  /* ---------- show a page ----------
     Smooth crossfade with no jumps:
     - the new image is fully decoded before it fades in (no half-drawn frame)
     - layout changes (scroll reset, background, bottom alignment) happen only at
       reveal time, and if they would move the old page, the old page is pinned
       where it was on screen and fades out instead of jumping
     - only pages *under* the new one are removed, and only when its fade has ended */
  function applyLayout(n) {
    stage.scrollTop = 0; stage.scrollLeft = 0;
    document.body.dataset.bg = PEACH_PAGES.has(n) ? "peach" : "white";
    document.body.dataset.align = BOTTOM_ALIGN_PAGES.has(n) ? "bottom" : "center";
  }

  function show(n, dirHint) {
    n = Math.max(1, Math.min(N, n));
    if (n === current || busy) return;
    busy = true;
    const old = sheet.querySelector(".page.is-in");
    const el = pageEl(n);
    sheet.appendChild(el);
    const img = el.querySelector("img");
    // spinner only if loading is actually slow (avoids a flash on every page)
    const loadT = setTimeout(() => book.classList.add("is-loading"), 200);

    const reveal = () => {
      clearTimeout(loadT);
      book.classList.remove("is-loading");
      let moved = false;
      if (old) {
        const a = old.getBoundingClientRect();
        applyLayout(n);
        const b = old.getBoundingClientRect();
        if (Math.abs(a.top - b.top) > 0.5 || Math.abs(a.left - b.left) > 0.5 || Math.abs(a.width - b.width) > 0.5) {
          Object.assign(old.style, { position: "fixed", left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px", right: "auto", bottom: "auto" });
          moved = true;
        }
      } else applyLayout(n);
      void el.offsetWidth; // commit the start state so the fade runs
      if (old) { old.classList.remove("is-in"); old.classList.add("is-out"); if (moved) old.classList.add("is-moved"); }
      el.classList.add("is-in");
      let done = false;
      const cleanup = (e) => {
        if (e && (e.target !== el || e.propertyName !== "opacity")) return; // ignore bubbling from links
        if (done) return;
        done = true;
        el.removeEventListener("transitionend", cleanup);
        let p = el.previousElementSibling;
        while (p) { const q = p.previousElementSibling; p.remove(); p = q; }
      };
      el.addEventListener("transitionend", cleanup);
      setTimeout(() => cleanup(), 1500);
      setTimeout(() => { busy = false; }, 300);
    };
    let revealed = false;
    const once = () => { if (!revealed) { revealed = true; reveal(); } };
    if (img.decode) img.decode().then(once, once);
    else if (img.complete && img.naturalWidth) once();
    else { img.onload = once; img.onerror = once; }
    setTimeout(once, 4000); // never hang on a broken image

    current = n;
    if (location.hash !== "#" + n) history.replaceState(null, "", "#" + n);
    $("num").textContent = n;
    $("ptitle").textContent = titleOf(n);
    document.title = (titleOf(n) && n !== 1 ? titleOf(n) + " · " : "") + "Host Arabia 2026 · Italian Trade Agency";
    $("prev").disabled = n === 1;
    $("next").disabled = n === N && !playing;
    preload(n + 1); preload(n + 2); preload(n - 1);
    player.restart();
  }
  const go = (d) => show(current + d, d);

  /* ---------- auto-play ---------- */
  let playing = false;
  const stage = $("stage");
  const LONG_PAGES = [3, 4, 5, 15];   // index, the two welcome letters, Caffitaly: more text → 15 s
  const player = (() => {
    let start = 0, held = 0, from = 0;
    const dur = () => (LONG_PAGES.includes(current) ? 15000 : B.pages[current - 1].blank ? BLANK_TIME : PAGE_TIME);
    function tick() {
      const t = performance.now();
      if (!playing || t < held) return;
      if (!start) { start = t; from = stage.scrollTop; }
      const k = Math.min(1, (t - start) / dur());
      bar.style.transform = `scaleX(${k})`;
      // read the page top to bottom: scroll gently between 15 % and 90 % of the page time
      const max = stage.scrollHeight - stage.clientHeight;
      if (max > 10) {
        const s = Math.max(0, Math.min(1, (k - 0.15) / 0.75));
        const e = s < .5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
        stage.scrollTop = from + (max - from) * e;
      }
      if (k >= 1 && !busy) { start = 0; current >= N ? show(1, 1) : go(1); }
    }
    (function loop() { tick(); requestAnimationFrame(loop); })();
    return {
      play() { playing = true; held = 0; start = 0; document.body.classList.add("is-playing"); $("play").setAttribute("aria-label", "Pause"); $("next").disabled = false; },
      stop() { playing = false; document.body.classList.remove("is-playing"); bar.style.transform = "scaleX(0)"; $("play").setAttribute("aria-label", "Play"); },
      toggle() { playing ? this.stop() : this.play(); },
      restart() { start = 0; bar.style.transform = "scaleX(0)"; },
      hold() { if (playing) { held = performance.now() + RESUME_AFTER; start = 0; bar.style.transform = "scaleX(0)"; } }
    };
  })();

  /* ---------- page size (like a PDF reader) ----------
     0 = whole page on screen · 1 = fit width (default, readable) · 2 = larger
     Buttons 🔍− / 🔍+, keys − / + / 0, or double-click the page. */
  const MODES = ["fit-page", "fit-width", "fit-large"];
  const zoom = (() => {
    let mode = 1;
    const apply = (anchor) => {
      // keep the point under the cursor in place when the size changes
      let rx = 0.5, ry = 0, ax = 0, ay = 0;
      if (anchor) {
        const r = book.getBoundingClientRect();
        rx = (anchor.x - r.left) / r.width; ry = (anchor.y - r.top) / r.height;
        const s = stage.getBoundingClientRect();
        ax = anchor.x - s.left; ay = anchor.y - s.top;
      }
      MODES.forEach((m, i) => document.body.classList.toggle(m, i === mode));
      $("zoomOut").disabled = mode === 0;
      $("zoomIn").disabled = mode === MODES.length - 1;
      if (anchor) {
        const r = book.getBoundingClientRect(), s = stage.getBoundingClientRect();
        stage.scrollLeft += (r.left + rx * r.width) - (s.left + ax);
        stage.scrollTop += (r.top + ry * r.height) - (s.top + ay);
      }
    };
    return {
      get on() { return mode === 2; },
      set(m) { mode = m; apply(); },
      step(d, anchor) { const m = Math.max(0, Math.min(MODES.length - 1, mode + d)); if (m !== mode) { mode = m; apply(anchor); player.hold(); } },
      init() { apply(); }
    };
  })();
  zoom.init();
  $("zoomIn").onclick = () => zoom.step(1);
  $("zoomOut").onclick = () => zoom.step(-1);
  book.addEventListener("dblclick", (e) => {
    if (e.target.closest("a")) return;
    e.preventDefault();
    zoom.step(zoom.on ? -1 : 1, { x: e.clientX, y: e.clientY });
  });
  // reading by hand (wheel / touch scroll) pauses the tour for a moment
  stage.addEventListener("wheel", () => player.hold(), { passive: true });
  stage.addEventListener("touchmove", () => player.hold(), { passive: true });

  /* ---------- all-pages overview ---------- */
  const overview = $("overview");
  function openGrid() {
    const g = $("thumbs");
    if (!g.childElementCount) {
      g.innerHTML = B.pages.map((p, i) => `<button class="thumb" data-n="${i + 1}"><img src="${p.src}" alt="" loading="lazy"><span><b>${i + 1}</b>${esc(titleOf(i + 1))}</span></button>`).join("");
      g.addEventListener("click", (e) => {
        const b = e.target.closest(".thumb");
        if (b) { closeGrid(); show(+b.dataset.n); }
      });
    }
    g.querySelectorAll(".thumb").forEach((b) => b.setAttribute("aria-current", +b.dataset.n === current));
    overview.hidden = false;
    player.hold();
  }
  function closeGrid() { overview.hidden = true; }

  /* ---------- controls ---------- */
  $("prev").onclick = $("prev2").onclick = () => { player.hold(); go(-1); };
  $("next").onclick = $("next2").onclick = () => { player.hold(); current >= N ? show(1, 1) : go(1); };
  $("play").onclick = () => player.toggle();
  $("home").onclick = () => show(1, -1);
  $("toIndex").onclick = () => show(INDEX_PAGE);
  $("grid").onclick = openGrid;
  $("closeGrid").onclick = closeGrid;
  $("fs").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

  // links inside pages: index rows jump to their page
  sheet.addEventListener("click", (e) => {
    const a = e.target.closest("a.hot--toc");
    if (a) { e.preventDefault(); player.hold(); show(+a.getAttribute("href").slice(1)); }
    else if (e.target.closest("a.hot")) player.hold();
  });

  addEventListener("hashchange", () => {
    const n = parseInt(location.hash.slice(1), 10);
    if (n && n !== current) show(n);
  });

  document.addEventListener("keydown", (e) => {
    if (!overview.hidden && e.key === "Escape") return closeGrid();
    const k = e.key;
    if (k === "ArrowRight" || k === "PageDown") { e.preventDefault(); player.hold(); current >= N ? show(1, 1) : go(1); }
    else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); player.hold(); go(-1); }
    else if (k === " ") { e.preventDefault(); player.toggle(); }
    else if (k === "Home") show(1, -1);
    else if (k === "End") show(N);
    else if (k.toLowerCase() === "i") show(INDEX_PAGE);
    else if (k.toLowerCase() === "g") overview.hidden ? openGrid() : closeGrid();
    else if (k.toLowerCase() === "f") $("fs").click();
    else if (k === "+" || k === "=") zoom.step(1);
    else if (k === "-" || k === "_") zoom.step(-1);
    else if (k === "0") zoom.set(1);
  });

  // swipe
  let sx = 0, sy = 0;
  addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", (e) => {
    if (!overview.hidden || zoom.on) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { player.hold(); dx < 0 ? (current >= N ? show(1, 1) : go(1)) : go(-1); }
  }, { passive: true });

  // hide cursor while the tour runs untouched
  let idleT;
  addEventListener("mousemove", () => {
    document.body.classList.remove("is-idle");
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add("is-idle"), 3000);
  }, { passive: true });

  /* ---------- start ---------- */
  const start = parseInt(location.hash.slice(1), 10);
  show(start >= 1 && start <= N ? start : 1, 1);
  // auto-play is ON by default; book.html?autoplay=0 opens it paused
  if (!/[?&]autoplay=0\b/.test(location.search)) player.play();
})();
