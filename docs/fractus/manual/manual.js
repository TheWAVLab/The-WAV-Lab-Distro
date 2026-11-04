/* Fractus user manual: theme toggle, contents drawer, "you are here" in the
   sidebar, search, and full-size screenshots. No dependencies. */
(function () {
  "use strict";
  var root = document.documentElement;

  // ---- theme: night / day, remembered per browser --------------------------
  function currentTheme() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "day" : "night";
  }
  document.querySelector(".theme").addEventListener("click", function () {
    var next = currentTheme() === "day" ? "night" : "day";
    root.dataset.theme = next;
    try { localStorage.setItem("fractus-manual-theme", next); } catch (e) {}
  });

  // ---- contents drawer on narrow screens ------------------------------------
  var menu = document.querySelector(".menu");
  var sidebar = document.getElementById("sidebar");
  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    menu.setAttribute("aria-expanded", open ? "true" : "false");
  }
  menu.addEventListener("click", function () { setNav(!document.body.classList.contains("nav-open")); });
  sidebar.addEventListener("click", function (e) { if (e.target.closest("a")) setNav(false); });

  // ---- you are here ----------------------------------------------------------
  var links = {};
  sidebar.querySelectorAll("a[href^='#']").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
  var headings = Array.prototype.filter.call(document.querySelectorAll("main h2[id], main h3[id]"),
                                            function (h) { return links[h.id]; });
  var lastId = null;
  function markCurrent() {
    var id = null, limit = 110;
    for (var i = 0; i < headings.length; i++) {
      if (headings[i].getBoundingClientRect().top - limit <= 0) id = headings[i].id; else break;
    }
    if (id === lastId) return;
    lastId = id;
    sidebar.querySelectorAll("a.current").forEach(function (a) { a.classList.remove("current"); });
    sidebar.querySelectorAll("li.open").forEach(function (li) { li.classList.remove("open"); });
    if (!id) return;
    var a = links[id];
    a.classList.add("current");
    var chapter = a.closest(".sidebar > ol > li");
    if (chapter) chapter.classList.add("open");
    var box = sidebar.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (r.top < box.top + 40 || r.bottom > box.bottom - 40) a.scrollIntoView({ block: "center" });
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; markCurrent(); }); }
  }, { passive: true });
  markCurrent();

  // ---- search -----------------------------------------------------------------
  // Each h2/h3 and the text under it, up to the next heading.
  var index = [];
  document.querySelectorAll("main section").forEach(function (section) {
    if (section.classList.contains("print-only")) return;
    var chapter = section.querySelector("h2");
    var chapterName = chapter ? chapter.textContent.replace(/#$/, "").trim() : "";
    var entry = null;
    Array.prototype.forEach.call(section.children, function (el) {
      if (/^H[23]$/.test(el.tagName) && el.id) {
        entry = { id: el.id, title: el.textContent.replace(/#$/, "").trim(), chapter: chapterName, text: "" };
        index.push(entry);
      } else if (entry) {
        entry.text += " " + el.textContent;
      }
    });
  });

  var input = document.getElementById("search");
  var results = document.getElementById("results");
  var active = -1;

  function escapeHtml(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function highlight(s, words) {
    var out = escapeHtml(s);
    words.forEach(function (w) {
      out = out.replace(new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    });
    return out;
  }

  function runSearch() {
    var q = input.value.trim().toLowerCase();
    active = -1;
    if (q.length < 2) { results.hidden = true; return; }
    var words = q.split(/\s+/).filter(Boolean);
    var hits = index.map(function (e) {
      var title = e.title.toLowerCase(), text = e.text.toLowerCase();
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var inTitle = title.indexOf(words[i]) >= 0, inText = text.indexOf(words[i]) >= 0;
        if (!inTitle && !inText) return null;
        score += inTitle ? 10 : 1;
      }
      var at = text.indexOf(words[0]);
      var snip = at < 0 ? e.text.slice(0, 110) : e.text.slice(Math.max(0, at - 50), at + 70);
      return { e: e, score: score, snip: snip.replace(/\s+/g, " ").trim() };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 12);

    if (!hits.length) {
      results.innerHTML = '<div class="none">Nothing found for “' + escapeHtml(input.value.trim()) + '”.</div>';
    } else {
      results.innerHTML = hits.map(function (h) {
        var where = h.e.chapter && h.e.chapter !== h.e.title ? h.e.chapter : "Chapter";
        return '<a href="#' + h.e.id + '" role="option"><span class="where">' + escapeHtml(where) + "</span>" +
               highlight(h.e.title, words) + '<span class="snip">…' + highlight(h.snip, words) + "…</span></a>";
      }).join("");
    }
    results.hidden = false;
  }

  input.addEventListener("input", runSearch);
  input.addEventListener("keydown", function (e) {
    var items = results.querySelectorAll("a");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!items.length) return;
      e.preventDefault();
      active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items.forEach(function (a, i) { a.classList.toggle("active", i === active); });
      items[active].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      var pick = items[active >= 0 ? active : 0];
      if (pick) { pick.click(); }
    } else if (e.key === "Escape") {
      input.value = ""; results.hidden = true; input.blur();
    }
  });
  results.addEventListener("click", function (e) { if (e.target.closest("a")) { results.hidden = true; input.blur(); } });
  document.addEventListener("click", function (e) { if (!e.target.closest(".search")) results.hidden = true; });
  window.addEventListener("hashchange", function () { results.hidden = true; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });

  // ---- full-size screenshots ---------------------------------------------------
  var box = document.getElementById("lightbox");
  var boxImg = box.querySelector("img");
  document.querySelectorAll("figure a.zoom").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      boxImg.src = a.getAttribute("href");
      boxImg.alt = a.querySelector("img").alt;
      box.hidden = false;
    });
  });
  function closeBox() { box.hidden = true; boxImg.removeAttribute("src"); }
  box.addEventListener("click", closeBox);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) closeBox(); });
})();
