/* Rayan.TV — تطبيق مشاهدة: قنوات رسمية مباشرة وأفلام كلاسيكية */
(function () {
  "use strict";

  var VER = "655";
  // خيار مخفي: مشغّل embed/live_stream?channel= . مقفول لحد ما نتأكد إنه بيلعب على موبايل حقيقي
  // من غير شاشة "Sign in to confirm you're not a bot". لما يتفتح، القنوات اللي عندها liveEmbed
  // هتستخدمه بدل الفيديو المثبت، والرابط المثبت يفضل كخطة بديلة.
  var LIVE_EMBED = false;
  var ALLCH = DATA.channels || [];
  function notPend(list) { return (list || []).filter(function (x) { return x && x.geo !== "pending" && x.geo !== "blocked"; }); }
  function keepSet() { try { return read("keep", {}); } catch (e) { return {}; } }
  function purgeSet() { try { return read("purge", {}); } catch (e) { return {}; } }
  function dataTrashed() {
    /* لازم نقرأ من الداتا الخام: ALLITEMS شغالة على مصفوفات مستبعدة أصلاً منها المحذوف */
    var pu = purgeSet(), ks = keepSet(), out = [], seen = {};
    ["arabic", "modern", "films", "series", "plays", "amr", "picks", "subtitled", "officialDocs", "officialFilms", "officialTv"].forEach(function (k) {
      (DATA[k] || []).forEach(function (x) {
        if (!x || !x.id || seen[x.id]) return;
        if (x.trashed !== true || ks[x.id] || pu[x.id]) return;
        seen[x.id] = 1; out.push(x);
      });
    });
    return out;
  }
  function verifiedOnly(list) {
    // items built before the geo flag existed (d-modern / d-classic / d-series) carry no
    // "geo" at all: they are shown. Only an explicit blocked / pending / unverified hides one.
    return (list || []).filter(function (x) {
      if (!x) return false;
      if (x.offline === true) return false;
      if (x.trashed === true && !keepSet()[x.id]) return false;
      if (x.geo === "blocked" || x.geo === "pending" || x.geo === "unverified") return false;
      try { if (x.yt && !x.url && (window.__YTGEO || {})[x.yt] === "blocked") return false; } catch (e) {}
      return true;
    });
  }
  function vEpisodes() { return verifiedOnly(SERIES).reduce(function (n, x) { return n + (x.seasons || []).reduce(function (m, se) { return m + (se.eps || []).length; }, 0); }, 0); }
  var OFFICIAL_DOCS = verifiedOnly(DATA.officialDocs), OFFICIAL_FILMS = verifiedOnly(DATA.officialFilms), OFFICIAL_TV = verifiedOnly(DATA.officialTv), CHANNELS = ALLCH.filter(function (c) { return c.live !== false && c.geo === "verified"; }), FILMS = verifiedOnly(DATA.films), SERIES = verifiedOnly(DATA.series), PICKS = verifiedOnly(DATA.picks), MODERN = verifiedOnly(DATA.modern), ARABIC = verifiedOnly(DATA.arabic), SUBBED = verifiedOnly(DATA.subtitled), PLAYS = verifiedOnly(DATA.plays), AMR = verifiedOnly(DATA.amr), LIVECH = DATA.livech || [];
  var SECFILES = { modern: "d-modern.js", classic: "d-classic.js", series: "d-series.js", plays: "d-plays.js", amr: "d-amr.js" };
  var SECFIELD = { modern: "modern", classic: "films", series: "series", plays: "plays", amr: "amr" };
  function secField(k) { return SECFIELD[k] || k; }
  var SECSTATE = {};
  var CATALOGS = ["modern", "classic", "series", "plays", "amr"];
  function catalogReady(keys) { return (keys || CATALOGS).every(function (k) { return !!DATA[secField(k)]; }); }
  function catalogFailed(keys) { return (keys || CATALOGS).some(function (k) { return SECSTATE[k] === "failed"; }); }
  function catalogNote(failed) {
    if (!failed) {
      setTimeout(function () { try { render(); } catch (e) {} }, 700);
      return '<div class="note" style="margin:16px" role="status">بيحمّل المحتوى…</div>';
    }
    setTimeout(function () {
      try {
        Object.keys(SECSTATE).forEach(function (k) { if (SECSTATE[k] === 'failed') delete SECSTATE[k]; });
        ensureCatalog(CATALOGS, render);
        render();
      } catch (e) {}
    }, 1200);
    return '<div class="note" style="margin:16px" role="status">بيحمّل المحتوى… بنحاول تاني.</div>';
  }
  function ensureCatalog(keys, cb) {
    keys.forEach(function (k) {
      if (!DATA[secField(k)] && !SECSTATE[k]) needSection(k, cb);
      else if (SECSTATE[k] === "loading" && SECSTATE[k + "_cb"].indexOf(cb) === -1) SECSTATE[k + "_cb"].push(cb);
    });
  }
  function displayedTitleCount() {
    if (catalogReady()) return arD(ALLITEMS().length) + ' عنوان معروض';
    var part = ALLITEMS().length;
    if (part) return arD(part) + ' عنوان لحد دلوقتي';
    return catalogFailed() ? 'إجمالي العناوين غير متاح' : 'بيتحسب إجمالي العناوين…';
  }
  /* رقم تقريبي من بيانات الأساس لما القسم نفسه لسه بيحمّل */
  function secCountFallback(k) {
    var c = DATA.counts || {};
    if (k === 'arabic-films') return (DATA.arabic || []).length || c.arabicFilms || 0;
    if (k === 'foreign-films') return ((DATA.modern || []).length + (DATA.films || []).length) || c.foreignFilms || 0;
    if (k === 'series-ar') return (DATA.series || []).length || c.seriesAr || 0;
    if (k === 'plays') return (DATA.plays || []).length || c.plays || 0;
    if (k === 'amr-diab') return (DATA.amr || []).length || c.amr || 0;
    if (k === 'news' || k === 'mbc-comedy') return c.channels || 0;
    return 0;
  }

  function syncVars() { FILMS = verifiedOnly(DATA.films || FILMS); MODERN = verifiedOnly(DATA.modern || MODERN); SERIES = verifiedOnly(DATA.series || SERIES); PLAYS = verifiedOnly(DATA.plays || PLAYS); AMR = verifiedOnly(DATA.amr || AMR); ARABIC = verifiedOnly(DATA.arabic || ARABIC); SUBBED = verifiedOnly(DATA.subtitled || SUBBED); }
  function needSection(key, cb) {
    if (DATA[secField(key)]) { syncVars(); if (cb) cb(); return true; }
    if (SECSTATE[key] === "done") { syncVars(); if (cb) cb(); return true; }
    if (SECSTATE[key] === "loading") { (SECSTATE[key + "_cb"] = SECSTATE[key + "_cb"] || []).push(cb); return false; }
    SECSTATE[key] = "loading"; SECSTATE[key + "_cb"] = cb ? [cb] : [];
    var sc = document.createElement("script");
    sc.src = SECFILES[key] + "?v=" + VER;
    function finish(ok) {
      SECSTATE[key] = ok && DATA[secField(key)] ? "done" : "failed";
      syncVars();
      var queued = SECSTATE[key + "_cb"] || [];
      delete SECSTATE[key + "_cb"];
      queued.forEach(function (f) { if (f) f(); });
    }
    sc.onload = function () { finish(true); };
    sc.onerror = function () { finish(false); };
    document.head.appendChild(sc);
    return false;
  }
  function dedupe(list) {
    var seen = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || seen[it.id]) continue;
      seen[it.id] = 1; out.push(it);
    }
    return out;
  }
  function filmsOnly(list) { return list.filter(function (i) { return i.kind === "film"; }); }
  function ALLITEMS() {
    var raw = ARABIC.concat(MODERN, FILMS, SERIES, PLAYS, AMR, PICKS, SUBBED, OFFICIAL_DOCS, OFFICIAL_FILMS, OFFICIAL_TV), out = [], seen = {};
    for (var i = 0; i < raw.length; i++) {
      var it = raw[i];
      if (!it || seen[it.id]) continue;
      seen[it.id] = 1; out.push(it);
    }
    return out;
  }
  /* lazy background images */
  var bgObs = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      var u = e.target.getAttribute("data-bg");
      if (u) e.target.style.backgroundImage = u;
      bgObs.unobserve(e.target);
    });
  }, { rootMargin: "400px" }) : null;
  function paintBgs(root) {
    var els = (root || document).querySelectorAll("[data-bg]");
    for (var i = 0; i < els.length; i++) {
      if (bgObs) bgObs.observe(els[i]);
      else els[i].style.backgroundImage = els[i].getAttribute("data-bg");
    }
  }
  var SUBIDS = {}; SUBBED.forEach(function (x) { SUBIDS[x.id] = 1; });
  var app = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var toastTimer = null;

  /* ---------------- storage ---------------- */
  function read(k, d) { try { var v = localStorage.getItem("sahra." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem("sahra." + k, JSON.stringify(v)); } catch (e) {} }
  var DEF = { quality: "auto", theme: "light", font: "normal", autoplayNext: true, sound: true, speed: 1, resume: true };
  var S = (function () { var v = read("settings", {}); for (var k in DEF) if (v[k] === undefined) v[k] = DEF[k]; return v; })();
  function setS(k, v) { S[k] = v; write("settings", S); }
  var AC = null, lastBeep = 0;
  function beep(freq, dur, vol) {
    if (!S.sound) return;
    try {
      var now = Date.now();
      if (now - lastBeep < 90) return;
      lastBeep = now;
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = "sine";
      o.frequency.value = freq || 660;
      g.gain.value = vol === undefined ? 0.035 : vol;
      o.connect(g); g.connect(AC.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + (dur || 0.07));
      o.stop(AC.currentTime + (dur || 0.07));
    } catch (e) {}
  }
  function applyLook() {
    document.documentElement.setAttribute("data-theme", S.theme === "dark" ? "dark" : "light");
    document.documentElement.setAttribute("data-fs", S.font || "normal");
  }
  var saved = read("saved", []);
  try { write("progress", {}); } catch (e) {}
  var progress = read("progress", {});
  function isSaved(id) { return saved.indexOf(id) > -1; }
  function toggleSaved(id) {
    var i = saved.indexOf(id);
    if (i > -1) { saved.splice(i, 1); toast("اتشال من «شوف بعدين»"); }
    else { saved.unshift(id); toast("اتحفظ في «شوف بعدين»"); }
    write("saved", saved); paintSavedBtn(id); updateSavedTab();
  }
  function saveProgress(id, t, d) {
    if (!d || !isFinite(d)) return;
    if (t < 8) { delete progress[id]; write("progress", progress); return; }
    progress[id] = { t: Math.round(t), d: Math.round(d), at: Date.now() };
    write("progress", progress);
  }
  function getProgress(id) { var p = progress[id]; if (!p) return null; if (p.d - p.t < 15) return null; return p; }

  /* ---------------- helpers ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function chById(id) { for (var i = 0; i < ALLCH.length; i++) if (ALLCH[i].id === id) return ALLCH[i]; for (var j = 0; j < CHANNELS.length; j++) if (CHANNELS[j].id === id) return CHANNELS[j]; return null; }
  function itemById(id) { var A = ALLITEMS(); for (var i = 0; i < A.length; i++) if (A[i].id === id) return A[i]; return null; }
  var ARD = "٠١٢٣٤٥٦٧٨٩";
  function arD(x) { return String(x).replace(/[0-9]/g, function (d) { return ARD[+d]; }); }
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return arD(n) + " " + few;
    return arD(n) + " " + many;
  }
  function seasonsTxt(n) { return plural(n, "موسم واحد", "موسمان", "مواسم", "موسم"); }
  function epsTxt(n) { return plural(n, "حلقة واحدة", "حلقتان", "حلقات", "حلقة"); }
  function toArDigits(root) {
    if (!root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (nd) {
        var p = nd.parentNode;
        if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return NodeFilter.FILTER_REJECT;
        var el = p;
        while (el && el.nodeType === 1) {
          if (el.getAttribute && (el.getAttribute("lang") === "en" || el.getAttribute("dir") === "ltr")) return NodeFilter.FILTER_REJECT;
          el = el.parentNode;
        }
        return /[0-9]/.test(nd.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [], n;
    while ((n = w.nextNode())) nodes.push(n);
    nodes.forEach(function (nd) { nd.nodeValue = arD(nd.nodeValue); });
  }
  function fmtDur(sec) {
    if (!sec) return "";
    var m = Math.round(sec / 60), h = Math.floor(m / 60); m = m % 60;
    return h ? h + "س " + (m ? m + "د" : "") : m + "د";
  }
  function clock(d) { var h = d.getHours(), m = d.getMinutes(); return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; }
  function toast(msg, actionLabel, action) {
    toastEl.innerHTML = '<span>' + esc(msg) + "</span>" + (actionLabel ? '<button type="button">' + esc(actionLabel) + "</button>" : "");
    toastEl.classList.add("show");
    if (actionLabel && action) toastEl.querySelector("button").onclick = function () { action(); hideToast(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, actionLabel ? 7000 : 2600);
  }
  function hideToast() { toastEl.classList.remove("show"); }
  function logo(ch, cls) {
    if (ch.logo) {
      return '<div class="ch-logo ' + (cls || "") + '" style="background:' + ch.c1 + '">' +
        '<img src="' + esc(ch.logo) + '" alt="' + esc(ch.name) + '" loading="lazy" decoding="async" onerror="this.parentNode.classList.add(\'noimg\');this.remove()">' +
        '</div>';
    }
    return '<div class="ch-logo ch-logo-ph ' + (cls || "") + '">' + ico("tv") + "</div>";
  }

  /* ---------------- EPG (دليل تقديري) ---------------- */
  var PROGRAMS = {
    news: ["نشرة الأخبار", "تغطية مباشرة", "برنامج حواري", "نشرة الاقتصاد", "جولة المراسلين", "أحوال الطقس"],
    general: ["صباح الخير", "مسلسل", "نشرة الأخبار", "برنامج منوعات", "فيلم", "سهرة"],
    doc: ["وثائقي: الحياة البرية", "وثائقي: التاريخ", "وثائقي: العلوم", "وثائقي: رحلات"],
    religion: ["تلاوة القرآن الكريم", "درس ديني", "أذان", "تلاوة"],
    sport: ["استوديو التحليل", "مباراة مباشرة", "ملخصات", "أخبار الرياضة"],
    kids: ["مسلسل كرتون", "أغاني وألعاب", "رسوم متحركة", "حكايات"]
  };
  function epgFor(ch, now) {
    var list = PROGRAMS[ch.cat] || PROGRAMS.general;
    var hourMs = 3600 * 1000, base = Math.floor(now.getTime() / hourMs) * hourMs;
    var out = [];
    for (var i = -1; i < 4; i++) {
      var s = new Date(base + i * hourMs), e = new Date(s.getTime() + hourMs);
      var idx = (s.getHours() + (ch.num || 0)) % list.length;
      out.push({ title: list[idx], start: s, end: e, now: now >= s && now < e });
    }
    return out;
  }

  /* ---------------- components ---------------- */
  function chCard(ch) {
    var off = !!ch.offline;
    return '<a class="ch-card' + (off ? " is-off" : "") + '" href="#/channel/' + ch.id + '">' + logo(ch) +
      '<div class="ch-name">' + esc(ch.name) + "</div>" +
      '<div class="ch-meta">' + (off ? '<i class="off-dot"></i>' + (ch.pending ? "البث لم يبدأ بعد" : "غير متاحة") : '<i class="live-dot"></i>مباشر') +
      (ch.catName ? " · " + esc(ch.catName) : "") + "</div></a>";
  }
  function chTile(ch) {
    var off = !!ch.offline;
    return '<a class="ch-tile' + (off ? " is-off" : "") + '" href="#/channel/' + ch.id + '">' + logo(ch) +
      '<div class="ch-tile-body">' + (ch.num ? '<div class="ch-num">' + ch.num + "</div>" : "") +
      '<div class="ch-name">' + esc(ch.name) + "</div>" +
      '<div class="ch-meta">' + (off ? '<i class="off-dot"></i>' + (ch.pending ? "البث لم يبدأ بعد" : "غير متاحة") : '<i class="live-dot"></i>مباشر') +
      (ch.catName ? " · " + esc(ch.catName) : "") + "</div></div></a>";
  }
  function smallPoster(u) {
    if (!u) return u;
    return u.replace(/\/(maxresdefault|sddefault|hqdefault|hq720)\.jpg/, "/mqdefault.jpg");
  }
  function posterCard(it) {
    var p = getProgress(it.id);
    var sub = it.seasons ? (seasonsTxt(it.seasons.length) + " · " + epsTxt(it.epcount || 0))
      : it.kind === "series" ? (it.ep || "مسلسل")
      : it.kind === "pick" ? (it.picknote || "حلقة مختارة")
      : ((it.noYear ? "" : it.year) + (it.dur ? (it.noYear ? "" : " · ") + fmtDur(it.dur) : ""));
    var sec = it.sec ? "?s=" + it.sec : "";
    return '<a class="p-card" href="#/watch/' + encodeURIComponent(it.id) + sec + '">' +
      '<div class="poster' + (it.poster ? '' : ' ph') + '"' + (it.poster ? ' data-bg="url(\'' + smallPoster(it.poster) + '\')"' : '') + '>' + (it.poster ? '' : '<span>' + esc(String(it.ar || '?').trim().charAt(0)) + '</span>') + '</div>' +
      (it.seasons ? "" : '<span class="p-badge">' + (it.videoClip ? "فيديو كليب" : it.audio ? "صوتي" : it.noSubs ? "بدون ترجمة" : it.subtitled ? "مترجم" : it.kind === "pick" ? "حلقة" : esc(it.genre)) + "</span>") +
      (!it.url && (it.yt || it.alts) ? '<span class="p-badge yt-badge" style="inset:8px auto auto 8px;background:#B3123C;color:#fff;font-size:10px;padding:2px 6px;border-radius:6px">يفتح على يوتيوب</span>' : "") +
      '<div class="p-body"><div class="' + (/[\u0600-\u06FF]/.test(it.ar || "") ? "p-title" : "p-title p-title-en") + '"' + (/[\u0600-\u06FF]/.test(it.ar || "") ? "" : ' dir="ltr" lang="en"') + '>' + esc(it.ar) + '</div>' +
      (it.en && it.en !== it.ar ? '<div class="p-en" lang="en" dir="ltr">' + esc(it.en) + '</div>' : "") +
      '<div class="p-sub">' + esc(sub) + "</div></div>" +
      (p ? '<div class="p-prog"><i style="width:' + Math.min(100, Math.round(p.t / p.d * 100)) + '%"></i></div>' : "") +
      "</a>";
  }
  function filmCard(it) {
    var p = getProgress(it.id);
    return '<a class="f-card" href="#/watch/' + encodeURIComponent(it.id) + '">' +
      '<div class="poster' + (it.poster ? '' : ' ph') + '"' + (it.poster ? ' style="background-image:url(\'' + it.poster + '\')"' : '') + '>' + (it.poster ? '' : '<span>' + esc(String(it.ar || '?').trim().charAt(0)) + '</span>') + '</div>' +
      '<div class="f-body"><h3>' + esc(it.ar) + "</h3>" +
      '<div class="f-sub"><span>' + esc(it.year) + "</span><span>·</span><span>" + esc(it.genre) + "</span>" +
      (it.dur ? "<span>·</span><span>" + fmtDur(it.dur) + "</span>" : "") + "</div></div>" +
      (p ? '<div class="p-prog"><i style="width:' + Math.min(100, Math.round(p.t / p.d * 100)) + '%"></i></div>' : "") +
      "</a>";
  }
  function row(title, html, moreHref) {
    return '<section class="section"><div class="section-head"><h2>' + esc(title) + "</h2>" +
      (moreHref ? '<a href="' + moreHref + '">الكل</a>' : "") + "</div>" +
      '<div class="row stagger">' + html + "</div></section>";
  }

  /* ---------------- views ---------------- */
  var HOME_SECS = ["arabic-films", "foreign-films", "series-ar", "plays", "amr-diab", "news", "mbc-comedy"];
  function homeSecs() {
    var chTxt = function (n) { return plural(n, "قناة واحدة", "قناتان", "قنوات", "قناة"); };
    var itTxt = function (n) { return plural(n, "عنوان واحد", "عنوانان", "عناوين", "عنوان"); };
    var out = [];
    HOME_SECS.forEach(function (k) {
      var meta = SECTIONS.filter(function (x) { return x[0] === k; })[0];
      if (!meta) return;
      var d = sectionData(k);
      if (!d) return;
      var parts = [];
      // count only what is actually shown: an empty (all-unverified) section must
      // read "قريبًا", never a stored total of hidden items.
      var waiting = !catalogReady(sectionNeeds(k));
      var itN = waiting ? 0 : d.items.length;
      if (waiting) {
        var fb = secCountFallback(k);
        if (fb) parts.push(itTxt(fb));
        parts.push(catalogFailed(sectionNeeds(k)) ? 'لم يكتمل التحميل' : 'بيحمّل…');
      }
      if (itN) parts.push(itTxt(itN));
      if (d.chs && d.chs.length) parts.push(chTxt(d.chs.length));
      // an empty section is not shown at all: no "قريبًا" cards on the home page
      if (!parts.length) return;
      var href = k === "arabic-films" ? "#/films?k=arabic" : (k === "foreign-films" ? "#/films?k=foreign" : "#/section/" + k);
      out.push([meta[1], parts.join(" · "), href, meta[3], meta[5]]);
    });
    return out;
  }
  function viewHome() {
    var PREV = DATA.preview || {};
    var h = "";
    ensureCatalog(CATALOGS, render);
    /* 1) أيقونات الأقسام — أول حاجة يشوفها */
    h += '<section class="sec-home"><div class="section-head"><h2>الأقسام</h2></div>' +
      '<div class="sec-grid stagger">' + homeSecs().map(function (x) {
        return '<a class="sec-big" href="' + x[2] + '" style="--sc:' + x[3] + '">' +
          '<span class="sb-ico">' + ico(x[4]) + '</span>' +
          '<span class="sb-name">' + esc(x[0]) + '</span>' +
          '<span class="sb-n">' + esc(x[1]) + '</span></a>';
      }).join("") + "</div>" +
      '<div class="live-count">المتوفر على المنصة: ' + displayedTitleCount() + " · " + arD(CHANNELS.length) + " قناة</div>" +
      '<a class="live-count" href="#/status">آخر تحديث: ' + esc(lastUpdTxt()) + " · حالة المنصة</a></section>";
    h += '<div class="wrap" style="margin-top:26px"><div class="note">كل القنوات بثّها رسمي من القنوات نفسها على يوتيوب. المسرحيات والأفلام من نسخ متاحة على يوتيوب وأرشيف الإنترنت.</div></div>';
    return h;
  }

  var CATS = [["all", "الكل"], ["eg", "مصري"], ["news", "أخبار"], ["general", "عام"], ["drama", "دراما"], ["series", "مسلسلات"], ["doc", "وثائقي"], ["religion", "ديني"], ["sport", "رياضة"], ["music", "أغاني"], ["local", "محلية"]];
  function chNo(c) { return (typeof NUMS !== "undefined" && NUMS[c.id]) || c.num; }
  function chRow(c) {
    return '<a class="ch-row" href="#/channel/' + c.id + '">' +
      (c.num ? '<span class="cr-num">' + c.num + '</span>' : '') +
      logo(c, "sm") +
      '<span class="cr-main"><span class="cr-name" dir="auto">' + esc(c.name) + '</span>' +
      '<span class="cr-sub">' + (c.offline ? 'غير متاحة الآن · ' : (c.recorded ? 'مسجّلة · ' : '<i class="live-dot"></i>مباشر · ')) + esc(c.catName) + '</span></span>' +
      '<span class="cr-btn">شغّل</span></a>';
  }
  function matchesChannelCat(c, cat) { return cat === "all" || (cat === "eg" ? !!c.eg : c.cat === cat); }
  function setupChList() {
    var el = document.getElementById("chList");
    if (!el) return;
    var cat = (parseHash().q || {}).c || "all";
    var rows = CHANNELS.filter(function (c) { return matchesChannelCat(c, cat); });
    rows.sort(function (a, b) { return (a.num || 0) - (b.num || 0); });
    var H = 64, buf = 6, raf = 0;
    function draw() {
      var top = el.scrollTop, vh = el.clientHeight || 600;
      var start = Math.max(0, Math.floor(top / H) - buf);
      var end = Math.min(rows.length, Math.ceil((top + vh) / H) + buf);
      el.innerHTML = '<div style="height:' + (start * H) + 'px"></div>' +
        rows.slice(start, end).map(chRow).join("") +
        '<div style="height:' + Math.max(0, (rows.length - end) * H) + 'px"></div>';
    }
    el.addEventListener("scroll", function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; draw(); });
    });
    draw();
  }
  function viewChannels(cat) {
    cat = cat || "all";
    var list = CHANNELS.filter(function (c) { return matchesChannelCat(c, cat); });
    var recorded = list.filter(function (c) { return c.recorded; }).length;
    var offN = list.filter(function (c) { return c.offline; }).length;
    var liveAll = ALLCH.filter(function (c) { return c.live !== false && !c.offline; }).length;
    var offAll = ALLCH.filter(function (c) { return c.offline; }).length;
    var h = '<div class="page-head"><h1>القنوات</h1><div class="sub"><span>' + plural(ALLCH.length, "قناة واحدة", "قناتان", "قنوات", "قناة") + ' · ' + arD(liveAll) + ' مباشر' + (offAll ? ' · ' + arD(offAll) + ' غير متاحة الآن' : '') + (list.length !== ALLCH.length ? ' · بتشوف ' + arD(list.length) : '') + '</span></div></div>';
    h += '<div class="chips wrap-chips" style="margin-top:12px">' + CATS.filter(function (c) {
      return c[0] === "all" || CHANNELS.some(function (x) { return matchesChannelCat(x, c[0]); });
    }).map(function (c) {
      return '<a class="chip ' + (c[0] === cat ? "on" : "") + '" href="#/channels' + (c[0] === "all" ? "" : "?c=" + c[0]) + '">' + c[1] + "</a>";
    }).join("") + "</div>";
    h += list.length ? '<div class="ch-list" id="chList"></div>'
      : '<div class="empty"><h3>مفيش قنوات متاحة للفئة دي دلوقتي</h3><a class="btn btn-solid" href="#/channels">كل القنوات</a></div>';
    return h;
  }
  var LASTCH = "";
  function viewChannel(id) {
    var ch = chById(id);
    if (!ch) return notFound();
    if (LASTCH !== id) chOverrideVid = "";
    LASTCH = id;
    if (!ch.vid) return '<div class="pl-off"><span class="pl-off-ico">' + ico("tv") + '</span><h2>' + (ch.pending ? "البث لم يبدأ بعد" : "غير متاحة الآن") + '</h2>' +
      '<p>' + esc(ch.name) + (ch.pending ? " · القناة جديدة، أول ما البث يبدأ هيتفتح هنا لوحده" : "") + '</p><div class="pl-off-btns"><a class="btn btn-solid" href="#/channels">جرّب قناة تانية</a></div></div>';
    var useLive = !!(LIVE_EMBED && ch.liveEmbed && ch.yid && !ch.recorded);
    var src = useLive ? ytLiveUrl(ch, "autoplay=1") : ytUrl(ch.vid, "autoplay=1&enablejsapi=1");
    var poster = ch.vid ? "https://i.ytimg.com/vi/" + ch.vid + "/hqdefault.jpg" : "";
    var force = (parseHash().q || {}).force === "1";
    if (ch.offline && !force) {
      var ytl = ch.vid ? "https://www.youtube.com/watch?v=" + ch.vid : "https://www.youtube.com/channel/" + ch.yid + "/live";
      return '<div class="pl-off">' +
        '<span class="pl-off-ico">' + ico("tv") + '</span>' +
        '<h2>غير متاحة الآن</h2>' +
        '<p>' + esc(ch.name) + (ch.catName ? " · " + esc(ch.catName) : "") + '</p>' +
        '<div class="pl-off-btns">' +
        '<a class="btn btn-solid" href="#/channels">جرّب قناة تانية</a>' +
        '<a class="btn btn-ghost" href="' + ytl + '" target="_blank" rel="noopener">افتح البث على يوتيوب</a>' +
        '<a class="btn btn-soft" href="#/channel/' + ch.id + '?force=1">شغّل على أي حال</a>' +
        '</div></div>';
    }
    var liveFb = (useLive && ch.vid) ? '<div class="note" style="margin-top:8px"><a href="#" data-livefb="' + ch.vid + '">الفيديو مش شغال؟ جرّب النسخة المثبتة من البث</a></div>' : "";
    var chRetry = '<div class="note ch-retry" id="chRetry" style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<span>القناة مش شغالة عندك؟</span>' +
      '<button class="btn btn-soft" id="chRetryBtn" type="button">جرّب تاني</button>' +
      (ch.vid ? '<a class="btn btn-ghost" href="https://www.youtube.com/watch?v=' + ch.vid + '" target="_blank" rel="noopener">افتح على يوتيوب</a>' : '') +
      '<a class="btn btn-ghost" href="#/channels">قناة تانية</a></div>';
    var recNote = ch.recorded ? '<div class="note" style="margin-top:10px">القناة مش بتبثّ مباشر على يوتيوب دلوقتي، فبنعرض آخر فيديو رسمي كامل من قناتها الرسمية.</div>' : "";
    var h = '<div class="pl-stage" id="plStage">' +
      (poster ? '<div class="pl-poster" style="background-image:url(\'' + poster + '\')"></div>' : '') +
      '<div id="chHost" class="pl-video"><div id="chHostIn"></div></div>' +
      '<div class="pl-dead" id="plDead" hidden><span class="pl-off-ico">' + ico("tv") + '</span><h2>القناة غير متاحة الآن</h2><p>' + esc(ch.name) + '</p><div class="pl-off-btns"><button class="btn btn-solid" id="plDeadRetry" type="button">جرّب تاني</button>' + (ch.vid ? '<a class="btn btn-ghost" href="https://www.youtube.com/watch?v=' + ch.vid + '" target="_blank" rel="noopener">افتح على يوتيوب</a>' : '') + '<a class="btn btn-soft" href="#/channels">قناة تانية</a></div></div>' +

      '<a class="pl-arrow prev" href="#/channel/' + (prevChannelId(ch.id) || ch.id) + '" aria-label="القناة السابقة"><svg viewBox="0 0 24 24"><path d="M10 6l6 6-6 6"/></svg></a>' +
      '<a class="pl-arrow next" href="#/channel/' + (nextChannelId(ch.id) || ch.id) + '" aria-label="القناة التالية"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></a>' +
      '<div class="pl-overlay" id="plOverlay" hidden>' +
        '<button class="pl-ic" id="plBack" aria-label="رجوع">' + ico("back") + '</button>' +
        '<span class="pl-ov-name" dir="auto">' + esc(ch.name) + '</span>' +
        (NUMS[ch.id] || ch.num ? '<span class="pl-ov-num">' + (NUMS[ch.id] || ch.num) + '</span>' : '') +
        '<button class="pl-ic" id="plFs" aria-label="تكبير">' + ico("expand") + '</button>' +
      '</div>' +
      '<div class="pl-nav-fs" id="plFsNav"><a class="btn btn-soft" href="#/channel/' + (nextChannelId(ch.id) || ch.id) + '">القناة التالية ›</a></div>' +
      '</div>';
    h += liveFb;
    h += chRetry;
    h += recNote;
    if (ch.handle || ch.yid) {
      var liveHref = "https://www.youtube.com/" + (ch.handle ? ch.handle : "channel/" + ch.yid) + "/live";
      h += '<div style="padding:8px 16px 0"><a style="font-size:12px;color:var(--muted);text-decoration:underline" href="' + liveHref + '" target="_blank" rel="noopener">البث الحالي للقناة على يوتيوب</a></div>';
    }
    h += '<div class="pl-info">' +
      '<div class="pl-now"><span class="pl-now-t">' + (ch.offline ? "غير متاحة الآن" : (ch.recorded ? "مسجّلة" : "بث مباشر")) + '</span><span class="pl-now-s">' + esc(ch.catName) + (NUMS[ch.id] || ch.num ? " · قناة " + (NUMS[ch.id] || ch.num) : "") + '</span></div>' +
      '<div class="pl-btns">' +
        '<a class="pl-btn" href="#/channels">القنوات</a>' +
        '<a class="pl-btn" href="#/guide">الدليل</a>' +
        '<button class="pl-btn" id="copyCh">مشاركة</button>' +
      '</div>';
    var others = CHANNELS.filter(function (c) { return c.cat === ch.cat && c.id !== ch.id; })
      .sort(function (a, b) { return (a.num || 0) - (b.num || 0); }).slice(0, 12);
    if (others.length) h += '<div class="pl-more">' + others.map(function (c) {
      return '<a class="pm-item" href="#/channel/' + c.id + '">' + (c.num ? '<span class="pm-num">' + c.num + '</span>' : '') + '<span class="pm-name" dir="auto">' + esc(c.name) + '</span></a>';
    }).join("") + '</div>';
    h += '<div class="pl-fallback"><a class="pl-fb" href="' + (ch.vid ? "https://www.youtube.com/watch?v=" + ch.vid : "https://www.youtube.com/channel/" + ch.yid) + '" target="_blank" rel="noopener">لو مش شغال؟ افتح البث على يوتيوب</a></div>';
    var lastn = read("lastch", 0), lastRow = lastn && GUIDE ? recvList()[lastn - 1] : null;
    if (lastRow && lastRow.cid && lastRow.cid !== ch.id) {
      h += '<a class="pl-last" href="#/channel/' + lastRow.cid + '"><span class="pll-num">' + lastRow.num + '</span><span class="pll-txt"><b>' + esc(lastRow.n) + '</b><span>آخر قناة اتفرجت عليها</span></span><span class="pll-play">▶</span></a>';
    }

    h += '</div>';
    return h;
  }
  function paintFs() {
    var st = document.getElementById("plStage"), b = document.getElementById("plFs");
    var on = !!(document.fullscreenElement || document.webkitFullscreenElement) || document.body.classList.contains("fs-fallback");
    document.body.classList.toggle("fs-on", on);
    if (b) b.innerHTML = ico(on ? "collapse" : "expand");
    if (st) st.classList.toggle("is-fs", on);
  }
  function toggleFs(stage) {
    if (!stage) return;
    var on = !!(document.fullscreenElement || document.webkitFullscreenElement) || document.body.classList.contains("fs-fallback");
    if (on) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      document.body.classList.remove("fs-fallback");
      paintFs();
      return;
    }
    var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    if (req) {
      try {
        var p = req.call(stage);
        if (p && p.then) p.then(paintFs, function () { document.body.classList.add("fs-fallback"); paintFs(); });
        else setTimeout(paintFs, 120);
      } catch (e) { document.body.classList.add("fs-fallback"); paintFs(); }
    } else {
      document.body.classList.add("fs-fallback");
      paintFs();
    }
  }
  function seasonLabel(it, fallback) {
    var name = (it && (it.ar || it.en)) || "";
    var words = { "الأول": 1, "الاول": 1, "الثاني": 2, "الثالث": 3, "الرابع": 4, "الخامس": 5,
                  "السادس": 6, "السابع": 7, "الثامن": 8, "التاسع": 9, "العاشر": 10 };
    var m = name.match(/الموسم\s+([^\s،·]+)/);
    if (m) {
      var w = m[1];
      if (words[w]) return words[w];
      if (/^\d+$/.test(w)) return w;
    }
    return fallback;
  }
  function nextChannelId(id) {
    if (!GUIDE) {
      var list = CHANNELS;
      if (!list.length) return "";
      for (var j = 0; j < list.length; j++) if (list[j].id === id) return list[(j + 1) % list.length].id;
      return list[0].id;
    }
    var rows = recvList().filter(function (r) { return r.cid; });
    for (var i = 0; i < rows.length; i++) if (rows[i].cid === id) return rows[(i + 1) % rows.length].cid;
    return rows.length ? rows[0].cid : "";
  }
  function prevChannelId(id) {
    if (!GUIDE) {
      var list = CHANNELS;
      if (!list.length) return "";
      for (var j = 0; j < list.length; j++) if (list[j].id === id) return list[(j - 1 + list.length) % list.length].id;
      return list[list.length - 1].id;
    }
    var rows = recvList().filter(function (r) { return r.cid; });
    for (var i = 0; i < rows.length; i++) if (rows[i].cid === id) return rows[(i - 1 + rows.length) % rows.length].cid;
    return rows.length ? rows[rows.length - 1].cid : "";
  }
  function viewFilms(kind, region, sortBy, dec, fr) {
    kind = kind || "all"; region = region || "all"; sortBy = sortBy || "new"; dec = dec || "all";
    if (kind === "series" || kind === "pick") { location.replace("#/section/" + (kind === "series" ? "series" : "picks")); return '<div class="note">لحظة…</div>'; }
    if (!catalogReady()) {
      ensureCatalog(CATALOGS, render);
      return '<div class="page-head"><h1>أفلام</h1></div>' + catalogNote(catalogFailed());
    }
    var src = kind === "arabic" ? arabicFilms() : ALLITEMS();
    var list = src.filter(function (it) {
      if (it.kind !== "film") return false;
      if (it.geo === "blocked" || it.geo === "pending" || it.geo === "unverified") return false;
      if (kind === "all") return true;
      if (kind === "modern" && dec !== "all" && String(it.year).slice(0, 3) + "0s" !== dec) return false;
      if (kind === "modern") return it.sec === "modern" && (region === "all" || modernRegion(it) === region);
      if (kind === "sub") return !!it.subtitled;
      if (kind === "foreign") return it.lang !== "ar";
      if (kind === "arabic") {
        if (dec === "all") return true;
        var yA = parseInt(it.year, 10);
        if (dec === "none") return !yA;
        return !!yA && Math.floor(yA / 10) * 10 + "s" === dec;
      }
      if (kind === "classic") return it.sec === "classic";
      if (kind === "doc") return it.genre === "وثائقي";
      return true;
    });
    var folderTiles = "";
    if (kind === "foreign") {
      var sawAll = ALLITEMS().filter(function (x) { return x.kind === "film" && x.franchise === "saw" && x.geo !== "blocked"; });
      if (fr === "saw") {
        list = sawAll.slice().sort(function (a, b) { return (a.ord || 99) - (b.ord || 99); });
      } else if (sawAll.length) {
        folderTiles = '<div class="sec-grid stagger" style="margin-top:14px"><a class="sec-big" href="#/films?k=foreign&g=saw" style="--sc:#B3123C">' +
          '<span class="sb-ico">' + ico("films") + '</span>' +
          '<span class="sb-name">ساو — السلسلة كاملة</span>' +
          '<span class="sb-n">' + arD(sawAll.length) + ' أفلام</span></a></div>';
      }
    }
    var chips = [], extraChips = [];
    var FILM_TITLES = { arabic: "أفلام مصرية", foreign: "أفلام أجنبية", modern: "أفلام حديثة", classic: "أفلام كلاسيكية", sub: "أفلام مترجمة", doc: "أفلام وثائقية" };
    var h = '<div class="page-head"><h1>' + (fr === "saw" ? "ساو — السلسلة كاملة" : (FILM_TITLES[kind] || "أفلام")) + '</h1><div class="sub"><span>' + arD(list.length) + ' فيلم · من قنوات رسمية وأرشيفات قانونية</span></div></div>';
    h += '<div class="chips wrap-chips" style="margin-top:14px">' + chips.map(function (c) {
      return '<a class="chip ' + (c[0] === kind ? "on" : "") + '" href="#/films' + (c[0] === "all" ? "" : "?k=" + c[0]) + '">' + c[1] + "</a>";
    }).join("") + extraChips.map(function (c) {
      return '<a class="chip" href="' + c[0] + '">' + c[1] + " ←</a>";
    }).join("") + "</div>";
    if (false) {
      var arN = MODERN.filter(function (x) { return modernRegion(x) === "ar"; }).length;
      var inN = MODERN.filter(function (x) { return modernRegion(x) === "intl"; }).length;
      var subs = [["all", "الكل (" + MODERN.length + ")"], ["ar", "عربي (" + arN + ")"], ["intl", "أجنبي (" + inN + ")"]];
      h += '<div class="chips sub-chips">' + subs.map(function (c) {
        return '<a class="chip ' + (c[0] === region ? "on" : "") + '" href="#/films?k=modern' + (c[0] === "all" ? "" : "&r=" + c[0]) + '">' + c[1] + "</a>";
      }).join("") + "</div>";
    }
    if (false) {
      var decs = [["all", "كل السنين"]];
      if (kind === "arabic") {
        var dCount = {}, noYearN = 0, totalA = 0;
        src.forEach(function (it) {
          if (it.kind !== "film") return;
          totalA++;
          var y = parseInt(it.year, 10);
          if (!y) { noYearN++; return; }
          var dk = Math.floor(y / 10) * 10 + "s";
          dCount[dk] = (dCount[dk] || 0) + 1;
        });
        decs = [["all", "كل السنين (" + arD(totalA) + ")"]];
        Object.keys(dCount).sort(function (x, y) { return parseInt(y, 10) - parseInt(x, 10); }).forEach(function (dk) {
          var d0 = parseInt(dk, 10);
          decs.push([dk, arD(d0) + "–" + arD(d0 + 9) + " (" + arD(dCount[dk]) + ")"]);
        });
        if (noYearN) decs.push(["none", "بدون سنة (" + arD(noYearN) + ")"]);
      } else {
        decs = decs.concat([["2020s", "2020s"], ["2010s", "2010s"], ["2000s", "2000s"]]);
      }
      h += '<div class="chips sub-chips wrap-chips">' + decs.map(function (c) {
        return '<a class="chip ' + (c[0] === dec ? "on" : "") + '" href="#/films?k=' + kind + (region === "all" || kind !== "modern" ? "" : "&r=" + region) + (c[0] === "all" ? "" : "&d=" + c[0]) + '">' + c[1] + "</a>";
      }).join("") + '<a class="chip ' + (sortBy === "old" ? "on" : "") + '" href="#/films?k=' + kind + (region === "all" || kind !== "modern" ? "" : "&r=" + region) + (dec === "all" ? "" : "&d=" + dec) + "&o=" + (sortBy === "old" ? "new" : "old") + '">' + (sortBy === "old" ? "الأقدم أولاً" : "الأحدث أولاً") + "</a></div>";
      list = list.slice().sort(function (a, b) {
        var ya = parseInt(a.year, 10) || 0, yb = parseInt(b.year, 10) || 0;
        return sortBy === "old" ? ya - yb : yb - ya;
      });
    }
    h += folderTiles;
    h += '<div class="live-count" role="status">نتائج الفلتر: ' + arD(list.length) + ' فيلم</div>';
    if (!list.length) return h + '<div class="empty"><h3>مفيش أفلام بالفلاتر دي</h3><a class="btn btn-solid" href="#/films">كل الأفلام</a></div>';
    var shown = list.slice(0, filmShown);
    h += '<div class="grid c3 stagger" style="margin-top:14px">' + shown.map(posterCard).join("") + "</div>";
    if (list.length > shown.length) {
      h += '<div style="text-align:center;margin:18px 0 8px"><button class="btn btn-soft" id="filmMore">المزيد (' + (list.length - shown.length) + ')</button></div>';
    }
    return h;
  }

  function modernRegion(it) { return it.region || (it.lang === "ar" ? "ar" : "intl"); }
  function blockedItem(id) {
    var fields = ["arabic", "modern", "films", "series", "picks", "subtitled", "officialDocs", "officialFilms", "officialTv"];
    for (var i = 0; i < fields.length; i++) {
      var hit = (DATA[fields[i]] || []).find(function (x) { return x && x.id === id && x.geo === "blocked"; });
      if (hit) return hit;
    }
    return null;
  }
  function viewBlocked(b) {
    return '<div class="pl-off"><span class="pl-off-ico">' + ico("tv") + '</span>' +
      '<h2>' + (b.kind === "series" ? "المسلسل" : "الفيلم") + ' مش متاح في مصر حاليًا</h2>' +
      '<p>' + esc(b.ar) + (b.year ? " · " + esc(b.year) : "") + '</p>' +
      '<p style="margin-top:8px">' + esc(b.blockedReason || "بنحاول نجيب نسخة قانونية شغالة من صاحب الحق، وبنراجعها قبل ما تنزل.") + '</p>' +
      '<div class="pl-off-btns"><a class="btn btn-solid" href="#/films">رجّعني للمكتبة</a></div></div>';
  }
  function itemMeta(it) {
    var parts = [];
    if (!it.noYear && it.year) parts.push(esc(it.year));
    if (it.kind !== "play" && it.genre) parts.push(esc(it.genre));
    if (it.dur) parts.push(fmtDur(it.dur));
    return parts.map(function (m) { return "<span>·</span><span>" + m + "</span>"; }).join("");
  }
  function viewItem(id) {
    if (!itemById(id)) {
      var b = blockedItem(id);
      if (b) return viewBlocked(b);
    }
    var it = itemById(id);
    if (!it) {
      if (!catalogReady()) {
        ensureCatalog(CATALOGS, render);
        return catalogNote(catalogFailed());
      }
      return notFound();
    }
    var p = getProgress(it.id);
    /* الأرشيف أولًا: لو للعنصر ملف mp4 مباشر، شغّله في <video> حتى لو عنده يوتيوب (اليوتيوب يبقى احتياطي) */
    /* السياسة الموحّدة: يوتيوب أول إلا لو متسجل محجوب — الأرشيف احتياطي صامت */
    var yt = !!it.yt && it.geo !== "blocked";
    /* العناصر اللي ليها ترجمة عربية: الأرشيف أول عشان <track> يظهر مضمون */
    if (it.subsAr && it.url && /^https?:/i.test(it.url)) yt = false;
    if (playUrl && /^https?:/i.test(playUrl)) { try { warmArchive(playUrl); } catch (e) {} }
    var seasons = it.seasons || null, curS = 1, curE = 1, playUrl = it.url, epTitle = "";
    if (seasons && seasons.length) {
      var q = parseHash().q;
      var wantS = parseInt(q.s || "1", 10) || 1, wantE = parseInt(q.e || "0", 10) || 0;
      var season = seasons.filter(function (x) { return x.s === wantS; })[0] || seasons[0];
      curS = season.s;
      var epObj = season.eps.filter(function (e) { return (e.k != null ? e.k : e.n) === wantE; })[0] || season.eps[0];
      curE = epObj.n; playUrl = epObj.url;
      var eT = (epObj.t || "").trim();
      epTitle = "الموسم " + (seasonLabel(it, curS)) + " · " + (eT && eT.indexOf("الحلقة") === 0 ? eT : "الحلقة " + curE);
      var __epYt = epObj.yt || epObj.ytbak;
      if (__epYt && epObj.geo !== "blocked") {
        var __epAlts = (it.alts || []).slice();
        if (playUrl && /^https?:/i.test(playUrl)) __epAlts.push({ u: playUrl });
        it = Object.assign({}, it, { yt: __epYt, url: "", alts: __epAlts });
        yt = true;
      }
    }
    // Use the existing browser-compatible derivative of the same Archive.org item.
    if (it.id === "ar-dananir.1940" && /\.avi$/i.test(playUrl || "")) playUrl = playUrl.replace(/\.avi$/i, ".mp4");
    var tapPoster = it.poster || ("https://i.ytimg.com/vi/" + it.yt + "/hqdefault.jpg");
    var nextEp = null;
    if (seasons) {
      var sea = seasons.filter(function (x) { return x.s === curS; })[0] || seasons[0];
      var pos = -1;
      for (var ei = 0; ei < sea.eps.length; ei++) if ((sea.eps[ei].k != null ? sea.eps[ei].k : sea.eps[ei].n) === wantE) pos = ei;
      if (pos > -1 && pos + 1 < sea.eps.length) nextEp = { s: curS, e: (sea.eps[pos + 1].k != null ? sea.eps[pos + 1].k : sea.eps[pos + 1].n) };
      else if (pos > -1) {
        var nxtSea = seasons.filter(function (x) { return x.s === curS + 1; })[0];
        if (nxtSea && nxtSea.eps.length) nextEp = { s: nxtSea.s, e: nxtSea.eps[0].n };
      }
    }
    var h = yt
      ? '<div class="player-wrap fade-in"><button class="pl-tap" id="tapPlay" data-vid="' + it.yt + '" data-item="' + esc(it.id) + '" data-start="' + (p ? Math.floor(p.t) : 0) + '" data-next="' + (nextEp ? ("#/watch/" + encodeURIComponent(it.id) + "?s=" + nextEp.s + "&e=" + nextEp.e) : "") + '" aria-label="تشغيل"><span class="pl-tap-bg" data-bg="url(' + "'" + tapPoster + "'" + ')"></span><span class="pl-tap-btn"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span><span class="pl-tap-t">' + esc(it.ar) + '</span>' + (p ? '<span class="pl-tap-res">هيكمّل من ' + fmtDur(Math.floor(p.t)) + '</span>' : "") + '</button></div>'
      : (it.dm ? '<div class="player-wrap fade-in has-card"><div class="src-card">' +
        '<div class="sc-poster" style="background-image:url(\'' + esc(it.poster || ("https://www.dailymotion.com/thumbnail/video/" + it.dm)) + '\')"></div>' +
        '<div class="sc-t">الإعلان ده مش متاح جوه الموقع دلوقتي</div>' +
        '<p>ديلي موشن رافض يشغّله مدمَّج. تقدر تفتحه على ديلي موشن مباشرة.</p>' +
        '<div class="sc-a"><a class="btn btn-solid" href="https://www.dailymotion.com/video/' + it.dm + '" target="_blank" rel="noopener">افتحه على ديلي موشن</a>' +
        '<a class="btn btn-soft" href="#/amr">رجّعني للكليبات</a></div></div></div>' : '<div class="player-wrap fade-in"><div class="ldr" id="ldr"><b>بيحمّل…</b><span>0%</span></div><video id="player" data-item="' + esc(it.id) + '" data-si="0" onerror="window.__vidErr&&window.__vidErr(this)" onplay="window.__vidWatch&&window.__vidWatch(this)" onprogress="window.__ldr&&window.__ldr(this)" ontimeupdate="window.__ldr&&window.__ldr(this)" controls playsinline preload="auto" poster="' + (it.poster || (it.yt ? "https://i.ytimg.com/vi/" + it.yt + "/hqdefault.jpg" : "")) + '">' +
        '<source src="' + playUrl + '" type="video/mp4">' +
        (it.subsAr ? '<track kind="subtitles" srclang="ar" label="عربي" src="' + esc(it.subsAr) + '" default>' : "") +
        "</video></div>");
    h += '<div class="page-head"><h1>' + esc(it.ar) + "</h1>" +
      (it.en && it.en !== it.ar ? '<div class="en-line" dir="ltr">' + esc(it.en) + "</div>" : "") +
      '<div class="sub"><span class="pill">' + (it.kind === "play" ? "مسرحية" : it.kind === "series" ? "مسلسل" : it.kind === "pick" ? "حلقة مختارة" : it.kind === "episode" ? "حلقة تلفزيونية" : "فيلم") + "</span>" +
      itemMeta(it) + "</div></div>";
    if (yt) h += '<div class="pblock" id="pblock" hidden><div class="pb-ico">!</div><h3>الفيديو ده مش بيشتغل جوه الموقع</h3><p>جربنا كل المصادر المتاحة للعنوان ده وكلها رفضت تشتغل — ممكن تكون محجوبة في مصر. العنصر اتسجل في «مش شغال» في الإعدادات.</p><div class="pb-code"></div><div class="pb-actions"><a class="btn btn-solid" href="https://www.youtube.com/watch?v=' + it.yt + '" target="_blank" rel="noopener">افتح على يوتيوب</a><button class="btn btn-soft" id="pbAlt">جرّب مشغل بديل</button><a class="btn btn-soft" href="#/films">رجّعني للمكتبة</a></div></div>';
    h += (it.dm ? '<div class="pl-fb-line"><a href="https://www.dailymotion.com/video/' + it.dm + '" target="_blank" rel="noopener">لو مش شغال عندك؟ افتحه على Dailymotion</a></div>'
      : yt ? '<div class="pl-fb-line"><a href="https://www.youtube.com/watch?v=' + it.yt + '" target="_blank" rel="noopener">لو مش شغال عندك؟ افتحه على يوتيوب</a></div>' : "") +
      '<div class="actions">' +
      (yt ? "" : '<button class="btn btn-soft" id="restartBtn">من الأول</button>') +
      (!yt && p ? '<span class="pill">وقفت عند ' + fmtDur(p.t) + "</span>" : "") + "</div>";
    if (seasons) {
      var season2 = seasons.filter(function (x) { return x.s === curS; })[0] || seasons[0];
      h += '<div class="ep-head"><h2>الحلقات</h2><span class="pill">' + epTitle + "</span></div>";
      h += '<div class="chips ep-seasons">' + seasons.map(function (x) {
        return '<a class="chip ' + (x.s === curS ? "on" : "") + '" href="#/watch/' + encodeURIComponent(it.id) + "?s=" + x.s + '">الموسم ' + x.s + " (" + x.eps.length + ")</a>";
      }).join("") + "</div>";
      h += '<div class="ep-grid">' + season2.eps.map(function (e) {
        return '<a class="ep-item ' + ((e.k != null ? e.k : e.n) === wantE ? "on" : "") + '" href="#/watch/' + encodeURIComponent(it.id) + "?s=" + curS + "&e=" + (e.k != null ? e.k : e.n) + '">' +
          '<span class="ep-n">' + e.n + "</span><span class=\"ep-t\">" + esc(e.t || ("الحلقة " + e.n)) + "</span></a>";
      }).join("") + "</div>";
    }
    if (it.ep) h += '<div class="desc">' + esc(it.ep) + "</div>";
    h += '<div class="desc">' + esc(it.desc) + "</div>";
    h += it.dm
      ? '<div class="note">المصدر: <a href="' + (/^https?:/.test(it.src || "") ? it.src : "https://www.dailymotion.com") + '" target="_blank" rel="noopener">Dailymotion</a>. البث من مشغّل Dailymotion مباشرة.</div>'
      : yt
      ? '<div class="note">المصدر: <a href="' + (/^https?:/.test(it.src || "") ? it.src : (it.url || it.embed || "https://archive.org")) + '" target="_blank" rel="noopener">' + esc(it.srcName || "قناة رسمية") + '</a> على يوتيوب. البث من المصدر الرسمي مباشرة.</div>'
      : '<div class="note">المصدر: <a href="' + (/^https?:/.test(it.src || "") ? it.src : (it.url || it.embed || "https://archive.org")) + '" target="_blank" rel="noopener">أرشيف الإنترنت</a>. الملف بيتشغّل من سيرفرات الأرشيف مباشرة.</div>';
    var more = ALLITEMS().filter(function (x) { return x.id !== it.id && x.kind === it.kind; }).slice(0, 10);
    if (more.length) h += row("زي كده", more.map(posterCard).join(""), "#/films");
    return h;
  }




  /* ---------------- inline svg icons ---------------- */
  var ICONS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    news: '<circle cx="12" cy="10.5" r="2.3"/><path d="M8.4 14.1a5.1 5.1 0 0 1 0-7.2M15.6 6.9a5.1 5.1 0 0 1 0 7.2"/><path d="M5.6 16.9a9 9 0 0 1 0-12.8M18.4 4.1a9 9 0 0 1 0 12.8"/><path d="M12 12.8V20M9.5 20h5"/>',
    films: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9.5h18M8.5 5v4.5M15.5 5v4.5"/>',
    series: '<rect x="3" y="7.5" width="18" height="11.5" rx="2.5"/><path d="M8.5 3.5 12 7.5l3.5-4"/>',
    docs: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
    kids: '<circle cx="12" cy="12" r="8.5"/><path d="M9 10h.01M15 10h.01M8.5 14.5a4.6 4.6 0 0 0 7 0"/>',
    religion: '<path d="M15.6 3.6a8.5 8.5 0 1 0 4.8 11.6 6.8 6.8 0 0 1-4.8-11.6z"/>',
    sport: '<circle cx="12" cy="12" r="8.5"/><path d="m12 7.6 3.2 2.3-1.2 3.7h-4L8.8 9.9z"/>',
    ent: '<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>',
    general: '<rect x="3" y="9" width="18" height="11" rx="2.5"/><path d="M7.5 9V5h9v4"/><circle cx="12" cy="14.5" r="2.4"/>',
    local: '<path d="M12 20.5s6.5-5.9 6.5-10.5a6.5 6.5 0 1 0-13 0c0 4.6 6.5 10.5 6.5 10.5z"/><circle cx="12" cy="9.8" r="2.3"/>',
    list: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    tv: '<rect x="3" y="6.5" width="18" height="12.5" rx="2.5"/><path d="M8 3.5 12 6.5l4-3"/>',
    saved: '<path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    expand: '<path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5"/>',
    collapse: '<path d="M9 4v5H4M15 20v-5h5M15 4v5h5M9 20v-5H4"/>',
    antenna: '<path d="M12 12.5v8"/><path d="M8.5 20.5h7"/><path d="M12 12.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/><path d="M5.5 3.5 9 7M18.5 3.5 15 7"/>',
    filmsEmpty: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 9.5h18M8.5 5v4.5M15.5 5v4.5"/>',
    music: '<circle cx="7" cy="17" r="3"/><circle cx="18" cy="15" r="3"/><path d="M10 17V6l11-2v11"/>',
    comedy: '<circle cx="12" cy="12" r="8.5"/><path d="M8.6 9.3h.01M15.4 9.3h.01"/><path d="M8 14.2a4.6 4.6 0 0 0 8 0"/>',
    theatre: '<path d="M4 5.5h7v6.5a3.5 3.5 0 0 1-7 0z"/><path d="M13 5.5h7v6.5a3.5 3.5 0 0 1-7 0z"/><path d="M6.4 9h.01M8.8 9h.01M15.4 9h.01M17.8 9h.01"/><path d="M6.2 15.8c1.6 1.4 3.6 1.4 5.2 0M14.6 15.8c1.6 1.4 3.6 1.4 5.2 0"/>'
  };
  function ico(name) {
    var p = ICONS[name] || ICONS.tv;
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>";
  }

  /* ---------------- in-app continuous film channels ---------------- */
  var STUDIOS = DATA.studioCards || [];
  function viewLive() {
    var h = '<div class="page-head"><h1>بث مستمر</h1><div class="sub"><span>' + LIVECH.length + ' قناة أفلام بتلف لوحدها — من مصادر رسمية</span></div></div>';
    h += '<div class="note" style="margin:12px 16px 0">قنوات جوه التطبيق: كل قناة بتعرض أفلام صاحبها ورا بعض، وأول ما فيلم يخلص بيشتغل اللي بعده لوحده. مفيش يوتيوب لايف هنا — دي أفلام كاملة رسمية عندنا.</div>';
    h += '<div class="grid c2 stagger" style="margin-top:14px">' + LIVECH.map(function (c) {
      return '<a class="lv-card" href="#/livech/' + c.id + '">' +
        '<div class="lv-poster" data-bg="url(\'' + smallPoster(c.poster || "") + '\')"></div>' +
        '<div class="lv-body"><div class="lv-name">' + esc(c.name) + '</div><div class="lv-meta"><span class="lv-sub">' + c.films.length + ' فيلم</span><span class="lv-live"><i class="live-dot"></i> شغال</span></div></div></a>';
    }).join("") + "</div>";
    if (STUDIOS.length) {
      h += '<div class="section-head" style="padding:0 16px"><h2>قنوات أصحاب الحقوق</h2></div>';
      h += '<div class="grid c2 stagger" style="margin-top:10px">' + STUDIOS.map(function (s) {
        return '<a class="bq-card" href="#/watch/' + esc(s.yt) + '?ext=1" style="background:#0A4C8F">' +
          '<span class="bq-ico">' + ico("films") + '</span><span class="bq-name">' + esc(s.name) + '</span>' +
          '<span class="bq-sub">' + esc(s.film || "فيلم كامل") + '</span></a>';
      }).join("") + "</div>";
    }
    return h;
  }
  function viewLiveCh(id) {
    var c = null;
    for (var i = 0; i < LIVECH.length; i++) if (LIVECH[i].id === id) c = LIVECH[i];
    if (!c) return notFound();
    var saved = read("lcpos", {})[id] || 0;
    var idx = parseHash().q.i !== undefined ? (parseInt(parseHash().q.i, 10) || 0) : (parseInt(saved, 10) || 0);
    if (idx < 0 || idx >= c.films.length) idx = 0;
    var m = (c.meta && c.meta[idx]) || { ar: "الفيلم " + (idx + 1), year: "" };
    var nxt = c.meta && c.meta[(idx + 1) % c.films.length] ? c.meta[(idx + 1) % c.films.length].ar : "";
    var h = '<div class="page-head"><h1>' + esc(c.name) + '</h1><div class="sub"><span>' + esc(c.desc) + '</span></div></div>';
    h += '<div class="player-wrap fade-in"><div id="lcHost" class="lc-host" data-vid="' + c.films[idx] + '"></div></div>';
    h += '<div class="actions"><a class="btn btn-solid" href="#/livech/' + c.id + '?i=' + ((idx + 1) % c.films.length) + '">شغّل اللي بعده</a>' +
      '<span class="pill">التالي: ' + esc(nxt) + '</span></div>';
    h += '<div class="page-head"><h1>' + esc(m.ar) + '</h1><div class="sub"><span class="pill">دلوقتي</span><span>' + esc(m.year) + '</span></div></div>';
    h += '<div class="ep-head"><h2>بعد كده</h2></div><div class="r-list">' + c.meta.map(function (f, k) {
      return '<a class="r-row" href="#/livech/' + c.id + '?i=' + k + '"><span class="r-num">' + (k + 1) + '</span><span class="r-name">' + esc(f.ar) + '</span><span class="r-badge">' + esc(f.year) + '</span></a>';
    }).join("") + "</div>";
    return h;
  }

  /* ---------------- archive catalog ---------------- */
  var ARCHIVE = window.ARCHIVE || null, archLoading = false, archShown = 30, filmShown = 30;
  var ATYPES = { feature_film: "روائي", documentary: "وثائقي", short: "قصير", animation: "أنيميشن", tv_episode: "مسلسلات", series: "مسلسل" };
  var AGLABEL = { 1: "عربي ووثائقي", 2: "إنجليزي وصامت", 3: "أرشيفات عالمية" };
  function loadArchive(cb) {
    if (ARCHIVE) { cb(); return; }
    if (archLoading) return;
    archLoading = true;
    var sc = document.createElement("script");
    sc.src = "archive.js";
    sc.onload = function () { ARCHIVE = window.ARCHIVE || []; archLoading = false; cb(); };
    sc.onerror = function () { ARCHIVE = []; archLoading = false; cb(); };
    document.head.appendChild(sc);
  }
  function archItem(i) {
    var a = ARCHIVE[i];
    if (!a) return null;
    var v = a[5] || "";
    return { idx: i, title: a[0], year: a[1] || "", type: a[2] || "", lang: a[3] || "", dur: a[4] || 0,
      yt: v.indexOf("yt:") === 0 ? v.slice(3) : "", url: v.indexOf("yt:") === 0 ? "" : v,
      group: a[6], embeddable: a[7] === 1 };
  }
  function viewArchive(q) {
    q = q || {};
    if (!ARCHIVE) { loadArchive(function () { render(); }); return '<div class="page-head"><h1>الأرشيف</h1></div><div class="note" style="margin:16px">بيحمّل الكتالوج…</div>'; }
    var g = q.g === undefined ? 1 : (parseInt(q.g, 10) || 0), t = q.t || "all";
    var list = [];
    for (var i = 0; i < ARCHIVE.length; i++) {
      var it = archItem(i);
      if (g && it.group !== g) continue;
      if (t !== "all" && it.type !== t) continue;
      list.push(it);
    }
    var counts = { 1: 0, 2: 0, 3: 0 }, tc = {};
    ARCHIVE.forEach(function (a) {
      counts[a[6]] = (counts[a[6]] || 0) + 1;
      if (!g || a[6] === g) tc[a[2]] = (tc[a[2]] || 0) + 1;
    });
    var h = '<div class="page-head"><h1>الأرشيف</h1><div class="sub"><span>' + ARCHIVE.length + " عنصر من أرشيفات مجانية قانونية</span></div></div>";
    h += '<div class="chips wrap-chips" style="margin-top:12px">' + [[0, "الكل (" + ARCHIVE.length + ")"]].concat([1, 2, 3].map(function (k) {
      return [k, AGLABEL[k] + " (" + (counts[k] || 0) + ")"];
    })).map(function (c) {
      return '<a class="chip ' + (c[0] === g ? "on" : "") + '" href="#/archive' + (c[0] ? "?g=" + c[0] : "") + '">' + c[1] + "</a>";
    }).join("") + "</div>";
    h += '<div class="chips sub-chips">' + [["all", "كل الأنواع"]].concat(Object.keys(ATYPES).filter(function (k) { return tc[k]; }).map(function (k) {
      return [k, ATYPES[k] + " (" + tc[k] + ")"];
    })).map(function (c) {
      return '<a class="chip ' + (c[0] === t ? "on" : "") + '" href="#/archive?t=' + c[0] + (g ? "&g=" + g : "") + '">' + c[1] + "</a>";
    }).join("") + "</div>";
    if (!list.length) return h + '<div class="empty" style="margin-top:20px"><h3>مفيش نتايج</h3><p>جرّب فلتر تاني.</p></div>';
    var shown = list.slice(0, archShown);
    h += '<div class="grid c3 stagger" style="margin-top:14px">' + shown.map(function (it) {
      var badge = ATYPES[it.type] || "أرشيف";
      return '<a class="p-card" href="#/a/' + it.idx + '">' +
        '<div class="poster" data-bg="url(' + (it.yt ? "'https://i.ytimg.com/vi/" + it.yt + "/mqdefault.jpg'" : "'icons/icon-192.png'") + ')"></div>' +
        '<span class="p-badge">' + badge + "</span>" +
        '<div class="p-body"><div class="p-title">' + esc(it.title) + '</div><div class="p-sub">' + esc((it.year || "") + (it.dur ? " · " + fmtDur(it.dur) : "")) + "</div></div></a>";
    }).join("") + "</div>";
    if (list.length > shown.length) {
      h += '<div style="text-align:center;margin:18px 0 8px"><button class="btn btn-soft" id="archMore">المزيد (' + (list.length - shown.length) + ')</button></div>';
    }
    return h;
  }
  function viewArchiveItem(idx) {
    if (!ARCHIVE) { loadArchive(function () { render(); }); return '<div class="note">لحظة…</div>'; }
    var it = archItem(parseInt(idx, 10));
    if (!it) return notFound();
    var h = "";
    if (!it.embeddable) {
      h = '<div class="player-wrap fade-in"><div class="media-fail"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M8 10l8 4-8 4z"/></svg><h3>بيتفرج عليه على مصدره</h3><p>العنصر ده مش مسموح بتضمينه، فبيتفتح على المكتبة الأصلية في تاب جديد.</p><div class="mf-actions"><a class="btn btn-solid" href="' + esc(it.url) + '" target="_blank" rel="noopener">افتح على المصدر</a><a class="btn btn-soft" href="#/archive">رجّعني للأرشيف</a></div></div></div>';
    } else if (it.yt) {
      h = '<div class="player-wrap fade-in"><button class="pl-tap" id="tapPlay" data-vid="' + it.yt + '" aria-label="تشغيل"><span class="pl-tap-bg" data-bg="url(\'https://i.ytimg.com/vi/' + it.yt + '/hqdefault.jpg\')"></span><span class="pl-tap-btn"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span><span class="pl-tap-t">' + esc(it.title) + '</span></button></div>';
    } else if (it.url) {
      h = '<div class="player-wrap fade-in"><video id="player" controls playsinline preload="metadata"><source src="' + esc(it.url) + '"' + (/\.mkv(\?|$)/i.test(it.url) ? '' : ' type="video/mp4"') + '></video></div>';
    }
    h += '<div class="page-head"><h1>' + esc(it.title) + '</h1><div class="sub"><span class="pill">' + (ATYPES[it.type] || "أرشيف") + "</span>" +
      (it.year ? "<span>" + esc(it.year) + "</span>" : "") + (it.dur ? "<span>·</span><span>" + fmtDur(it.dur) + "</span>" : "") +
      (it.lang ? "<span>·</span><span>" + esc(it.lang) + "</span>" : "") + "</div></div>";
    h += '<div class="actions"><a class="btn btn-soft" href="#/archive">رجّعني للأرشيف</a></div>';
    h += '<div class="note">من كتالوج الأرشيف المجاني. العناصر اللي مش بتتضمّن بتفتح على المصدر في تاب جديد.</div>';
    return h;
  }

  /* ---------------- nilesat frequency guide ---------------- */
  var GUIDE = window.GUIDE || null, guideLoading = false;
  var GBQ = [
    ["news", "الأخبار", "news"], ["ent", "الترفيه", "ent"], ["music", "الأغاني", "music"],
    ["series", "المسلسلات", "series"], ["religion", "الديني", "religion"], ["sport", "الرياضة", "sport"],
    ["kids", "الأطفال", "kids"], ["docs", "الوثائقي", "docs"], ["general", "المنوعات", "general"],
    ["local", "المحلية والإقليمية", "local"]
  ];
  function loadGuide(cb) {
    if (GUIDE || guideLoading) return;
    guideLoading = true;
    var sc = document.createElement("script");
    sc.src = "guide.js";
    sc.onload = function () { GUIDE = window.GUIDE || null; guideLoading = false; if (cb) cb(); };
    sc.onerror = function () { guideLoading = false; toast("الدليل مش متاح دلوقتي"); };
    document.head.appendChild(sc);
  }
  function guideCount(k) {
    var n = 0;
    for (var i = 0; i < GUIDE.ch.length; i++) if (GUIDE.ch[i][8] === k) n++;
    return n;
  }
  function guideRow(r) {
    var freq = Math.round(parseFloat(r[1]));
    var meta = r[3] + " · " + r[4] + " · " + GUIDE.sats[r[5]];
    var badge = r[9]
      ? '<span class="g-badge play">شغّل</span>'
      : '<span class="g-badge rec">على الرسيفر</span>';
    var inner = '<span class="g-name">' + esc(r[0]) + "</span>" +
      '<span class="g-meta"><span class="g-freq">' + freq + " " + r[2] + "</span><span>" + esc(meta) + "</span></span>" +
      badge;
    return r[9]
      ? '<a class="g-row live" href="#/channel/' + r[9] + '">' + inner + "</a>"
      : '<div class="g-row">' + inner + "</div>";
  }
  function viewGuide(bq, guideSub) {
    var h = '<div class="page-head"><h1>دليل نايل سات</h1><div class="sub"><span>ترددات 7 غرب · ' +
      (GUIDE ? GUIDE.ch.length + " قناة مفتوحة" : "بيحمّل…") + "</span></div></div>";
    if (!GUIDE) {
      loadGuide(function () { render(); });
      return h + '<div class="note" style="margin-top:18px">لحظة واحدة…</div>';
    }
    var chips = [["", "الكل", GUIDE.ch.length]].concat(GBQ.map(function (b) { return [b[0], b[1], guideCount(b[0])]; }));
    h += '<div class="chips wrap-chips" style="margin-top:14px">' + chips.map(function (c) {
      return '<a class="chip ' + (c[0] === (bq || "") ? "on" : "") + '" href="#/guide' + (c[0] ? "/" + c[0] : "") + '">' +
        c[1] + " · " + c[2] + "</a>";
    }).join("") + "</div>";
    var all = GUIDE.ch.filter(function (r) { return !bq || r[8] === bq; });
    // sub-split: by satellite + playable (guide names are Latin, so script split is useless)
    var sub = guideSub || "all";
    var rows = all.filter(function (r) {
      if (sub.indexOf("sat:") === 0) return String(r[5]) === sub.slice(4);
      if (sub === "live") return !!r[9];
      return true;
    });
    var satCount = {};
    all.forEach(function (r) { satCount[r[5]] = (satCount[r[5]] || 0) + 1; });
    var nLive = all.filter(function (r) { return !!r[9]; }).length;
    var subChips = [["all", "الكل · " + all.length]];
    Object.keys(satCount).sort().forEach(function (k) {
      var nm = (GUIDE.sats && GUIDE.sats[k]) ? GUIDE.sats[k] : "قمر " + k;
      subChips.push(["sat:" + k, nm + " · " + satCount[k]]);
    });
    subChips.push(["live", "شغالة · " + nLive]);
    h += '<div class="chips sub-chips wrap-chips">' + subChips.map(function (c) {
      return '<a class="chip ' + (c[0] === sub ? "on" : "") + '" href="#/guide' + (bq ? "/" + bq : "") + (c[0] === "all" ? "" : "?s=" + encodeURIComponent(c[0])) + '">' + c[1] + "</a>";
    }).join("") + "</div>";
    rows.sort(function (a, b) { return (b[9] ? 1 : 0) - (a[9] ? 1 : 0) || a[0].localeCompare(b[0]); });
    h += '<div class="g-list" style="margin-top:12px">' + rows.map(guideRow).join("") + "</div>";
    h += '<div class="note" style="margin-top:16px">الترددات دي لقنوات مفتوحة (Free To Air) على أقمار 7 غرب: نايل سات 201 و 301 ويوتلسات 7 غرب A. موقع النايل سات الرسمي مبيشورش قائمة قنوات عامة، فالمصدر قوائم الترددات العلنية المحدّثة يوميًا (KingOfSat). الترددات بتتغير من وقت للتاني — راجعها قبل الضبط على الرسيفر.</div>';
    h += '<div class="note" style="margin-top:10px">القنوات اللي جنبها «شغّل» ليها بث رسمي مجاني على النت وبتتفتح جوه التطبيق على طول. الباقي بيتفرج عليه من الرسيفر بتردده، ومفيش هنا أي قناة مشفّرة ولا أي بث غير رسمي.</div>';
    return h;
  }

  /* ---------------- sections ---------------- */
  var SECTIONS = [
    ["news", "قنوات إخبارية", "بث مباشر رسمي", "#04386F", "", "news"],
    ["arabic-films", "أفلام مصرية", "أفلام مصرية كاملة", "#01B1C3", "", "films"],
    ["foreign-films", "أفلام أجنبية", "أفلام عالمية ومترجمة", "#0A4C8F", "", "films"],
    ["series-ar", "مسلسلات", "مسلسلات بمواسمها وحلقاتها", "#018A9A", "", "series"],
    ["plays", "مسرحيات", "مسرحيات مصرية كاملة", "#7C3AED", "", "theatre"],
    ["mbc-comedy", "MBC مصر كوميدي", "قناة كوميديا مصرية", "#C8102E", "", "comedy"],
    ["amr-diab", "عمرو دياب", "كليبات عمرو دياب الرسمية", "#B3123C", "", "music"],
    ["religion", "ديني", "قنوات قرآنية رسمية", "#0B6E5F", "", "religion"],
    ["sport", "رياضة", "قنوات رياضية رسمية", "#022A55", "", "sport"]
  ];
  var BOUQUETS = [
    ["news", "باقة الأخبار", "قنوات إخبارية", "news", "#04386F", ""],
    ["ent", "باقة الترفيه", "قنوات عامة ومنوعات", "ent", "#0A4C8F", ""],
    ["religion", "باقة الديني", "قنوات قرآنية", "religion", "#0B6E5F", ""],
    ["sport", "باقة الرياضة", "قنوات رياضية", "sport", "#022A55", ""],
    ["kids", "باقة الأطفال", "قنوات أطفال", "kids", "#FBBF31", ""],
    ["docs", "باقة الوثائقي", "قنوات وثائقية", "docs", "#1B5E8C", ""],
    ["series", "باقة المسلسلات", "قنوات مسلسلات", "series", "#0E7C8C", ""],
    ["drama", "باقة الدراما", "قنوات دراما", "series", "#7A3E9D", ""],
    ["general", "باقة المنوعات", "قنوات منوعات", "general", "#1B5E8C", ""],
    ["local", "باقة المحلية", "قنوات محلية وإقليمية", "general", "#0B6E5F", ""],
    ["music", "باقة الأغاني", "قنوات أغاني", "music", "#B03A2E", ""]
  ];
  function channelsOf(cat) { return CHANNELS.filter(function (c) { return c.cat === cat; }); }
  function arabicFilms() {
    return dedupe(filmsOnly(ARABIC).concat(
      MODERN.filter(function (i) { return i.kind === "film" && i.region === "ar"; }),
      FILMS.filter(function (i) { return i.kind === "film" && i.lang === "ar"; })
    ));
  }
  function foreignFilms() {
    return dedupe(filmsOnly(SUBBED).concat(
      MODERN.filter(function (i) { return i.kind === "film" && i.region !== "ar"; }),
      FILMS.filter(function (i) { return i.kind === "film" && i.lang !== "ar"; })
    ));
  }
  var COUNTRY = { "مصري": ["eg", "مصري"], "لبناني": ["lb", "لبناني"], "سوري": ["sy", "سوري"], "خليجي": ["kh", "خليجي"], "مغربي": ["ma", "مغربي"], "أردني": ["jo", "أردني"], "عراقي": ["iq", "عراقي"], "فلسطيني": ["ps", "فلسطيني"], "يمني": ["ye", "يمني"], "سعودي": ["sa", "سعودي"], "كويتي": ["kw", "كويتي"], "إماراتي": ["ae", "إماراتي"], "قطري": ["qa", "قطري"], "بحريني": ["bh", "بحريني"], "عماني": ["om", "عماني"], "كوري": ["kr", "كوري"], "تركي": ["tr", "تركي"], "هندي": ["in", "هندي"], "مكسيكي": ["mx", "مكسيكي"], "ياباني": ["jp", "ياباني"], "صيني": ["cn", "صيني"], "كولومبي": ["co", "كولومبي"], "أجنبي": ["intl", "أجنبي"] };
  var ARAB_CODES = { eg: 1, lb: 1, sy: 1, kh: 1, ma: 1, jo: 1, iq: 1, ps: 1, ye: 1, sa: 1, kw: 1, ae: 1, qa: 1, bh: 1, om: 1 };
  function seriesCountry(it) {
    var r = (it.country || it.region || "").trim();
    if (COUNTRY[r]) return COUNTRY[r];
    if (it.lang === "ar") return ["eg", "عربي"];
    return ["intl", "أجنبي"];
  }
  function seriesOrigin(it) { return ARAB_CODES[seriesCountry(it)[0]] ? "ar" : "foreign"; }
  function seriesOf(origin) { return SERIES.filter(function (x) { return seriesOrigin(x) === origin; }); }
  function seriesCountries(origin) {
    var seen = {}, out = [];
    seriesOf(origin).forEach(function (x) {
      var c = seriesCountry(x);
      if (seen[c[0]]) { seen[c[0]].n++; return; }
      seen[c[0]] = { code: c[0], name: c[1], n: 1 };
      out.push(seen[c[0]]);
    });
    return out.sort(function (a, b) { return b.n - a.n; });
  }
  function sectionNeeds(key) {
    if (key === "arabic-films" || key === "foreign-films" || key === "docs") return ["modern", "classic"];
    if (key === "series" || key === "series-ar" || key === "picks") return ["series"];
    if (key === "plays") return ["plays"];
    if (key === "amr-diab") return ["amr"];
    return [];
  }
  function sectionData(key) {
    if (key === "news") return { title: "قنوات إخبارية", chs: channelsOf("news"), items: [] };
    if (key === "arabic-films") return { title: "أفلام مصرية", chs: [], items: arabicFilms() };
    if (key === "foreign-films") return { title: "أفلام أجنبية", chs: [], items: foreignFilms() };
    if (key === "series") return { title: "مسلسلات", chs: [], items: SERIES };
    if (key === "series-ar") return { title: "مسلسلات", chs: [], items: seriesOf("ar"), origin: "ar" };
    if (key === "plays") return { title: "مسرحيات", chs: [], items: PLAYS };
    if (key === "mbc-comedy") return { title: "MBC مصر كوميدي", chs: ALLCH.filter(function (c) { return c.id === "mbc-comedy"; }), items: [] };
    if (key === "amr-diab") return { title: "عمرو دياب", chs: [], items: AMR };
    if (key === "picks") return { title: "حلقات مختارة", chs: [], items: PICKS };
    if (key === "docs") return { title: "وثائقي", chs: channelsOf("doc"), items: OFFICIAL_DOCS.concat(dedupe(FILMS.concat(MODERN)).filter(function (i) { return i.kind === "film" && i.genre === "وثائقي"; })) };
    if (key === "religion") return { title: "ديني", chs: channelsOf("religion"), items: [] };
    if (key === "sport") return { title: "رياضة", chs: channelsOf("sport"), items: [] };
    return null;
  }
  function sectionCount(key) {
    var d = sectionData(key); return d ? d.chs.length + d.items.length : 0;
  }
  function viewSections() {
    ensureCatalog(CATALOGS, render);
    var h = '<div class="page-head"><h1>الأقسام</h1><div class="sub"><span>كل قسم لوحده</span></div></div>';
    var shown = SECTIONS.filter(function (x) {
      if (x[0] === "series-foreign") return seriesOf("foreign").length > 0;
      if (x[0] === "series-ar") return seriesOf("ar").length > 0;
      if (x[0] === "kids" || x[0] === "religion" || x[0] === "sport" || x[0] === "news") return channelsOf(x[0]).length > 0;
      return sectionCount(x[0]) > 0;
    });
    h += '<div class="grid c2 stagger" style="margin-top:14px">' + shown.map(function (x) {
      return '<a class="sec-card' + (x[3] === "#FBBF31" ? " light" : "") + '" href="#/section/' + x[0] + '" style="background:' + x[3] + '">' +
        '<span class="sec-ico">' + ico(x[5]) + "</span>" +
        '<span class="sec-name">' + x[1] + "</span>" +
        '<span class="sec-sub">' + (sectionCount(x[0]) ? sectionCount(x[0]) + " · " + x[2] : "قريبًا") + "</span></a>";
    }).join("") + "</div>";
    h += '<div class="note" style="margin-top:18px">كل الأقسام مبنية على محتوى رسمي: قنوات بث مباشر من أصحابها، وأفلام كلاسيكية من أرشيف الإنترنت، وأفلام عربية من قنوات رسمية.</div>';
    return h;
  }
  function viewSection(key) {
    var needs = sectionNeeds(key), missing = needs.filter(function (k) { return !DATA[secField(k)]; });
    if (missing.length) {
      ensureCatalog(needs, render);
      return '<div class="page-head"><h1>' + esc((SECTIONS.filter(function (x) { return x[0] === key; })[0] || [0, "القسم"])[1]) + '</h1></div>' + catalogNote(catalogFailed(needs));
    }
    var d = sectionData(key);
    if (!d) return notFound();
    var cq = (parseHash().q || {}).c || "all";
    if (d.origin && cq !== "all") d.items = d.items.filter(function (x) { return seriesCountry(x)[0] === cq; });
    /* فلتر السنة/العقد + صفوف أرشيف رمضان بالسنة — قسم المسلسلات */
    var seriesFilterUI = "", seriesYearRows = "";
    if (key === "series" || key === "series-ar") {
      var qs = parseHash().q || {}, dq = qs.d || "", yq = qs.y || "";
      var RAMADAN_YEARS = [2023, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014, 2013, 2011, 2010, 2009, 2007, 2006];
      var base = d.items.slice(), decN = {}, yearN = {};
      base.forEach(function (x) {
        var y = parseInt(x.year, 10);
        if (!y) return;
        var dc = Math.floor(y / 10) * 10;
        decN[dc] = (decN[dc] || 0) + 1;
        yearN[y] = (yearN[y] || 0) + 1;
      });
      var decs = Object.keys(decN).map(Number).sort(function (a, b) { return b - a; });
      if (dq && !decN[+dq]) dq = "";
      if (yq && !yearN[+yq]) yq = "";
      if (dq) d.items = d.items.filter(function (x) { var y = parseInt(x.year, 10); return y && Math.floor(y / 10) * 10 === +dq; });
      if (yq) d.items = d.items.filter(function (x) { return String(x.year) === String(+yq); });
      var sBase = "#/section/" + key;
      if (yq) d.title = (RAMADAN_YEARS.indexOf(+yq) > -1 ? "رمضان " : "مسلسلات ") + arD(yq);
      else if (dq) d.title = "مسلسلات · " + arD(dq) + "–" + arD(+dq + 9);
      seriesFilterUI = '<div class="chips wrap-chips" style="margin-top:12px">' +
        '<a class="chip ' + (!dq && !yq ? "on" : "") + '" href="' + sBase + '">كل المسلسلات (' + arD(base.length) + ')</a>' +
        decs.map(function (dc) {
          return '<a class="chip ' + (+dq === dc ? "on" : "") + '" href="' + sBase + '?d=' + dc + '">' + arD(dc) + "–" + arD(dc + 9) + " (" + arD(decN[dc]) + ")</a>";
        }).join("") + "</div>";
      if (dq) {
        var yl = Object.keys(yearN).map(Number).filter(function (y) { return Math.floor(y / 10) * 10 === +dq; }).sort(function (a, b) { return b - a; });
        seriesFilterUI += '<div class="chips wrap-chips" style="margin-top:8px">' + yl.map(function (y) {
          return '<a class="chip ' + (+yq === y ? "on" : "") + '" href="' + sBase + '?d=' + dq + '&y=' + y + '">' + arD(y) + " (" + arD(yearN[y]) + ")</a>";
        }).join("") + "</div>";
      }
      if (!dq && !yq) {
        seriesYearRows = RAMADAN_YEARS.filter(function (y) { return yearN[y]; }).map(function (y) {
          var items = base.filter(function (x) { return String(x.year) === String(y); });
          return row("رمضان " + arD(y), items.slice(0, 12).map(posterCard).join(""),
            sBase + "?d=" + (Math.floor(y / 10) * 10) + "&y=" + y);
        }).join("");
      }
    }
    var h = '';
    if (false) {
      var cs = seriesCountries(d.origin);
      if (cs.length > 1) {
        h += '<div class="chips wrap-chips" style="margin-top:12px">' +
          '<a class="chip ' + (cq === "all" ? "on" : "") + '" href="#/section/' + key + '">الكل (' + seriesOf(d.origin).length + ')</a>' +
          cs.map(function (c) {
            return '<a class="chip ' + (cq === c.code ? "on" : "") + '" href="#/section/' + key + '?c=' + c.code + '">' + esc(c.name) + " (" + c.n + ")</a>";
          }).join("") + "</div>";
      }
    }
    var badMap = read("embbad", {});
    /* العلامة بتتشال بعد 14 يوم: فشل مؤقت ميشلش العنوان للأبد */
    var badCut = Date.now() - 3 * 86400000;
    Object.keys(badMap).forEach(function (k) { var e = badMap[k]; if (!e || !e.t || e.t < badCut) delete badMap[k]; });
    var badTotal = d.items.filter(function (x) { return badMap[x.id]; }).length;
    /* أي عنصر فشلت كل مصادره بيتشال من العرض تلقائيًا — ويرجع من «مش شغال» في الإعدادات */
    /* مفيش إخفاء أوتوماتيك نهائي: كل العناصر تفضل ظاهرة، واللي مش شغال جوه بيفتح على يوتيوب */
    var hideBad = false;
    var badN = badTotal;
    if (badN) {
      var hideChip = '<div class="chips wrap-chips" style="margin-top:12px"><span class="chip">' + arD(badN) + ' بيفتح على يوتيوب بره الموقع</span></div>';
    } else { var hideChip = ""; }
    var amrTiles = "";
    if (key === "amr-diab") {
      var ag = (parseHash().q || {}).g || "";
      var AGRP = [["films", "أفلام"], ["clip", "كليبات"], ["live", "حفلات"], ["single", "سنجل"], ["song", "أغاني"], ["ad", "إعلانات"], ["int", "لقاءات"], ["frag", "مقاطع"]];
      var acount = {};
      d.items.forEach(function (x) { acount[x.grp] = (acount[x.grp] || 0) + 1; });
      if (ag && !AGRP.some(function (g) { return g[0] === ag; })) ag = "";
      if (ag) {
        d.items = d.items.filter(function (x) { return x.grp === ag; });
        var lbl = AGRP.filter(function (g) { return g[0] === ag; })[0];
        if (lbl) d.title = "عمرو دياب · " + lbl[1];
      } else {
        amrTiles = '<div class="sec-grid stagger" style="margin-top:14px">' + AGRP.filter(function (g) { return acount[g[0]]; }).map(function (g) {
          return '<a class="sec-big" href="#/section/amr-diab?g=' + g[0] + '" style="--sc:#B3123C">' +
            '<span class="sb-ico">' + ico("music") + '</span>' +
            '<span class="sb-name">' + g[1] + '</span>' +
            '<span class="sb-n">' + arD(acount[g[0]]) + ' عنوان</span></a>';
        }).join("") + "</div>";
        d.items = [];
      }
    }
    var playsFolder = ""; /* مسرح مصر اتشال بالكامل — قسم المسرحيات بيعرض المسرحيات بس */
    h += '<div class="page-head"><h1>' + esc(d.title) + "</h1><div class=\"sub\"><span>" +
      (d.chs.length ? d.chs.length + " قناة" : "") + (d.chs.length && d.items.length ? " · " : "") +
      (d.items.length ? arD(d.items.length) + " عنوان" : "") + "</span>" +
      (badN ? '<span style="color:#FBBF31">' + arD(badN) + " بيفتح على يوتيوب</span>" : "") +
      "</div></div>" + hideChip + playsFolder + amrTiles + seriesFilterUI;
    if (d.chs.length) h += '<div class="grid c2 stagger" style="margin-top:14px">' + d.chs.map(chTile).join("") + "</div>";
    h += seriesYearRows;
    if (d.items.length) h += '<div class="grid ' + (key === "series" || key === "series-ar" || key === "picks" ? "c2" : "c3") + ' stagger" style="margin-top:14px">' + d.items.map(posterCard).join("") + "</div>";
    if (!d.chs.length && !d.items.length && !amrTiles) {
      h += '<div class="empty"><div class="em-ico">' + ico("films") + '</div><h3>القسم ده فاضي دلوقتي</h3>' +
        '<p>' + (key === "arabic-films"
          ? "مفيش فيلم عربي متاح من مصدر رسمي في القسم ده دلوقتي."
          : "مفيش محتوى متاح في القسم ده حاليًا.") + "</p></div>";
    }
    return h;
  }
  /* ---------------- receiver mode (نايل سات) ---------------- */
  var BQORDER = ["eg", "news", "ent", "general", "local", "series", "drama", "religion", "sport", "kids", "docs", "music"];
  var BQLABEL = { eg: "باقة قنوات مصرية", news: "باقة الأخبار", ent: "باقة الترفيه", movies: "باقة الأفلام", series: "باقة المسلسلات", religion: "باقة الديني", sport: "باقة الرياضة", kids: "باقة الأطفال", docs: "باقة الوثائقي", doc: "باقة الوثائقي", general: "باقة المنوعات", local: "باقة المحلية والإقليمية", drama: "باقة الدراما", music: "باقة الأغاني" };
  var BQICON = { eg: "tv", news: "news", ent: "ent", movies: "films", series: "series", religion: "religion", sport: "sport", kids: "kids", docs: "docs", doc: "docs", general: "general", local: "local", drama: "series", music: "music" };
  var BQCOLOR = { eg: "#C8102E", news: "#04386F", ent: "#0A4C8F", movies: "#01B1C3", series: "#018A9A", religion: "#0B6E5F", sport: "#022A55", kids: "#FBBF31", docs: "#1B5E8C", doc: "#1B5E8C", general: "#0A4C8F", local: "#056C86", drama: "#5B3A8C", music: "#8A2F6B" };
  var RECV = null, NUMS = {};
  function recvList() {
    if (RECV) return RECV;
    var rows = [], inGuide = {};
    GUIDE.ch.forEach(function (r) {
      var cid = r[9] || "";
      if (cid && inGuide[cid]) return;
      var ch = cid ? chById(cid) : null;
      rows.push({ n: ch ? ch.name : r[0], bq: ch ? ch.bouquet : r[8], f: r[1], p: r[2], sr: r[3], fec: r[4], sat: r[5], cid: cid, noFreq: false });
      if (cid) inGuide[cid] = 1;
    });
    CHANNELS.forEach(function (c) {
      if (inGuide[c.id]) return;
      rows.push({ n: c.name, bq: c.bouquet, f: "", p: "", sr: "", fec: "", sat: -1, cid: c.id, noFreq: true });
    });
    rows.sort(function (a, b) {
      var d = BQORDER.indexOf(a.bq) - BQORDER.indexOf(b.bq);
      return d ? d : a.n.localeCompare(b.n);
    });
    rows.forEach(function (r, i) { r.num = i + 1; if (r.cid) NUMS[r.cid] = r.num; });
    RECV = rows;
    return rows;
  }
  function freqLine(r) {
    if (r.noFreq) return "بث رسمي على النت";
    return Math.round(parseFloat(r.f)) + " " + r.p + " · " + r.sr + " · " + r.fec + " · " + GUIDE.sats[r.sat];
  }
  function rcvRow(r, noFreq) {
    return '<a class="r-row' + (r.cid ? " live" : "") + '" href="#/rcv/' + r.num + '">' +
      '<span class="r-num">' + r.num + "</span>" +
      '<span class="r-main"><span class="r-name">' + esc(r.n) + '</span>' +
      (noFreq ? "" : '<span class="r-sub">' + esc(freqLine(r)) + "</span>") + "</span>" +
      (r.cid ? '<span class="r-badge play">شغّل</span>' : '<span class="r-badge">على الرسيفر</span>') + "</a>";
  }
  function playableIdx() {
    var out = [], rows = recvList();
    for (var i = 0; i < rows.length; i++) if (rows[i].cid) out.push(i);
    return out;
  }
  function neighbour(num, dir) {
    var idx = playableIdx(), i;
    if (!idx.length) return num;
    var at = idx.indexOf(num - 1);
    if (at > -1) { i = at + dir; if (i < 0) i = idx.length - 1; if (i >= idx.length) i = 0; return idx[i] + 1; }
    if (dir > 0) { for (i = 0; i < idx.length; i++) if (idx[i] + 1 > num) return idx[i] + 1; return idx[0] + 1; }
    for (i = idx.length - 1; i >= 0; i--) if (idx[i] + 1 < num) return idx[i] + 1;
    return idx[idx.length - 1] + 1;
  }
  function viewNilesat() {
    var liveRows = GUIDE ? recvList().filter(function (r) { return r.cid && chById(r.cid); }) : [];
    var h = '<div class="page-head"><h1>نايل سات</h1><div class="sub"><span>' +
      (GUIDE ? liveRows.length + " قناة بتشتغل دلوقتي" : "بيحمّل…") + "</span></div></div>";
    if (!GUIDE) { loadGuide(function () { render(); }); return h + '<div class="note" style="margin-top:18px">لحظة واحدة…</div>'; }
    var rows = recvList(), last = read("lastch", 0), lr = rows[last - 1];
    h += '<div class="rcv-top"><input id="rcvInput" class="rcv-input" type="tel" inputmode="numeric" maxlength="4" placeholder="رقم القناة" aria-label="رقم القناة"><button class="btn btn-solid" id="rcvGo">اذهب</button></div>';
    h += '<div class="keypad" id="keypad">' + ["1","2","3","4","5","6","7","8","9"].map(function (d) {
      return '<button class="kp" data-k="' + d + '">' + d + "</button>";
    }).join("") + '<button class="kp kp-fn" data-k="del">⌫</button><button class="kp" data-k="0">0</button><button class="kp kp-fn" data-k="clr">مسح</button></div>';
    if (!liveRows.length) return h + '<div class="note" style="margin-top:18px">لسه بجمّع البثوث الرسمية للقنوات — ارجعلي بعد شوية.</div>';
    if (lr && lr.cid) h += '<a class="rcv-last" href="#/rcv/' + last + '"><span class="rl-num">' + last + '</span><span class="rl-txt"><b>' + esc(lr.n) + '</b><span>آخر قناة اتفرجت عليها</span></span><span class="rl-play">▶</span></a>';
    var liveBq = {};
    liveRows.forEach(function (r) { liveBq[r.bq] = (liveBq[r.bq] || 0) + 1; });
    var chips = [["news", "أخبار"], ["sport", "رياضة"], ["series", "مسلسلات"], ["drama", "دراما"], ["religion", "ديني"], ["kids", "أطفال"], ["docs", "وثائقي"], ["general", "منوعات"], ["local", "محلية"], ["music", "أغاني"]];
    var dramaN = rows.filter(function (r) { return /drama|دراما/i.test(r.n || ""); }).length;
    h += '<div class="chips wrap-chips" style="margin-top:12px">' + chips.filter(function (c) {
      var n = c[0] === "drama" ? dramaN : (liveBq[c[0]] || 0);
      return n > 0;
    }).map(function (c) {
      var n = c[0] === "drama" ? dramaN : (liveBq[c[0]] || 0);
      return '<a class="chip" href="#/bouquet/' + c[0] + '">' + c[1] + " (" + n + ")</a>";
    }).join("") + "</div>";
    var bqs = BQORDER.filter(function (k) { return liveBq[k]; });
    if (bqs.length) h += '<div class="grid c2 stagger" style="margin-top:14px">' + bqs.map(function (k) {
      return '<a class="bq-card' + (k === "kids" ? " light" : "") + '" href="#/bouquet/' + k + '" style="background:' + BQCOLOR[k] + '">' +
        '<span class="bq-ico">' + ico(BQICON[k]) + '</span><span class="bq-name">' + BQLABEL[k] + '</span><span class="bq-sub">' + plural(liveBq[k], 'قناة شغالة', 'قناتان شغالتان', 'قنوات شغالة', 'قناة شغالة');
    }).join("") + "</div>";
    h += '<div class="r-list" style="margin-top:14px">' + liveRows.map(function (r) { return rcvRow(r, true); }).join("") + "</div>";
    h += '<div class="note" style="margin-top:16px">دوس على أي قناة وتشتغل على طول، أو اكتب رقمها فوق. <a href="#/guide" style="color:var(--accent);font-weight:700">دليل الترددات الكامل</a> لو بتدور على تردد قناة على الرسيفر.</div>';
    return h;
  }
  function viewRcv(num) {
    if (!GUIDE) { loadGuide(function () { render(); }); return '<div class="note" style="margin-top:18px">لحظة واحدة…</div>'; }
    var rows = recvList(), r = rows[parseInt(num, 10) - 1];
    if (!r) return notFound();
    write("lastch", r.num);
    var ch = r.cid ? chById(r.cid) : null;
    var h = '<div class="rcv-head"><a class="rcv-back" href="#/bouquet/' + r.bq + '" aria-label="رجوع">‹</a>' +
      '<span class="rcv-no">' + r.num + '</span><span class="rcv-name">' + esc(r.n) + "</span></div>";
    if (ch) {
      var src = ch.vid ? ytUrl(ch.vid, "autoplay=1&enablejsapi=1")
        : "";
      h += '<div class="rcv-player fade-in" id="tvStage" data-vid="' + ch.vid + '" data-name="' + esc(ch.name) + '" data-cid="' + ch.id + '"><div id="tvHost" class="lc-host"></div><div class="pblock" id="pblock" hidden>' +
        '<div class="pb-ico">!</div><h3>يوتيوب رافض التشغيل على الشبكة دي</h3>' +
        '<p>ده بيحصل لما يوتيوب يشك إن الاتصال آلي. جرّب تفتحه على يوتيوب، أو شوف قناة تانية.</p>' +
        '<div class="pb-actions"><a class="btn btn-solid" href="https://www.youtube.com/watch?v=' + ch.vid + '" target="_blank" rel="noopener">افتح على يوتيوب</a>' +
        '<a class="btn btn-soft" href="#/channel/' + (nextChannelId(ch.id) || ch.id) + '">جرّب قناة تانية</a></div></div></div>';
    } else {
      var fl = r.noFreq ? "مش على القمر" : ("التردد " + Math.round(parseFloat(r.f)) + " " + r.p);
      h += '<div class="rcv-off"><div class="off-ico">' + ico("antenna") + '</div><h3>' + esc(r.n) + '</h3><p class="off-freq">مفتوحة على القمر — ' + esc(fl) + '</p><p class="off-note">' + esc(freqLine(r)) + '</p></div>';
    }
    h += '<div class="rcv-ctl"><a class="btn btn-soft" href="#/rcv/' + neighbour(r.num, -1) + '">‹ السابقة</a>' +
      '<a class="btn btn-soft" href="#/rcv/' + neighbour(r.num, 1) + '">التالية ›</a></div>';
    var same = rows.filter(function (x) { return x.bq === r.bq; });
    h += '<div class="rcv-strip">' + same.map(function (x) {
      return '<a class="rs-item' + (x.num === r.num ? " on" : "") + (x.cid ? " live" : "") + '" href="#/rcv/' + x.num + '"><span class="rs-num">' + x.num + "</span><span>" + esc(x.n) + "</span></a>";
    }).join("") + "</div>";
    return h;
  }
  function viewBouquet(key) {
    if (key === "drama") {
      if (!GUIDE) { loadGuide(function () { render(); }); return '<div class="page-head"><h1>دراما</h1></div><div class="note" style="margin-top:14px">لحظة واحدة…</div>'; }
      var drows = recvList().filter(function (r) { return /drama|دراما/i.test(r.n || ""); });
      var dh = '<div class="page-head"><h1>دراما</h1><div class="sub"><span>' + drows.length + ' قناة</span></div></div>';
      dh += '<div class="r-list" style="margin-top:14px">' + drows.map(function (r) { return rcvRow(r, !!r.cid); }).join("") + "</div>";
      return dh;
    }
    if (!BQLABEL[key]) return notFound();
    if (!GUIDE) { loadGuide(function () { render(); }); return '<div class="page-head"><h1>' + esc(BQLABEL[key]) + '</h1></div><div class="note" style="margin-top:14px">لحظة واحدة…</div>'; }
    var rows = recvList().filter(function (r) { return r.bq === key && r.cid; });
    var h = '<div class="page-head"><h1>' + esc(BQLABEL[key]) + '</h1><div class="sub"><span>' + plural(rows.length, 'قناة شغالة', 'قناتان شغالتان', 'قنوات شغالة', 'قناة شغالة');
    if (!rows.length) return h + '<div class="note" style="margin-top:14px">مفيش قناة شغالة في الباقة دي دلوقتي. جرّب باقة تانية من صفحة القنوات.</div>';
    if (key === "movies") ensureCatalog(CATALOGS, render);
    if (key === "movies") h += '<a class="guide-card" href="#/films"><span class="gc-ico">' + ico("films") + '</span><span class="gc-txt"><b>مكتبة الأفلام</b><span>' + displayedTitleCount() + '</span></span><span class="gc-arrow">‹</span></a>';
    h += '<div class="r-list" style="margin-top:12px">' + rows.map(rcvRow).join("") + "</div>";
    return h;
  }
  function optRow(label, hint, opts, cur, key, extra) {
    return '<div class="set-row"><div class="set-lbl"><b>' + esc(label) + '</b>' + (hint ? '<span>' + esc(hint) + '</span>' : "") + '</div>' +
      '<div class="chips set-opts">' + opts.map(function (o) {
        return '<button class="chip' + (o[0] === cur ? " on" : "") + '" data-set="' + key + '" data-val="' + o[0] + '">' + o[1] + '</button>';
      }).join("") + '</div></div>' + (extra || "");
  }
  var __trashOpen = false, __badOpen = false;
  function viewSettings() {
    __trashOpen = false; __badOpen = false;   /* الحالة متتحفظش: كل فتحة صفحة تبدأ مقفولة */
    setTimeout(recheckEmbBad, 60);
    ensureCatalog(CATALOGS, render);
    var h = '<div class="page-head"><h1>الإعدادات</h1><div class="sub"><span>كل خيار هنا بيشتغل فعلًا وبيفضل محفوظ</span></div></div>';
    var __tr = dataTrashed(), __dm = delMap(), __trN = __tr.length + Object.keys(__dm).length;
    var __trRows = __tr.map(function (it) {
      return '<div class="set-row tr-in-row"><div class="set-lbl"><b>' + esc(it.ar || it.id) + '</b><span>' + esc(it.section || "") + '</span></div>' +
        '<div class="chips set-opts"><button class="chip" data-keep="' + esc(it.id) + '">استرجاع</button></div></div>';
    }).join("") + Object.keys(__dm).map(function (id) {
      var e = __dm[id] || {}, it = e.snap || {};
      return '<div class="set-row tr-in-row"><div class="set-lbl"><b>' + esc(it.ar || id) + '</b><span>' + esc(it.section || "") + '</span></div>' +
        '<div class="chips set-opts"><button class="chip" data-restore="' + esc(id) + '">استرجاع</button></div></div>';
    }).join("");
    h += '<div class="set-group"><h2>المكتبة</h2>' +
      '<div class="set-row set-fold" id="trashHead" role="button" tabindex="0" aria-expanded="false" style="display:flex;flex-direction:row;align-items:center;gap:12px;padding:10px 0;font-weight:700;cursor:pointer">' +
      '<span class="trash-ico" style="display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:11px;background:#B3123C14;color:#B3123C"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/><path d="M10 11v6M14 11v6"/></svg></span>' +
      '<span style="flex:1">سلة المحذوفات</span>' +
      '<span class="pill">' + arD(__trN) + '</span>' +
      '<span class="fold-chev" style="display:inline-block;transition:transform .18s;opacity:.55;font-size:20px;line-height:1">‹</span></div>' +
      '<div id="trashBody" hidden>' + (__trN
        ? '<div class="fold-list">' + __trRows + '</div>'
        : '<div class="set-row"><div class="set-lbl"><span>مفيش محذوفات دلوقتي.</span></div></div>') +
        '<a class="btn btn-soft" href="#/trash" style="margin:10px 0">افتح صفحة المحذوفات</a></div></div>';
    var badM = read("embbad", {}), badIds = Object.keys(badM);
    if (badIds.length) {
      h += '<div class="set-group"><h2 id="badHead" role="button" tabindex="0" aria-expanded="false" style="cursor:pointer;display:flex;align-items:center;gap:8px">ملاحظة: مش شغال عندك (' + arD(badIds.length) + ')<span class="fold-chev" style="display:inline-block;transition:transform .18s;opacity:.55;font-size:18px;line-height:1">‹</span></h2><div id="badBody" hidden>' +
        badIds.slice(0, 30).map(function (bid) {
          var bi = itemByIdLoose(bid) || {};
          return '<div class="set-row"><div class="set-lbl"><b>' + esc(bi.ar || bid) + '</b><span>' + esc(sectionNameOf(bi) || "مصدره مش شغال") + '</span></div><div class="chips set-opts"><button class="chip" data-clearbad="' + esc(bid) + '">رجّعه للتجربة</button></div></div>';
        }).join("") +
        '<div class="set-row"><div class="set-lbl"><span>دي ملاحظات مش أحكام: بندوّرلها على مصدر تاني، وبتتشال لوحدها أول ما تشتغل عندك.</span></div>'
        '<div class="chips set-opts"><button class="chip" id="clearBadAll">امسح الملاحظات كلها</button></div></div></div></div>';
    }
    h += '<div class="set-group"><h2>المشاهدة</h2>' +
      optRow("الجودة", "أعلى جودة على حساب النت، أو توفير بيانات على الباقة المحدودة", [["auto", "تلقائي"], ["high", "أعلى جودة"], ["saver", "توفير بيانات"]], S.quality, "quality") +
      optRow("سرعة التشغيل", "بتتطبق على كل مشغل بيفتح بعد كده", [["0.75", "×٠٫٧٥"], ["1", "عادي"], ["1.25", "×١٫٢٥"], ["1.5", "×١٫٥"], ["2", "×٢"]], String(S.speed), "speed") +
      optRow("كمّل من مكان ما وقفت", "المشغل بيرجع للثانية اللي إنت قفلت عندها", [["1", "مفعّل"], ["0", "مقفول"]], S.resume ? "1" : "0", "resume") +
      optRow("شغّل اللي بعده تلقائيًا", "الحلقة اللي بعدها في المسلسل، والفيلم اللي بعده في البث المستمر", [["1", "مفعّل"], ["0", "مقفول"]], S.autoplayNext ? "1" : "0", "autoplayNext") +
      '</div>';
    h += '<div class="set-group"><h2>الشكل</h2>' +
      optRow("الوضع", "نهاري أو ليلي", [["light", "نهاري"], ["dark", "ليلي"]], S.theme, "theme") +
      optRow("حجم الخط", "بيأثر على العناوين والوصف في كل الشاشات", [["normal", "عادي"], ["large", "كبير"], ["small", "صغير"]], S.font, "font") +
      '</div>';
    h += '<div class="set-group"><h2>الصوت</h2>' +
      optRow("أصوات الواجهة", "نغمة خفيفة عند فتح الأقسام والضغط على الأزرار", [["1", "مفعّل"], ["0", "مقفول"]], S.sound ? "1" : "0", "sound") +
      '</div>';
    h += '<div class="set-group"><h2>البيانات</h2>' +
      '<div class="set-row"><div class="set-lbl"><b>الكاش والتحديثات</b><span>بيمسح نسخة الموقع المحفوظة عشان تفتح آخر نسخة</span></div>' +
      '<div class="chips set-opts"><button class="chip" id="clearCache">امسح الكاش</button><button class="chip" id="forceUpdate">هات آخر نسخة</button></div></div>' +
      '<div class="set-row"><div class="set-lbl"><b>سجل المشاهدة</b><span>بيمسح بيانات المشاهدة من جهازك</span></div>' +
      '<div class="chips set-opts"><button class="chip" id="clearWatch">امسح السجل</button></div></div>' +
      '</div>';
    h += '<div class="set-group"><h2>عن التطبيق</h2><div class="set-about">' +
      '<div><span>الإصدار</span><b>v' + (window.__VER || "71") + '</b></div>' +
      '<div><span>نسخة الكاش</span><b id="cacheVer">' + (window.__CACHE || "—") + '</b></div>' +
      '<div><span>المكتبة</span><b>' + displayedTitleCount() + ' · ' + CHANNELS.length + ' قناة</b></div>' +
      '<div><span>القنوات</span><b>' + (CHANNELS.length) + ' قناة · ' + (LIVECH.length) + ' قناة بث مستمر</b></div>' +
      '<div><span>المصادر</span><b>قنوات رسمية وأرشيف الإنترنت</b></div>' +
      '</div></div>';
    h += '<div class="set-card" style="margin:16px"><div class="sc-t">فحص يوتيوب من جهازك</div>' +
      '<p style="margin:6px 0 10px;color:#48566b;font-size:14px;line-height:1.6">يوتيوب بيحجب ناس في مصر من غير ما يبان من السيرفر. الفحص ده بيشغّل الفيديوهات من جهازك في الخلفية (بدون صوت) ويعرف المحجوب. بيكمّل لوحده لو خرجت من الصفحة أو قفلت التطبيق ورجعت، واللي مالوش رد بيتسجل «مش معروف» وبيتعاد في جولة تانية — مش بيتخفي بالشك.</p>' +
      '<div class="sc-a"><button class="btn btn-solid" id="geoScan">افحص يوتيوب</button>' +
      '<button class="btn btn-soft" id="geoStop">إيقاف</button>' +
      '<button class="btn btn-soft" id="geoExport">صدّر النتيجة</button>' +
      '<button class="btn btn-soft" id="geoClear">امسح النتيجة</button>' +
      '<button class="btn btn-soft" id="geoReset">فحص جديد كامل (يستبدل)</button></div>' +
      '<div id="geoProg" style="margin-top:10px;font-size:14px;color:#0A4C8F"></div>' +
      '<div id="geoNote" style="margin-top:6px;font-size:12.5px;opacity:.7"></div></div>';
    h += '<div class="note" style="margin:16px">مفيش محتوى مقرصن. كل الأفلام والقنوات من مصادر رسمية، وأي عنصر مش متحقق مايتنشرش.</div>';
    return h;
  }
  /* ---------- فاحص حجب يوتيوب من جهاز المستخدم ---------- */
  /* ---------- ترجمة فوق مشغل يوتيوب (YT.Player مش بيعرض WebVTT) ---------- */
  var __vttCache = {};
  function parseVtt(txt) {
    var out = [], lines = String(txt || "").split(/\r?\n/), cur = null;
    function sec(t) {
      var m = t.trim().match(/(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/);
      if (!m) { m = t.trim().match(/(\d{1,2}):(\d{2})[.,](\d{1,3})/); if (m) return (+m[1]) * 60 + (+m[2]) + (+m[3]) / 1000; return null; }
      return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
    }
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (L.indexOf("-->") > -1) {
        var parts = L.split("-->");
        var a = sec(parts[0]), b = sec(parts[1]);
        if (a !== null && b !== null) cur = { s: a, e: b, t: [] };
        continue;
      }
      if (cur && L.trim() === "") { if (cur.t.length) out.push({ s: cur.s, e: cur.e, t: cur.t.join(" ").replace(/<[^>]+>/g, "") }); cur = null; continue; }
      if (cur && L.trim() && L.indexOf("WEBVTT") !== 0 && !/^\d+$/.test(L.trim())) cur.t.push(L.trim());
    }
    if (cur && cur.t.length) out.push({ s: cur.s, e: cur.e, t: cur.t.join(" ").replace(/<[^>]+>/g, "") });
    return out;
  }
  function attachSubOverlay(hostId, url) {
    try {
      var host = document.getElementById(hostId);
      if (!host || !url) return;
      var wrap = host.closest ? host.closest(".player-wrap") : null;
      if (!wrap) return;
      var box = wrap.querySelector(".subov");
      if (!box) {
        box = document.createElement("div");
        box.className = "subov";
        box.style.cssText = "position:absolute;left:0;right:0;bottom:10px;text-align:center;pointer-events:none;z-index:4;padding:0 12px";
        wrap.appendChild(box);
      }
      function run(cues) {
        var iv = setInterval(function () {
          var pl = players[hostId];
          if (!pl || !pl.getCurrentTime) return;
          if (!document.body.contains(host)) { clearInterval(iv); return; }
          var t = 0;
          try { t = pl.getCurrentTime(); } catch (e) { return; }
          var found = null;
          for (var i = 0; i < cues.length; i++) { if (t >= cues[i].s && t <= cues[i].e) { found = cues[i]; break; } }
          if (found) {
            box.innerHTML = '<span style="display:inline-block;background:rgba(0,0,0,.78);color:#fff;font-size:17px;line-height:1.5;padding:6px 12px;border-radius:8px;max-width:92%">' + esc(found.t) + "</span>";
          } else if (box.innerHTML) { box.innerHTML = ""; }
        }, 250);
        window.addEventListener("pagehide", function () { clearInterval(iv); });
      }
      if (__vttCache[url]) { run(__vttCache[url]); return; }
      fetch(url).then(function (r) { return r.text(); }).then(function (t) {
        var cues = parseVtt(t);
        __vttCache[url] = cues;
        run(cues);
      }).catch(function () {});
    } catch (e) {}
  }
  window.__attachSubOverlay = attachSubOverlay;
  function ytGeoMap() { try { return read("ytgeo", {}) || {}; } catch (e) { return {}; } }
  function ytGeoSet(id, st) { try { var m = ytGeoMap(); m[id] = st; write("ytgeo", m); window.__YTGEO = m; } catch (e) {} }
  function ytGeoItems() {
    var out = [], seen = {};
    ALLITEMS().forEach(function (x) {
      if (!x || !x.yt || seen[x.yt]) return;
      if (x.geo === "ok" || x.geo === "verified") return;   /* متسجل شغال من فحص المستخدم */
      seen[x.yt] = 1;
      out.push(x.yt);
    });
    return out;
  }
  /* ---------- فاحص يوتيوب: pool ثابت ١٠ مشغلات + خلفية + wake lock + استكمال من أول عنصر من غير نتيجة ---------- */
  var GEO_RUN_KEY = "ytgeo_run";
  var GEO_POOL = 10, GEO_TMO = 8000;
  var geoBusy = false, geoPool = [], geoHostEl = null, geoWake = null;
  function geoRunGet() { try { var v = JSON.parse(localStorage.getItem(GEO_RUN_KEY) || "null"); return v && v.all ? v : null; } catch (e) { return null; } }
  function geoRunSet(o) { try { localStorage.setItem(GEO_RUN_KEY, JSON.stringify(o)); } catch (e) {} }
  function geoHost() {
    if (!geoHostEl || !document.body.contains(geoHostEl)) {
      geoHostEl = document.createElement("div");
      geoHostEl.id = "geoHost";
      geoHostEl.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;overflow:hidden";
      document.body.appendChild(geoHostEl);
    }
    return geoHostEl;
  }
  function geoCounts(r) {
    var m = ytGeoMap(), c = { ok: 0, blocked: 0, missing: 0, unknown: 0 };
    (r.all || []).forEach(function (v) { var st = m[v]; if (st && c[st] !== undefined) c[st]++; });
    return c;
  }
  function geoDone(r) { var c = geoCounts(r); return c.ok + c.blocked + c.missing + c.unknown; }
  function geoDur(sec) {
    if (!isFinite(sec) || sec <= 0) return "—";
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s2 = sec % 60;
    if (m <= 0) return arD(s2) + " ث";
    return arD(m) + " د" + (s2 ? " " + arD(s2) + " ث" : "");
  }
  function geoNum(x) { return arD(Math.round(x * 10) / 10); }
  function geoRunStatus() {
    var r = geoRunGet();
    if (!r) {
      var m0 = ytGeoMap(), n0 = Object.keys(m0).length;
      return n0 ? ("عندك " + arD(n0) + " نتيجة محفوظة من فحص سابق") : "لسه ما بدأش";
    }
    var total = (r.all || []).length, c = geoCounts(r), done = c.ok + c.blocked + c.missing + c.unknown;
    var tail = " · شغال " + arD(c.ok) + " · محجوب " + arD(c.blocked) + " · مش معروف " + arD(c.unknown);
    if (done >= total) return "خلص (جولة " + arD(r.round || 1) + ") — " + arD(total) + " فيديو" + tail;
    var el = Math.max(1, (Date.now() - (r.t0 || Date.now())) / 1000);
    var rate = done / el;
    var eta = rate > 0 ? geoDur((total - done) / rate) : "—";
    return (r.stopped ? "متوقف" : "شغال") + " — اتحص " + arD(done) + "/" + arD(total) + " · باقي " + arD(total - done) +
      " · " + (rate > 0 ? geoNum(rate) + " عنصر/ثانية" : "—") + " · الوقت المتوقع " + eta + tail;
  }
  function geoPaint() {
    var p = document.getElementById("geoProg");
    if (p) p.textContent = geoRunStatus();
    var note = document.getElementById("geoNote");
    var r = geoRunGet(), running = !!(r && !r.stopped && geoDone(r) < (r.all || []).length);
    if (note) {
      if (running) note.textContent = navigator.wakeLock ? "الشاشة مش هتطفي لحد ما الفحص يخلص." : "سيب الشاشة مفتوحة لحد ما يخلص — المتصفح ده مش بيمنع الإطفاء لوحده.";
      else note.textContent = "";
    }
    var b = document.getElementById("geoScan"), st = document.getElementById("geoStop");
    if (b) b.textContent = (r && r.stopped && geoDone(r) < (r.all || []).length) ? "كمّل الفحص" : "افحص يوتيوب";
    if (st) st.disabled = !running;
  }
  function geoWakeOn() {
    try {
      if (!navigator.wakeLock || geoWake) return;
      navigator.wakeLock.request("screen").then(function (w) {
        geoWake = w;
        try { w.addEventListener("release", function () { geoWake = null; }); } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  function geoWakeOff() { try { if (geoWake) { geoWake.release(); geoWake = null; } } catch (e) { geoWake = null; } }
  function geoRecord(vid, st) {
    ytGeoSet(vid, st);
    var r = geoRunGet();
    if (r) { r.pending = (r.pending || []).filter(function (v) { return v !== vid; }); geoRunSet(r); }
    geoPaint();
  }
  function geoPump() {
    var r = geoRunGet();
    if (!r) return;
    if (r.stopped) { geoBusy = false; geoWakeOff(); return; }
    var pend = r.pending || [];
    for (var i = 0; i < geoPool.length; i++) {
      var slot = geoPool[i];
      if (slot.busy || !slot.pl || !slot.pl.loadVideoById) continue;
      if (!pend.length) break;
      var vid = pend.shift();
      r.pending = pend.slice();
      geoRunSet(r);
      slot.busy = true;
      slot.cur = vid;
      slot.at = Date.now();
      slot.tmo = setTimeout(function (sl, v) { return function () { geoFinish(sl, v, "unknown"); }; }(slot, vid), GEO_TMO);
      try { slot.pl.loadVideoById(vid); slot.pl.playVideo(); } catch (e) { geoFinish(slot, vid, "unknown"); }
    }
    if (!(r.pending || []).length && geoPool.every(function (x) { return !x.busy; })) geoRoundEnd();
  }
  function geoFinish(slot, vid, st) {
    if (!slot || slot.cur !== vid) return;
    try { clearTimeout(slot.tmo); } catch (e) {}
    slot.cur = null;
    slot.busy = false;
    geoRecord(vid, st);
    geoPump();
  }
  function geoRoundEnd() {
    var r = geoRunGet();
    if (!r) { geoBusy = false; geoWakeOff(); return; }
    var c = geoCounts(r), done = c.ok + c.blocked + c.missing + c.unknown;
    if (!r.stopped && done >= (r.all || []).length && c.unknown > 0 && (r.round || 1) < 2) {
      var m = ytGeoMap(), again = (r.all || []).filter(function (v) { return m[v] === "unknown"; });
      if (again.length) {
        geoRunSet({ all: again, pending: again.slice(), stopped: false, at: Date.now(), t0: Date.now(), round: 2 });
        geoPump();
        return;
      }
    }
    geoBusy = false;
    geoWakeOff();
    geoPaint();
    if (document.getElementById("geoProg")) { try { render(); } catch (e) {} }
  }
  function geoBuildPool() {
    var host = geoHost();
    geoPool = [];
    var built = 0;
    function maybePump() { built++; if (built >= GEO_POOL) { geoBusy = true; geoPump(); } }
    for (var i = 0; i < GEO_POOL; i++) {
      (function () {
        var box = document.createElement("div");
        host.appendChild(box);
        var slot = { pl: null, busy: false, cur: null, tmo: null, at: 0 };
        geoPool.push(slot);
        try {
          var pl = new window.YT.Player(box, {
            width: 2, height: 2, videoId: "",
            playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, rel: 0, playsinline: 1 },
            events: {
              onReady: function (e) { slot.pl = e.target; try { e.target.mute(); } catch (er) {} maybePump(); },
              onStateChange: function (e) {
                if (!slot.cur) return;
                if (Date.now() - (slot.at || 0) < 500) return;
                var vd = null;
                try { vd = e.target.getVideoData ? e.target.getVideoData() : null; } catch (x) {}
                if (!vd || !vd.video_id || vd.video_id !== slot.cur) return;
                if (e.data === 1 || e.data === 3) geoFinish(slot, slot.cur, "ok");
              },
              onError: function (e) {
                if (!slot.cur) return;
                var vd2 = null;
                try { vd2 = e.target.getVideoData ? e.target.getVideoData() : null; } catch (x) {}
                if (vd2 && vd2.video_id && vd2.video_id !== slot.cur) return;
                var cc = e && e.data;
                geoFinish(slot, slot.cur, (cc === 100) ? "missing" : ((cc === 101 || cc === 150) ? "blocked" : "unknown"));
              }
            }
          });
          slot.pl = pl;
        } catch (e) { maybePump(); }
      })();
    }
  }
  function geoStart(force) {
    if (geoBusy) return;
    var r = geoRunGet();
    if (r && !force && !r.stopped && geoDone(r) < (r.all || []).length) { geoResume(); return; }
    var ids = ytGeoItems(), map = ytGeoMap();
    var todo = ids.filter(function (v) { return !map[v]; });
    if (!todo.length) {
      geoRunSet({ all: [], pending: [], stopped: false, at: Date.now(), t0: Date.now(), round: 1 });
      geoPaint();
      return;
    }
    geoRunSet({ all: todo, pending: todo.slice(), stopped: false, at: Date.now(), t0: Date.now(), round: 1 });
    geoResume();
  }
  function geoResume() {
    var r = geoRunGet();
    if (!r || r.stopped || geoBusy) { geoPaint(); return; }
    var m = ytGeoMap();
    r.pending = (r.all || []).filter(function (v) { return !m[v]; });   /* أول عنصر لسه من غير نتيجة */
    geoRunSet(r);
    if (!r.pending.length) { geoRoundEnd(); return; }
    geoWakeOn();
    geoPaint();
    if (geoPool.length === GEO_POOL && geoPool[0] && geoPool[0].pl) { geoBusy = true; geoPump(); return; }
    loadYT().then(function () { geoBuildPool(); });
  }
  function geoStop() {
    var r = geoRunGet();
    if (!r) return;
    r.stopped = true;
    geoRunSet(r);
    geoPool.forEach(function (sl) { try { clearTimeout(sl.tmo); } catch (e) {} try { if (sl.pl && sl.pl.stopVideo) sl.pl.stopVideo(); } catch (e) {} sl.busy = false; sl.cur = null; });
    geoBusy = false;
    geoWakeOff();
    geoPaint();
    try { render(); } catch (e) {}
  }
  function geoAutoResume() {
    var r = geoRunGet();
    if (r && !r.stopped && geoDone(r) < (r.all || []).length) { geoWakeOn(); geoResume(); }
  }
  window.__geoAutoResume = geoAutoResume;
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) { geoAutoResume(); return; }
    /* رجع للخلفية: القفل بيتفك لوحده، بنطلبه تاني لما يرجع */
  });
  window.addEventListener("focus", function () { geoAutoResume(); });
  window.addEventListener("load", function () { setTimeout(geoAutoResume, 1200); });
  function ytGeoScan() { geoStart(false); }
  function ytGeoExport() {
    var m = ytGeoMap(), out = { at: new Date().toISOString(), count: Object.keys(m).length, geo: m };
    try {
      var b = new Blob([JSON.stringify(out)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "rayan-tv-ytgeo.json";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); }, 800);
      var p2 = document.getElementById("geoProg");
      if (p2) p2.textContent = "الملف نزل على جهازك (" + arD(out.count) + " نتيجة)";
    } catch (e) {}
  }
  function ytGeoClear() { try { write("ytgeo", {}); localStorage.removeItem(GEO_RUN_KEY); } catch (e) {} var p3 = document.getElementById("geoProg"); if (p3) p3.textContent = "اتمسحت النتائج"; render(); }
  function ytGeoReset() {
    try {
      write("ytgeo", {});
      localStorage.removeItem(GEO_RUN_KEY);
      window.__YTGEO = {};
      var ids = ytGeoItems(), map = ytGeoMap();
      var todo = ids.filter(function (v) { return !map[v]; });
      geoRunSet({ all: todo, pending: todo.slice(), stopped: false, at: Date.now(), t0: Date.now(), round: 1 });
      geoResume();
    } catch (e) {}
  }
  function bindGeo() {
    var a = document.getElementById("geoScan"), b = document.getElementById("geoExport"), c = document.getElementById("geoClear"), st = document.getElementById("geoStop");
    if (a) a.onclick = ytGeoScan;
    if (st) st.onclick = geoStop;
    if (b) b.onclick = ytGeoExport;
    if (c) c.onclick = ytGeoClear;
    var rs = document.getElementById("geoReset");
    if (rs) rs.onclick = ytGeoReset;
    geoPaint();
  }
  window.__bindGeo = bindGeo;
  window.__geoStatus = geoRunStatus;
  function bindSettings() {
    var rows = document.querySelectorAll("[data-set]");
    rows.forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-set"), v = b.getAttribute("data-val");
        if (k === "speed") v = parseFloat(v);
        else if (k === "resume" || k === "autoplayNext" || k === "sound") v = v === "1";
        setS(k, v);
        if (k === "theme") applyLook();
        if (k === "font") applyLook();
        beep(720, 0.05);
        render();
        toast("اتحفظ");
      };
    });
    var cc = document.getElementById("clearCache");
    if (cc) cc.onclick = function () {
      if (!window.confirm("هيمسح نسخة الموقع المحفوظة على جهازك. تكمل؟")) return;
      beep(520);
      if (window.caches) caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).then(function () {
        toast("الكاش اتمسح — اقفل وافتح التطبيق");
      });
    };
    var fu = document.getElementById("forceUpdate");
    if (fu) fu.onclick = function () {
      beep(560);
      toast("بنجيب آخر نسخة…");
      var done = function () { location.reload(); };
      try {
        if (window.caches) caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).then(function () {
          if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
            return navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); });
          }
        }).then(done, done);
        else done();
      } catch (e) { done(); }
    };
    var cw = document.getElementById("clearWatch");
    if (cw) cw.onclick = function () {
      if (!window.confirm("هيمسح بيانات المشاهدة من جهازك. تكمل؟")) return;
      beep(520);
      saved.length = 0; write("saved", []); progress = {}; write("progress", {});
      toast("سجل المشاهدة اتمسح");
      render();
    };
  }
  function viewSaved() {
    if (saved.length && !catalogReady()) {
      ensureCatalog(CATALOGS, render);
      return '<div class="page-head"><h1>شوف بعدين</h1></div>' + catalogNote(catalogFailed());
    }
    var items = saved.map(itemById).filter(Boolean);
    var h = '<div class="page-head"><h1>شوف بعدين</h1><div class="sub"><span>' + items.length + " عنصر محفوظ على جهازك</span></div></div>";
    if (!items.length) {
      return h + '<div class="empty"><div class="em-ico">' + ico("saved") + '</div><h3>لسه مفيش حاجة محفوظة</h3><p>دوس «شوف بعدين» على أي فيلم أو مسلسل وهتلاقيه هنا.</p><a class="btn btn-solid" href="#/films">اتفرج على المكتبة</a></div>';
    }
    h += '<div class="grid c3 stagger" style="margin-top:14px">' + items.map(posterCard).join("") + "</div>";
    return h;
  }

  function lastUpdTxt() {
    return cairoTime(Math.max.apply(null, [DATA.liveCheckedAt, DATA.geoCheckedAt].map(Date.parse).filter(Number.isFinite)));
  }
  function cairoTime(t) {
    if (!Number.isFinite(t)) return "—";
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)).replace(',', '') + ' بتوقيت القاهرة';
  }
  function viewStatus() {
    var vc = CHANNELS.length;
    ensureCatalog(CATALOGS, render);
    var vl = CHANNELS.filter(function (c) { return !c.recorded && !c.offline; }).length;
    var vr = CHANNELS.filter(function (c) { return !!c.recorded; }).length;
    var voff = CHANNELS.filter(function (c) { return !!c.offline; }).length;
    var blocked = catalogReady() ? dedupe(["arabic","modern","films","series","picks","subtitled","officialDocs","officialFilms","officialTv"].flatMap(function (k) { return DATA[k] || []; }).filter(function (x) { return x.kind === "film" && x.geo === "blocked"; })).length : null;
    var held = catalogReady() ? dedupe(CATALOGS.map(secField).concat(["arabic","picks","subtitled","officialDocs","officialFilms","officialTv"]).flatMap(function (k) { return DATA[k] || []; }).filter(function (x) { return ["pending", "unverified"].indexOf(x.geo) !== -1; })).length : null;
    var fu = (window.FREQ && FREQ.updated) ? FREQ.updated : "—";
    var fs = (window.FREQ && FREQ.src) ? FREQ.src : "";
    var rows = [
      ["آخر فحص للقنوات", cairoTime(Date.parse(DATA.liveCheckedAt))],
      ["آخر تحديث لجدول الترددات", fu + (fs ? " · " + fs : "")],
      ["قنوات معروضة", arD(vc) + " · مباشر: " + arD(vl) + (voff ? " · غير متاحة: " + arD(voff) : "") + (vr ? " · مسجّلة: " + arD(vr) : "")],
      ["كل العناوين المعروضة", catalogReady() ? arD(ALLITEMS().length) : (catalogFailed() ? "غير متاح" : "بيتحسب…")],
      ["أفلام غير متاحة في مصر", blocked === null ? "—" : arD(blocked)],
      ["عناوين لسه تحت المراجعة", held === null ? "—" : arD(held)],
      ["قنوات مش معروضة", arD(ALLCH.length - vc)],
      ["نسخة الموقع", arD(String(VER))]
    ];
    var h = '<div class="page-head"><h1>حالة المنصة</h1><div class="sub"><span>الأرقام دي بتتحدث لوحدها من غير تدخل</span></div></div>' +
      '<section class="sec-home">' + rows.map(function (r) {
        return '<div class="live-count" style="display:flex;justify-content:space-between;gap:12px"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join("") + "</section>";
    return h;
  }

  function notFound() {
    return '<div class="empty"><div class="em-ico">' + ico("films") + '</div><h3>الصفحة مش موجودة</h3><p>يمكن الرابط قديم.</p><a class="btn btn-solid" href="#/">الرئيسية</a></div>';
  }

  /* ---------------- router ---------------- */
  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, "");
    var q = {};
    var parts = raw.split("?");
    var path = parts[0];
    function decode(v) { try { return decodeURIComponent(v); } catch (e) { return v; } }
    if (parts[1]) parts[1].split("&").forEach(function (kv) {
      var a = kv.split("="); q[decode(a[0])] = decode(a[1] || "");
    });
    var seg = path.split("/").filter(Boolean).map(decode);
    if (seg[0] === "watch" && seg.length > 2) seg = [seg[0], seg.slice(1).join("/")];
    return { seg: seg, q: q };
  }
  function miniBar() {
    var m = document.getElementById("miniP");
    if (m) return m;
    m = document.createElement("div");
    m.id = "miniP";
    m.className = "mini-p";
    m.hidden = true;
    m.innerHTML = '<button class="mp-close" aria-label="اقفل">×</button>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      if (e.target.classList.contains("mp-close")) { e.stopPropagation(); dropMini(); return; }
      var cid = m.getAttribute("data-cid");
      if (cid) location.hash = "#/channel/" + cid;
    });
    return m;
  }
  var MINI = null;
  function stashMini(cid) {
    if (!window.__PLAYED) { dropMini(); return; }
    var st = document.querySelector(".pl-stage");
    var fr = st && st.querySelector("iframe");
    if (!fr || !cid) return;
    MINI = { cid: cid, fr: fr };
    var m = miniBar();
    m.setAttribute("data-cid", cid);
    m.hidden = false;
    document.body.classList.add("has-mini");
    fr.classList.add("mp-frame");
    m.appendChild(fr);
    var nm = document.querySelector(".pl-ov-name");
    if (nm) m.insertAdjacentHTML("afterbegin", '<span class="mp-name">' + esc(nm.textContent) + '</span>');
  }
  function dropMini() {
    document.body.classList.remove("has-mini");
    window.__PLAYED = 0;
    var m = document.getElementById("miniP");
    if (m) { var f = m.querySelector("iframe"); if (f) f.remove(); m.hidden = true; m.removeAttribute("data-cid"); var n = m.querySelector(".mp-name"); if (n) n.remove(); }
    MINI = null;
  }
  function restoreMini() {
    var m = document.getElementById("miniP");
    if (!m || m.hidden || !MINI) return;
    var cid = location.hash.replace(/^#\/channel\//, "").split("?")[0];
    if (cid !== MINI.cid) return;
    var st = document.querySelector(".pl-stage");
    if (!st) return;
    var old = st.querySelector("iframe");
    if (old) old.remove();
    st.insertBefore(MINI.fr, st.firstChild);
    dropMini();
  }
  function bindSwipe() {
    var st = document.querySelector(".pl-stage");
    if (!st) return;
    var x0 = null, y0 = null;
    st.addEventListener("touchstart", function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    st.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx)) return;
      var cid = location.hash.replace(/^#\/channel\//, "").split("?")[0];
      var nxt = dx < 0 ? nextChannelId(cid) : prevChannelId(cid);
      if (nxt) { dropMini(); location.hash = "#/channel/" + nxt; }
    }, { passive: true });
  }
  function render() {
    var r = parseHash(), seg = r.seg, h;
    if (filmObserver) { filmObserver.disconnect(); filmObserver = null; }
    if (lastFilmRoute !== location.hash) { lastFilmRoute = location.hash; filmShown = 30; }
    if (seg[0] !== "channel") {
      var st0 = document.querySelector(".pl-stage");
      var fr0 = st0 && st0.querySelector("iframe");
      if (fr0 && LASTCH) stashMini(LASTCH);
    } else dropMini();
    if (!seg.length) h = viewHome();
    else if (seg[0] === "sections") h = viewSections();
    else if (seg[0] === "section") h = viewSection(seg[1]);
    else if (seg[0] === "nilesat") h = viewNilesat();
    else if (seg[0] === "bouquet") h = viewBouquet(seg[1]);
    else if (seg[0] === "channels") h = viewChannels(r.q.c);
    else if (seg[0] === "channel") h = viewChannel(seg[1]);
    else if (seg[0] === "films") h = viewFilms(r.q.k, r.q.r, r.q.o, r.q.d, r.q.g);
    else if (seg[0] === "live") h = viewLive();
    else if (seg[0] === "livech") h = viewLiveCh(seg[1]);
    else if (seg[0] === "archive") h = viewArchive(r.q);
    else if (seg[0] === "a") h = viewArchiveItem(seg[1]);
    else if (seg[0] === "watch") h = viewItem(seg[1]);
    else if (seg[0] === "guide") h = viewGuide(seg[1], r.q.s);
    else if (seg[0] === "rcv") h = viewRcv(seg[1]);
    else if (seg[0] === "settings") h = viewSettings();
    else if (seg[0] === "status") h = viewStatus();
    else if (seg[0] === "trash") h = viewTrash();
    else h = notFound();
    app.innerHTML = h;
    toArDigits(app);
    paintBgs(app);
    document.body.classList.toggle("player-mode", seg[0] === "channel");
    app.classList.remove("fade-in"); void app.offsetWidth; app.classList.add("fade-in");
    window.scrollTo(0, 0);
    setTab(seg[0] || "home");
    setBack(seg[0] || "");
    bind();
    if (seg[0] === "settings") foldSettings();
    paintCacheVer();
  }
  var __openGroup = -1;
  function foldSettings() {
    var app = document.getElementById("app");
    if (!app) return;
    var groups = [].slice.call(app.querySelectorAll(".set-group, .set-card"));
    groups.forEach(function (g, i) {
      if (g.getAttribute("data-folded") === "1") return;
      var head = g.querySelector("h2") || g.querySelector(".sc-t");
      if (!head) return;
      var body = document.createElement("div");
      body.className = "set-body";
      var nodes = [], n = head.nextSibling;
      while (n) { var nx = n.nextSibling; nodes.push(n); n = nx; }
      nodes.forEach(function (x) { body.appendChild(x); });
      g.appendChild(body);
      head.classList.add("set-head");
      head.setAttribute("role", "button");
      head.setAttribute("tabindex", "0");
      head.setAttribute("aria-expanded", "false");
      var ch = document.createElement("span");
      ch.className = "fold-chev";
      ch.textContent = "‹";
      ch.style.cssText = "display:inline-block;transition:transform .18s;opacity:.55;font-size:18px;margin-inline-start:8px";
      head.appendChild(ch);
      g.setAttribute("data-folded", "1");
      body.hidden = true;
      function toggle() {
        var open = body.hidden;
        [].slice.call(app.querySelectorAll(".set-body")).forEach(function (bb) {
          if (bb === body) return;
          bb.hidden = true;
          var hh = bb.parentNode.querySelector(".set-head");
          if (hh) { hh.setAttribute("aria-expanded", "false"); var cc = hh.querySelector(".fold-chev"); if (cc) cc.style.transform = ""; }
        });
        body.hidden = !open;
        head.setAttribute("aria-expanded", open ? "true" : "false");
        ch.style.transform = open ? "rotate(-90deg)" : "";
        __openGroup = open ? i : -1;
      }
      head.addEventListener("click", toggle);
      head.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); toggle(); } });
      if (i === __openGroup) toggle();
    });
  }
  window.__foldSettings = foldSettings;
  function paintCacheVer() {
    var el = document.getElementById("cacheVer");
    if (!el || !window.caches || !caches.keys) return;
    caches.keys().then(function (ks) {
      var mine = ks.filter(function (k) { return /^sahra-v/.test(k); }).sort().pop() || "—";
      window.__CACHE = mine;
      var e2 = document.getElementById("cacheVer");
      if (e2) e2.textContent = mine;
    }).catch(function () {});
  }
  var ROOTS = ["", "sections"];
  function setBack(seg) {
    var b = document.getElementById("backBtn");
    if (!b) return;
    b.hidden = ROOTS.indexOf(seg || "") > -1;
  }
  function goBack() {
    if (NAVST.length > 1) { history.back(); return; }
    var h = location.hash || "#/";
    if (h !== "#/" && h !== "") { location.hash = "#/"; return; }
    /* already at the home route: nothing in-app to return to */
  }
  function setTab(seg) {
    var map = { "": "home", channels: "channels", sections: "channels", section: "channels" };
    var cur = map[seg] || "home";
    document.querySelectorAll("#tabbar a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-tab") === cur);
    });
  }
  function updateSavedTab() { /* badge could go here */ }

  /* ---------------- player quality ---------------- */
  var players = {};
  try { window.__players = players; } catch (e0) {}
  try {
    var __seed = read("ytgeo", {}) || {};
    try { (ALLITEMS() || []).forEach(function (x) { if (x && x.geo === "ok" && x.yt && !__seed[x.yt]) __seed[x.yt] = "ok"; }); } catch (e1) {}
    window.__YTGEO = __seed;
  } catch (e) { window.__YTGEO = {}; }
  var ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(function (res) {
      if (window.YT && window.YT.Player) return res();
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (prev) prev(); res(); };
      var sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(sc);
      setTimeout(res, 8000);
    });
    return ytReady;
  }
  function markEmbBad(itemId, code) {
    try { if (!itemId) return; var m = read("embbad", {}); m[itemId] = { c: code || 0, t: Date.now(), soft: 1 }; write("embbad", m); } catch (e) {}
  }
  /* علامات «مش شغال» اتسجلت قبل إصلاح المشغل في v599 (باج المؤقت ٦ ثواني) — بتتمسح مرة واحدة على الجهاز */
  var EMB_FIX_TS = Date.UTC(2026, 11, 17, 6, 18, 31);   /* نشر v599 بتوقيت UTC */
  try {
    var __em = read("embbad", {}), __emN = 0;
    Object.keys(__em).forEach(function (k) { var e = __em[k]; if (!e || !e.t || e.t < EMB_FIX_TS) { delete __em[k]; __emN++; } });
    if (__emN) write("embbad", __em);
  } catch (e0) {}
  function clearEmbBad(id) { try { var m = read("embbad", {}); if (m[id]) { delete m[id]; write("embbad", m); return true; } } catch (e) {} return false; }
  /* إعادة فحص كل عنصر متعلّم: لو مصدره سليم العلامة بتتشال */
  var __recheckRan = false;
  function recheckEmbBad() {
    if (__recheckRan) return; __recheckRan = true;
    try {
      var ids = Object.keys(read("embbad", {}));
      if (!ids.length) return;
      var i = 0, changed = 0;
      function step() {
        if (i >= ids.length) { if (changed) render(); return; }
        var id = ids[i++], it = itemByIdLoose(id);
        var srcs = it ? itemAltList(it) : [];
        var u = (srcs.filter(function (x) { return x.indexOf("yt:") !== 0; })[0] || "").replace(/^url:/, "");
        var y = (srcs.filter(function (x) { return x.indexOf("yt:") === 0; })[0] || "").slice(3);
        function good() { if (clearEmbBad(id)) changed++; step(); }
        if (u) {
          var done = false;
          var tm = setTimeout(function () { if (done) return; done = true; step(); }, 7000);
          fetch(u, { method: "GET", headers: { Range: "bytes=0-2047" } })
            .then(function (r) { if (done) return; done = true; clearTimeout(tm); if (r && (r.ok || r.status === 206 || r.status === 416)) good(); else step(); })
            .catch(function () { if (done) return; done = true; clearTimeout(tm); step(); });
        } else if (y) {
          var done2 = false;
          var tm2 = setTimeout(function () { if (done2) return; done2 = true; step(); }, 7000);
          fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + y))
            .then(function (r) { if (done2) return; done2 = true; clearTimeout(tm2); if (r && r.ok) good(); else step(); })
            .catch(function () { if (done2) return; done2 = true; clearTimeout(tm2); step(); });
        } else step();
      }
      step();
    } catch (e) {}
  }
  var __tried = {};
  function __logTry(id, label, code) {
    try { (__tried[id] = __tried[id] || []).push(label + (code ? " (خطأ " + code + ")" : "")); } catch (e) {}
  }
  function __triedText(id) {
    var l = __tried[id] || [];
    return l.length ? "اتجرب: " + l.join(" · ") : "";
  }
  window.__triedText = __triedText;
  function showEmbedBlock(code) {
    var pb = document.getElementById("pblock");
    if (!pb) return;
    pb.hidden = false;
    var d = pb.querySelector(".pb-code");
    if (d) d.textContent = (code ? "كود الخطأ: " + code + " · " : "") + (window.__triedText ? window.__triedText(window.__curItem || "") : "");
  }
  /* تسخين الاتصال بالأرشيف قبل ما المستخدم يدوس تشغيل: preconnect + Range صغير وبيتكنسل */
  function warmArchive(u) {
    try {
      if (!u || !/^https?:/i.test(u) || window.__warmed === u) return;
      window.__warmed = u;
      var m = u.match(/^https?:\/\/([^\/]+)/i);
      var hosts = [];
      if (m) hosts.push(m[1]);
      if (/archive\.org/i.test(u)) hosts.push("archive.org");
      hosts.forEach(function (h) {
        if (!h) return;
        if (document.querySelector('link[rel="preconnect"][href="https://' + h + '"]')) return;
        var l = document.createElement("link");
        l.rel = "preconnect"; l.href = "https://" + h; l.crossOrigin = "anonymous";
        document.head.appendChild(l);
        var d2 = document.createElement("link");
        d2.rel = "dns-prefetch"; d2.href = "https://" + h;
        document.head.appendChild(d2);
      });
      if (window.AbortController) {
        var ac = new AbortController();
        fetch(u, { headers: { Range: "bytes=0-2097151" }, signal: ac.signal, mode: "cors" })
          .then(function () { setTimeout(function () { try { ac.abort(); } catch (e) {} }, 2000); })
          .catch(function () {});
      }
    } catch (e) {}
  }
  /* مؤشر تحميل حقيقي: نسبة من buffered، ويختفي أول ما الصورة تتحرك */
  window.__ldr = function (v) {
    try {
      var box = document.getElementById("ldr");
      if (!box) return;
      var d = v.duration;
      var b = 0;
      if (v.buffered && v.buffered.length && d) b = v.buffered.end(v.buffered.length - 1) / d;
      var pct = Math.max(0, Math.min(100, Math.round(b * 100)));
      var span = box.querySelector("span");
      if (span) span.textContent = pct + "%";
      if (v.currentTime > 0.05) box.hidden = true;
    } catch (e) {}
  };
  window.__ytBlocked = window.__ytBlocked || {};
  function ytBlockCard(host, itemId, vid) {
    try {
      if (!host) return;
      var it = null;
      try { it = (ALLITEMS() || []).filter(function (x) { return x.id === itemId; })[0] || null; } catch (e) {}
      var yt = vid || (it && it.yt) || "";
      var back = (it && it.kind === "series") ? "#/series" : (it && it.kind === "play") ? "#/plays" : "#/films";
      var wrapEl = (host.closest ? host.closest(".player-wrap") : null);
      var box = wrapEl || host;
      try { if (wrapEl) wrapEl.classList.add("has-card"); } catch (e5) {}
      box.innerHTML = '<div class="src-card yt-block">' +
        (it && it.poster ? '<div class="sc-poster" style="background-image:url(\'' + esc(it.poster) + '\')"></div>' : "") +
        '<div class="sc-t">مش متاح في مصر على يوتيوب</div>' +
        '<p>يوتيوب رافض يشغّل الفيديو ده من مصر، ومفيش نسخة تانية على الموقع. مش هنعيد المحاولة عشان مايطلعلكش إعلانات على الفاضي.</p>' +
        '<div class="sc-a">' +
        (yt ? '<a class="btn btn-solid" href="https://www.youtube.com/watch?v=' + yt + '" target="_blank" rel="noopener">افتحه على يوتيوب</a>' : "") +
        '<a class="btn btn-soft" href="' + back + '">رجّعني للمكتبة</a>' +
        '</div></div>';
      return box;
    } catch (e) {}
  }
  function itemAltList(it) {
    var out = [];
    if (it && it.url) out.push(it.url);
    if (it && it.yt) out.push("yt:" + it.yt);
    ((it && it.alts) || []).forEach(function (x) {
      if (!x) return;
      if (typeof x === "string") out.push(x.indexOf("yt:") === 0 ? x : ("url:" + x));
      else if (x.yt) out.push("yt:" + x.yt);
      else if (x.u) out.push(x.u);
    });
    return out;
  }
  function itemByIdLoose(id) {
    try { return (ALLITEMS() || []).filter(function (x) { return x.id === id; })[0] || null; } catch (e) { return null; }
  }
  /* المراقبة: ما تبدأش غير لما المستخدم يدوس تشغيل (onplay). ممنوع أي تبديل قبل ٣٠ ثانية،
     وممنوع نعتبر الـ pause فشل. الفشل الحقيقي = error من العنصر أو توقف كامل عن التقدم. */
  function __vidWatch(el, itemId) {
    try {
      if (!el || el.__watching) return;
      el.__watching = 1;
      var t0 = Date.now(), lastT = el.currentTime || 0, lastMove = Date.now();
      var iv = setInterval(function () {
        if (!el || !document.body.contains(el)) { clearInterval(iv); return; }
        if (el.paused || el.ended) { lastMove = Date.now(); lastT = el.currentTime; return; }
        if (el.currentTime > lastT + 0.05) { lastT = el.currentTime; lastMove = Date.now(); if (!el.__clearedBad) { el.__clearedBad = 1; try { clearEmbBad(itemId || el.getAttribute("data-item")); } catch (e0) {} } }
        if (Date.now() - t0 < 20000) return;
        var hardErr = !!(el.error && el.error.code);
        var stuck = (Date.now() - lastMove) > 20000;
        if (hardErr || stuck) { clearInterval(iv); el.__watching = 0; try { window.__srcFail(el); } catch (e) {} }
      }, 1000);
    } catch (e) {}
  }
  window.__vidWatch = __vidWatch;
  window.__vidErr = function (el) {
    try { if (!el || el.__watching) return; el.__hardErr = 1; window.__vidWatch(el); } catch (e) {}
  };
  function srcCard(el, it) {
    try {
      var wrap = el && el.parentNode;
      if (!wrap || wrap.querySelector(".src-card")) return;
      var yt = (it && it.yt) || ((it && itemAltList(it).filter(function (x) { return x.indexOf("yt:") === 0; })[0] || "").slice(3));
      var d = document.createElement("div");
      d.className = "src-card";
      d.innerHTML = '<div class="sc-t">المصدر ده مش بيتشغّل عندك</div>' +
        '<p>الملف مش بيبدأ من سيرفرات الأرشيف عندك دلوقتي. تقدر تفتحه مباشرة، أو تجرّب مصدر تاني.</p>' +
        '<div class="sc-a">' +
        (it && it.url ? '<a class="btn btn-solid" href="' + esc(it.url) + '" target="_blank" rel="noopener">افتح ملف الأرشيف</a>' : "") +
        (yt ? '<a class="btn btn-soft" href="https://www.youtube.com/watch?v=' + yt + '" target="_blank" rel="noopener">افتحه على يوتيوب</a>' : "") +
        '<button class="btn btn-soft" id="srcNext">جرّب مصدر تاني</button>' +
        '</div>';
      wrap.appendChild(d);
      var bn = d.querySelector("#srcNext");
      if (bn) bn.onclick = function () { try { d.remove(); el.__watching = 0; window.__srcFail(el, true); } catch (e) {} };
    } catch (e) {}
  }
  /* ممنوع أي انتقال تلقائي ليوتيوب: بنتنقل بين ملفات الأرشيف بس، ولما تخلص بنعرض كارت المستخدم يختار منه. */
  window.__srcFail = function (el, userAsked) {
    try {
      var id = el.getAttribute("data-item"), it = itemByIdLoose(id);
      var list = (itemAltList(it) || []).filter(function (x) { return x.indexOf("yt:") !== 0; });
      var si = parseInt(el.getAttribute("data-si") || "0", 10) || 0;
      var i = si + 1;
      if (i < list.length) {
        __logTry(id, "أرشيف mp4", "فشل التحميل");
        el.setAttribute("data-si", i);
        el.__watching = 0;
        el.src = list[i].replace(/^url:/, "");
        el.load();
        try { el.play(); } catch (e) {}
        return;
      }
      window.__curItem = id;
      srcCard(el, it);
    } catch (e) {}
  };
  function mountPlayer(host, vid, opts) {
    if (!host || !vid) return;
    var __key = (opts && opts.itemId) || vid;
    if (window.__ytBlocked && window.__ytBlocked[__key]) { ytBlockCard(host, opts && opts.itemId, vid); return; }
    if (/^dm:/.test(vid)) {
      var dmId = vid.slice(3);
      try { host.style.position = "relative"; } catch (e0) {}
      host.innerHTML = '<iframe src="https://www.dailymotion.com/embed/video/' + dmId + (opts.autoplay ? "?autoplay=1" : "") +
        '" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen frameborder="0" title=""></iframe>';
      window.__PLAYED = 1;
      return;
    }
    opts = opts || {};
    var start = Math.max(0, parseInt(opts.start || 0, 10) || 0);
    var make = function () {
      if (!(window.YT && window.YT.Player)) return;
      var pv = { autoplay: opts.autoplay ? 1 : 0, rel: 0, playsinline: 1, origin: location.origin };
      if (start > 5) pv.start = start;
      players[host.id] = new window.YT.Player(host, {
        videoId: vid,
        host: opts.nocookie ? "https://www.youtube-nocookie.com" : undefined,
        playerVars: pv,
        events: {
          onReady: function (e) {
            if (opts.fastQ) boostQuality(e.target);
            try { if (S.speed && S.speed !== 1) e.target.setPlaybackRate(S.speed); } catch (err) {}
            try {
              if (window.__ytWatch) clearTimeout(window.__ytWatch);
              window.__ytWatch = setTimeout(function () {
                var st = -9;
                try { st = players[host.id] && players[host.id].getPlayerState ? players[host.id].getPlayerState() : -9; } catch (e8) { st = -9; }
                if (st === 1 || st === 3) return;
                try { if (players[host.id] && players[host.id].destroy) players[host.id].destroy(); } catch (e7) {}
                host.innerHTML = "";
                var it2 = null; try { it2 = itemByIdLoose(opts.itemId); } catch (e6) {}
                var list2 = it2 ? itemAltList(it2) : [], at2 = -1;
                for (var k2 = 0; k2 < list2.length; k2++) { if (list2[k2] === "yt:" + vid) { at2 = k2; break; } }
                var nx2 = (at2 >= 0 ? at2 : (opts.altIdx || 0)) + 1;
                if (nx2 < list2.length) {
                  var s2 = list2[nx2];
                  if (s2.indexOf("yt:") === 0) mountPlayer(host, s2.slice(3), Object.assign({}, opts, { nocookie: false, altIdx: nx2 }));
                  else {
                    var v2 = document.createElement("video");
                    v2.controls = true; v2.playsInline = true; v2.autoplay = true; v2.preload = "metadata";
                    v2.setAttribute("data-item", it2.id); v2.setAttribute("data-si", String(nx2));
                    v2.onerror = function () { window.__vidErr(v2); };
                    if (it2.poster) v2.poster = it2.poster;
                    v2.src = s2.replace(/^url:/, "");
                    host.appendChild(v2);
                    __vidWatch(v2, it2.id);
                  }
                } else {
                  var anyYt = it2 ? (it2.yt || (list2.filter(function (x) { return x.indexOf("yt:") === 0; })[0] || "").slice(3)) : "";
                  /* ممنوع أي تحويل تلقائي ليوتيوب: الكارت بيعرض اللينك والمستخدم هو اللي يختار */
                }
              }, 6000);
            } catch (e0) {}
          },
          onStateChange: function (e) {
            if (e.data === 1) {
              window.__PLAYED = 1;
              if (window.__ytWatch) { clearTimeout(window.__ytWatch); window.__ytWatch = null; }
              try { if (opts.itemId) { var sm = read("srcok", {}); sm[opts.itemId] = "yt:" + vid; write("srcok", sm); } } catch (e9) {}
            }
            if (e.data === 0 && opts.onEnded) opts.onEnded();
          },
          onError: function (e) {
            window.__PLAYED = 0;
            var code = e && e.data;
            if (window.__ytWatch) { clearTimeout(window.__ytWatch); window.__ytWatch = null; }
            var __blocked = (code === 100 || code === 101 || code === 150);
            if (__blocked) {
              /* محجوب في مصر أو الفيديو مش موجود: قف فورًا — ممنوع أي محاولة يوتيوب تانية لنفس العنصر */
              try { window.__ytBlocked[(opts.itemId || vid)] = code; } catch (e0) {}
              try { if (players[host.id] && players[host.id].destroy) players[host.id].destroy(); } catch (e1) {}
              try { host.innerHTML = ""; } catch (e2) {}
              __logTry(opts.itemId, "يوتيوب محجوب", code);
              var __it = null;
              try { __it = (ALLITEMS() || []).filter(function (x) { return x.id === opts.itemId; })[0] || null; } catch (e3) {}
              var __arch = __it ? (itemAltList(__it).filter(function (x) { return x.indexOf("yt:") !== 0; })[0] || "") : "";
              if (__arch) {
                var __v = document.createElement("video");
                __v.controls = true; __v.playsInline = true; __v.autoplay = true; __v.preload = "metadata";
                if (__it.poster) __v.poster = __it.poster;
                __v.setAttribute("data-item", __it.id); __v.setAttribute("data-si", "0");
                __v.onerror = function () { window.__vidErr(__v); };
                __v.onplay = function () { window.__vidWatch(__v); };
                if (__it.subsAr) { var __tk = document.createElement("track"); __tk.kind = "subtitles"; __tk.srclang = "ar"; __tk.label = "عربي"; __tk.default = true; __tk.src = __it.subsAr; __v.appendChild(__tk); }
                __v.src = __arch.replace(/^url:/, "");
                host.appendChild(__v);
                try { __v.play(); } catch (e4) {}
                return;
              }
              window.__curItem = opts.itemId;
              markEmbBad(opts.itemId, code);
              ytBlockCard(host, opts.itemId, vid);
              return;
            }
            if (!opts.nocookie) {
              /* first failure: retry once on youtube-nocookie before telling the viewer anything */
              try { if (players[host.id] && players[host.id].destroy) players[host.id].destroy(); } catch (er) {}
              try { host.innerHTML = ""; } catch (er) {}
              mountPlayer(host, vid, Object.assign({}, opts, { nocookie: true }));
              return;
            }
            var dmIt = null;
            try { dmIt = (ALLITEMS() || []).filter(function (x) { return x.id === opts.itemId; })[0]; } catch (e2) {}
            if (dmIt && dmIt.dm) { try { if (players[host.id] && players[host.id].destroy) players[host.id].destroy(); } catch (e3) {} host.innerHTML = ""; mountPlayer(host, "dm:" + dmIt.dm, { autoplay: true }); return; }
            __logTry(opts.itemId, "يوتيوب", code);
            /* المصدر رفض يشتغل: جرّب اللي بعده أوتوماتيك */
            if (dmIt) {
              var list = itemAltList(dmIt), at = -1;
              for (var li = 0; li < list.length; li++) { if (list[li] === "yt:" + vid) { at = li; break; } }
              var nextIdx = (at >= 0 ? at : (opts.altIdx || 0)) + 1;
              if (nextIdx < list.length) {
                var nx = list[nextIdx];
                try { if (players[host.id] && players[host.id].destroy) players[host.id].destroy(); } catch (e4) {}
                host.innerHTML = "";
                if (nx.indexOf("yt:") === 0) mountPlayer(host, nx.slice(3), Object.assign({}, opts, { nocookie: false, altIdx: nextIdx }));
                else {
                  var vv = document.createElement("video");
                  vv.controls = true; vv.playsInline = true; vv.autoplay = true; vv.preload = "metadata";
                  if (dmIt.poster) vv.poster = dmIt.poster;
                  vv.setAttribute("data-item", dmIt.id); vv.setAttribute("data-si", String(nextIdx));
                  vv.onerror = function () { window.__vidErr(vv); };
                  vv.onplay = function () { window.__vidWatch(vv); };
                  if (dmIt.subsAr) { var tk = document.createElement("track"); tk.kind = "subtitles"; tk.srclang = "ar"; tk.label = "عربي"; tk.default = true; tk.src = dmIt.subsAr; vv.appendChild(tk); }
                  vv.src = nx.replace(/^url:/, "");
                  host.appendChild(vv);
                }
                return;
              }
            }
            window.__curItem = opts.itemId;
            markEmbBad(opts.itemId, code);
            showEmbedBlock(code);
            /* خطة أخيرة: افتح الفيديو على يوتيوب نفسه (على أندرويد بيفتح التطبيق) */
            /* ممنوع أي تحويل تلقائي ليوتيوب — الكارت فيه اللينك والمستخدم يضغط */
            try { toast("الفيديو ده مش بيشتغل جوه الموقع — جرّب تفتحه على يوتيوب"); } catch (er) {}
          }
        }
      });
    };
    loadYT().then(make);
  }
  function trackPos(hostId, itemId) {
    var timer = setInterval(function () {
      var pl = players[hostId];
      if (!pl || !pl.getCurrentTime) return;
      try {
        var t = pl.getCurrentTime(), d = pl.getDuration();
        if (t > 0 && d > 0) saveProgress(itemId, t, d);
      } catch (e) {}
    }, 5000);
    window.addEventListener("pagehide", function () { clearInterval(timer); });
  }
  function fastNet() {
    try {
      var c = navigator.connection || {};
      if (c.saveData) return false;
      if (c.effectiveType && c.effectiveType !== "4g") return false;
      if (typeof c.downlink === "number" && c.downlink < 5) return false;
      return true;
    } catch (e) { return false; }
  }
  function wantHQ() {
    if (S.quality === "high") return true;
    if (S.quality === "saver") return false;
    return fastNet();
  }
  function ytUrl(vid, extra) {
    var q = "rel=0&playsinline=1&origin=" + encodeURIComponent(location.origin) + (wantHQ() ? "&vq=hd1080" : "");
    return "https://www.youtube.com/embed/" + vid + "?" + q + (extra ? "&" + extra : "");
  }
  function ytLiveUrl(ch, extra) {
    var q = "rel=0&playsinline=1&origin=" + encodeURIComponent(location.origin) + (wantHQ() ? "&vq=hd1080" : "");
    return "https://www.youtube.com/embed/live_stream?channel=" + encodeURIComponent(ch.yid) + "&" + q + (extra ? "&" + extra : "");
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-livefb]") : null;
    if (!a) return;
    e.preventDefault();
    chOverrideVid = a.getAttribute("data-livefb") || "";
    if (document.getElementById("chHost")) remountChannel();
  });
  function boostQuality(pl) {
    if (!pl || !wantHQ()) return;
    try { pl.setPlaybackQualityRange && pl.setPlaybackQualityRange("hd1080", "highres"); } catch (e) {}
    try { pl.setPlaybackQuality && pl.setPlaybackQuality("hd1080"); } catch (e) {}
  }
  /* ---------------- media guard ---------------- */
  function mediaFail(target, src, backHref, backLabel) {
    /* non-destructive: never wipe a player that may be fine for the viewer */
    var wrap = target.parentNode || target;
    if (!wrap || wrap.querySelector(".media-note")) return;
    var d = document.createElement("div");
    d.className = "media-note";
    d.innerHTML = '<span>لو الفيديو مش شغال عندك، افتحه على المصدر</span>' +
      (src ? '<a class="btn btn-soft btn-sm" href="' + esc(src) + '" target="_blank" rel="noopener">افتح على المصدر</a>' : "") +
      '<a class="btn btn-soft btn-sm" href="' + (backHref || "#/films") + '">' + (backLabel || "رجّعني للقائمة") + '</a>';
    wrap.appendChild(d);
  }
  var ytApiReady = null;
  function loadYtApi() {
    if (ytApiReady) return ytApiReady;
    ytApiReady = new Promise(function (res) {
      if (window.YT && window.YT.Player) return res();
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (prev) prev(); res(); };
      var sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(sc);
      setTimeout(res, 6000);
    });
    return ytApiReady;
  }
  function watchPlayer(hostSel, vid, cid) {
    var t0 = Date.now(), done = false;
    var stage = document.querySelector(hostSel);
    if (!stage) return;
    var fail = function () {
      if (done) return;
      done = true;
      if (window.__ytBlocked && window.__ytBlocked[cid || vid]) {
        var pb0 = document.getElementById("pblock");
        if (pb0) pb0.hidden = true;
        var h0 = document.getElementById("ytHost") || document.getElementById("tvHost") || stage;
        if (h0) { try { h0.innerHTML = ""; } catch (e0) {} ytBlockCard(h0, cid, vid); }
        return;
      }
      var pb = document.getElementById("pblock");
      if (pb) pb.hidden = false;
      try {
        var bad = read("badch", {});
        bad[cid] = Date.now();
        write("badch", bad);
      } catch (e) {}
    };
    var tick = setInterval(function () {
      if (done) return;
      var pl = players["tvHost"] || players["ytHost"];
      var st = -1;
      try { st = pl && pl.getPlayerState ? pl.getPlayerState() : -1; } catch (e) { st = -1; }
      if (st === 1 || st === 3) { done = true; clearInterval(tick); return; }
      if (Date.now() - t0 > 6500) { clearInterval(tick); fail(); }
    }, 700);
  }
  document.addEventListener("click", function (e) {
    var alt = e.target && e.target.closest ? e.target.closest("#pbAlt") : null;
    if (alt) {
      var tp = document.querySelector("#plStage .pl-tap") || document.getElementById("tapPlay");
      var host = document.getElementById("ytHost");
      var vid = (tp && tp.getAttribute("data-vid")) || (window.__LASTVID || "");
      if (host && vid) {
        if (window.__ytBlocked && window.__ytBlocked[(window.__LASTITEM || vid)]) { ytBlockCard(host, window.__LASTITEM, vid); return; }
        try { if (players["ytHost"] && players["ytHost"].destroy) players["ytHost"].destroy(); } catch (er) {}
        host.innerHTML = "";
        var pb = document.getElementById("pblock"); if (pb) pb.hidden = true;
        mountPlayer(host, vid, { autoplay: true, fastQ: true, nocookie: true, itemId: window.__LASTITEM || "" });
      }
      return;
    }
    var hb = e.target && e.target.closest ? e.target.closest("[data-hidebad]") : null;
    if (hb) {
      e.preventDefault();
      write("hidebad", !read("hidebad", false));
      render();
      return;
    }
  });
  function guardMedia() {
    var wrap = document.querySelector(".player-wrap, .pl-stage");
    if (!wrap) return;
    if (wrap.querySelector("iframe")) return; /* never touch a live iframe: re-creating it restarts playback */
    var vd = wrap.querySelector("video");
    if (!vd) return;
    var vsrc = vd.querySelector("source") ? vd.querySelector("source").getAttribute("src") : "";
    var done = false;
    var t2 = setTimeout(function () { if (!done) { done = true; mediaFail(vd, vsrc); } }, 40000);
    vd.addEventListener("loadedmetadata", function () { done = true; clearTimeout(t2); });
    vd.addEventListener("playing", function () { done = true; clearTimeout(t2); });
    vd.addEventListener("error", function () { if (!done) { done = true; mediaFail(vd, vsrc); } });
  }
  window.__guardMedia = guardMedia;

  /* ---------------- bindings ---------------- */
  function bindTapPlay() {
    var tp = document.getElementById("tapPlay");
    if (!tp) return;
    tp.onclick = function () {
      var vid = tp.getAttribute("data-vid"), itemId = tp.getAttribute("data-item"), start = parseInt(tp.getAttribute("data-start") || "0", 10) || 0;
      if (!S.resume) start = 0;
      var wrap = tp.parentNode;
      wrap.innerHTML = '<div id="ytHost" class="lc-host"></div>';
      var nxt = tp.getAttribute("data-next");
      mountPlayer(document.getElementById("ytHost"), vid, { autoplay: true, start: start, fastQ: true, itemId: itemId,
        onEnded: function () { if (S.autoplayNext && nxt) location.hash = nxt; } });
      window.__LASTVID = vid; window.__LASTITEM = itemId || "";
      try {
        var __itSub = (ALLITEMS() || []).filter(function (x) { return x.id === itemId; })[0];
        if (__itSub && __itSub.subsAr) attachSubOverlay("ytHost", __itSub.subsAr);
      } catch (e) {}
      if (itemId) trackPos("ytHost", itemId);
      watchPlayer(".player-wrap", vid, itemId || vid);
    };
  }
  var lastFilmRoute = "", filmObserver = null;
  function showMoreFilms() {
    var y = window.scrollY;
    filmShown += 30; render(); window.scrollTo(0, y);
  }
  function bindInfinite() {
    var btn = document.getElementById("filmMore");
    if (!btn) return;
    var sentinel = btn.parentNode;
    if (!("IntersectionObserver" in window)) return;
    var io = filmObserver = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && sentinel.isConnected) showMoreFilms();
    }, { rootMargin: "600px" });
    io.observe(sentinel);
  }
  function chDestroy() {
    try { if (players["chHostIn"] && players["chHostIn"].destroy) players["chHostIn"].destroy(); } catch (e) {}
    players["chHostIn"] = null;
  }
  var chOverrideVid = "";
  function remountChannel() {
    var d = document.getElementById("plDead");
    if (d) d.hidden = true;
    chDestroy();
    var outer = document.getElementById("chHost");
    if (!outer) return;
    outer.innerHTML = '<div id="chHostIn"></div>';
    mountChannel();
  }
  function mountChannel() {
    var ch = chById(LASTCH);
    var host = document.getElementById("chHostIn");
    if (!ch || !host) return;
    chDestroy();
    var dead = false, timer = null;
    function showDead() {
      if (dead) return;
      dead = true;
      if (timer) { clearTimeout(timer); timer = null; }
      var d = document.getElementById("plDead");
      if (d) d.hidden = false;
      chDestroy();
    }
    var vid = chOverrideVid || ch.vid;
    if (!vid) { showDead(); return; }
    loadYtApi().then(function () {
      if (!document.getElementById("chHostIn") || dead) return;
      if (!(window.YT && window.YT.Player)) return;
      var pv = { autoplay: 1, rel: 0, playsinline: 1, origin: location.origin };
      if (wantHQ()) pv.vq = "hd1080";
      var pl = null;
      try {
        pl = new window.YT.Player(host, {
          videoId: vid,
          playerVars: pv,
          events: {
            onReady: function (e) {
              pl = e.target;
              players["chHostIn"] = e.target;
              if (wantHQ()) boostQuality(e.target);
              try { e.target.playVideo(); } catch (er) {}
              if (timer) clearTimeout(timer);
              timer = setTimeout(function () {
                timer = null;
                if (dead) return;
                var st = -9;
                try { st = pl && pl.getPlayerState ? pl.getPlayerState() : -9; } catch (e2) { st = -9; }
                if (st === 1 || st === 3) return;
                if (st === 5 || st === -1) return;
                showDead();
              }, 12000);
            },
            onStateChange: function (e) {
              if (e && (e.data === 1 || e.data === 3)) { if (timer) { clearTimeout(timer); timer = null; } }
            },
            onError: function (e) {
              var c = e && e.data;
              if (c === 100 || c === 101 || c === 150 || c === 2 || c === 5) showDead();
            }
          }
        });
      } catch (er) {}
      players["chHostIn"] = pl;
    });
    var btn = document.getElementById("chRetryBtn");
    if (btn) btn.onclick = function (e) { e.stopPropagation(); remountChannel(); };
    var db = document.getElementById("plDeadRetry");
    if (db) db.onclick = function (e) { e.stopPropagation(); remountChannel(); };
  }
  function bind() {
    var saveBtn = document.getElementById("saveBtn");
    if (saveBtn) saveBtn.onclick = function () { toggleSaved(saveBtn.getAttribute("data-id")); };
    setupChList();
    var stage = document.getElementById("plStage"), ov = document.getElementById("plOverlay");
    if (stage && ov) {
      stage.addEventListener("click", function (e) { if (e.target.closest("iframe")) return; ov.hidden = !ov.hidden; });
      var pb = document.getElementById("plBack");
      if (pb) pb.onclick = function (e) { e.stopPropagation(); if (history.length > 1) history.back(); else location.hash = "#/channels"; };
      var fsBtn = document.getElementById("plFs");
      if (fsBtn) fsBtn.onclick = function (e) {
        e.stopPropagation();
        toggleFs(stage);
      };
      if (document.getElementById("chHost")) mountChannel();
      document.addEventListener("fullscreenchange", paintFs);
      document.addEventListener("webkitfullscreenchange", paintFs);
    }
    bindTapPlay(); bindInfinite(); bindSwipe(); restoreMini(); if (window.__bindGeo) window.__bindGeo();
    if (document.querySelector("[data-set]")) bindSettings();
    if (!window.__soundBound) {
      window.__soundBound = 1;
      document.addEventListener("click", function (e) {
        var t = e.target.closest("a,button");
        if (!t || t.id === "clearCache" || t.id === "clearWatch") return;
        if (t.hasAttribute("data-set")) return;
        beep(t.classList.contains("chip") ? 700 : 620, 0.05);
      }, true);
    }
    var fm = document.getElementById("filmMore");
    if (fm) fm.onclick = showMoreFilms;
    var am = document.getElementById("archMore");
    if (am) am.onclick = function () { archShown += 30; render(); };
    var kp = document.getElementById("keypad"), rcvIn = document.getElementById("rcvInput");
    if (kp && rcvIn) {
      var jump = function () {
        var v = (rcvIn.value || "").replace(/\D/g, "");
        if (v.length >= 3) {
          var n = parseInt(v, 10);
          if (n >= 1 && n <= (GUIDE ? recvList().length : 999)) location.hash = "#/rcv/" + n;
          else toast("مفيش قناة بالرقم ده");
        }
      };
      kp.addEventListener("click", function (e) {
        var b = e.target.closest(".kp"); if (!b) return;
        var k = b.getAttribute("data-k");
        if (k === "del") rcvIn.value = (rcvIn.value || "").slice(0, -1);
        else if (k === "clr") rcvIn.value = "";
        else if ((rcvIn.value || "").length < 4) rcvIn.value = (rcvIn.value || "") + k;
        if (k !== "del" && k !== "clr") jump();
      });
      rcvIn.addEventListener("input", function () { if ((rcvIn.value || "").length >= 3) jump(); });
    }
    var copyCh = document.getElementById("copyCh");
    if (copyCh) copyCh.onclick = function () {
      var url = location.href;
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("الرابط اتنسخ"); }, function () { toast(url); });
      else toast(url);
    };
    guardMedia();
    var lcp = document.getElementById("lcHost");
    if (lcp) {
      var lcId = location.hash.replace(/^#\/livech\//, "").split("?")[0];
      var lcI = parseInt((parseHash().q || {}).i || "0", 10) || 0;
      var lcCh = null;
      for (var ci = 0; ci < LIVECH.length; ci++) if (LIVECH[ci].id === lcId) lcCh = LIVECH[ci];
      if (lcCh) {
        var pos = read("lcpos", {}); pos[lcId] = lcI; write("lcpos", pos);
        var nxtI = (lcI + 1) % lcCh.films.length;
        mountPlayer(lcp, lcp.getAttribute("data-vid"), {
          autoplay: true, fastQ: true,
          onEnded: function () { location.hash = "#/livech/" + lcId + "?i=" + nxtI; }
        });
      }
    }
    var tv = document.getElementById("tvStage");
    if (tv) {
      mountPlayer(document.getElementById("tvHost"), tv.getAttribute("data-vid"), { autoplay: true, fastQ: true });
      watchPlayer("#tvStage", tv.getAttribute("data-vid"), tv.getAttribute("data-cid"));
    }
    var v = document.getElementById("player");
    if (v) setupPlayer(v);
    var ri = document.getElementById("rcvInput"), rg = document.getElementById("rcvGo");
    function goNum() {
      var n = parseInt((ri.value || "").replace(/[^0-9]/g, ""), 10);
      if (!n) return;
      location.hash = "#/rcv/" + n;
    }
    if (rg) rg.onclick = goNum;
    if (ri) ri.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); goNum(); } });
  }
  function paintSavedBtn(id) {
    var b = document.getElementById("saveBtn");
    if (b && b.getAttribute("data-id") === id) b.textContent = isSaved(id) ? "محفوظ ✓" : "+ شوف بعدين";
  }
  function setupPlayer(v) {
    var it = itemById(parseHash().seg[1]);
    if (!it) return;
    var lastSave = 0, resumed = false;
    v.addEventListener("loadedmetadata", function () {
      var p = getProgress(it.id);
      if (p && p.t < v.duration - 15) {
        v.currentTime = p.t;
        toast("بنكمّل من " + fmtDur(p.t), "من الأول", function () { v.currentTime = 0; });
      }
    });
    v.addEventListener("timeupdate", function () {
      if (!v.duration) return;
      if (v.currentTime - lastSave > 4) { lastSave = v.currentTime; saveProgress(it.id, v.currentTime, v.duration); }
    });
    v.addEventListener("pause", function () { saveProgress(it.id, v.currentTime, v.duration); });
    v.addEventListener("ended", function () { delete progress[it.id]; write("progress", progress); });
    var r = document.getElementById("restartBtn");
    if (r) r.onclick = function () { v.currentTime = 0; v.play(); delete progress[it.id]; write("progress", progress); };
  }

  /* ---------------- search ---------------- */
  var overlay = document.getElementById("searchOverlay"), input = document.getElementById("searchInput"), results = document.getElementById("searchResults");
  function openSearch() {
    overlay.hidden = false;
    try { history.pushState({ sahra: "ov" }, "", location.hash || "#/"); } catch (e) {}
    if (!ARCHIVE) loadArchive(function () { if (!overlay.hidden) paintResults(input.value || ""); });
    ensureCatalog(CATALOGS, repaintSearch);
    setTimeout(function () { input.focus(); }, 60);
    paintResults("");
  }
  function repaintSearch() { if (!overlay.hidden) paintResults(input.value || ""); }
  function paintResults(q) {
    q = (q || "").trim();
    if (/^[0-9]{1,4}$/.test(q) && q.length >= 1) {
      var num = parseInt(q, 10), hitCh = null;
      if (GUIDE) { var rr = recvList()[num - 1]; if (rr) hitCh = rr.cid ? chById(rr.cid) : null; }
      if (!hitCh) hitCh = CHANNELS.filter(function (c) { return c.num === num; })[0];
      if (hitCh) {
        results.innerHTML = '<div class="sr-group"><h4>قناة رقم ' + num + '</h4>' +
          '<a class="sr-item" href="#/channel/' + hitCh.id + '">' + logo(hitCh) + '<div><div class="sr-t">' + esc(hitCh.name) + '</div><div class="sr-s">' + esc(hitCh.catName) + ' · اضغط للتشغيل</div></div></a></div>';
        return;
      }
    }
    if (q.length === 1) { results.innerHTML = '<div class="sr-hint">اكتب حرفين على الأقل، أو رقم قناة.</div>'; return; }
    var FREQ = window.FREQ || null;
    if (FREQ && /(تردد|ترددات|frequency|freq)/i.test(q)) {
      var fq = normAr(q).replace(/(ترددات|تردد|frequency|freq)/g, " ").replace(/\s+/g, " ").trim();
      var fh = "";
      if (!fq) fh = '<div class="sr-hint">اكتب اسم القناة بعد كلمة «تردد».</div>';
      else {
        var fcard = function (name, f) {
          var match = CHANNELS.find(function (c) { return normAr(c.name) === normAr(name); });
          var open = match ? '<a class="sr-item" href="#/channel/' + match.id + '">' : '<div class="sr-item">';
          var close = match ? "</a>" : "</div>";
          return open + '<div><div class="sr-t">' + esc(name) + '</div>' +
            '<div class="sr-s">التردد ' + f.f + ' · ' + (f.p || "") + ' · ' + (f.s || "") + ' · FEC ' + (f.e || "") + '</div>' +
            '<div class="sr-s">آخر تحديث: ' + FREQ.updated + ' · ' + FREQ.src + '</div></div>' + close;
        };
        var nfq = normAr(fq);
        var mine = ALLCH.filter(function (c) { return normAr(c.name).indexOf(nfq) > -1 && FREQ.ours[c.id]; });
        if (mine.length) fh += '<div class="sr-group"><h4>التردد</h4>' + mine.slice(0, 4).map(function (c) { return fcard(c.name, FREQ.ours[c.id]); }).join("") + "</div>";
        var lat = FREQ.alias ? fq.split(" ").map(function (w) { return FREQ.alias[w] || w; }).join(" ") : fq;
        var toks = normAr(lat).split(" ").filter(Boolean);
        var frows = FREQ.rows.filter(function (r) {
          var n = String(r.n || "").toLowerCase();
          return toks.length && toks.every(function (t) { return n.indexOf(t) > -1; });
        }).slice(0, 5);
        if (!mine.length && frows.length) fh += '<div class="sr-group"><h4>التردد</h4>' + frows.map(function (r) { return fcard(r.n, r); }).join("") + "</div>";
        if (!fh) fh = '<div class="sr-group"><h4>التردد</h4><div class="sr-item"><div><div class="sr-t">مفيش تردد مسجل</div><div class="sr-s">القناة دي مش في جدول نايل سات (' + FREQ.updated + ').</div></div></div></div>';
      }
      results.innerHTML = fh;
      return;
    }
    var ql = q.toLowerCase();
    function normAr(s) {
      return String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
        .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627").replace(/\u0649/g, "\u064A")
        .replace(/\u0629/g, "\u0647").replace(/\u0624/g, "\u0648").replace(/\u0626/g, "\u064A").toLowerCase();
    }
    var nq = normAr(q);
    function hit(t) { return !q || normAr(t).indexOf(nq) > -1; }
    var chs = CHANNELS.filter(function (c) { return hit(c.name) || hit(c.catName); }).slice(0, q ? 5 : 4);
    var its = ALLITEMS().filter(function (i) { return hit(i.ar) || hit(i.en) || hit(i.genre) || (i.year && String(i.year).indexOf(q) > -1); }).slice(0, q ? 8 : 6);
    var eps = [];
    if (q) {
      for (var si = 0; si < SERIES.length && eps.length < 6; si++) {
        var se = SERIES[si];
        var nameHit = hit(se.ar) || hit(se.en);
        for (var k = 0; k < se.seasons.length && eps.length < 6; k++) {
          var season = se.seasons[k];
          for (var j = 0; j < season.eps.length && eps.length < 6; j++) {
            var e = season.eps[j];
            if (nameHit || hit(e.t)) eps.push({ se: se, s: season.s, e: e });
          }
        }
      }
    }
    var arc = [];
    if (q && ARCHIVE) {
      for (var ai = 0; ai < ARCHIVE.length && arc.length < 6; ai++) {
        if (hit(ARCHIVE[ai][0])) arc.push({ idx: ai, a: ARCHIVE[ai] });
      }
    }
    var h = "";
    if (chs.length) h += '<div class="sr-group"><h4>قنوات</h4>' + chs.map(function (c) {
      return '<a class="sr-item" href="#/channel/' + c.id + '">' + logo(c) + '<div><div class="sr-t">' + esc(c.name) + '</div><div class="sr-s">' + esc(c.catName) + " · مباشر</div></div></a>";
    }).join("") + "</div>";
    if (its.length) h += '<div class="sr-group"><h4>' + (q ? "أفلام ومسلسلات" : "مقترح") + "</h4>" + its.map(function (i) {
      return '<a class="sr-item" href="#/watch/' + encodeURIComponent(i.id) + '"><div class="sr-thumb" style="background-image:url(\'' + i.poster + '\')"></div><div><div class="sr-t">' + esc(i.ar) + '</div><div class="sr-s">' + esc(i.year) + " · " + esc(i.genre) + "</div></div></a>";
    }).join("") + "</div>";
    if (eps.length) h += '<div class="sr-group"><h4>حلقات</h4>' + eps.map(function (x) {
      return '<a class="sr-item" href="#/watch/' + encodeURIComponent(x.se.id) + '?s=' + x.s + '&e=' + (x.e.k != null ? x.e.k : x.e.n) + '"><div class="sr-thumb" style="background-image:url(\'' + x.se.poster + '\')"></div><div><div class="sr-t">' + esc(x.se.ar) + ' — الحلقة ' + x.e.n + '</div><div class="sr-s">الموسم ' + x.s + "</div></div></a>";
    }).join("") + "</div>";
    if (arc.length) h += '<div class="sr-group"><h4>من الأرشيف</h4>' + arc.map(function (x) {
      var it = archItem(x.idx);
      return '<a class="sr-item" href="#/a/' + x.idx + '"><div class="sr-thumb" style="background-image:url(\'' + (it.yt ? "https://i.ytimg.com/vi/" + it.yt + "/hqdefault.jpg" : "icons/icon-192.png") + '\')"></div><div><div class="sr-t">' + esc(it.title) + '</div><div class="sr-s">' + esc(it.year || "أرشيف") + "</div></div></a>";
    }).join("") + "</div>";
    if (!h && (!catalogReady() || archLoading)) h = catalogNote(catalogFailed());
    if (!h) h = '<div class="empty"><div class="em-ico">' + ico("search") + '</div><h3>مفيش نتايج</h3><p>جرّب كلمة تانية.</p></div>';
    results.innerHTML = h;
  }

  function closeSearch() { overlay.hidden = true; input.value = ""; }
  results.addEventListener("click", function (e) { if (e.target.closest("a")) closeSearch(); });

  /* ---------------- boot ---------------- */
  /* ---------------- حذف / نقل / تحديد متعدد ---------------- */
  var MOVSEC = [
    ["arabic-films", "أفلام مصرية"], ["foreign-films", "أفلام أجنبية"],
    ["series", "مسلسلات"], ["plays", "مسرحيات"], ["amr-diab", "عمرو دياب"],
    ["docs", "وثائقي"], ["picks", "حلقات مختارة"]
  ];
  function delMap() { return read("del", {}); }
  function movMap() { return read("mov", {}); }
  function itemById(id) {
    var a = ALLITEMS();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function applyOverrides(key, items) {
    var del = delMap(), mov = movMap(), out = [], seen = {};
    (items || []).forEach(function (x) {
      if (!x || del[x.id]) return;
      if (mov[x.id] && mov[x.id] !== key) return;
      out.push(x); seen[x.id] = 1;
    });
    if (key) {
      ALLITEMS().forEach(function (x) {
        if (mov[x.id] === key && !del[x.id] && !seen[x.id]) { out.push(x); seen[x.id] = 1; }
      });
    }
    return out;
  }
  var _sectionDataOrig = sectionData;
  sectionData = function (key) {
    var d = _sectionDataOrig(key);
    if (d && d.items) d.items = applyOverrides(key, d.items);
    return d;
  };
  function sectionNameOf(it) {
    try {
      if (!it) return "";
      if (it.kind === "play") return "مسرحيات";
      if (it.kind === "series") return "مسلسلات";
      if (it.grp) return "عمرو دياب";
      if (it.kind === "pick") return "حلقات مختارة";
      if (it.kind === "film") return (it.lang && it.lang !== "ar") ? "أفلام أجنبية" : (it.sec === "classic" ? "أفلام كلاسيكية" : "أفلام مصرية");
      return "";
    } catch (e) { return ""; }
  }
  function trashItem(id) {
    var it = itemById(id);
    if (!it) return false;
    var del = delMap();
    del[id] = { at: Date.now(), snap: { id: it.id, ar: it.ar, en: it.en, year: it.year, poster: it.poster, kind: it.kind, genre: it.genre, section: it.section || sectionNameOf(it), yt: it.yt, dm: it.dm, dur: it.dur } };
    write("del", del);
    var mov = movMap(); if (mov[id]) { delete mov[id]; write("mov", mov); }
    return true;
  }
  function restoreItem(id) { var del = delMap(); delete del[id]; write("del", del); }
  function purgeItem(id) { restoreItem(id); }
  function moveItem(id, key) {
    var mov = movMap(); mov[id] = key; write("mov", mov);
    var del = delMap(); if (del[id]) { delete del[id]; write("del", del); }
  }
  function idFromHref(href) {
    var m = /#\/watch\/([^?]+)/.exec(href || "");
    return m ? decodeURIComponent(m[1]) : "";
  }
  function closeSheet() { var el = document.getElementById("actSheet"); if (el) el.hidden = true; }
  function sheet(html) {
    var el = document.getElementById("actSheet");
    if (!el) {
      el = document.createElement("div");
      el.id = "actSheet"; el.className = "sheet-wrap"; el.hidden = true;
      document.body.appendChild(el);
    }
    el.innerHTML = '<div class="sheet">' + html + "</div>";
    el.hidden = false;
    return el;
  }
  function openItemMenu(href) {
    var id = idFromHref(href); if (!id) return;
    var it = itemById(id); if (!it) return;
    var el = sheet('<div class="sheet-h">' + esc(it.ar || "") + "</div>" +
      '<button class="sheet-b danger" data-act="del">حذف</button>' +
      '<button class="sheet-b" data-act="move">نقل إلى قسم…</button>' +
      '<button class="sheet-b" data-act="sel">تحديد عناصر تانية</button>' +
      '<button class="sheet-b ghost" data-close="1">إلغاء</button>');
    el.onclick = function (e) {
      if (e.target === el || e.target.hasAttribute("data-close")) { closeSheet(); return; }
      var b = e.target.closest("[data-act]"); if (!b) return;
      var act = b.getAttribute("data-act");
      if (act === "del") {
        if (window.confirm("تحذف «" + (it.ar || "") + "»؟ هينتقل لصفحة المحذوفات وتقدر ترجّعه.")) {
          trashItem(id); closeSheet(); render(); toast("اتحذف — تقدر ترجّعه من المحذوفات");
        }
      } else if (act === "move") { showMoveList([id]); }
      else if (act === "sel") { closeSheet(); enterSelect(id); }
    };
  }
  function showMoveList(ids) {
    var el = sheet('<div class="sheet-h">نقل ' + (ids.length > 1 ? arD(ids.length) + " عناصر" : "العنصر") + " إلى:</div>" +
      MOVSEC.map(function (s) { return '<button class="sheet-b" data-sec="' + s[0] + '">' + s[1] + "</button>"; }).join("") +
      '<button class="sheet-b ghost" data-close="1">إلغاء</button>');
    el.onclick = function (e) {
      if (e.target === el || e.target.hasAttribute("data-close")) { closeSheet(); return; }
      var b = e.target.closest("[data-sec]"); if (!b) return;
      var k = b.getAttribute("data-sec");
      ids.forEach(function (i) { moveItem(i, k); });
      closeSheet(); exitSelect(); render(); toast("اتنقل");
    };
  }
  var SEL = null;
  function enterSelect(firstId) {
    SEL = { ids: {} };
    if (firstId) SEL.ids[firstId] = 1;
    var c = document.querySelector('.p-card[href*="' + encodeURIComponent(firstId) + '"]');
    if (c) c.classList.add("sel");
    paintSel();
  }
  function exitSelect() {
    SEL = null;
    var b = document.getElementById("selbar"); if (b) b.remove();
    var cs = document.querySelectorAll(".p-card.sel");
    for (var i = 0; i < cs.length; i++) cs[i].classList.remove("sel");
  }
  function paintSel() {
    var bar = document.getElementById("selbar");
    if (!bar) { bar = document.createElement("div"); bar.id = "selbar"; bar.className = "selbar"; document.body.appendChild(bar); }
    var n = SEL ? Object.keys(SEL.ids).length : 0;
    bar.innerHTML = '<span class="sel-n">' + arD(n) + " محدد</span>" +
      '<button class="btn btn-soft" data-sel="move">نقل</button>' +
      '<button class="btn btn-soft danger" data-sel="del">حذف</button>' +
      '<button class="btn btn-soft" data-sel="cancel">إلغاء</button>';
    bar.hidden = false;
    bar.onclick = function (e) {
      var b = e.target.closest("[data-sel]"); if (!b) return;
      var a = b.getAttribute("data-sel"), ids = Object.keys(SEL.ids);
      if (a === "cancel") { exitSelect(); return; }
      if (!ids.length) { toast("اختار عناصر الأول"); return; }
      if (a === "del") {
        if (window.confirm("تحذف " + arD(ids.length) + " عنصر؟")) { ids.forEach(trashItem); exitSelect(); render(); toast("اتحذفوا"); }
      } else if (a === "move") { showMoveList(ids); }
    };
  }
  (function () {
    var timer = null, moved = false;
    document.addEventListener("touchstart", function (e) {
      var card = e.target && e.target.closest ? e.target.closest(".p-card") : null;
      if (!card || !card.getAttribute("href")) return;
      moved = false;
      timer = setTimeout(function () { if (!moved) openItemMenu(card.getAttribute("href")); }, 550);
    }, { passive: true });
    document.addEventListener("touchmove", function () { moved = true; if (timer) clearTimeout(timer); }, { passive: true });
    document.addEventListener("touchend", function () { if (timer) clearTimeout(timer); }, { passive: true });
    document.addEventListener("contextmenu", function (e) {
      var card = e.target && e.target.closest ? e.target.closest(".p-card") : null;
      if (card && card.getAttribute("href")) { e.preventDefault(); openItemMenu(card.getAttribute("href")); }
    });
    document.addEventListener("click", function (e) {
      if (!SEL) return;
      var card = e.target && e.target.closest ? e.target.closest(".p-card") : null;
      if (!card) return;
      e.preventDefault(); e.stopPropagation();
      var id = idFromHref(card.getAttribute("href"));
      if (SEL.ids[id]) { delete SEL.ids[id]; card.classList.remove("sel"); }
      else { SEL.ids[id] = 1; card.classList.add("sel"); }
      paintSel();
    }, true);
  })();
  function viewTrash() {
    var del = delMap(), ids = Object.keys(del);
    if (!catalogReady()) ensureCatalog(CATALOGS, render);   /* عناصر السلة من الكتالوجات بتحتاج تحميل */
    var dtr = dataTrashed();
    var total = ids.length + dtr.length;
    var h = '<div class="page-head"><h1>المحذوفات</h1><div class="sub"><span>' + arD(total) + " عنصر · ترجّع أي حاجة لوحدها أو المحدد بس</span>" +
      (catalogReady() ? "" : '<span style="color:#FBBF31">بيتحمّل…</span>') + "</div></div>";
    if (!total) {
      return h + '<div class="empty"><div class="em-ico">' + ico("films") + '</div><h3>مفيش محذوفات</h3><p>أي حاجة تحذفها هتلاقيها هنا وتقدر ترجّعها.</p></div>';
    }
    h += '<div class="actions" style="margin:10px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<label class="pill" style="display:inline-flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="selAll"> تحديد الكل</label>' +
      '<button class="btn btn-soft" id="restoreSel" disabled>استرجاع المحدد</button>' +
      '<button class="btn btn-soft danger" id="purgeSel" disabled>حذف نهائي للمحدد</button>' +
      '<span class="pill" id="selCount">٠ محدد</span></div>';
    h += '<div class="grid c3 stagger">';
    dtr.forEach(function (it) {
      h += '<div class="p-card tr-card"><div class="poster' + (it.poster ? "" : " ph") + '"' +
        (it.poster ? ' data-bg="url(\'' + smallPoster(it.poster) + '\')"' : "") + "></div>" +
        '<div class="p-body"><div class="p-title">' + esc(it.ar || it.id) + "</div>" +
        '<div class="p-sub">' + esc(it.section || "أفلام أجنبية") + (it.trashedAt ? " · " + esc(it.trashedAt) : "") + "</div>" +
        '<label class="pill" style="display:inline-flex;gap:6px;margin:6px 0"><input type="checkbox" class="tr-sel" value="' + esc(it.id) + '"> تحديد</label>' +
        '<div class="tr-acts"><button class="btn btn-soft" data-keep="' + esc(it.id) + '">استرجاع</button>' +
        '<button class="btn btn-soft danger" data-pdrag="' + esc(it.id) + '">حذف نهائي</button></div></div></div>';
    });
    ids.forEach(function (id) {
      var e = del[id] || {}, it = e.snap || {};
      var dt = e.at ? new Date(e.at).toISOString().slice(0, 10) : "";
      h += '<div class="p-card tr-card"><div class="poster' + (it.poster ? "" : " ph") + '"' +
        (it.poster ? ' data-bg="url(\'' + smallPoster(it.poster) + '\')"' : "") + "></div>" +
        '<div class="p-body"><div class="p-title">' + esc(it.ar || id) + "</div>" +
        '<div class="p-sub">' + esc(it.section || it.genre || it.kind || "") + (dt ? " · " + esc(dt) : "") + "</div>" +
        '<div class="tr-acts"><button class="btn btn-soft" data-restore="' + id + '">استرجاع</button>' +
        '<button class="btn btn-soft danger" data-purge="' + id + '">حذف نهائي</button></div></div></div>';
    });
    h += "</div>";
    return h;
  }
  document.addEventListener("click", function (e) {
    var fh = e.target && e.target.closest ? e.target.closest("#trashHead, #badHead") : null;
    if (fh) {
      var body = document.getElementById(fh.id === "trashHead" ? "trashBody" : "badBody");
      if (body) {
        var open = body.hidden;
        body.hidden = !open;
        fh.setAttribute("aria-expanded", open ? "true" : "false");
        var ch = fh.querySelector(".fold-chev");
        if (ch) ch.style.transform = open ? "rotate(-90deg)" : "";
        if (fh.id === "trashHead") __trashOpen = open; else __badOpen = open;
      }
      return;
    }
    var cba = e.target && e.target.closest ? e.target.closest("#clearBadAll") : null;
    if (cba) { write("embbad", {}); render(); toast("اتمسحت كل الملاحظات"); return; }
    var cb = e.target && e.target.closest ? e.target.closest("[data-clearbad]") : null;
    if (cb) { var bm = read("embbad", {}); delete bm[cb.getAttribute("data-clearbad")]; write("embbad", bm); render(); toast("هنعيد تجربته"); return; }
    var k = e.target && e.target.closest ? e.target.closest("[data-keep]") : null;
    if (k) { var ks = keepSet(); ks[k.getAttribute("data-keep")] = 1; write("keep", ks); render(); toast("رجع للقسم"); return; }
    var pd = e.target && e.target.closest ? e.target.closest("[data-pdrag]") : null;
    if (pd) {
      if (window.confirm("حذف نهائي؟ العنصر مش هيرجع تاني على الجهاز ده.")) {
        var ps = purgeSet(); ps[pd.getAttribute("data-pdrag")] = 1; write("purge", ps); render();
      }
      return;
    }
    var sa = e.target && e.target.closest ? e.target.closest("#selAll") : null;
    if (sa) {
      var on = sa.checked;
      [].slice.call(document.querySelectorAll(".tr-sel")).forEach(function (cb) { cb.checked = on; });
      var sc = document.getElementById("selCount");
      if (sc) sc.textContent = arD(on ? document.querySelectorAll(".tr-sel").length : 0) + " محدد";
      var r1 = document.getElementById("restoreSel"), p1 = document.getElementById("purgeSel");
      if (r1) r1.disabled = !on; if (p1) p1.disabled = !on;
      return;
    }
    var psel = e.target && e.target.closest ? e.target.closest("#purgeSel") : null;
    if (psel) {
      var pids = [].slice.call(document.querySelectorAll(".tr-sel:checked")).map(function (cb) { return cb.value; });
      if (!pids.length) return;
      if (!window.confirm("حذف نهائي لـ" + pids.length + " عنصر؟ مش هيرجعوا تاني على الجهاز ده.")) return;
      var ps2 = purgeSet(), dm2 = delMap();
      pids.forEach(function (x) { ps2[x] = 1; if (dm2[x]) delete dm2[x]; });
      write("purge", ps2); write("del", dm2); render(); toast("اتحذفوا نهائي"); return;
    }
    var rs = e.target && e.target.closest ? e.target.closest("#restoreSel") : null;
    if (rs) {
      var ks2 = keepSet();
      [].slice.call(document.querySelectorAll(".tr-sel:checked")).forEach(function (cb) { ks2[cb.value] = 1; });
      write("keep", ks2); render(); toast("اترجّعوا"); return;
    }
    var r = e.target && e.target.closest ? e.target.closest("[data-restore]") : null;
    if (r) { restoreItem(r.getAttribute("data-restore")); render(); toast("رجع"); return; }
    var p = e.target && e.target.closest ? e.target.closest("[data-purge]") : null;
    if (p) {
      if (window.confirm("حذف نهائي؟ مش هتقدر ترجّعه.")) { purgeItem(p.getAttribute("data-purge")); render(); }
    }
  });

  var backBtn = document.getElementById("backBtn");
  if (backBtn) backBtn.onclick = goBack;
  /* ---- in-app navigation stack: back never leaves the site before the home route ---- */
  var NAVST = (function () {
    try { var a = JSON.parse(sessionStorage.getItem("navst") || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  })();
  function navSave() { try { sessionStorage.setItem("navst", JSON.stringify(NAVST.slice(-40))); } catch (e) {} }
  function navPush(h) {
    h = h || "#/";
    if (NAVST[NAVST.length - 1] === h) return;
    NAVST.push(h); navSave();
  }
  (function () {
    var h = location.hash || "#/";
    /* خطوة احتياطية دايمة تحت أول شاشة: أول ضغطة رجوع تفضل على نفس الصفحة */
    try {
      history.replaceState({ sahra: 1 }, "", h);
      history.pushState({ sahra: 2, guard: 1 }, "", location.href);
    } catch (e) {}
    /* reconcile a stack restored from a previous page load with the current route */
    var i = NAVST.lastIndexOf(h);
    if (i >= 0) { NAVST = NAVST.slice(0, i + 1); navSave(); }
    else navPush(h);
  })();
  function navSync(h) {
    h = h || "#/";
    var n = NAVST.length;
    if (n > 1 && NAVST[n - 2] === h) { NAVST.pop(); navSave(); return; }
    navPush(h);
  }
  function closeOverlayIfOpen() {
    var ov = document.getElementById("searchOverlay") || overlay;
    if (ov && !ov.hidden) { closeSearch(); return true; }
    return false;
  }
  function armGuard() {
    try { history.pushState({ sahra: 2, guard: 1 }, "", location.href); } catch (e) {}
  }
  var hcCount = 0;              /* كم مرة اتغير المسار فعلًا (hashchange) */
  var homeBacks = 0;            /* وقت آخر تحذير على الرئيسية */
  window.addEventListener("popstate", function () {
    var c0 = hcCount;
    setTimeout(function () {
      var h = location.hash || "#/";
      if (hcCount !== c0) return;                     /* المسار اتغير فعلًا: الـhashchange تكفّل بالرسم */
      if (closeOverlayIfOpen()) { armGuard(); return; }
      if (h === "#/" || h === "") {
        var tnow = Date.now();
        if (homeBacks && tnow - homeBacks < 2600) { homeBacks = 0; try { history.back(); } catch (e) {} return; }
        homeBacks = tnow;
        armGuard();                                   /* خطوة احتياطية جديدة تحت الرئيسية */
        try { toast("اضغط رجوع تاني للخروج"); } catch (e) {}
        return;
      }
      /* لينك مباشر لقسم: الرجوع يرجّعه الرئيسية بدل ما يخرج من الموقع */
      try { history.replaceState({ sahra: 1 }, "", "#/"); } catch (e) {}
      NAVST = ["#/"]; navSave(); render();
    }, 0);
  });
  var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
  var themeBtn = document.getElementById("themeBtn");
  function paintTheme() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (themeBtn) themeBtn.innerHTML = dark ? SUN : MOON;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#071B33" : "#04386F");
  }
  if (themeBtn) themeBtn.onclick = function () {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    var next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    setS("theme", next);
    try { localStorage.setItem("sahra.theme", next); } catch (e) {}
    paintTheme();
  };
  window.__VER = VER;
  try { var t0 = localStorage.getItem("sahra.theme"); if (t0 && !read("settings", {}).theme) S.theme = t0; } catch (e) {}
  applyLook();
  paintTheme();
  var setBtn = document.getElementById("settingsBtn");
  if (setBtn) setBtn.onclick = function () { beep(700, 0.05); location.hash = "#/settings"; };
  document.getElementById("searchBtn").onclick = openSearch;
  document.getElementById("searchClose").onclick = closeSearch;
  input.addEventListener("input", function () { paintResults(input.value); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !overlay.hidden) closeSearch(); });
  document.addEventListener("keydown", function (e) {
    if (!overlay.hidden) return;
    var seg = parseHash().seg, k = e.key;
    if (document.body.classList.contains("fs-fallback") && (k === "Escape" || k === "Backspace")) {
      e.preventDefault(); document.body.classList.remove("fs-fallback"); paintFs(); return;
    }
    if (seg[0] === "rcv") {
      var n = parseInt(seg[1], 10) || 1;
      if (k === "ArrowDown" || k === "ArrowRight" || k === "PageDown") { e.preventDefault(); location.hash = "#/rcv/" + neighbour(n, 1); }
      else if (k === "ArrowUp" || k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); location.hash = "#/rcv/" + neighbour(n, -1); }
      else if (k === "Escape" || k === "Backspace") { e.preventDefault(); history.back(); }
      return;
    }
    if (seg[0] === "bouquet" || seg[0] === "guide") {
      var rows = [].slice.call(document.querySelectorAll(".r-row, .g-row"));
      if (!rows.length) return;
      var i = rows.indexOf(document.activeElement);
      if (k === "ArrowDown") { e.preventDefault(); rows[Math.min(rows.length - 1, i + 1)].focus(); }
      else if (k === "ArrowUp") { e.preventDefault(); rows[Math.max(0, i - 1)].focus(); }
      else if (k === "Escape" || k === "Backspace") { e.preventDefault(); history.back(); }
    }
  });
  window.addEventListener("hashchange", function () { hcCount++; navSync(location.hash || "#/"); render(); });

  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("#copyCh") : null;
    if (!t) return;
    var url = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { toast("الرابط اتنسخ"); }, function () { toast(url); });
    else toast(url);
  });
  var deferredPrompt = null;
  var installBtn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferredPrompt = e; installBtn.hidden = false;
  });
  installBtn.onclick = function () {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.then(function () { deferredPrompt = null; installBtn.hidden = true; }); }
    else toast("على الآيفون: زرار المشاركة ← «إضافة إلى الشاشة الرئيسية»");
  };
  window.addEventListener("appinstalled", function () { installBtn.hidden = true; });

  try { document.documentElement.setAttribute("data-ver", VER); } catch (e) {}
  if ("serviceWorker" in navigator) {
    var hadSW = !!navigator.serviceWorker.controller;
    var reloadedOnce = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadSW) { hadSW = true; return; }
      if (reloadedOnce) return;
      reloadedOnce = true;
      location.reload();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        function bump(sw) { try { if (sw && sw.state === "installed" && navigator.serviceWorker.controller) sw.postMessage({ type: "SKIP_WAITING" }); } catch (e) {} }
        bump(reg.waiting);
        reg.addEventListener("updatefound", function () { bump(reg.installing); });
        try { reg.update(); } catch (e) {}
        setInterval(function () { try { reg.update(); } catch (e) {} }, 15 * 60 * 1000);
      }).catch(function () {});
    });
  }
  try {
    if (window.caches) caches.keys().then(function (ks) {
      var el = document.getElementById("cacheVer");
      var mine = ks.filter(function (k) { return /^sahra-/.test(k); }).sort().pop() || "—";
      window.__CACHE = mine;
      if (el) el.textContent = mine;
    });
  } catch (e) {}
  try {
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches && !location.hash) {
      var lc = read("lastch", 0);
      if (lc) location.hash = "#/rcv/" + lc;
    }
  } catch (e) {}
  render();
})();
