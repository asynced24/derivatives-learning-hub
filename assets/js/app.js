/* ==========================================================================
   app.js — the shared shell rendered on every page.
   Every page calls DLH.init({ moduleId: "<id>" | null }) on DOMContentLoaded.
   Depends on: modules-data.js, glossary-data.js. Persists to localStorage (dlh:*).
   ========================================================================== */
window.DLH = window.DLH || {};

/* ---- Safe localStorage layer -------------------------------------------- */
DLH.store = {
  _get: function (key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  _set: function (key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage off/full */ }
  },
  getProgress: function () { return this._get("dlh:progress", {}); },
  getModuleProgress: function (id) {
    var p = this.getProgress();
    return p[id] || { completed: false, quizScore: null };
  },
  setComplete: function (id, bool) {
    var p = this.getProgress();
    p[id] = p[id] || { completed: false, quizScore: null };
    p[id].completed = !!bool;
    this._set("dlh:progress", p);
  },
  setQuizScore: function (id, score) {
    if (!id) return;
    var p = this.getProgress();
    p[id] = p[id] || { completed: false, quizScore: null };
    // keep the best score
    if (p[id].quizScore == null || score > p[id].quizScore) p[id].quizScore = score;
    this._set("dlh:progress", p);
  },
  completedCount: function () {
    var p = this.getProgress(), n = 0;
    DLH.modules.forEach(function (m) { if (p[m.id] && p[m.id].completed) n++; });
    return n;
  },
  getNotes: function () { return this._get("dlh:notes", {}); },
  getNote: function (id) { var n = this.getNotes(); return n[id] || ""; },
  setNote: function (id, text) {
    var n = this.getNotes();
    if (text) n[id] = text; else delete n[id];
    this._set("dlh:notes", n);
  },
  getTheme: function () { return this._get("dlh:theme", "light"); },
  setTheme: function (t) { this._set("dlh:theme", t); }
};

/* ---- Path helper: how deep is the current page? -------------------------
   Module pages live in /modules/ and need "../" to reach root assets/links. */
DLH._prefix = function () {
  return /\/modules\//.test(location.pathname) ? "../" : "";
};

/* ---- Theme --------------------------------------------------------------- */
DLH.applyTheme = function (t) {
  document.documentElement.setAttribute("data-theme", t);
  var btn = document.querySelector(".dlh-theme-btn");
  if (btn) btn.textContent = t === "dark" ? "☀️" : "🌙";
};
DLH.toggleTheme = function () {
  var next = DLH.store.getTheme() === "dark" ? "light" : "dark";
  DLH.store.setTheme(next);
  DLH.applyTheme(next);
};

/* ---- Sidebar ------------------------------------------------------------- */
DLH.renderSidebar = function (currentId) {
  var el = document.getElementById("dlh-sidebar");
  if (!el) return;
  var pre = DLH._prefix();
  var progress = DLH.store.getProgress();

  var html = '<a class="dlh-brand" href="' + pre + 'index.html">' +
    '<span class="dlh-logo">📈</span>' +
    '<span>Derivatives Hub<small>From ETFs to options &amp; swaps</small></span></a>';

  // group modules by part, preserving order (derive parts present, don't hardcode)
  var parts = [];
  DLH.modules.forEach(function (m) { if (parts.indexOf(m.part) === -1) parts.push(m.part); });
  parts.sort(function (a, b) { return a - b; });
  parts.forEach(function (part) {
    var mods = DLH.modules.filter(function (m) { return m.part === part; });
    if (!mods.length) return;
    html += '<div class="dlh-nav-part"><div class="dlh-part-label">' +
      DLH.partTitles[part] + '</div>';
    mods.forEach(function (m) {
      var done = progress[m.id] && progress[m.id].completed;
      var cls = "dlh-nav-link" + (done ? " done" : "") + (m.id === currentId ? " active" : "");
      html += '<a class="' + cls + '" href="' + pre + m.file + '">' +
        '<span class="dlh-num">' + (done ? "✓" : m.num) + '</span>' +
        '<span class="dlh-nav-title">' + m.title + '</span>' +
        '<span class="dlh-check">✓</span></a>';
    });
    html += '</div>';
  });

  html += '<div class="dlh-nav-utility">' +
    '<a class="dlh-nav-link" href="' + pre + 'glossary.html"><span class="dlh-num">📖</span><span>Glossary</span></a>' +
    '<a class="dlh-nav-link" href="' + pre + 'notebook.html"><span class="dlh-num">📓</span><span>My Notebook</span></a>' +
    '</div>';

  el.innerHTML = html;
};

