(function () {
  function $(id) { return document.getElementById(id); }
  function barsBottom() {
    var b = document.querySelector(".secnav").getBoundingClientRect().bottom;
    [].forEach.call(document.querySelectorAll(".group-nav"), function (row) { var r = row.getBoundingClientRect(); if (r.top < b + 1 && r.bottom > b) b = r.bottom; });
    return b;
  }
  var THEME_NEXT = { system: "light", light: "dark", dark: "system" }, THEME_NAME = { system: "follows system", light: "light", dark: "dark" };
  function themeNow() { var t = document.documentElement.getAttribute("data-theme"); return t === "light" || t === "dark" ? t : "system"; }
  var PHONE_BAR = matchMedia("(width <= 430px)");
  function placeToggle() { var b = $("theme-toggle"), home = document.querySelector(PHONE_BAR.matches ? ".topbar .measure" : ".secnav .measure"); if (b && home && b.parentNode !== home) { var focused = document.activeElement === b; home.appendChild(b); if (focused) b.focus({ preventScroll: true }); } }
  if (PHONE_BAR.addEventListener) PHONE_BAR.addEventListener("change", placeToggle);
  function syncTheme() { placeToggle(); var b = $("theme-toggle"); if (!b) return; var t = themeNow(); b.setAttribute("aria-label", "Theme: " + THEME_NAME[t]); b.setAttribute("data-tip", "Theme: " + THEME_NAME[t]); b.setAttribute("data-tip-sub", "Click for " + THEME_NEXT[t]); }
  function setTheme(t) { // the toggle moves to the next state; the command palette goes straight to the one asked for
    if (t === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
    try { if (t === "system") localStorage.removeItem("aisi-theme"); else localStorage.setItem("aisi-theme", t); } catch (err) {}
    syncTheme();
  }
  document.addEventListener("click", function (e) {
    if (!(e.target.closest && e.target.closest("#theme-toggle"))) return;
    setTheme(THEME_NEXT[themeNow()]);
  });
  syncTheme();
  var ROOT = document.documentElement, SCRIPT = document.currentScript;
  var PRERENDERED = ROOT.hasAttribute("data-prerendered"), PRERENDERING = !PRERENDERED && navigator.webdriver && /^\?prerender$/.test(location.search);
  var PAGES_LISTED = false;
  var STATE_PAGES = !PRERENDERED && navigator.webdriver && /^\?prerender-states$/.test(location.search); // the build's state-page render: records only (renderStates)
  var PRISTINE = PRERENDERING ? pristineBody() : null;
  var SAVED_MAP = null, mapFailed = false, mapArrived = null; // the saved map drawing kept while the map loads (hydrate, drawMap)
  function pristineBody() { var b = document.body.cloneNode(true); [].forEach.call(b.querySelectorAll("script"), function (s) { s.remove(); }); return b.innerHTML; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function updateScroller(scroller, hint) {
    var table = scroller.querySelector("table"); if (!table || !scroller.clientWidth) return;
    var more = table.getBoundingClientRect().width > scroller.clientWidth + 1;
    scroller.classList.toggle("fits", !more); if (hint) hint.hidden = !more;
    scroller.parentNode.classList.toggle("has-right", more && scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2);
  }
  function closeButton(onClose, identity, inPlace) {
    var button = el("button", "close-control" + (inPlace ? " close-in-place" : "")), symbol = el("span", "close-glyph");
    var label = "Close" + (identity ? " " + identity.textContent : "");
    button.type = "button"; button.setAttribute("aria-label", label); button.dataset.tip = label; symbol.setAttribute("aria-hidden", "true"); // a lone symbol names itself on hover (principle: Symbols)
    button.appendChild(symbol); button.addEventListener("click", onClose); return button;
  }
  function readingEdge(target) {
    var edge = barsBottom(), owner = target.closest(READING_OWNERS);
    var head = owner && owner.querySelector(":scope > .row-head, :scope > .fn-detail-top, :scope > .top, :scope > summary, :scope > .record-top");
    if (!head) { owner = target.closest(".fn-phone, .fn-scroll, .table-scroll, .fund-list"); head = owner && owner.querySelector(".fn-phone-head, thead, .fund-axis"); }
    if (head && head !== target && !head.contains(target)) {
      var r = head.getBoundingClientRect(), bounds = owner.getBoundingClientRect();
      var pinned = getComputedStyle(head).position !== "static" || head.matches("thead");
      if (r.height && (r.top <= edge + 1 || pinned && bounds.top <= edge)) {
        var bottom = pinned && bounds.top <= edge ? Math.min(edge + r.height, bounds.bottom) : r.bottom;
        edge = Math.max(edge, bottom);
      }
    }
    return edge;
  }
  function clearReadingFocus(target) {
    if (target !== document.activeElement || !target.getClientRects().length) return;
    var r = target.getBoundingClientRect(), edge = readingEdge(target);
    if (r.height === 0) { var range = document.createRange(); range.selectNodeContents(target); r = range.getBoundingClientRect(); }
    if (r.top < edge - 1 && r.bottom > 0) window.scrollBy(0, r.top - edge - 8);
    var scroll = target.closest(".fn-scroll:not(.fits), .table-scroll > .scroll:not(.fits)"), cell = target.closest("td");
    var frozen = scroll && cell && cell.parentElement.querySelector('th[scope="row"]');
    if (scroll && scroll !== target) {
      var left = scroll.getBoundingClientRect().left + scroll.clientLeft, right = left + scroll.clientWidth;
      if (frozen) left = Math.max(left, frozen.getBoundingClientRect().right);
      if (r.left < left) scroll.scrollLeft += r.left - left - 8;
      else if (r.right > right) scroll.scrollLeft += r.right - right + 8;
    }
  }
  function returnToOpener(opener) {
    var view = opener.closest(".fn-phone, .fn-scroll, .fund-list");
    if (view && !view.querySelector(".fn-detail, .fund-detail[open]")) view.querySelectorAll(READING_HEADS).forEach(function (head) { head.removeAttribute("data-head-covered"); });
    opener.focus({ preventScroll: true }); opener.scrollIntoView({ block: "nearest", inline: "nearest" });
    requestAnimationFrame(function () { clearReadingFocus(opener); });
  }
  function holdPlace(button) {
    var box = button.closest("li, td"), top = box.getBoundingClientRect().top;
    return function () { window.scrollBy({ top: box.getBoundingClientRect().top - top, behavior: "instant" }); };
  }
  var pressedBy = null;
  function pressRow(button, event) { pressedBy = event; button.click(); pressedBy = null; }
  function focusRow(button, event) { var press = pressedBy || event; button.focus({ preventScroll: true, focusVisible: !(press && press.detail) }); }
  function stickyShift(start, end, height, top) { return Math.max(0, Math.min(top - start, end - height - start)); }
  var OPEN_ROW = '.row-head:has(> [aria-expanded="true"])', OPEN_ITEM = 'li:has(> .row-head > [aria-expanded="true"])';
  var READING_OWNERS = OPEN_ITEM + ", .fn-scroll .fn-detail, .fund-detail:not(.fund-item > *), .record"; // what a reading head names: an opened row and its panel, a grid panel, a record
  var READING_HEADS = OPEN_ROW + ", .fn-phone-head, .fn-table > thead, table.world > thead, .fund-axis, .fund-detail[open] > summary, .fn-detail-top, .record-top";
  function coverReadingHeads(top, moved, writes) {
    var heads = [];
    document.querySelectorAll("[data-head-covered]").forEach(function (head) { writes.push(function () { head.removeAttribute("data-head-covered"); }); });
    document.querySelectorAll(READING_HEADS).forEach(function (head) {
      var owner = head.parentElement, bounds = owner.getBoundingClientRect();
      if (!PRERENDERING && bounds.height && bounds.bottom > top && bounds.top < window.innerHeight && getComputedStyle(head).position !== "static") {
        var r = moved.get(head) || head.getBoundingClientRect();
        if (r.height) heads.push({ head: head, bounds: bounds, rect: r, edge: owner.matches(".record") && getComputedStyle(owner).overflowY !== "visible" ? Math.max(top, bounds.top + owner.clientTop) : top });
      }
    });
    heads.forEach(function (current, index) {
      var covered = current.rect.top <= current.edge + 1 && heads.slice(index + 1).some(function (next) {
        return Math.min(current.bounds.right, next.bounds.right) > Math.max(current.bounds.left, next.bounds.left) + 1 &&
          next.rect.top < current.edge + current.rect.height && next.rect.bottom > current.edge;
      });
      if (covered) writes.push(function () { current.head.setAttribute("data-head-covered", ""); });
    });
  }
  function installReadingHeads() {
    var pending = false;
    function update() {
      pending = false;
      var top = barsBottom(), writes = [], moved = new Map();
      if (!PRERENDERING) ROOT.style.setProperty("--bars-bottom", top + "px");
      function move(head, owner, enabled, edge) {
        var r = head.getBoundingClientRect(), bounds = owner.getBoundingClientRect(), style = getComputedStyle(head);
        var old = style.transform === "none" ? 0 : head.readingShift || 0;
        var shift = enabled && style.position !== "static" && r.height ? stickyShift(r.top - old, bounds.bottom, r.height, edge == null ? top : edge) : 0;
        moved.set(head, { top: r.top - old + shift, bottom: r.bottom - old + shift, height: r.height });
        writes.push(function () { head.readingShift = shift; head.style.setProperty("--sticky-shift", shift + "px"); });
      }
      document.querySelectorAll(".fn-scroll, .table-scroll > .scroll").forEach(function (scroll) {
        var table = scroll.querySelector("table"), head = table && table.tHead; if (!head) return;
        move(head, table, !scroll.classList.contains("fits"));
        var height = head.getBoundingClientRect().height;
        writes.push(function () { scroll.style.setProperty("--reading-head-height", height + "px"); });
      });
      document.querySelectorAll(".fn-scroll").forEach(function (view) {
        var detail = view.querySelector(".fn-detail"), head = detail && detail.querySelector(".fn-detail-top");
        if (head) move(head, detail, view.matches(":not(.fits)"));
      });
      document.querySelectorAll(".fn-phone, .fund-list, " + OPEN_ITEM + ", .fn-detail, .fund-detail[open]:not(.fund-item > *), .record:not([hidden])").forEach(function (owner) {
        var head = owner.querySelector(":scope > .row-head, :scope > .fn-phone-head, :scope > .fund-axis, :scope > .fn-detail-top, :scope > summary, :scope > .record-top");
        if (head) { var height = head.getBoundingClientRect().height; writes.push(function () { owner.style.setProperty("--reading-head-height", height + "px"); }); }
        if (owner.matches(".record")) {
          move(head, owner, getComputedStyle(owner).overflowY !== "visible", Math.max(top, owner.getBoundingClientRect().top + owner.clientTop));
        }
      });
      coverReadingHeads(top, moved, writes);
      writes.forEach(function (write) { write(); });
    }
    function schedule() { if (!pending) { pending = true; requestAnimationFrame(update); } }
    window.addEventListener("scroll", schedule, { capture: true, passive: true }); window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("afterprint", schedule);
    var watch = new ResizeObserver(schedule);
    document.querySelectorAll("main, .fn-phone, .fund-list, .fn-table, table.world, .secnav, .group-nav").forEach(function (node) { watch.observe(node); });
    document.addEventListener("toggle", schedule, true); document.fonts.ready.then(schedule); schedule();
  }
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function fmtDate(s) {
    if (!s) return "";
    var p = s.split("-");
    return p.length === 3 ? (+p[2]) + " " + MON[+p[1] - 1] + " " + p[0] : p.length === 2 ? MON[+p[1] - 1] + " " + p[0] : p[0];
  }
  function dated(s, relation) { return el("span", "date-text", (relation ? relation + " " : "") + fmtDate(s)); }
  function nonbreakingDates(s) { return s.replace(/\b(?:\d{1,2} (?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?: \d{4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?) \d{4})\b/g, function (date) { return date.replace(/ /g, "\u00a0"); }); }
  function saveText(name, text, type) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  var CONF = { indirect: ["indirect or secondary", "Not stated directly in a primary source; taken from secondary sources or read indirectly from a primary one."], secondary_sources: ["secondary sources", "Not stated directly in a primary source; taken from secondary sources or read indirectly from a primary one."], press_report: ["press report", "From a press report, not confirmed in a primary source."], our_estimate: ["our estimate", "Our own estimate or calculation from reported figures."] };
  var STATUS_CONF = { medium: ["medium confidence", "This status rests on indirect primary evidence or several secondary accounts."], low: ["low confidence", "This status rests on a single secondary source."] };
  var COMMITMENT_WORDS = { adopted: "adopted", announced: "announced", proposed: "proposed" };
  function term(label, definition, cls, href) { var t = el(href ? "a" : "abbr", "g" + (cls ? " " + cls : ""), label); if (href) t.href = href; t.tabIndex = 0; t.setAttribute("aria-description", definition); return t; } // the label is the name; its definition, the description, is also the tip
  function info(text, id) { var b = el("button", "info"), letter = el("span", "info-letter", "i"); letter.setAttribute("aria-hidden", "true"); b.appendChild(letter); b.type = "button"; b.dataset.tip = text; b.setAttribute("aria-label", "About this: " + text); if (id) b.id = id; return b; }
  function infoAfterHeading(h, button) { var line = el("div", "head-line"); h.parentNode.insertBefore(line, h); line.appendChild(h); line.appendChild(button); return button; }
  function confidence(label, definition) { return term(label, definition, "conf val"); }
  function confTerms(qualifiers) { return qualifiers.map(function (q) { var k = Object.keys(CONF).filter(function (c) { return CONF[c][0] === q; })[0]; return k ? confidence(CONF[k][0], CONF[k][1]) : q; }); } // a producer qualifier that names a source type carries its definition
  function confTag(r) { var x = CONF[r.confidence === "medium" ? "indirect" : r.confidence === "low" ? r.figure_source : ""]; return x ? confidence(x[0], x[1]) : null; }
  var NAMED_AFTER = /^[ \u00a0]\((?:the )?(?:(?!(?:see|in|under|by|at|to|from|with|for|of|as|the)\b)[\w-]+ ){0,6}?(?:agency|authority|institute|centre|center|department|ministry|office|organisation|organization|laboratory|council|commission|committee|regulator|foundation|company|network|association|university|administration|board|service)(?:[,;)]| (?:for|of|on)\b)/i;
  var NAMED_BEFORE = /(^|[^\p{L}])\p{Lu}[\p{L}-]+[ \u00a0]\($/u;
  var INLINE_TEXT = /^(A|ABBR|B|BDI|BDO|CITE|CODE|DATA|DFN|EM|I|KBD|MARK|Q|S|SAMP|SMALL|SPAN|STRONG|SUB|SUP|TIME|U|VAR)$/;
  var WHOLE_NAMES = {}; // glossary term -> the recorded names that hold it and more ("Ministry of Science and ICT"): nameWholes
  function inWholeName(term, before, after) {
    before = before.replace(/\u00a0/g, " "); after = after.replace(/\u00a0/g, " ");
    return (WHOLE_NAMES[term] || []).some(function (parts) {
      return before.endsWith(parts[0]) && after.startsWith(parts[1]) && !/[\p{Lu}\d]$/u.test(before.slice(0, before.length - parts[0].length)) && !/^[\p{Ll}\d]/u.test(after.slice(parts[1].length));
    });
  }
  var NAMED_AISI = null; // a state's name before AISI makes it a name ("UK AISI"): set from the records (nameAisiPlaces)
  function shownText(n) { return n.nodeType === 3 ? n.nodeValue : n.nodeType !== 1 || n.hidden || n.matches("details, .vh, script, style") ? "" : [].map.call(n.childNodes, shownText).join(""); }
  function proseBeside(node, side) {
    for (var n = node, text = ""; text.length < 60;) {
      var beside = n[side];
      if (!beside) { if (!INLINE_TEXT.test(n.parentNode.tagName)) break; n = n.parentNode; continue; }
      if (beside.nodeType === 1 && !INLINE_TEXT.test(beside.tagName)) break;
      text = side === "nextSibling" ? text + shownText(beside) : shownText(beside) + text; n = beside;
    }
    return text;
  }
  var TERM_SCOPE = "#record, .fn-detail, .fund-detail, #world-eu > tr, #world-rows > tr, main section";
  function glossify(root, G) {
    var keys = Object.keys(G || {}).sort(function (a, b) { return b.length - a.length; });
    if (!keys.length) return;
    var re = new RegExp("(^|[^A-Za-z0-9-])(" + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(?![A-Za-z0-9-])", "g");
    var parents = new Set();
    [].forEach.call(root.querySelectorAll("abbr.g[data-gl]"), function (a) { parents.add(a.parentNode); a.replaceWith(document.createTextNode(a.textContent)); });
    parents.forEach(function (p) { p.normalize(); });
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.parentNode.closest("abbr, a, button, option, select, script, style, .conf, .quotation, .original, .source-title, .panel-identity, .vh, h1, h2, h3, h4, h5, h6") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    function scopeOf(node) { return (!STATE_PAGES && node.parentNode.closest(TERM_SCOPE)) || root; }
    function foldsOf(node, box) {
      var folds = [];
      for (var from = node, p = node.parentNode; p && p !== box; from = p, p = p.parentNode) if (p.hidden || (p.tagName === "DETAILS" && from.tagName !== "SUMMARY")) folds.push(p);
      return folds;
    }
    var uses = new Map();
    function usesIn(box) {
      if (!uses.has(box)) uses.set(box, [].filter.call(box.querySelectorAll("abbr.g:not(.val)"), function (a) { return scopeOf(a) === box && !a.closest(".vh"); }).map(function (a) { return { term: a.textContent.trim(), at: a, folds: foldsOf(a, box) }; }));
      return uses.get(box);
    }
    nodes.forEach(function (n) {
      var t = n.nodeValue, last = 0, m, frag = null, parent = n.parentNode, box = scopeOf(n); re.lastIndex = 0;
      while ((m = re.exec(t))) {
        var name = m[2], ex = G[name];
        if (typeof ex === "object") { var host = parent.closest("[data-j]"); ex = host ? ex[host.dataset.j] : null; }
        if (!ex) continue;
        var start = m.index + m[1].length, before = proseBeside(n, "previousSibling") + t.slice(0, start), after = t.slice(start + name.length) + proseBeside(n, "nextSibling");
        if (/[A-Z].*[A-Z]/.test(name) && /^[ \u00a0]([A-Z\u00c0-\u00de]|\([A-Z]{3,}\))/.test(after) || name === "AISI" && NAMED_AISI && NAMED_AISI.test(before) || inWholeName(name, before, after)) continue;
        if (usesIn(box).some(function (use) { return use.term === name && (use.at.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING) && use.folds.every(function (fold) { return fold.contains(n); }); })) continue;
        usesIn(box).push({ term: name, at: parent, folds: foldsOf(n, box) });
        var spelt = ex.split(/[;(]|\.(?=\s|$)/)[0].trim().toLowerCase(); // the name up to its first sentence end, commas included ("Innovation, Science and ...")
        if (before.toLowerCase().endsWith(spelt + " (") || NAMED_AFTER.test(after) || before.endsWith("(") && after[0] === ")" && NAMED_BEFORE.test(before)) continue;
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(t.slice(last, start)));
        var ab = el("abbr", "g", name); ab.setAttribute("aria-description", ex); ab.dataset.gl = ""; ab.tabIndex = 0; // the abbreviation is the name; its expansion, the description, is also the tip; data-gl marks it as this function's, which a rerun takes out first
        frag.appendChild(ab); last = start + name.length;
      }
      if (frag) { frag.appendChild(document.createTextNode(t.slice(last))); replaceText(n, frag); }
    });
  }
  var PRINT_FOLDS = "details:not([open], .cols, .download-menu)";
  var PRINT_HEADS = ".fn-phone-head, .fund-axis";
  function printedText(node, without) {
    var copy = node.cloneNode(true); copy.querySelectorAll(".cites, .vh" + (without ? ", " + without : "")).forEach(function (n) { n.remove(); });
    return copy.textContent.replace(/\u2060/g, "").replace(/\s+/g, " ").trim();
  }
  function pageAddress() { var given = document.querySelector("#cite .url"); return given ? given.href : location.origin + location.pathname; }
  function printedAddress() { return pageAddress().replace(/^https?:\/\//, ""); }
  function glance(table, room) {
    var grid = el("table"), head = el("thead"), heads = table.querySelectorAll("thead th"), eu = !!table.querySelector("thead .who-eu"), cut = false, met = {}, led = {}, reached = null;
    grid.appendChild(head).appendChild(el("tr")); heads.forEach(function (h) { var cell = el("th", h.className, printedText(h)); cell.scope = "col"; head.firstChild.appendChild(cell); });
    var sheet = eu ? { other: heads.length > 4 ? 26 : 42, eu: 22 } : { other: heads.length > 4 ? 40 : 54 }, paper = !room; room = room || sheet;
    function shorter(name, room, seen) { var short = /\(([^()]{2,16})\)$/.exec(name); return short && name.length > room && (seen || met)[name] ? short[1] : name; } // a name too long for the line: in full once, then by its abbreviation
    function names(cell, out, room, sheet) {
      var lines = [].slice.call(cell.querySelectorAll(".who-name")), used = 0, shown = 0;
      if (!lines.length) { out.appendChild(cell.querySelector(".who-status").cloneNode(true)); return; }
      var laws = lines.filter(function (line) { return line.closest(".who-pending"); }), bodies = lines.filter(function (line) { return laws.indexOf(line) < 0; });
      function said(line) { return printedText(line, ".who-word, .who-tag, .who-reach"); }
      function over(line) { return Math.max(0, shorter(said(line), sheet, led).length - sheet); }
      bodies.sort(function (a, b) { return !!b.querySelector(".fn-activity") - !!a.querySelector(".fn-activity") || over(a) - over(b); }); // a body at work first, so that the one name shown does not stand for less than the rest; then one whose name fits a line of the sheet, or is least over it: screen and paper name the same body first
      if (bodies.length) led[said(bodies[0])] = true;
      bodies.some(function (line, n) {
        var name = said(line), item = el("span", "print-body"), mark = line.querySelector(".fn-mark");
        var full = name; name = shorter(name, room);
        if (n && (n > 2 || used + name.length + (paper ? n < bodies.length - 1 ? " and 9 more" : "" : line.dataset.reach || "").length > room)) return true;
        met[full] = true;
        if (mark) item.appendChild(mark.cloneNode(true));
        item.appendChild(document.createTextNode(name)); out.appendChild(item); if (line.dataset.reach) { reached = line.dataset.reach; if (paper) item.appendChild(document.createTextNode("*")); else out.appendChild(el("span", "who-word", " " + reached)); } out.appendChild(document.createTextNode(" ")); used += name.length + 4; shown += 1; return false;
      });
      function more(parent, n, reach) { cut = true; parent.appendChild(el("span", "who-word glance-more", "and " + n + " more")); if (reach) { reached = reach; parent.lastChild.textContent += paper ? "*" : ", " + reach; } }
      var rest = bodies.slice(shown), reach = rest.length && rest.every(function (line) { return line.dataset.reach === rest[0].dataset.reach; }) && rest[0].dataset.reach;
      if (rest.length) { more(out, rest.length, reach); out.appendChild(document.createTextNode(" ")); }
      laws.forEach(function (line) { // whom a law not yet passed names does not have the role: apart from the others, and in no number of theirs
        var item = out.appendChild(el("span", "print-body glance-law")), others = Number(line.dataset.bodies || 1) - 1, short = eu || bodies.length;
        item.appendChild(el("span", "who-word", printedText(line.closest(".who-pending").querySelector(".who-status")) + ": ")); item.appendChild(document.createTextNode(short ? shorter(line.dataset.first, room) : said(line)));
        if (short) met[line.dataset.first] = true;
        if (short && others) { item.appendChild(document.createTextNode(" ")); more(item, others); }
      });
    }
    table.querySelectorAll("tbody > tr").forEach(function (row) {
      var line = el("tr", row.className), label = el("th", null, printedText(row.querySelector("th"))); label.scope = row.matches(".who-lane") ? "rowgroup" : "row"; line.appendChild(label); if (row.matches(".who-lane")) grid.appendChild(el("tbody")); grid.lastChild.appendChild(line);
      if (row.matches(".who-lane")) { label.colSpan = heads.length; return; }
      if (row.id) line.dataset.row = row.id;
      row.querySelectorAll("td").forEach(function (cell) {
        var out = el("td", cell.className), key = cell.dataset.col, status = cell.querySelector(".who-status, .who-none");
        if (room[key]) names(cell, out, room[key], sheet[key]); else if (key === "peer") out.textContent = printedText(cell).split(".")[0]; else if (status) out.appendChild(status.cloneNode(true));
        line.appendChild(out);
      });
    });
    return { grid: grid, cut: cut, reached: reached };
  }
  function printedOverview(table) {
    var box = el("section", "state-section print-overview"), heads = table.querySelectorAll("thead th"), eu = table.querySelector("thead .who-eu a");
    var made = glance(table), cut = made.cut;
    box.appendChild(el("h2", null, "At a glance")); box.appendChild(made.grid);
    var notes = box.appendChild(el("div", "print-notes small")), legend = document.querySelector("#coverage .who-legend"), count = document.querySelector("#coverage .who-count");
    if (legend) { legend = notes.appendChild(legend.cloneNode(true)); legend.querySelectorAll(".who-later").forEach(function (said) { said.remove(); }); /* the last line says so */ if (made.reached) legend.appendChild(el("span", null, " * " + made.reached + ".")); } if (count) notes.appendChild(el("p", null, eu ? printedText(count).split(". ")[0] + "." : printedText(count)));
    var later = !!document.querySelector("#coverage .who-legend .who-later");
    var last = [];
    if (cut || later) last.push("All bodies" + (later ? ", and the dates from which some duties apply," : "") + " are under \u201c" + printedText(document.querySelector("#coverage > h2, #coverage h2")) + "\u201d.");
    if (eu) last.push("More on the EU's bodies: " + euAddress(eu) + "."); // on the screen the line before the table leads there
    if (last.length) notes.appendChild(el("p", null, last.join(" ")));
    return box;
  }
  function printedKey(cites) {
    var at = function (sel) { return cites.closest(sel); }, box = at(".who-body");
    if (box && box.querySelector(".who-name")) return [].map.call(box.querySelectorAll(".who-name"), function (n) { return printedText(n, ".who-word, .who-tag, .who-reach"); }).join(", ");
    if ((box = at(".who-eu, .who-institute"))) return box.dataset.label;
    if ((box = at(".who-checked"))) return printedText(box.querySelector("summary"));
    if ((box = at(".authority-head"))) return printedText(box);
    if ((box = at(".body-group li"))) return printedText(box.querySelector(".body-name") || box, ".det, .designation-note, details").replace(/[\s:]+$/, "");
    if ((box = at(".authority-list > li"))) return printedText(box, ".designation-note, .det").replace(/[\s:]+$/, "");
    if ((box = at("[data-record='funding']")) && box.querySelector(".budget-amount")) return printedText(box.querySelector(".budget-amount"));
    if ((box = at(".setup-table p")) && box.firstElementChild) return printedText(box.firstElementChild).replace(/:$/, "");
    if ((box = at(".partner-line")) && (box = [].filter.call(box.querySelectorAll(".partner-name"), function (name) { return name.contains(cites) || name.compareDocumentPosition(cites) & 4; }).pop())) return printedText(box); // a line can name a ministry, then its institute
    if ((box = at(".step-body")) && box.querySelector(".development-date")) return printedText(box.querySelector(".development-date"));
    if ((box = at(".state-head .row"))) return printedText(box.firstElementChild);
    var block = at("p, li, td, .claim, .fund-value, .qualifiers, .v") || cites.parentNode, before = [].filter.call(block.querySelectorAll(".cites"), function (c) { return c.compareDocumentPosition(cites) & 4; }).pop();
    function since(start) {
      var range = document.createRange(), part = el("div"); range.setStart(start ? start.parentNode : block, start ? [].indexOf.call(start.parentNode.childNodes, start) + 1 : 0); range.setEndBefore(cites); part.appendChild(range.cloneContents());
      return printedText(part, "summary, .fn-mark").replace(/^[\s.,;:)\u00b7]*(?:and |or )?/, "");
    }
    var words = (since(before) || since(null)).split(" "), key = words.slice(0, 7).join(" ");
    return words.length > 7 ? key.replace(/[,;:.]$/, "") + "\u2026" : key.replace(/[.,;:]$/, "");
  }
  function printedAgain(title) {
    if (/^Regulation \(EU\) 2024\/1689\b/.test(title)) return "AI Act";
    var kind = "((?:[A-Z][a-z]+ )?(?:Act|Law|Decree|Decree-Law|Decision|Regulation|S\\.I\\.)(?: \\((?:EU|EC)\\))?)", article = /, (Article [\w-]+(?:\([\w]+\))*)/.exec(title);
    var act = new RegExp("^" + kind + " ?([Nn]o\\. ?[\\d/]+|\\d+/\\d+|of \\d+ [A-Z][a-z]+ \\d{4})").exec(title) || new RegExp("^" + kind + " .* (\\d+/\\d{4})$").exec(title);
    if (act) return act[1] + " " + act[2] + (article ? ", " + article[1] : "");
    var words = title.split(" ");
    return words.length > 8 ? words.slice(0, 6).join(" ").replace(/[,;:.]$/, "") + "\u2026" : title;
  }
  function euAddress(link) { return printedAddress().replace(/[^/]*$/, link.getAttribute("href").replace(/^.*\//, "")); }
  function printedSources(list) {
    var out = el("div", "print-sources"), eu = document.querySelector("#who-table thead .who-eu a"), entries = {}, shorts = {}, title = null, group = null, lines = {}, told = {};
    list.forEach(function (li) { var id = li.dataset.sourceId, short = printedAgain(printedText(li.querySelector(".source-title"))); entries[id] = li; (shorts[short] = shorts[short] || []).push(id); });
    document.querySelectorAll("#state-name, .state-head:not(:has(.state-key)) > .status-note .cites, .state-opening .cites, .state-key .cites, .state-head > .found-note .cites, main .state-section h2, main .state-section :is(h3:not(.who-detail), .gl, .work-name, th[scope='row'], .cites)").forEach(function (n) {
      if (n.matches("h1, h2")) {
        title = el("h3", null, n.closest("#sources") ? "How we searched" : n.closest("#why") ? printedText(document.querySelector(".state-status")) : printedText(n)); group = null; lines = {}; told = {};
        if (n.closest("#coverage") && eu) { out.appendChild(title); out.appendChild(el("p", null, "Sources for the other bodies at EU level: " + euAddress(eu))); } // on this page they stand by name and role only
        if (n.closest("#sources")) { out.appendChild(title); document.querySelectorAll("#how > p:not(.gl, .how-dates)").forEach(function (said) { out.appendChild(el("p", null, printedText(said))); }); } // the search stands with its sources, as the list's last part; the date of the data is at the head of each sheet
        return;
      }
      if (!n.matches(".cites")) { if (n.closest("#sources")) return; group = { box: n.closest(".work-row, tr") || n.parentNode, text: printedText(n), drawn: false }; return; }
      if (title && !title.parentNode) out.appendChild(title);
      if (group && !group.box.contains(n)) { group = null; lines = {}; }
      if (group && !group.drawn) { out.appendChild(el("h4", null, group.text)); group.drawn = true; lines = {}; }
      var key = printedKey(n) || (group || { text: title.textContent }).text, line = lines[key];
      if (!line) { line = lines[key] = { node: el("p"), ids: {} }; line.node.appendChild(el("b", null, key + (/\u2026$/.test(key) ? "" : ":"))); out.appendChild(line.node); }
      n.querySelectorAll("a.cn").forEach(function (a) {
        var id = a.dataset.sourceId, entry = entries[id] && entries[id].cloneNode(true); if (!entry || line.ids[id]) return; line.ids[id] = true;
        entry.querySelectorAll(".sep-gap:not(:has(+ .source-mark)), .original, .reread, .source-quotes, .trailing-qualifier:not(.source-mark)").forEach(function (x) { if (x.matches(".original, .source-quotes") && x.previousSibling) x.previousSibling.remove(); x.remove(); });
        var item = el("span", "print-source"), named = entry.querySelector(".source-title"), again = told[id] && printedAgain(printedText(named)), short = again && shorts[again].length === 1 && again;
        if (short) named.textContent = short;
        else named.textContent = printedText(named).replace(/^Regulation \(EU\) 2024\/1689/, "$& (AI Act)");
        item.dataset.source = id; item.append.apply(item, short ? [named] : [].slice.call(entry.childNodes)); told[id] = true; // in full once in each section
        line.node.appendChild(document.createTextNode(" ")); line.node.appendChild(item);
      });
    });
    var end = out.appendChild(el("div", "print-end")); end.appendChild(document.getElementById("cite").cloneNode(true)).removeAttribute("id");
    end.appendChild(el("p", null, [].map.call(document.querySelectorAll("#foot > p"), function (line) { return [].filter.call(line.querySelectorAll(".meta-item"), function (item) { return !item.querySelector("a"); }).map(function (item) { return printedText(item) + "."; }).join(" ") || printedText(line); }).join(" ")));
    return out;
  }
  function printedState() {
    var added = [], table = document.querySelector("#who-table .who-table"), sources = document.getElementById("sources"), root = document.documentElement;
    if (!document.querySelector(".state-page") || !sources) return added;
    if (table) { var overview = printedOverview(table), why = document.getElementById("why"); if (why) why.after(overview); else document.querySelector("main .state-section").before(overview); added.push(overview); }
    var address = el("a", null, printedAddress()), place = el("p", "print-address", "Sources with links: "); address.href = pageAddress(); place.appendChild(address); document.querySelector(".topbar .measure").appendChild(place); added.push(place);
    var list = printedSources(sources.querySelectorAll("li[data-source-id]")); sources.appendChild(list); root.dataset.print = "statements"; added.push(list, { remove: function () { delete root.dataset.print; } }); // the styles then leave out the numbers
    var outputs = document.getElementById("outputs"), all = outputs && [].filter.call(outputs.querySelectorAll("a"), function (a) { return /^All \d+ publications$/.test(printedText(a)); })[0];
    if (all) { var part = el("a", "print-part", "latest " + outputs.querySelectorAll(".publication-row").length + " of " + /\d+/.exec(all.textContent)[0]); part.href = all.href; outputs.querySelector("h2").appendChild(part); added.push(part); }
    document.querySelectorAll("main details > summary").forEach(function (summary) {
      var last = summary.lastChild, words = last && last.nodeType === 3 && last.data;
      if (words && / \(\d+\)$/.test(words)) { last.data = words.replace(/ \(\d+\)$/, ""); added.push({ remove: function () { last.data = words; } }); }
    });
    return added;
  }
  function printFolds() {
    var opened = [], wrapped = [], added = [];
    window.addEventListener("beforeprint", function () {
      document.querySelectorAll(PRINT_FOLDS).forEach(function (fold) { opened.push(fold); fold.open = true; });
      document.querySelectorAll(PRINT_HEADS).forEach(function (head) { if (head.closest(".print-head")) return; var box = el("div", "print-head"); head.before(box); box.appendChild(head); wrapped.push(box); });
      added = printedState();
    });
    window.addEventListener("afterprint", function () {
      opened.forEach(function (fold) { fold.open = false; }); opened = [];
      wrapped.forEach(function (box) { box.replaceWith(box.firstChild); }); wrapped = [];
      added.forEach(function (box) { box.remove(); }); added = [];
    });
  }
  function openHashFolds() {
    function open() {
      var id = location.hash.slice(1), opened = false;
      try { id = decodeURIComponent(id); } catch (e) { /* a malformed escape ("#100%") stays as written */ }
      var target = id && document.getElementById(id);
      for (var n = target; n; n = n.parentElement) if (n.tagName === "DETAILS" && !n.open) { n.open = true; opened = true; } /* a link to a fold opens it too (a Functions row, item 37) */
      if (opened) target.scrollIntoView();
    }
    window.addEventListener("hashchange", open); open();
  }
  function replaceText(n, frag) {
    var parent = n.parentNode, shown = getComputedStyle(parent).display;
    if (/flex|grid/.test(shown)) { var whole = document.createElement("span"); whole.appendChild(frag); frag = whole; }
    parent.replaceChild(frag, n);
  }
  var tip = null, tipFor = null, tipFromFocus = false, restoringTipFocus = false;
  var fnCellTip = null, fnGroupTip = null;
  function evCard(o) {
    var box = el("div", "fn-tip-card ev-card"), head = el("p", "ev-tip-head");
    head.appendChild(el("strong", "ev-tip-country", o.country)); head.appendChild(el("span", "ev-tip-item", o.body + " \u00b7 " + o.fn)); box.appendChild(head);
    if (o.status) box.appendChild(o.status);
    if (o.entry) { o.entry.classList.add("ev-tip-entry"); box.appendChild(o.entry); } else if (o.definition) box.appendChild(el("p", "ev-tip-definition", o.definition));
    if (o.access) box.appendChild(o.access);
    var foot = o.foot || (o.count === null || o.count === undefined ? "" : o.count > 1 ? "Click for all " + o.count + " entries and their quotes" : o.count === 1 ? "Click for the entry and its quote" : "Click for the evidence");
    if (foot) { box.appendChild(el("hr", "ev-tip-rule")); box.appendChild(el("p", "ev-tip-foot", foot)); }
    return box;
  }
  function evShortDate(status, date) {
    var plain = function (text) { return text.replace(/\s+/g, " ").trim(); };
    return [].some.call(status.querySelectorAll(".meta-item"), function (n) { return plain(n.textContent).replace(/^(?:since|assigned|proposed) /, "") === plain(date); }) ? "" : date;
  }
  function bindArrow(x) {
    var walker = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), last = null;
    while (walker.nextNode()) if (walker.currentNode.textContent.trim() && !walker.currentNode.parentElement.closest(".vh")) last = walker.currentNode;
    if (!last) return;
    var text = last.textContent.replace(/\s+$/, ""), cut = Math.max(text.search(/\S+$/), text.length - 6);
    var tail = el("span", "ext-tail", text.slice(cut));
    last.textContent = text.slice(0, cut); last.parentNode.insertBefore(tail, last.nextSibling);
  }
  var tipTimer = 0, TIP_LINGER = 300, tipY = 0;
  function hideTip() { clearTimeout(tipTimer); if (tip) tip.hidden = true; if (tipFor && tipFor.hasAttribute("aria-expanded") && linkedTip(tipFor)) tipFor.setAttribute("aria-expanded", "false"); tipFor = null; tipFromFocus = false; }
  function hideTipSoon() { if (tipFromFocus) return; clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, TIP_LINGER); }
  function linkedTip(ab) { return ab.matches(".cite-group, a[data-tip-link][href]"); }
  function focusTipTrigger(trigger) { restoringTipFocus = true; trigger.focus({ preventScroll: true }); restoringTipFocus = false; }
  function showTip(ab, fromFocus) {
    if (!tip) { tip = document.createElement("div"); tip.id = "tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true; document.body.appendChild(tip);
      tip.addEventListener("mouseenter", function () { clearTimeout(tipTimer); });
      tip.addEventListener("mouseleave", function (e) { if (!(e.relatedTarget && tipFor && tipFor.contains(e.relatedTarget))) hideTipSoon(); }); }
    if (ab.matches(".fn-cell, .fn-unfound") && !fnCellTip) return; // before the grid is drawn a cell has no popover
    if (tipFor && tipFor !== ab) hideTip();
    clearTimeout(tipTimer); tipFor = ab; tipFromFocus = !!fromFocus; tipY = window.scrollY;
    var citeSources = ab.matches(".cite-group") ? [].slice.call(ab.parentNode.querySelectorAll("a.cn")) : ab.matches(".cites > a.cn") ? [ab] : null;
    tip.textContent = citeSources ? "" : tipText(ab); tip.hidden = false;
    tip.setAttribute("role", linkedTip(ab) ? "dialog" : "tooltip"); tip.removeAttribute("aria-label");
    if (linkedTip(ab)) { tip.setAttribute("aria-label", ab.getAttribute("aria-label") || ab.textContent); ab.setAttribute("aria-expanded", "true"); ab.setAttribute("aria-controls", "tip"); }
    tip.className = ab.matches('.quote-text') ? 'quote-tip' : '';
    var cellCard = ab.matches(".fn-cell, .fn-unfound") ? fnCellTip(ab) : ab.matches(".fn-pips") && fnGroupTip ? fnGroupTip(ab) : null;
    if (cellCard) { tip.textContent = ""; tip.className = "fn-tip"; tip.appendChild(cellCard); }
    if (citeSources) {
      var list = el("ol", "tip-sources quiet-links"); list.setAttribute("role", "list");
      citeSources.forEach(function (source) {
        var name = source.getAttribute("aria-label") || "", title = source.dataset.tip || name.replace(/^Source \d+: /, "").replace(/, opens in a new tab$/, "");
        var item = el("li"), link = el("a", "source-title", source.textContent + ". " + title);
        link.href = source.href; link.dataset.sourceId = source.dataset.sourceId;
        link.setAttribute("aria-label", name);
        if (source.dataset.tipSub) { var detail = el("span", "tip-sub", source.dataset.tipSub); bindArrow(detail); link.appendChild(detail); }
        if (source === ab) link.tabIndex = -1; // a lone citation's tip is a tooltip: its link is the citation itself
        item.appendChild(link); list.appendChild(item);
      });
      tip.appendChild(list); externalLinks(tip);
    }
    var tipLink = ab.matches("a[data-tip-link][href]");
    if (!citeSources && (ab.dataset.tipSub || tipLink)) { // explanatory links keep their destination in the touch tip
      var parts = ab.dataset.tipSub ? ab.dataset.tipSub.split(" · ") : [tipLink ? ab.dataset.tipLink : hostOf(ab.href)], sub = el("span", "tip-sub"), external = "tipExt" in ab.dataset;
      if ((external || tipLink) && ab.href) { var go = el("a", "", parts.pop()); go.href = ab.href; if (external) { go.target = "_blank"; go.rel = "noopener"; go.tabIndex = -1; } parts.push(go); }
      sub.appendChild(separated(parts)); if (external) bindArrow(sub); tip.appendChild(sub); }
    placeTip(ab);
  }
  function placeTip(ab) {
    tip.style.left = "0px"; tip.style.top = "0px"; // measure at full available width, not the previous position
    var r = tipAnchor(ab), w = tip.offsetWidth, h = tip.offsetHeight, vw = document.documentElement.clientWidth;
    var gap = 4, x = Math.max(16, Math.min(r.left + (r.width - w) / 2, vw - 16 - w)), y = r.bottom + gap + h > window.innerHeight ? Math.max(gap, r.top - gap - h) : r.bottom + gap;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  function tipAnchor(ab) {
    var r = ab.getBoundingClientRect(), box = ab.matches(".smark.value") && ab.closest(".v, td");
    if (!box) return r;
    var range = document.createRange(); range.selectNodeContents(box); var b = range.getBoundingClientRect();
    return { left: r.left, width: r.width, top: r.top, bottom: Math.max(r.bottom, b.bottom) };
  }
  var TIPSEL = "abbr.g, [data-tip], [aria-description], .cite-group, .fn-cell, .fn-unfound";
  function tipText(n) { var own = n.dataset.tip || n.getAttribute("aria-description"), ref = !own && /\bstatus-word\b/.test(n.className) && n.getAttribute("aria-describedby"), home = ref && document.getElementById(ref); return own || (home ? home.textContent : ""); }
  var touchInput = false, CONTROL = "a[href], button, summary, input, select, textarea, .tgt";
  document.addEventListener("pointerdown", function (e) { touchInput = e.pointerType === "touch"; tipFromFocus = false; }, { capture: true });
  document.addEventListener("keydown", function () { touchInput = false; }, { capture: true });
  ["pointerover", "pointermove"].forEach(function (type) { document.addEventListener(type, function (e) {
    if (e.pointerType !== "mouse") return;
    touchInput = false;
    if (tipFromFocus && type === "pointermove" && (e.movementX || e.movementY)) {
      tipFromFocus = false;
      var ab = e.target.closest && e.target.closest(TIPSEL);
      if (tip && tip.contains(e.target)) clearTimeout(tipTimer); else if (ab) showTip(ab); else hideTipSoon();
    }
  }, { capture: true, passive: true }); }); // a real mouse after a touch (emulated mouse events are no pointer events)
  document.addEventListener("mouseover", function (e) { var ab = !touchInput && !tipFromFocus && e.target.closest && e.target.closest(TIPSEL); if (ab) showTip(ab); });
  document.addEventListener("mouseout", function (e) { if (tipFor && e.target.closest && e.target.closest(TIPSEL) === tipFor && !(e.relatedTarget && (tip.contains(e.relatedTarget) || tipFor.contains(e.relatedTarget)))) hideTipSoon(); });
  document.addEventListener("focusin", function (e) {
    if (restoringTipFocus) return;
    if (tip && tip.contains(e.target)) { clearTimeout(tipTimer); tipFromFocus = true; }
    else if (!touchInput && e.target.matches && e.target.matches(TIPSEL)) showTip(e.target, true);
  });
  document.addEventListener("click", function (e) {
    if (tip && e.target instanceof Node && tip.contains(e.target)) { // a link in the tip opens (in a new tab) and the tip goes; on touch a tap on its text closes it
      if (touchInput || e.target.closest("a")) { var trigger = tipFor, held = tip.contains(document.activeElement); hideTip(); if (held && trigger && linkedTip(trigger)) focusTipTrigger(trigger); } // focus returns to the citation, so the tab order resumes there
      return;
    }
    var linked = e.target.closest && e.target.closest(".cite-group, a[data-tip-link][href]");
    if (linked && (touchInput || linked.matches(".cite-group"))) {
      e.preventDefault(); if (touchInput && tipFor === linked && !tip.hidden) hideTip(); else showTip(linked, !touchInput && e.detail === 0); return;
    }
    if ((e.detail || e.target.closest && e.target.closest(".fn-cell")) && e.target.closest && e.target.closest("button[aria-expanded]")) { hideTip(); return; } // a grid cell's popover goes before its detail opens, whatever opened it // a pointer click that opens or closes a row's panel: the row's hover tip would cover the panel's heading (it hid the top of "Korea" in "South Korea")
    var ab = e.target.closest && e.target.closest(TIPSEL); if (!ab) return;
    if (touchInput && ab.matches("a.cn, a[data-tip-link][href]")) { e.preventDefault(); showTip(ab); }
    else if (touchInput ? !ab.closest(CONTROL) || ab.matches(".info") : !ab.closest("a")) showTip(ab, !touchInput && e.detail === 0 && ab === document.activeElement); // keyboard activation keeps the focus tip; on touch a tap on an (i) opens its note; other controls keep their own action
  });
  function enhance(root) { toggleRows(root); glueTerms(root); glossify(root, GLOSSARY); glueYears(root); glueCitations(root); instantTips(root); externalLinks(root); listRoles(root); }
  function toggleRows(root) {
    function fold(n) { return n && n.matches("[data-record-id] > details.more.quiet"); }
    [].slice.call(root.querySelectorAll("[data-record-id] > details.more.quiet + details.more.quiet")).map(function (n) { while (fold(n.previousElementSibling)) n = n.previousElementSibling; return n; })
      .filter(function (first, k, firsts) { return firsts.indexOf(first) === k && !first.parentNode.classList.contains("toggle-row"); }) // each run once, collected before any moves
      .forEach(function (first) {
        var row = el("div", "toggle-row"), run = [first]; while (fold(run[run.length - 1].nextElementSibling)) run.push(run[run.length - 1].nextElementSibling);
        first.before(row); run.forEach(function (n) { row.appendChild(n); });
      });
  }
  var MONTHS = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*";
  var ABBR_WORD = "[A-Z][A-Za-z]*[A-Z][A-Za-z]*", ABBR = ABBR_WORD + "(?:-" + ABBR_WORD + ")*"; // two joined by a hyphen are one ("MY-AISafe")
  var GLUE = new RegExp([
    "\\b(?:" + ABBR + "\\s){1,2}[A-Z][A-Za-z-]+\\b", "\\b" + ABBR_WORD + "-" + ABBR + "\\b",
    "(?<![\\d\u2013-])\\b\\d{1,2}(?:[-\u2013]\\d{1,2})?\\s" + MONTHS + "(?:\\s\\d{4}(?:[-\u2013]\\d{2,4})?)?\\b", "\\b" + MONTHS + "\\s\\d{4}(?:[-\u2013]\\d{2,4})?\\b",
    "(?:[€£$¥₩]|\\b(?:EUR|GBP|USD|CHF|JPY|KRW|SGD|CAD|AUD|INR|NOK|SEK|DKK|PLN|CZK|HUF|RON|BGN|ISK)\\s?)\\d[\\d,.]*(?:[-\u2013]\\d[\\d,.]*)?(?:\\s?(?:bn|m|k|million|billion|thousand)\\b)?",
    "(?<![\\d\u2013-])\\b\\d[\\d,.]*(?:[-\u2013]\\d[\\d,.]*)?\\s(?:million|billion|thousand|staff|people|posts|employees|FTE)\\b"].join("|"), "g");
  function glueTerms(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return /\s|[A-Za-z]-[A-Z]/.test(n.nodeValue) && !n.parentNode.closest("script, style, option, textarea, svg, .cites, .digit-run, .date-text, .nobr-run, .ev-name, input, select") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var t = n.nodeValue, last = 0, m, frag = null; GLUE.lastIndex = 0;
      while ((m = GLUE.exec(t))) {
        if (!/\s|[A-Za-z]-[A-Z]/.test(m[0])) continue; // nothing to hold together
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(t.slice(last, m.index))); frag.appendChild(el("span", "nobr-run", m[0])); last = m.index + m[0].length;
      }
      if (frag) { frag.appendChild(document.createTextNode(t.slice(last))); replaceText(n, frag); }
    });
  }
  function glueYears(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return /\d[-\u2013]\d/.test(n.nodeValue) && !n.parentNode.closest("script, style, option, textarea, svg, .cites, .date-text, .digit-run") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT; } });
    var nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var t = n.nodeValue, re = /\b\d+(?:[-\u2013]\d+)+\b/g, last = 0, m, frag = null;
      while ((m = re.exec(t))) {
        frag = frag || document.createDocumentFragment();
        frag.appendChild(document.createTextNode(t.slice(last, m.index))); frag.appendChild(el("span", "digit-run", m[0])); last = m.index + m[0].length;
      }
      if (frag) { frag.appendChild(document.createTextNode(t.slice(last))); replaceText(n, frag); }
    });
  }
  function listRoles(root) {
    [].forEach.call(root.querySelectorAll("ul, ol"), function (l) { if (!l.hasAttribute("role") && getComputedStyle(l).listStyleType === "none") l.setAttribute("role", "list"); });
  }
  function instantTips(root) {
    [].forEach.call(root.querySelectorAll("[title]"), function (x) {
      if (!x.title) return;
      var image = x.parentElement && x.parentElement.closest('[role="img"]'); // inside one image, whose own name says it all: no name of its own
      if (!image && !x.getAttribute("aria-label") && !x.textContent.trim()) x.setAttribute("aria-label", x.title);
      if (!image && !x.getAttribute("aria-description")) x.setAttribute("aria-description", x.title);
      if (x.getAttribute("aria-description") !== x.title) x.dataset.tip = x.title;
      x.removeAttribute("title");
    });
  }
  document.addEventListener("focusout", function (e) {
    if (tipFor && (e.target === tipFor || tip.contains(e.target)) && e.relatedTarget !== tipFor && !(e.relatedTarget instanceof Node && tip.contains(e.relatedTarget))) hideTip();
  });
  function adjacentTabbable(from, direction) {
    var targets = [].filter.call(document.querySelectorAll("a[href], button, input, select, textarea, summary, [tabindex]"), function (n) {
      return n.tabIndex >= 0 && !n.matches(":disabled") && !n.closest("[inert], .cite-fallback, #tip") && n.checkVisibility({ checkVisibilityCSS: true }) &&
        [].some.call(n.getClientRects(), function (r) { return r.width || r.height; });
    });
    var index = targets.indexOf(from); return index < 0 ? null : targets[index + direction] || null;
  }
  var TIP_HOLDERS = "#record, .fund-detail, .fn-detail, .cols, .download-menu"; // what a second Escape closes
  document.addEventListener("keydown", function (e) {
    if (!tipFor || !tip || tip.hidden) return;
    var trigger = tipFor, interactive = linkedTip(trigger), links = [].slice.call(tip.querySelectorAll('a[href]:not([tabindex="-1"])'));
    if (e.key === "Escape") {
      var inside = tip.contains(document.activeElement), at = document.activeElement, holder = trigger.isConnected && trigger.closest(TIP_HOLDERS);
      if (!trigger.isConnected || !(inside || at === trigger || (holder && holder.contains(at)))) { hideTip(); return; }
      e.preventDefault(); e.stopImmediatePropagation(); hideTip();
      if (inside && interactive) focusTipTrigger(trigger); // focus never stays on a link of a hidden tip
    }
    else if (e.key === "Tab" && interactive && links.length) {
      if (e.target === trigger && !e.shiftKey) { e.preventDefault(); links[0].focus(); }
      else if (e.target === links[0] && e.shiftKey) { e.preventDefault(); focusTipTrigger(trigger); }
      else if (e.target === links[links.length - 1] && !e.shiftKey || e.target === trigger && e.shiftKey) {
        e.preventDefault(); var next = adjacentTabbable(trigger, e.shiftKey ? -1 : 1); hideTip();
        if (next) next.focus(); else focusTipTrigger(trigger);
      }
    }
  }, true);
  document.addEventListener("scroll", function (e) {
    if (!tipFor || (tip && e.target instanceof Node && tip.contains(e.target))) return;
    if (tip.contains(document.activeElement)) { placeTip(tipFor); return; } // a source link inside keeps focus; the list follows its citation
    if (tipFromFocus && tipFor === document.activeElement) showTip(tipFor, true);
    else if (e.target !== document || Math.abs(window.scrollY - tipY) > 8) hideTip();
  }, { passive: true, capture: true });
  window.addEventListener("hashchange", hideTip); window.addEventListener("popstate", hideTip);
  document.addEventListener("pointerdown", function (e) { if (tipFor && !(e.target instanceof Node && (tip.contains(e.target) || tipFor.contains(e.target)))) hideTip(); }, { capture: true });
  function sepGap() { return el("span", "sep-gap", " "); }
  function trailingQualifier(content, className, spoken) {
    var box = el("span", className + " trailing-qualifier"), shown = spoken ? el("span") : box, text = el("span", "qualifier-text");
    text.appendChild(typeof content === "string" ? document.createTextNode(content) : content);
    shown.appendChild(text);
    if (spoken) { shown.setAttribute("aria-hidden", "true"); box.appendChild(shown); box.appendChild(el("span", "vh", " " + spoken)); }
    return box;
  }
  function separated(parts, whole) { // whole: each phrase stays whole (narrow columns)
    var fragment = document.createDocumentFragment();
    parts.filter(function (part) { return typeof part !== "string" || part.trim(); }).forEach(function (part, index) {
      if (index) fragment.appendChild(sepGap());
      var item = el("span", "meta-item"), content = typeof part === "string" ? document.createTextNode(part.trim()) : part;
      if (whole) { var keep = el("span", "meta-tail"); keep.appendChild(content); content = keep; }
      item.appendChild(content); fragment.appendChild(item);
    });
    return fragment;
  }
  function sourceFooter(order, S) {
    var foot = el("div", "foot"), box = el("div", "srcs");
    if (order.length) { box.appendChild(sourceList(order, S, true)); foot.appendChild(box); }
    return foot;
  }
  function correctionUrl(m) { return m.repository + "/issues/new?template=correction.yml"; }
  function correctionLink(j, m) {
    var a = el("a", "correction", "Suggest a correction");
    a.href = correctionUrl(m) + "&title=" + encodeURIComponent("Correction: " + j.name + " (" + j.id + ")") + "&record=" + encodeURIComponent(j.name + " (" + j.id + ")");
    return a;
  }
  function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function savedLinks(root) {
    [].forEach.call(root.querySelectorAll("a.cn"), function (a) { ["data-tip", "data-tip-sub", "data-tip-ext"].forEach(function (n) { a.removeAttribute(n); }); });
    [].forEach.call(root.querySelectorAll("a[data-ext]"), function (a) {
      ["data-ext", "target", "rel"].forEach(function (n) { a.removeAttribute(n); });
      var said = (a.getAttribute("aria-describedby") || "").replace(/\bopens-new-tab\b/, "").trim(); if (said) a.setAttribute("aria-describedby", said); else a.removeAttribute("aria-describedby");
      if (a.classList.contains("cn")) a.setAttribute("aria-label", a.getAttribute("aria-label").replace(/, opens in a new tab$/, ""));
    });
  }
  function externalLinks(root) {
    var canonical = document.querySelector('link[rel="canonical"]'), home = canonical ? new URL(canonical.href).origin : location.origin;
    [].forEach.call(root.querySelectorAll('a[href^="http"]'), function (x) {
      if (x.dataset.ext || x.origin === home || x.origin === location.origin) return; x.dataset.ext = "1"; x.target = "_blank"; x.rel = "noopener";
      if (x.classList.contains("cn")) { x.setAttribute("aria-label", x.getAttribute("aria-label") + ", opens in a new tab"); return; }
      x.setAttribute("aria-describedby", ((x.getAttribute("aria-describedby") || "") + " opens-new-tab").trim()); // one shared description, not a hidden note in every link: the saved page stays inside the 2 MB search engines read
      if (/^\S*[\/.]\S*$/.test(x.textContent.trim())) x.classList.add("url");
      if (!x.matches(".wordmark, .ico, .btn, .dlist a, .state-dl, .section-dl") && !x.querySelector(".ext-tail")) { // a saved link keeps its arrow
        x.classList.add("ext");
        bindArrow(x);
      }
    });
  }
  function svgEl(tag, attrs, parent) { var n = document.createElementNS("http://www.w3.org/2000/svg", tag); Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); }); if (parent) parent.appendChild(n); return n; }
  function statusDrawing(parent, status, x, y, r, outerClass) {
    function n(value) { return +value.toFixed(2); }
    if (status === "none_identified") svgEl("circle", { cx: x, cy: y, r: r * .6, "class": "dot-ground status-none-ground" }, parent);
    if (status === "planned" || status === "proposed") {
      var share = status === "planned" ? 2 / 3 : 1 / 3, top = y + r - 2 * r * share, d = Math.sqrt(r * r - (top - y) * (top - y));
      svgEl("path", { d: "M" + n(x - d) + " " + n(top) + "A" + r + " " + r + " 0 " + (share > .5 ? 1 : 0) + " 0 " + n(x + d) + " " + n(top) + "Z", "class": "status-level" }, parent);
    }
    var kind = status === "established" ? "status-fill" : status === "none_identified" ? "status-none" : "status-ring";
    return svgEl("circle", { cx: x, cy: y, r: status === "none_identified" ? r * .6 : r, "data-layout-r": r, "class": (outerClass ? outerClass + " " : "") + kind }, parent);
  }
  function statusSwatch(status, stop) {
    var sw = el("i", "sw st-" + status + (stop ? " sw-stop" : "")), svg = svgEl("svg", { viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" }, sw);
    statusDrawing(svg, status, 50, 50, stop ? 42 : 46);
    if (stop) [].forEach.call(svg.querySelectorAll("circle"), function (c) { c.setAttribute("r", 42); });
    return sw;
  }
  function fold(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function textRank(text, s) { // 0: starts with s, 1: a word in it does, 2: contains it, -1: not at all
    var t = fold(text), i = t.indexOf(s);
    if (i <= 0) return i;
    for (; i > 0; i = t.indexOf(s, i + 1)) if (!/[a-z0-9]/.test(t.charAt(i - 1))) return 1;
    return 2;
  }
  function matchRank(name, others, s) { // others: [{ text }]; the best rank, with the other text that gave it
    var r = textRank(name, s), best = r < 0 ? null : { rank: r < 2 ? r : 3, via: null };
    others.forEach(function (o) { var k = textRank(o.text, s); if (k < 0) return; k = k < 2 ? 2 : 4; if (!best || k < best.rank) best = { rank: k, via: o }; });
    return best;
  }
  var PALETTE_COMMANDS = [
    ["sections", "both"], ["states", "both"], ["theme", "both"], ["cite", "both"],
    ["pages", "both"], ["works", "both"], ["rules", "both"], ["downloads", "both"], // the rest of the site, from the palette file (siteRows)
    ["regions", "main"], ["data-files", "main"], // the map's region views and the two downloads listed before anything is typed belong to the tracker's page
    ["main-sections", "state"], ["record-json", "state"], ["correction", "state"], ["back", "state"], ["method", "state"], ["feed", "state"]
  ];
  function paletteHas(command, where) { return PALETTE_COMMANDS.some(function (c) { return c[0] === command && (c[1] === "both" || c[1] === where); }); }
  function installPalette(page) {
    var box = $("palette"), q = $("palette-q"), list = $("palette-list"), empty = $("palette-empty");
    if (!box || typeof box.showModal !== "function") return null;
    box.querySelector(".palette-field").appendChild(closeButton(function () { box.close(); })); // the one close control; the dialog returns focus to its opener
    var MAC = ROOT.hasAttribute("data-mac"), rows = [], opts = [], act = -1, opener = null, restore = true, copied = false, pointer = null;
    var said = el("span", "vh"); said.setAttribute("role", "status"); box.appendChild(said);
    var THEME_ROWS = [["light", "Switch to the light theme", "light"], ["dark", "Switch to the dark theme", "dark"], ["system", "Follow the system theme", "system auto"]], THEME_KEYS = "theme mode colour";
    var common = {
      theme: function () {
        if (!CSS.supports("color", "light-dark(white, black)") || !$("theme-toggle")) return [];
        var now = themeNow(); // the two states other than the current one; after a switch the row of the one just left stays current
        return THEME_ROWS.filter(function (x) { return x[0] !== now; }).map(function (x) { return { id: "theme-" + x[0], command: "theme", group: "actions", name: x[1], meta: "Theme: " + THEME_NAME[now], keys: [x[2] + " " + THEME_KEYS], stay: true, keep: "theme-" + now, run: function () { setTheme(x[0]); said.textContent = "Theme: " + THEME_NAME[x[0]]; } }; });
      },
      cite: function () { return $("cite") && $("cite").textContent.trim() ? [{ id: "cite", command: "cite", group: "actions", name: "Copy the citation", meta: copied ? "Copied" : "Cite as", keys: ["cite citation reference doi"], stay: true, run: copyCite }] : []; }
    };
    function fill(keep) {
      var text = q.value, s = fold(text.trim()), groups = {}, unranked = 0;
      Object.keys(page.groups).forEach(function (g) { groups[g] = []; });
      page.rows(text, s, common).forEach(function (it) {
        if (!paletteHas(it.command, page.where)) return;
        if (it.rank == null) {
          var m = s ? matchRank(it.name, [it.note].concat(it.keys).filter(Boolean).map(function (k) { return { text: k }; }), s) : { rank: 0 };
          it.n = unranked++; if (!m) return; it.rank = m.rank;
        }
        groups[it.group].push(it);
      });
      var order = page.order(!!s);
      var best = function (g) { return groups[g].reduce(function (b, r) { return Math.min(b, r.rank); }, 9); };
      if (s) order = order.map(function (g, n) { return [g, n]; }).sort(function (a, b) { return best(a[0]) - best(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
      list.textContent = ""; rows = []; opts = [];
      order.forEach(function (g) {
        if (!groups[g].length) return;
        var wrap = el("div"), label = el("div", "palette-group", page.groups[g]); label.id = "palette-g-" + g; label.setAttribute("role", "presentation");
        wrap.setAttribute("role", "group"); wrap.setAttribute("aria-labelledby", label.id); wrap.appendChild(label);
        groups[g].sort(function (a, b) { return a.rank - b.rank || a.n - b.n; }).forEach(function (it) {
          var o = el("div", "palette-option"); o.id = "palette-" + rows.length; o.setAttribute("role", "option"); o.dataset.n = rows.length; o.dataset.row = it.id; // the row's destination, for the gate
          if (it.status) { var sw = statusSwatch(it.status); sw.setAttribute("aria-hidden", "true"); o.appendChild(sw); }
          var name = el("span", "sname", it.name); if (it.note) { name.appendChild(document.createTextNode(" ")); name.appendChild(el("span", "pnote", it.note)); } o.appendChild(name);
          if (it.tally) { var c = el("span", "small"), es = statusSwatch("established"); es.setAttribute("aria-hidden", "true"); c.appendChild(es); c.appendChild(document.createTextNode(it.tally[0] + " of " + it.tally[1])); o.appendChild(c); }
          else if (it.meta) o.appendChild(el("span", "small", it.meta));
          if (it.label) o.setAttribute("aria-label", it.label);
          wrap.appendChild(o); rows.push(it); opts.push(o);
        });
        list.appendChild(wrap);
      });
      act = rows.length ? 0 : -1;
      if (keep) rows.forEach(function (r, n) { if (r.id === keep) act = n; });
      empty.hidden = !!rows.length; empty.textContent = rows.length ? "" : "Nothing matches.";
      paint(true);
    }
    function paint(scroll) {
      opts.forEach(function (o, n) { o.setAttribute("aria-selected", String(n === act)); });
      var cur = opts[act];
      if (!cur) { q.removeAttribute("aria-activedescendant"); return; }
      q.setAttribute("aria-activedescendant", cur.id);
      if (!scroll) return;
      if (cur.previousElementSibling && cur.previousElementSibling.classList.contains("palette-group")) cur.previousElementSibling.scrollIntoView({ block: "nearest" }); // a group's first row brings its label
      cur.scrollIntoView({ block: "nearest" });
    }
    function choose(n) {
      var it = rows[n]; if (!it) return;
      if (it.stay) { if (it.keep) q.value = ""; it.run(); fill(it.keep || it.id); return; } // theme and copy: the palette stays, the row says what changed; after a theme switch the full list, on the state just left
      restore = false; box.close(); it.run();
    }
    function copyCite() {
      var text = $("cite").textContent.trim();
      function done() { copied = true; said.textContent = "Citation copied"; if (box.open) fill("cite"); }
      function fallback() { var t = el("textarea"); t.value = text; box.appendChild(t); t.select(); try { if (document.execCommand("copy")) done(); } catch (err) {} t.remove(); q.focus(); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    }
    var primed = null;
    function prime() { if (box.open) return; copied = false; q.value = ""; fill(); primed = themeNow(); }
    function primeIdle() { primed = null; (window.requestIdleCallback || setTimeout)(prime); }
    function open() {
      if (box.open) return;
      opener = document.activeElement; restore = true; copied = false; said.textContent = "";
      hideTip(); q.value = ""; if (primed !== themeNow()) fill(); else paint(true);
      primed = null; box.showModal(); q.focus();
      if (page.opened) page.opened();
    }
    q.addEventListener("input", function () { fill(); });
    q.addEventListener("keydown", function (e) {
      var n = rows.length;
      if (e.key === "Tab") { e.preventDefault(); return; } // the field is the dialog's one stop: focus stays in it
      if (e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; // text selection and input methods keep their keys
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (n) { act = (act + (e.key === "ArrowDown" ? 1 : n - 1)) % n; paint(true); } e.preventDefault(); }
      else if (e.key === "Home" || e.key === "End") { if (n) { act = e.key === "Home" ? 0 : n - 1; paint(true); } e.preventDefault(); }
      else if (e.key === "Enter") { if (act >= 0) choose(act); e.preventDefault(); }
    });
    list.addEventListener("pointermove", function (e) {
      var o = e.target.closest && e.target.closest('[role="option"]'), at = e.clientX + "," + e.clientY;
      if (!o || at === pointer) return; pointer = at;
      if (+o.dataset.n !== act) { act = +o.dataset.n; paint(false); }
    });
    list.addEventListener("mousedown", function (e) { e.preventDefault(); });
    list.addEventListener("click", function (e) { var o = e.target.closest && e.target.closest('[role="option"]'); if (o) choose(+o.dataset.n); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); }); // the backdrop
    box.addEventListener("close", function () { var back = opener; opener = null; if (restore && back && back.isConnected && back.focus) back.focus({ preventScroll: true }); primeIdle(); });
    if ($("palette-open")) $("palette-open").addEventListener("click", open);
    document.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.altKey) return;
      if ((e.key === "k" || e.key === "K") && !e.shiftKey && (MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)) { e.preventDefault(); if (box.open) box.close(); else open(); return; }
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !box.open && !(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))) { e.preventDefault(); open(); }
    });
    return { prime: primeIdle, refill: function () { if (box.open) fill(rows[act] && rows[act].id); else primed = null; } }; // the chosen row stays chosen
  }
  var SITE_GROUPS = { pages: "Other pages", works: "Publications", rules: "Method rules", downloads: "Downloads" };
  function paletteFile(box, arrived) {
    if (paletteFile.asked || !box.dataset.states) return; paletteFile.asked = true;
    fetch(box.dataset.states, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(arrived, function () {}); // asks again each time: a page outside the state folder does not know the file's version
  }
  function siteRows(data, root, s, drawn) {
    if (!data || !data.pages) return [];
    var out = [], at = location.href.split("#")[0].replace(/index\.html$/, "");
    function go(path) { var to = new URL(root + path, location.href).href; if (to.split("#")[0].replace(/index\.html$/, "") === at && to.indexOf("#") > -1) location.hash = to.split("#")[1]; else location.href = to; }
    function add(command, list, cap, behind) { // behind: past the last rank a match can have, so these rows follow every other row found
      var hits = list.map(function (x, n) { var m = s ? matchRank(x.name, x.others.map(function (t) { return { text: t }; }), s) : { rank: 0 }; return m && { x: x, rank: m.rank, n: n }; }).filter(Boolean);
      hits.sort(function (a, b) { return a.rank - b.rank || a.n - b.n; }).slice(0, cap).forEach(function (h) {
        out.push({ id: command + "-" + h.x.path, command: command, group: command, name: h.x.name, meta: h.x.meta || "", rank: h.rank + (behind || 0), n: h.n, run: function () { if (h.x.file) { var a = el("a"); a.href = root + h.x.path; a.download = ""; document.body.appendChild(a); a.click(); a.remove(); } else go(h.x.path); } });
      });
    }
    add("pages", data.pages.map(function (x) { return { name: x[0], path: x[1], others: [x[2]] }; }).filter(function (x) { var to = new URL(root + x.path, location.href).href; return to.replace(/index\.html$/, "") !== at && drawn.indexOf(to) < 0; }), 99);
    if (!s) return out;
    add("works", data.works.map(function (x) { return { name: x[0], path: "publications.html#p-" + x[1], meta: x[2], others: [x[2]].concat(x[3] || []) }; }), 10, 5);
    if (!document.querySelector("body.method-page")) add("rules", data.rules.map(function (x) { return { name: x[0], path: "method.html#" + x[1], others: ["method rule"] }; }), 10);
    add("downloads", data.downloads.map(function (x) { return { name: x[0], path: x[1], meta: x[1].split("/").pop(), file: true, others: ["download data", x[1]] }; }).filter(function (x) { return drawn.indexOf(new URL(root + x.path, location.href).href) < 0; }), 10);
    return out;
  }
  function statePalette() {
    var box = $("palette"); if (!box) return;
    var root = box.dataset.root || "", data = null, here = document.querySelector(".state-head[data-j]");
    var feed = document.querySelector("footer .foot-feed");
    function go(href) { location.href = href; }
    function link(command, keys, a) { // a link of the page's link line, by the command its data-command names
      a = a || document.querySelector('.state-actions a[data-command="' + command + '"]');
      return a ? [{ id: command, command: command, group: "actions", name: a.textContent.trim(), keys: [keys], href: a.href, run: function () { a.click(); } }] : []; }
    var palette = installPalette({
      where: "state",
      groups: { page: "On this page", actions: "Actions", pages: SITE_GROUPS.pages, main: "Main page", states: "States and territories", works: SITE_GROUPS.works, rules: SITE_GROUPS.rules, downloads: SITE_GROUPS.downloads },
      order: function (typed) { return typed ? ["states", "page", "main", "pages", "works", "rules", "downloads", "actions"] : ["page", "actions", "pages", "main", "states"]; },
      rows: function (text, s, common) {
        var out = [].map.call(document.querySelectorAll("body.method-page main section[id] > h2"), function (h) {
          var id = h.parentNode.id; return { id: "s-" + id, command: "sections", group: "page", name: h.textContent.trim(), keys: [id], run: function () { location.hash = id; } };
        }).concat([].map.call(document.querySelectorAll(".state-nav .group-links a"), function (a) {
          var id = a.getAttribute("href").slice(1), h = $(id) && $(id).querySelector("h2");
          return { id: "s-" + id, command: "sections", group: "page", name: h ? h.textContent.trim() : a.textContent.trim(), keys: [id, a.textContent], run: function () { a.click(); } };
        }));
        out = out.concat(link("record-json", "download json data record"), link("correction", "correct correction error report"), common.theme(), common.cite(),
          link("back", "main page tracker back"), link("method", "method rules definition"), link("feed", "feed follow news atom rss", feed));
        out.push({ id: "m-top", command: "main-sections", group: "main", name: "All states and sections", keys: ["main page tracker states"], run: function () { go(root + "index.html"); } });
        if (!data) return out;
        out = out.concat(siteRows(data, root, s, out.map(function (r) { return r.href; })));
        data.sections.forEach(function (x) { out.push({ id: "m-" + x[1], command: "main-sections", group: "main", name: x[0], meta: x[2] !== x[0] ? x[2] : "", keys: [x[1]], run: function () { go(root + "index.html#" + x[1]); } }); });
        var hits = data.states.map(function (x, n) { var m = s ? matchRank(x.name, x.others, s) : { rank: 0, via: null }; return m && { x: x, rank: m.rank, via: m.via, n: n }; }).filter(Boolean);
        if (s) hits = hits.sort(function (a, b) { return a.rank - b.rank || a.n - b.n; }).slice(0, 10);
        hits.forEach(function (h) {
          var x = h.x, note = h.via && h.via.note || "";
          out.push({ id: "j-" + x.id, command: "states", group: "states", name: x.name, note: note, meta: x.where, status: x.status, label: x.name + ", " + data.labels[x.status] + ", " + x.where + (note ? ", " + note : ""), rank: h.rank, n: h.n, run: function () { go(root + x.path); } });
        });
        return out;
      },
      opened: function () {
        paletteFile(box, function (d) {
          d.states = d.states.filter(function (x) { return !here || x.id !== here.dataset.j; }); // this page's own state is where the reader is
          d.states.forEach(function (x) { x.others = x.others.map(function (o) { return { text: o[0], note: o[1] || "" }; }); });
          data = d; palette.refill();
        });
      }
    });
    if (palette) palette.prime();
  }
  document.addEventListener("click", function (e) { // the peer column of a state page's table
    var toggle = e.target.closest && e.target.closest(".who-toggle"); if (!toggle) return;
    var open = toggle.closest(".who-box").classList.toggle("who-peers"); toggle.textContent = open ? toggle.dataset.hide : toggle.dataset.show; toggle.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", function (e) {
    var chip = e.target.closest && e.target.closest(".partner-chip"); if (!chip) return;
    var open = chip.getAttribute("aria-expanded") !== "true";
    [].forEach.call(chip.parentNode.querySelectorAll(".partner-chip"), function (c) {
      var shown = c === chip && open; c.setAttribute("aria-expanded", String(shown)); $(c.getAttribute("aria-controls")).classList.toggle("open", shown);
    });
  });
  (function stateRow() {
    var nav = document.querySelector(".state-nav"), strip = nav && nav.querySelector(".group-links");
    if (!strip || typeof PRERENDERING !== "undefined" && PRERENDERING) return;
    var links = [].slice.call(strip.querySelectorAll("a")), targets = links.map(function (a) { return $(a.getAttribute("href").slice(1)); }), frame = 0, shown = -1;
    function measure() { document.documentElement.style.setProperty("--state-nav-h", nav.offsetHeight + "px"); }
    function spy() {
      frame = 0;
      var y = nav.getBoundingClientRect().bottom + 24, cur = -1;
      targets.forEach(function (t, n) { if (t && t.getBoundingClientRect().top <= y) cur = n; });
      if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = links.length - 1; // a short last section never reaches the row
      if (cur === shown) return;
      shown = cur;
      links.forEach(function (a, n) { a.classList.toggle("active", n === cur); if (n === cur) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
      if (cur < 0) { strip.scrollLeft = 0; return; }
      var r = links[cur].getBoundingClientRect(), box = strip.getBoundingClientRect();
      var fade = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5; // the mask's --sp-6 at each edge, always on, with the row's padding as wide
      if (r.left < box.left + fade || r.right > box.right - fade) strip.scrollLeft += (r.left + r.right - box.left - box.right) / 2; // centred between the two fades
    }
    function later() { if (!frame) frame = requestAnimationFrame(spy); }
    measure(); spy();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", function () { measure(); shown = -1; later(); }); // a narrower row may have moved the marked link out of view
  })();
  function euTableHeads() {
    var watch = new ResizeObserver(function (entries) { entries.forEach(function (e) { e.target.parentElement.style.setProperty("--reading-head-height", e.target.getBoundingClientRect().height + "px"); }); });
    document.querySelectorAll(".who-box > .who-table > thead").forEach(function (head) { watch.observe(head); });
  }
  externalLinks(document.body);
  statePalette();
  euTableHeads();
  printFolds();
  openHashFolds();
})();
