/* Host Arabia 2026 — page-by-page catalogue viewer
   Pages come from assets/book.js (built by tools/build_pages.py), exactly as in the PDF.
   URL:  index.html#8  opens page 8 · index.html?autoplay=1 starts the automatic tour */
(function () {
  "use strict";
  const B = window.BOOK;
  const N = B.pages.length;
  const INDEX_PAGE = 3;
  const PAGE_TIME = 8000;          // ms per page in auto-play
  const BLANK_TIME = 2500;         // notes pages (no text) go faster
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

  /* ---------- show a page ---------- */
  function show(n, dirHint) {
    n = Math.max(1, Math.min(N, n));
    if (n === current || busy) return;
    const dir = dirHint || (n > current ? 1 : -1);
    const old = sheet.querySelector(".page.is-in");
    const el = pageEl(n);
    sheet.appendChild(el);
    const img = el.querySelector("img");
    book.classList.add("is-loading");
    busy = true;

    const reveal = () => {
      book.classList.remove("is-loading");
      void el.offsetWidth; // commit the start state so the fade runs
      if (old) { old.classList.remove("is-in"); old.classList.add("is-out"); }
      el.classList.add("is-in");
      // drop the page underneath only after the new one has fully faded in
      let done = false;
      const cleanup = () => {
        if (done || !el.isConnected) return;
        done = true;
        sheet.querySelectorAll(".page.is-out").forEach((p) => p.remove());
      };
      el.addEventListener("transitionend", cleanup, { once: true });
      setTimeout(cleanup, 1500);
      setTimeout(() => { busy = false; }, 250);
    };
    img.complete && img.naturalWidth ? reveal() : (img.onload = reveal, img.onerror = reveal);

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
  const player = (() => {
    let start = 0, held = 0;
    const dur = () => (B.pages[current - 1].blank ? BLANK_TIME : PAGE_TIME);
    function tick() {
      const t = performance.now();
      if (!playing || t < held) return;
      if (!start) start = t;
      const k = Math.min(1, (t - start) / dur());
      bar.style.transform = `scaleX(${k})`;
      if (k >= 1 && !busy) { start = 0; current >= N ? show(1, 1) : go(1); }
    }
    setInterval(tick, 50);
    return {
      play() { playing = true; held = 0; start = 0; document.body.classList.add("is-playing"); $("play").setAttribute("aria-label", "Pause"); $("next").disabled = false; },
      stop() { playing = false; document.body.classList.remove("is-playing"); bar.style.transform = "scaleX(0)"; $("play").setAttribute("aria-label", "Play"); },
      toggle() { playing ? this.stop() : this.play(); },
      restart() { start = 0; bar.style.transform = "scaleX(0)"; },
      hold() { if (playing) { held = performance.now() + RESUME_AFTER; start = 0; bar.style.transform = "scaleX(0)"; } }
    };
  })();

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
  });

  // swipe
  let sx = 0, sy = 0;
  addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", (e) => {
    if (!overview.hidden) return;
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
  if (/[?&](autoplay|kiosk)\b/.test(location.search)) player.play();
})();