/* ---- Progress bar -------------------------------------------------------- */
DLH.renderProgress = function () {
  var fill = document.getElementById("dlh-progressbar-fill");
  var label = document.getElementById("dlh-progress-label");
  if (!fill) return;
  var total = DLH.modules.length;
  var done = DLH.store.completedCount();
  var pct = Math.round((done / total) * 100);
  fill.style.width = pct + "%";
  if (label) label.textContent = done + " of " + total + " modules complete · " + pct + "%";
};

/* ---- Module footer: mark-complete + notes + pager ----------------------- */
DLH.renderModuleFooter = function (moduleId) {
  var host = document.getElementById("dlh-module-foot");
  if (!host || !moduleId) return;
  var mp = DLH.store.getModuleProgress(moduleId);

  var html = '<hr class="dlh-rule">';
  // mark complete
  html += '<div class="dlh-complete-row">' +
    '<button class="dlh-complete-btn' + (mp.completed ? " done" : "") + '" id="dlh-complete-btn">' +
    '<span class="ico">' + (mp.completed ? "✓" : "○") + '</span>' +
    '<span class="lbl">' + (mp.completed ? "Completed" : "Mark this module complete") + '</span></button>' +
    '</div>';
  // notes
  html += '<div class="dlh-notes-box">' +
    '<label>📝 Your notes for this module <span class="saved-tag" id="dlh-note-saved">saved ✓</span></label>' +
    '<textarea id="dlh-note-area" placeholder="Jot down anything you want to remember… (saved in this browser)"></textarea>' +
    '</div>';
  // pager
  html += DLH._pagerHTML(moduleId);

  host.innerHTML = html;

  // wire complete button
  var btn = document.getElementById("dlh-complete-btn");
  btn.addEventListener("click", function () {
    var now = !DLH.store.getModuleProgress(moduleId).completed;
    DLH.store.setComplete(moduleId, now);
    btn.classList.toggle("done", now);
    btn.querySelector(".ico").textContent = now ? "✓" : "○";
    btn.querySelector(".lbl").textContent = now ? "Completed" : "Mark this module complete";
    DLH.renderSidebar(moduleId);
    DLH.renderProgress();
  });

  // wire notes (debounced save)
  var area = document.getElementById("dlh-note-area");
  var tag = document.getElementById("dlh-note-saved");
  area.value = DLH.store.getNote(moduleId);
  var t;
  area.addEventListener("input", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      DLH.store.setNote(moduleId, area.value);
      tag.classList.add("show");
      setTimeout(function () { tag.classList.remove("show"); }, 1200);
    }, 450);
  });
};

DLH._pagerHTML = function (moduleId) {
  var i = DLH.moduleIndex(moduleId);
  var pre = DLH._prefix();
  var prev = i > 0 ? DLH.modules[i - 1] : null;
  var next = i < DLH.modules.length - 1 ? DLH.modules[i + 1] : null;
  var html = '<div class="dlh-pager">';
  if (prev) {
    html += '<a class="prev" href="' + pre + prev.file + '"><div class="dir">← Previous</div>' +
      '<div class="ttl">' + prev.title + '</div></a>';
  } else {
    html += '<a class="prev disabled"><div class="dir">← Previous</div><div class="ttl">Start of path</div></a>';
  }
  if (next) {
    html += '<a class="next" href="' + pre + next.file + '"><div class="dir">Next →</div>' +
      '<div class="ttl">' + next.title + '</div></a>';
  } else {
    html += '<a class="next" href="' + pre + 'index.html"><div class="dir">Next →</div>' +
      '<div class="ttl">🎉 You finished — back to start</div></a>';
  }
  html += '</div>';
  return html;
};

/* ---- Inline glossary tooltips ------------------------------------------- */
DLH._tooltipEl = null;
DLH.wireTooltips = function () {
  if (!DLH._tooltipEl) {
    DLH._tooltipEl = document.createElement("div");
    DLH._tooltipEl.className = "dlh-tooltip";
    document.body.appendChild(DLH._tooltipEl);
  }
  var tip = DLH._tooltipEl;
  var byKey = {};
  DLH.glossary.forEach(function (g) { byKey[g.key] = g; });
  var pre = DLH._prefix();

  function show(e) {
    var key = e.currentTarget.getAttribute("data-term");
    var g = byKey[key];
    if (!g) return;
    tip.innerHTML = "<b>" + g.term + "</b>" + g.def;
    tip.classList.add("show");
    position(e);
  }
  function position(e) {
    var r = e.currentTarget.getBoundingClientRect();
    var top = r.bottom + 8;
    var left = Math.min(r.left, window.innerWidth - 310);
    if (top + 120 > window.innerHeight) top = r.top - 8 - tip.offsetHeight;
    tip.style.left = Math.max(10, left) + "px";
    tip.style.top = top + "px";
  }
  function hide() { tip.classList.remove("show"); }

  document.querySelectorAll(".dlh-term").forEach(function (span) {
    if (span._wired) return;
    span._wired = true;
    if (!span.hasAttribute("tabindex")) span.setAttribute("tabindex", "0");
    span.addEventListener("mouseenter", show);
    span.addEventListener("mousemove", position);
    span.addEventListener("mouseleave", hide);
    span.addEventListener("focus", show);
    span.addEventListener("blur", hide);
    // tap/click jumps to the full glossary entry
    span.addEventListener("click", function () {
      location.href = pre + "glossary.html#term-" + span.getAttribute("data-term");
    });
  });
};

/* ---- Mobile drawer ------------------------------------------------------- */
DLH.wireDrawer = function () {
  var ham = document.querySelector(".dlh-hamburger");
  var side = document.getElementById("dlh-sidebar");
  if (!ham || !side) return;
  var scrim = document.querySelector(".dlh-scrim");
  if (!scrim) {
    scrim = document.createElement("div");
    scrim.className = "dlh-scrim";
    document.body.appendChild(scrim);
  }
  function open() { side.classList.add("open"); scrim.classList.add("show"); }
  function close() { side.classList.remove("open"); scrim.classList.remove("show"); }
  ham.addEventListener("click", open);
  scrim.addEventListener("click", close);
};

/* ---- Build the chrome (topbar) if a page only provides bare containers --- */
DLH._ensureTopbar = function () {
  var tb = document.getElementById("dlh-topbar");
  if (!tb) return;
  if (tb.dataset.built) return;
  tb.dataset.built = "1";
  tb.innerHTML =
    '<button class="dlh-hamburger" aria-label="Open menu">☰</button>' +
    '<div id="dlh-progressbar-wrap">' +
      '<div id="dlh-progressbar-track"><div id="dlh-progressbar-fill"></div></div>' +
      '<div id="dlh-progress-label"></div>' +
    '</div>' +
    '<button class="dlh-theme-btn" aria-label="Toggle light/dark theme">🌙</button>';
  tb.querySelector(".dlh-theme-btn").addEventListener("click", DLH.toggleTheme);
};

/* ---- Public init --------------------------------------------------------- */
DLH.init = function (opts) {
  opts = opts || {};
  var moduleId = opts.moduleId || null;

  DLH.applyTheme(DLH.store.getTheme());
  DLH._ensureTopbar();
  DLH.applyTheme(DLH.store.getTheme()); // sets the toggle glyph now that the button exists
  DLH.renderSidebar(moduleId);
  DLH.renderProgress();
  DLH.renderModuleFooter(moduleId);
  DLH.wireTooltips();
  DLH.wireDrawer();

  // expose current module id for the quiz engine to attribute scores
  DLH.currentModuleId = moduleId;
};
