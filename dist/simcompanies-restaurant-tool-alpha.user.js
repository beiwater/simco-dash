// ==UserScript==
// @name         SimCompanies Restaurant Tool Alpha
// @namespace    https://www.simcompanies.com/
// @version      0.1.20-alpha
// @description  Preview and download current SimCompanies restaurant API data.
// @match        https://www.simcompanies.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  var ht = Object.defineProperty,
    yt = Object.defineProperties;
  var bt = Object.getOwnPropertyDescriptors;
  var H = Object.getOwnPropertySymbols;
  var vt = Object.prototype.hasOwnProperty,
    xt = Object.prototype.propertyIsEnumerable;
  var _ = (t, e, n) =>
      e in t
        ? ht(t, e, { enumerable: !0, configurable: !0, writable: !0, value: n })
        : (t[e] = n),
    h = (t, e) => {
      for (var n in e || (e = {})) vt.call(e, n) && _(t, n, e[n]);
      if (H) for (var n of H(e)) xt.call(e, n) && _(t, n, e[n]);
      return t;
    },
    S = (t, e) => yt(t, bt(e));
  var m = {
      buildings: null,
      restaurantRuns: new Map(),
      authData: null,
      resources: null,
    },
    L = [];
  function J() {
    (St(), wt());
  }
  function w(t) {
    return {
      buildings: m.buildings,
      restaurantRuns: (t && m.restaurantRuns.get(String(t))) || null,
      allRestaurantRuns: Object.fromEntries(m.restaurantRuns),
      authData: m.authData,
      resources: m.resources,
    };
  }
  function U(t, e = 1500) {
    return new Promise((n) => {
      let r = () => {
          (a(), n(w(t)));
        },
        s = setTimeout(r, e),
        o = () => {
          let i = w(t);
          (i.buildings || i.restaurantRuns) && r();
        },
        a = () => {
          clearTimeout(s);
          let i = L.indexOf(o);
          i >= 0 && L.splice(i, 1);
        };
      L.push(o);
    });
  }
  function W(t, e) {
    let n = String(t);
    (n.includes("/api/v3/companies/auth-data/") && (m.authData = e),
      n.match(/\/api\/v3\/resources\/\d+\//) && (m.resources = e),
      n.includes("/api/v2/companies/me/buildings/") && (m.buildings = e));
    let r = n.match(
      /\/api\/v2\/companies\/buildings\/(\d+)\/restaurant-runs\//,
    );
    (r && m.restaurantRuns.set(r[1], e), L.slice().forEach((s) => s()));
  }
  async function $t(t, e) {
    var r;
    if (
      !(
        !(e != null && e.ok) ||
        !(
          ((r = e.headers) == null ? void 0 : r.get("content-type")) || ""
        ).includes("json")
      )
    )
      try {
        W(t, await e.clone().json());
      } catch (s) {}
  }
  function St() {
    let t = window.fetch;
    t.__scRestaurantCapture ||
      ((window.fetch = async function (e, n) {
        let r = typeof e == "string" ? e : (e == null ? void 0 : e.url) || "",
          s = await t.call(this, e, n);
        return ($t(r, s), s);
      }),
      (window.fetch.__scRestaurantCapture = !0));
  }
  function wt() {
    let t = window.XMLHttpRequest;
    if (t.__scRestaurantCapture) return;
    function e() {
      let n = new t(),
        r = "",
        s = n.open;
      return (
        (n.open = function (o, a, ...i) {
          return ((r = String(a || "")), s.call(n, o, a, ...i));
        }),
        n.addEventListener("load", () => {
          let o = n.getResponseHeader("content-type") || "";
          if (!(n.status !== 200 || !o.includes("json")))
            try {
              W(r, JSON.parse(n.responseText));
            } catch (a) {}
        }),
        n
      );
    }
    ((e.prototype = t.prototype),
      (e.__scRestaurantCapture = !0),
      (window.XMLHttpRequest = e));
  }
  var x = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  function $(t) {
    return t.profit != null
      ? t.profit
      : t.revenue == null
        ? ""
        : Number(t.revenue || 0) - Number(t.cogs || 0) - Number(t.wages || 0);
  }
  function G(t, e = 8) {
    return (Array.isArray(t) ? t : []).slice(0, e).map(kt);
  }
  function X(t) {
    return t.totalCost != null
      ? t.totalCost
      : t.cogs == null && t.wages == null
        ? ""
        : Number(t.cogs || 0) + Number(t.wages || 0);
  }
  function Rt(t) {
    var n;
    if (t.profitMargin != null) return t.profitMargin;
    let e = (n = t.profit) != null ? n : $(t);
    return e === "" || !t.revenue ? "" : e / t.revenue;
  }
  function Pt(t) {
    var n;
    if (t.resolved === !1) return "\u672A\u7ED3\u7B97";
    let e = (n = t.profit) != null ? n : $(t);
    return e === ""
      ? "\u672A\u7ED3\u7B97"
      : e < 0
        ? "\u4E8F\u635F"
        : "\u76C8\u5229";
  }
  function K(t) {
    var s;
    let e = (Array.isArray(t) ? t : []).filter((o) => o.resolved !== !1),
      n = e.map((o) => o.occupancy).filter((o) => typeof o == "number"),
      r = e
        .map((o) => {
          var a;
          return (a = o.profit) != null ? a : $(o);
        })
        .filter((o) => typeof o == "number");
    return {
      count: Array.isArray(t) ? t.length : 0,
      averageOccupancy: Y(n),
      averageProfit: Y(r),
      bestProfit: r.length ? Math.max(...r) : null,
      worstProfit: r.length ? Math.min(...r) : null,
      currentStatus:
        ((s = t == null ? void 0 : t[0]) == null ? void 0 : s.resolved) === !1
          ? "\u8425\u4E1A\u4E2D / \u672A\u7ED3\u7B97"
          : "\u5DF2\u7ED3\u7B97",
    };
  }
  function kt(t, e) {
    var s;
    let n = (s = t.profit) != null ? s : $(t),
      r = Rt(t);
    return {
      index: e,
      raw: t,
      datetime: Mt(t.datetime),
      fullDatetime: t.datetime || "",
      status: Pt(t),
      rating: Ct(t),
      occupancy: R(t.occupancy),
      menuPrice: t.menuPrice == null ? "" : `$${x.format(t.menuPrice)}`,
      cogs: t.cogs == null ? "" : `$${x.format(t.cogs)}`,
      wages: t.wages == null ? "" : `$${x.format(t.wages)}`,
      totalCost: X(t) === "" ? "" : `$${x.format(X(t))}`,
      revenue: t.revenue == null ? "" : `$${x.format(t.revenue)}`,
      profit: n === "" ? "" : `$${x.format(n)}`,
      profitMargin: r === "" ? "" : R(r),
      review: t.review || "",
    };
  }
  function P(t) {
    return t == null ? "--" : `$${x.format(t)}`;
  }
  function R(t) {
    return t == null || t === ""
      ? "--"
      : `${(Number(t) * 100).toFixed(1).replace(/\.0$/, "")}%`;
  }
  function Mt(t) {
    if (!t) return "";
    let e = new Date(t);
    if (Number.isNaN(e.getTime())) return t;
    let n = String(e.getMonth() + 1).padStart(2, "0"),
      r = String(e.getDate()).padStart(2, "0"),
      s = String(e.getHours()).padStart(2, "0"),
      o = String(e.getMinutes()).padStart(2, "0");
    return `${n}-${r} ${s}:${o}`;
  }
  function Ct(t) {
    var n;
    if (t.rating != null && t.newRating != null && t.rating !== t.newRating)
      return `${Number(t.rating).toFixed(2)} -> ${Number(t.newRating).toFixed(2)}`;
    let e = (n = t.newRating) != null ? n : t.rating;
    return e == null ? "" : Number(e).toFixed(2);
  }
  function Y(t) {
    return t.length ? t.reduce((e, n) => e + n, 0) / t.length : null;
  }
  function Q(t, e = !1) {
    let n = T(t.buildings, t.allRestaurantRuns, t.resources),
      r = t.buildingId
        ? n.find((l) => String(l.buildingId) === String(t.buildingId))
        : null,
      s = V(t.restaurantRuns),
      o = s[0] || null,
      a = {
        meta: {
          generatedAtUtc: t.downloadedAtUtc,
          source: "simcompanies",
          pageUrl: t.pageUrl,
          buildingId: t.buildingId || null,
          mode: t.buildingId ? "building" : "all-restaurants",
        },
        summary: Ft(t.buildingId ? r : null, s, n),
        menuPresets: t.menuPresets || [],
        errors: t.errors,
        skipped: t.skipped,
      },
      i = t.buildingId
        ? S(h({}, a), { targetRestaurant: r, latestRun: o, previousRuns: s })
        : S(h({}, a), { restaurants: n });
    return (
      e &&
        (i.debugRaw = {
          buildings: t.buildings,
          resources: t.resources,
          restaurantRuns: t.restaurantRuns,
          allRestaurantRuns: t.allRestaurantRuns,
          menuPresets: t.menuPresets,
          pageSnapshot: t.pageSnapshot,
        }),
      i
    );
  }
  function T(t, e = {}, n = null) {
    return Lt(t, e, n);
  }
  function Lt(t, e = {}, n = null) {
    let r = At(n);
    return (Array.isArray(t) ? t : [])
      .filter(
        (s) =>
          (s == null ? void 0 : s.restaurantProperties) ||
          (s == null ? void 0 : s.kind) === "r",
      )
      .map((s) => It(s, e[String(s.id)], r))
      .filter(Boolean);
  }
  function It(t, e = [], n = new Map()) {
    var a, i, l, d, u, p, f, v, C;
    let r = t.restaurantProperties || {},
      s = (i = (a = r.menuPrice) != null ? a : t.menuPrice) != null ? i : null,
      o = V(e);
    return {
      buildingId: (l = t.id) != null ? l : null,
      name: t.name || t.kind || "\u9910\u9986",
      size: (d = t.size) != null ? d : null,
      isLuxury: (u = r.isLuxury) != null ? u : null,
      rating: (p = r.rating) != null ? p : null,
      occupancy: (f = r.occupancy) != null ? f : null,
      menuPrice: s,
      goodService: (v = r.goodService) != null ? v : null,
      keepOpen: (C = r.keepOpen) != null ? C : null,
      openState: Ot(t.busy),
      menu: Et(r, n),
      latestRun: o[0] || null,
      previousRuns: o,
    };
  }
  function Ot(t) {
    var s, o, a, i, l, d;
    if (!t) return null;
    let e = t.started || null,
      n = (s = t.duration) != null ? s : null,
      r =
        e && n != null
          ? new Date(new Date(e).getTime() + n * 1e3).toISOString()
          : null;
    return {
      id: (o = t.id) != null ? o : null,
      started: e,
      duration: n,
      endsAtUtc: r,
      restaurantOpen: (a = t.restaurant_open) != null ? a : null,
      category: (i = t.category) != null ? i : null,
      accelerationFactor: (l = t.accelerationFactor) != null ? l : null,
      manualResolve: (d = t.manualResolve) != null ? d : null,
    };
  }
  function Et(t, e) {
    let n = {};
    for (let r of ["saladBar", "mains", "drinks"])
      Array.isArray(t[r]) && (n[r] = t[r].map((s) => Nt(s, e)));
    return Object.keys(n).length ? n : null;
  }
  function Nt(t, e) {
    var n, r, s, o, a, i;
    if (t && typeof t == "object") {
      let l = (n = t.serving) != null ? n : null,
        d =
          (o =
            (s = (r = t.kind) != null ? r : t.resource) != null ? s : t.id) !=
          null
            ? o
            : null,
        u = Dt(e.get(String(d)), l);
      return {
        kind: d,
        serving: l,
        quality:
          (i = (a = u != null ? u : t.quality) != null ? a : t.rating) != null
            ? i
            : l,
      };
    }
    return { kind: t, serving: null, quality: null };
  }
  function At(t) {
    let e = new Map();
    for (let n of qt(t)) {
      let r = Tt(n),
        s = Bt(n);
      if (r == null || s == null) continue;
      let o = String(r);
      e.set(o, [...(e.get(o) || []), s]);
    }
    return e;
  }
  function qt(t) {
    return Array.isArray(t)
      ? t
      : !t || typeof t != "object"
        ? []
        : Array.isArray(t.resources)
          ? t.resources
          : Array.isArray(t.items)
            ? t.items
            : Object.values(t).flatMap((e) => (Array.isArray(e) ? e : []));
  }
  function Tt(t) {
    var n, r, s, o, a;
    let e =
      t.resource && typeof t.resource == "object" ? t.resource.kind : null;
    return (a =
      (o =
        (s = (r = (n = t.kind) != null ? n : e) != null ? r : t.resource) !=
        null
          ? s
          : t.resourceId) != null
        ? o
        : t.id) != null
      ? a
      : null;
  }
  function Bt(t) {
    var e, n, r;
    return (r =
      (n = (e = t.quality) != null ? e : t.rating) != null ? n : t.q) != null
      ? r
      : null;
  }
  function Dt(t, e) {
    return t != null && t.length
      ? e === "TOP"
        ? Math.max(...t)
        : e === "BOTTOM"
          ? Math.min(...t)
          : t[0]
      : null;
  }
  function V(t) {
    return (Array.isArray(t) ? t : []).map((e) => {
      var n, r, s, o, a, i, l, d, u, p, f;
      return {
        datetime: e.datetime || null,
        rating: (n = e.rating) != null ? n : null,
        cogs: (r = e.cogs) != null ? r : null,
        wages: (s = e.wages) != null ? s : null,
        resolved: (o = e.resolved) != null ? o : null,
        menuPrice: (a = e.menuPrice) != null ? a : null,
        buildingSize: (i = e.buildingSize) != null ? i : null,
        buildingIsLuxury: (l = e.buildingIsLuxury) != null ? l : null,
        occupancy: (d = e.occupancy) != null ? d : null,
        revenue: (u = e.revenue) != null ? u : null,
        profit: (p = e.profit) != null ? p : $(e),
        totalCost: jt(e),
        profitMargin: zt(e),
        newRating: (f = e.newRating) != null ? f : null,
        review: e.review || null,
      };
    });
  }
  function jt(t) {
    return t.cogs == null && t.wages == null
      ? null
      : Number(t.cogs || 0) + Number(t.wages || 0);
  }
  function zt(t) {
    var n;
    let e = (n = t.profit) != null ? n : $(t);
    return e === "" || !t.revenue ? null : e / t.revenue;
  }
  function Ft(t, e, n) {
    var s, o, a, i, l, d, u, p, f;
    let r = e[0] || {};
    return t
      ? {
          restaurantType: t.isLuxury ? "luxury" : "economy",
          size: t.size,
          menuPrice: t.menuPrice,
          currentRating:
            (a =
              (o = (s = t.rating) != null ? s : r.newRating) != null
                ? o
                : r.rating) != null
              ? a
              : null,
          lastOccupancy:
            (l = (i = r.occupancy) != null ? i : t.occupancy) != null
              ? l
              : null,
          lastRevenue: (d = r.revenue) != null ? d : null,
          lastProfit: (u = r.profit) != null ? u : null,
          currentCycleCogs: (p = r.cogs) != null ? p : null,
          currentCycleWages: (f = r.wages) != null ? f : null,
        }
      : {
          restaurantCount: n.length,
          luxuryCount: n.filter((v) => v.isLuxury).length,
        };
  }
  var y = {
    panel:
      "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2)",
    summary:
      "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(1)",
    chart:
      "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(2) > div > div > div:nth-child(1) > canvas",
    historyA:
      "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(4)",
    historyB:
      "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(5)",
  };
  function Z(t) {
    let e = t.querySelector(y.panel);
    if (e != null && e.parentElement) return { target: e, method: "before" };
    let n =
      t.querySelector("#page .col-md-9.col-sm-8") || t.querySelector("#page");
    return n
      ? { target: n, method: "prepend" }
      : { target: t.body, method: "prepend" };
  }
  function k(t) {
    var e, n;
    return (n = (e = t.match(/\/b\/(\d+)(?:\/|$)/)) == null ? void 0 : e[1]) !=
      null
      ? n
      : null;
  }
  function tt(t, e = document) {
    let n = [y.historyA, y.historyB]
        .map((o) => e.querySelector(o))
        .filter(Boolean),
      r = [t.review, t.menuPrice, t.revenue, t.newRating, t.rating]
        .filter((o) => o != null && o !== "")
        .map(String),
      s = n.find((o) => r.some((a) => o.textContent.includes(a))) || n[0];
    return s
      ? (s.scrollIntoView({ behavior: "smooth", block: "center" }),
        s.classList.add("sc-rt-highlight"),
        setTimeout(() => s.classList.remove("sc-rt-highlight"), 1800),
        !0)
      : !1;
  }
  function et(t) {
    let e = (n) => {
      let r = t.querySelector(n);
      if (!r) return null;
      let s = r.getBoundingClientRect();
      return {
        text: (r.innerText || r.textContent || "").replace(/\s+/g, " ").trim(),
        width: Math.round(s.width),
        height: Math.round(s.height),
      };
    };
    return {
      panel: e(y.panel),
      summary: e(y.summary),
      chart: e(y.chart),
      historyA: e(y.historyA),
      historyB: e(y.historyB),
    };
  }
  var B = "scRestaurantMenuPresets";
  function g() {
    try {
      return JSON.parse(localStorage.getItem(B) || "[]");
    } catch (t) {
      return [];
    }
  }
  function nt(t, e) {
    if (!(e != null && e.menu)) return null;
    let n = {
        id: String(Date.now()),
        name: t || `${e.name || "\u9910\u9986"} ${new Date().toLocaleString()}`,
        savedAtUtc: new Date().toISOString(),
        sourceBuildingId: e.buildingId,
        size: e.size,
        isLuxury: e.isLuxury,
        menuPrice: e.menuPrice,
        goodService: e.goodService,
        keepOpen: e.keepOpen,
        menu: JSON.parse(JSON.stringify(e.menu)),
      },
      r = [n, ...g()].slice(0, 50);
    return (localStorage.setItem(B, JSON.stringify(r)), n);
  }
  function rt(t) {
    localStorage.setItem(B, JSON.stringify(g().filter((e) => e.id !== t)));
  }
  async function D(t, e) {
    let n;
    try {
      n = await fetch(t, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
    } catch (s) {
      return (e.push({ url: t, error: String(s) }), null);
    }
    let r = await n.text();
    if (!n.ok) return (e.push({ url: t, status: n.status, response: r }), null);
    try {
      return JSON.parse(r);
    } catch (s) {
      return (
        e.push({ url: t, status: n.status, response: r, error: String(s) }),
        null
      );
    }
  }
  async function M(t = {}) {
    let e = [],
      n = [],
      r = new Date().toISOString(),
      s = k(location.pathname),
      o = et(document),
      a = w(s),
      i = a.buildings || (await D("/api/v2/companies/me/buildings/", e)),
      l = s
        ? a.restaurantRuns ||
          (await D(`/api/v2/companies/buildings/${s}/restaurant-runs/`, e))
        : (n.push({ name: "restaurantRuns", reason: "missing buildingId" }),
          []),
      d = i && (l || !s) ? w(s) : await U(s),
      u = i || d.buildings,
      p = a.resources || d.resources,
      f = s || !u ? {} : await Ht(u, a.allRestaurantRuns, e),
      v = l || d.restaurantRuns || [],
      C = {
        downloadedAtUtc: r,
        pageUrl: location.href,
        buildingId: s,
        buildings: u,
        resources: p,
        restaurantRuns: v,
        allRestaurantRuns: f,
        menuPresets: g(),
        pageSnapshot: o,
        errors: e.filter((gt) => !_t(gt, u, v)),
        skipped: n,
      };
    return Q(C, t.debug);
  }
  async function Ht(t, e = {}, n) {
    let r = h({}, e);
    for (let s of T(t)) {
      let o = String(s.buildingId);
      r[o] ||
        (r[o] =
          (await D(`/api/v2/companies/buildings/${o}/restaurant-runs/`, n)) ||
          []);
    }
    return r;
  }
  function _t(t, e, n) {
    return !!(
      (e && t.url === "/api/v2/companies/me/buildings/") ||
      (n.length && t.url.includes("/restaurant-runs/"))
    );
  }
  function Jt(t) {
    return t.toISOString().replace(/[:.]/g, "-");
  }
  function j(t) {
    var a, i;
    let e = Jt(new Date()),
      n =
        ((a = t.meta) == null ? void 0 : a.buildingId) ||
        ((i = t.meta) == null ? void 0 : i.mode) ||
        "restaurants",
      r = new Blob([JSON.stringify(t)]),
      s = URL.createObjectURL(r),
      o = document.createElement("a");
    ((o.href = s),
      (o.download = `simcompanies-restaurant-${n}-${e}.json`),
      o.click(),
      URL.revokeObjectURL(s));
  }
  var Ut = {
    117: { name: "\u725B\u5976", type: 2 },
    119: { name: "\u5496\u5561", type: 2 },
    121: { name: "\u9762\u5305", type: 2 },
    134: { name: "\u9EC4\u6CB9", type: 2 },
    122: { name: "\u829D\u58EB", type: 2 },
    123: { name: "\u82F9\u679C\u6D3E", type: 2 },
    129: { name: "\u6C49\u5821\u5305", type: 3 },
    130: { name: "\u5343\u5C42\u9762", type: 3 },
    131: { name: "\u8089\u4E38", type: 3 },
    142: { name: "\u6C99\u62C9", type: 3 },
    143: { name: "\u5496\u55B1\u89D2", type: 3 },
    149: { name: "\u5357\u74DC\u6C64", type: 3 },
    132: { name: "\u9E21\u5C3E\u9152", type: 4 },
    124: { name: "\u6A59\u6C41", type: 4 },
    125: { name: "\u82F9\u679C\u6C41", type: 4 },
    126: { name: "\u59DC\u6C41\u5564\u9152", type: 4 },
  };
  function st(t) {
    var e, n;
    return (n = (e = Ut[t]) == null ? void 0 : e.name) != null ? n : null;
  }
  var ot = "sc-restaurant-tool",
    it = "sc-restaurant-tool-inline",
    ut = "scRestaurantToolFloatingPosition",
    b = 8,
    I = 10;
  function lt() {
    if ((oe(), document.getElementById(ot))) {
      at();
      return;
    }
    let t = document.createElement("div");
    ((t.id = ot),
      (t.innerHTML = `    <button class="sc-rt-toggle" type="button" title="\u9910\u9986\u6570\u636E">SC</button>    <section class="sc-rt-panel" hidden>      <header>        <strong>\u9910\u9986\u6570\u636E</strong>        <button class="sc-rt-close" type="button" aria-label="Close">x</button>      </header>      <div class="sc-rt-actions">        <button class="sc-rt-refresh" type="button">\u5237\u65B0\u9884\u89C8</button>        <button class="sc-rt-download" type="button">\u4E0B\u8F7D JSON</button>        <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>      </div>      <div class="sc-rt-status">\u5C1A\u672A\u5237\u65B0</div>      <div class="sc-rt-body"></div>    </section>  `),
      document.body.appendChild(t),
      at());
    let e = t.querySelector(".sc-rt-toggle"),
      n = t.querySelector(".sc-rt-panel"),
      r = t.querySelector(".sc-rt-close"),
      s = t.querySelector(".sc-rt-refresh"),
      o = t.querySelector(".sc-rt-download"),
      a = t.querySelector(".sc-rt-status"),
      i = t.querySelector(".sc-rt-body"),
      l = t.querySelector(".sc-rt-debug-input"),
      d = null;
    (re(e),
      N(e, n),
      r.addEventListener("click", () => {
        n.hidden = !0;
      }),
      s.addEventListener("click", async () => {
        ((d = await O(s, a, "\u5237\u65B0\u4E2D...", () =>
          M({ debug: l.checked }),
        )),
          E(i, a, d));
      }),
      o.addEventListener("click", async () => {
        (d ||
          (d = await O(o, a, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", () =>
            M({ debug: l.checked }),
          )),
          j(d),
          (a.textContent = "\u5DF2\u4E0B\u8F7D JSON"));
      }),
      ne(e, n, () => ct(e, n)),
      e.addEventListener("keydown", (u) => {
        (u.key !== "Enter" && u.key !== " ") || (u.preventDefault(), ct(e, n));
      }),
      window.addEventListener("resize", () => {
        (se(e), N(e, n), pt(e));
      }));
  }
  function at() {
    let t = document.getElementById(it);
    if (!k(location.pathname)) {
      t == null || t.remove();
      return;
    }
    if (
      (t == null ? void 0 : t.dataset.path) === location.pathname &&
      t.isConnected
    )
      return;
    t == null || t.remove();
    let e = document.createElement("section");
    ((e.id = it),
      (e.className = "sc-rt-inline"),
      (e.dataset.path = location.pathname),
      (e.innerHTML = `    <header><strong>\u9910\u9986\u6570\u636E</strong></header>    <div class="sc-rt-actions">      <button class="sc-rt-refresh" type="button">\u5237\u65B0\u9884\u89C8</button>      <button class="sc-rt-download" type="button">\u4E0B\u8F7D JSON</button>      <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>    </div>    <div class="sc-rt-status">\u5EFA\u7B51 ${k(location.pathname)} \xB7 \u7B49\u5F85\u5237\u65B0</div>    <div class="sc-rt-body"></div>  `));
    let n = Z(document);
    (n.method === "before" ? n.target.before(e) : n.target.prepend(e), Wt(e));
  }
  function Wt(t) {
    let e = t.querySelector(".sc-rt-refresh"),
      n = t.querySelector(".sc-rt-download"),
      r = t.querySelector(".sc-rt-status"),
      s = t.querySelector(".sc-rt-body"),
      o = t.querySelector(".sc-rt-debug-input"),
      a = null;
    (e.addEventListener("click", async () => {
      ((a = await O(e, r, "\u5237\u65B0\u4E2D...", () =>
        M({ debug: o.checked }),
      )),
        E(s, r, a));
    }),
      n.addEventListener("click", async () => {
        (a ||
          (a = await O(n, r, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", () =>
            M({ debug: o.checked }),
          )),
          j(a),
          (r.textContent = "\u5DF2\u4E0B\u8F7D JSON"));
      }));
  }
  async function O(t, e, n, r) {
    let s = t.textContent;
    ((t.disabled = !0), (t.textContent = n), (e.textContent = n));
    try {
      return await r();
    } finally {
      ((t.disabled = !1), (t.textContent = s));
    }
  }
  function E(t, e, n) {
    let r = n.previousRuns || [],
      s = G(r),
      o = n.skipped.map((i) => `${i.name}: ${i.reason}`).join("; "),
      a = n.errors.map((i) => `${i.url} ${i.status}`).join("; ");
    if (
      ((e.textContent = `${n.meta.mode === "building" ? `\u5EFA\u7B51 ${n.meta.buildingId}` : "\u5168\u90E8\u9910\u5385"} \xB7 ${n.meta.generatedAtUtc}`),
      n.meta.mode === "all-restaurants")
    ) {
      t.innerHTML = Xt(n, o, a);
      return;
    }
    ((t.innerHTML = `    <div class="sc-rt-meta">      ${Zt(r)}      ${o ? `<div>\u8DF3\u8FC7: ${c(o)}</div>` : ""}      ${a ? `<div class="sc-rt-error">\u9519\u8BEF: ${c(a)}</div>` : ""}      ${n.targetRestaurant ? `<p>${c(n.targetRestaurant.name)} \xB7 size ${c(n.targetRestaurant.size)} \xB7 menu ${c(n.targetRestaurant.menuPrice)}</p>` : ""}    </div>    ${Qt(n.targetRestaurant)}    ${Yt(n)}    <table>      <thead><tr><th>\u65F6\u95F4</th><th>\u72B6\u6001</th><th>\u8BC4\u5206</th><th>\u4E0A\u5EA7</th><th>\u83DC\u5355</th><th>COGS</th><th>\u5DE5\u8D44</th><th>\u603B\u6210\u672C</th><th>\u6536\u5165</th><th>\u5229\u6DA6</th><th>\u5229\u6DA6\u7387</th></tr></thead>      <tbody>        ${s.length ? s.map((i) => `<tr class="sc-rt-run" data-run="${i.index}"><td title="${c(i.fullDatetime)}">${c(i.datetime)}</td><td><span class="sc-rt-badge ${ee(i.status)}">${c(i.status)}</span></td><td>${c(i.rating)}</td><td>${c(i.occupancy)}</td><td>${c(i.menuPrice)}</td><td>${c(i.cogs)}</td><td>${c(i.wages)}</td><td>${c(i.totalCost)}</td><td>${c(i.revenue)}</td><td>${c(i.profit)}</td><td>${c(i.profitMargin)}</td></tr>`).join("") : '<tr><td colspan="11">\u6CA1\u6709 restaurant runs \u6570\u636E</td></tr>'}      </tbody>    </table>    <div class="sc-rt-detail"></div>  `),
      t.querySelectorAll(".sc-rt-run").forEach((i) => {
        i.addEventListener("click", () => te(t, s[Number(i.dataset.run)]));
      }),
      Gt(t, n));
  }
  function Xt(t, e, n) {
    return `    <div class="sc-rt-meta">      <div>\u9910\u5385: ${t.restaurants.length}</div>      ${e ? `<div>\u8DF3\u8FC7: ${c(e)}</div>` : ""}      ${n ? `<div class="sc-rt-error">\u9519\u8BEF: ${c(n)}</div>` : ""}    </div>    <table>      <thead><tr><th>ID</th><th>\u540D\u79F0</th><th>\u89C4\u6A21</th><th>\u7C7B\u578B</th><th>\u8BC4\u5206</th><th>\u83DC\u5355</th><th>\u4E0A\u5EA7</th><th>\u5F00\u95E8</th><th>\u4E0A\u4E00\u8F6E\u5229\u6DA6</th></tr></thead>      <tbody>        ${
      t.restaurants.length
        ? t.restaurants
            .map((r) => {
              var s, o;
              return `<tr><td>${c(r.buildingId)}</td><td>${c(r.name)}</td><td>${c(r.size)}</td><td>${r.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E"}</td><td>${c(r.rating)}</td><td>${c(r.menuPrice)}</td><td>${c(R(r.occupancy))}</td><td>${(s = r.openState) != null && s.restaurantOpen ? "\u8425\u4E1A\u4E2D" : "--"}</td><td>${c(P((o = r.latestRun) == null ? void 0 : o.profit))}</td></tr>`;
            })
            .join("")
        : '<tr><td colspan="9">\u6CA1\u6709\u9910\u5385\u6570\u636E</td></tr>'
    }      </tbody>    </table>  `;
  }
  function Yt(t) {
    return t.targetRestaurant
      ? `    <div class="sc-rt-presets">      <input class="sc-rt-preset-name" placeholder="\u9884\u8BBE\u540D">      <button class="sc-rt-save-preset" type="button">\u4FDD\u5B58\u5F53\u524D\u83DC\u5355</button>      <select class="sc-rt-preset-select"><option value="">\u9009\u62E9\u9884\u8BBE</option>${g()
          .map((n) => `<option value="${c(n.id)}">${c(n.name)}</option>`)
          .join(
            "",
          )}</select>      <button class="sc-rt-delete-preset" type="button">\u5220\u9664</button>      <div class="sc-rt-preset-detail"></div>    </div>  `
      : "";
  }
  function Gt(t, e) {
    let n = t.querySelector(".sc-rt-save-preset");
    if (!n) return;
    let r = t.querySelector(".sc-rt-preset-name"),
      s = t.querySelector(".sc-rt-preset-select"),
      o = t.querySelector(".sc-rt-preset-detail");
    (n.addEventListener("click", () => {
      let a = nt(r.value.trim(), e.targetRestaurant);
      a &&
        ((o.textContent = `\u5DF2\u4FDD\u5B58: ${a.name}`),
        E(
          t,
          t.closest("section").querySelector(".sc-rt-status"),
          S(h({}, e), { menuPresets: g() }),
        ));
    }),
      s.addEventListener("change", () => Kt(o, s.value)),
      t.querySelector(".sc-rt-delete-preset").addEventListener("click", () => {
        s.value &&
          (rt(s.value),
          E(
            t,
            t.closest("section").querySelector(".sc-rt-status"),
            S(h({}, e), { menuPresets: g() }),
          ));
      }));
  }
  function Kt(t, e) {
    let n = g().find((r) => r.id === e);
    t.innerHTML = n
      ? `        <div>\u83DC\u5355\u4EF7 ${c(n.menuPrice)} \xB7 ${c(n.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E")} \xB7 \u4FDD\u5B58\u81EA ${c(n.sourceBuildingId)}</div>        ${dt(n.menu)}      `
      : "";
  }
  function Qt(t) {
    return t
      ? `    <section class="sc-rt-menu">      <div class="sc-rt-menu-head">        <strong>\u5F53\u524D\u83DC\u5355</strong>        <span>\u83DC\u5355\u4EF7 ${c(t.menuPrice)} \xB7 ${c(t.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E")}</span>      </div>      ${dt(t.menu)}    </section>  `
      : "";
  }
  function dt(t) {
    return t
      ? `    <div class="sc-rt-menu-grid">      ${z("\u6C99\u62C9\u5427", t.saladBar)}      ${z("\u4E3B\u83DC", t.mains)}      ${z("\u996E\u6599", t.drinks)}    </div>  `
      : '<div class="sc-rt-empty">\u6CA1\u6709\u83DC\u5355\u6570\u636E</div>';
  }
  function z(t, e) {
    return `    <div class="sc-rt-menu-group">      <strong>${t}</strong>      ${Array.isArray(e) && e.length ? e.map(Vt).join("") : "<div><span>--</span><span>--</span><span>--</span><span>--</span></div>"}    </div>  `;
  }
  function Vt(t) {
    var i;
    let e = (i = t.kind) != null ? i : "--",
      n = st(e) || "\u672A\u77E5",
      r = `#${e}`,
      s = t.serving || "--",
      o = t.quality,
      a = o == null ? "--" : typeof o == "number" ? `Q${o}` : String(o);
    return `    <div>      <span class="sc-rt-name">${c(n)}</span>      <span class="sc-rt-code">${c(r)}</span>      <span class="sc-rt-tier">${c(s)}</span>      <span class="sc-rt-q">${c(a)}</span>    </div>  `;
  }
  function Zt(t) {
    let e = K(t);
    return `    <div class="sc-rt-summary">      <span>\u6700\u8FD1 ${e.count} \u6B21</span>      <span>\u5E73\u5747\u4E0A\u5EA7 ${R(e.averageOccupancy)}</span>      <span>\u5E73\u5747\u5229\u6DA6 ${P(e.averageProfit)}</span>      <span>\u6700\u597D ${P(e.bestProfit)}</span>      <span>\u6700\u5DEE ${P(e.worstProfit)}</span>      <span>${e.currentStatus}</span>    </div>  `;
  }
  function te(t, e) {
    let n = t.querySelector(".sc-rt-detail"),
      r = tt(e.raw);
    n.innerHTML = `    <div><strong>${c(e.datetime || "\u5DF2\u9009\u62E9")}</strong>${r ? " \xB7 \u5DF2\u5B9A\u4F4D\u5386\u53F2\u533A\u57DF" : ""}</div>    <div>\u72B6\u6001: ${c(e.status)} \xB7 \u8BC4\u5206: ${c(e.rating)} \xB7 \u4E0A\u5EA7\u7387: ${c(e.occupancy)}</div>    <div>\u83DC\u5355\u4EF7: ${c(e.menuPrice)} \xB7 \u6536\u5165: ${c(e.revenue)} \xB7 \u5229\u6DA6: ${c(e.profit)} \xB7 \u5229\u6DA6\u7387: ${c(e.profitMargin)}</div>    <div>\u83DC\u54C1\u6210\u672C: ${c(e.cogs)} \xB7 \u5DE5\u8D44: ${c(e.wages)} \xB7 \u603B\u6210\u672C: ${c(e.totalCost)}</div>    ${e.review ? `<p>${c(e.review)}</p>` : ""}  `;
  }
  function ee(t) {
    return t === "\u672A\u7ED3\u7B97"
      ? "sc-rt-pending"
      : t === "\u4E8F\u635F"
        ? "sc-rt-loss"
        : "sc-rt-profit";
  }
  function ne(t, e, n) {
    let r = !1,
      s = !1,
      o = 0,
      a = 0,
      i = 0,
      l = 0;
    (t.addEventListener("pointerdown", (u) => {
      ((r = !0), (s = !1), (o = u.clientX), (a = u.clientY));
      let p = t.getBoundingClientRect();
      ((i = p.left), (l = p.top), t.setPointerCapture(u.pointerId));
    }),
      t.addEventListener("pointermove", (u) => {
        if (!r || !t.hasPointerCapture(u.pointerId)) return;
        let p = u.clientX - o,
          f = u.clientY - a;
        (Math.abs(p) + Math.abs(f) > 4 && (s = !0),
          s && (F(t, i + p, l + f), N(t, e)));
      }));
    let d = (u, p = !1) => {
      r &&
        ((r = !1),
        t.hasPointerCapture(u.pointerId) &&
          t.releasePointerCapture(u.pointerId),
        s ? pt(t) : p || n());
    };
    (t.addEventListener("pointerup", d),
      t.addEventListener("pointercancel", (u) => d(u, !0)),
      t.addEventListener("lostpointercapture", () => {
        r = !1;
      }));
  }
  function ct(t, e) {
    ((e.hidden = !e.hidden), e.hidden || N(t, e));
  }
  function re(t) {
    try {
      let e = JSON.parse(localStorage.getItem(ut) || "null");
      e && Number.isFinite(e.x) && Number.isFinite(e.y) && F(t, e.x, e.y);
    } catch (e) {}
  }
  function pt(t) {
    let e = t.getBoundingClientRect();
    try {
      localStorage.setItem(
        ut,
        JSON.stringify({ x: Math.round(e.left), y: Math.round(e.top) }),
      );
    } catch (n) {}
  }
  function se(t) {
    let e = t.getBoundingClientRect();
    F(t, e.left, e.top);
  }
  function F(t, e, n) {
    let r = window.innerWidth - t.offsetWidth - b,
      s = window.innerHeight - t.offsetHeight - b;
    ((t.style.left = `${A(e, b, r)}px`),
      (t.style.top = `${A(n, b, s)}px`),
      (t.style.right = "auto"),
      (t.style.bottom = "auto"));
  }
  function N(t, e) {
    let n = t.getBoundingClientRect(),
      r = e.offsetWidth || Math.min(520, window.innerWidth - 36),
      s = e.offsetHeight || Math.min(620, window.innerHeight - 154),
      o = n.left > window.innerWidth / 2,
      a = n.top > window.innerHeight / 2,
      i = o ? n.left - r - I : n.right + I,
      l = a ? n.top - s - I : n.bottom + I;
    ((e.style.left = `${A(i, b, window.innerWidth - r - b)}px`),
      (e.style.top = `${A(l, b, window.innerHeight - s - b)}px`),
      (e.style.right = "auto"),
      (e.style.bottom = "auto"));
  }
  function A(t, e, n) {
    return Math.min(Math.max(t, e), Math.max(e, n));
  }
  function c(t) {
    return String(t).replace(
      /[&<>"']/g,
      (e) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[e],
    );
  }
  function oe() {
    if (document.getElementById("sc-rt-style")) return;
    let t = document.createElement("style");
    ((t.id = "sc-rt-style"),
      (t.textContent = `    #sc-restaurant-tool{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}    .sc-rt-toggle{position:fixed;right:18px;bottom:76px;z-index:2147483647;width:46px;height:46px;border:1px solid rgba(255,255,255,.45);border-radius:50%;background:linear-gradient(145deg,#1f2937,#0f766e);color:#fff;font-weight:800;box-shadow:0 8px 22px rgba(15,23,42,.26);cursor:pointer;opacity:.86;touch-action:none}    .sc-rt-toggle:hover{opacity:1}    .sc-rt-panel{position:fixed;right:18px;bottom:130px;z-index:2147483647;width:min(540px,calc(100vw - 36px));max-height:min(640px,calc(100vh - 36px));overflow:auto;background:#fff;color:#1f2937;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 18px 44px rgba(15,23,42,.24)}    .sc-rt-inline{margin:0 0 12px;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}    .sc-rt-panel header,.sc-rt-inline header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #e5e7eb;background:#f8fafc}    .sc-rt-close{border:0;background:transparent;font-size:16px;cursor:pointer;color:#6b7280}    .sc-rt-actions{display:flex;gap:8px;padding:10px 12px}    .sc-rt-debug{display:flex;align-items:center;gap:4px;color:#6b7280;font-size:12px}    .sc-rt-actions button{padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;cursor:pointer}    .sc-rt-actions button:disabled{opacity:.6;cursor:default}    .sc-rt-status,.sc-rt-meta{padding:0 12px 10px;color:#4b5563}    .sc-rt-error{color:#b91c1c}    .sc-rt-meta p{margin:8px 0 0;line-height:1.4}    .sc-rt-presets{display:flex;flex-wrap:wrap;gap:8px;padding:0 12px 10px;align-items:center}    .sc-rt-presets input,.sc-rt-presets select{padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px}    .sc-rt-preset-detail{flex-basis:100%;color:#4b5563;font-size:12px}    .sc-rt-menu{margin:0 12px 10px;padding:10px;border:1px solid #e5e7eb;border-radius:6px;background:#fbfdff}    .sc-rt-menu-head{display:flex;justify-content:space-between;gap:10px;margin-bottom:8px;color:#374151}    .sc-rt-menu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}    .sc-rt-menu-group{border:1px solid #e5e7eb;border-radius:6px;background:#fff;overflow:hidden}    .sc-rt-menu-group strong{display:block;padding:6px 8px;background:#f9fafb}    .sc-rt-menu-group div{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-top:1px solid #f3f4f6}    .sc-rt-q{color:#6366f1;font-weight:600}    .sc-rt-menu-group b{display:block;font-weight:650}    .sc-rt-empty{color:#6b7280}    @media (max-width:640px){.sc-rt-menu-grid{grid-template-columns:1fr}.sc-rt-menu-head{display:block}}    .sc-rt-summary{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}    .sc-rt-summary span{padding:3px 7px;background:#f3f4f6;border-radius:999px}    .sc-rt-body table{width:100%;border-collapse:collapse}    .sc-rt-body th,.sc-rt-body td{padding:7px 8px;border-top:1px solid #e5e7eb;text-align:left;vertical-align:top}    .sc-rt-body th{font-weight:700;background:#f9fafb}    .sc-rt-run{cursor:pointer}    .sc-rt-run:hover{background:#f3f4f6}    .sc-rt-badge{display:inline-block;padding:2px 6px;border-radius:999px;font-size:12px}    .sc-rt-profit{background:#dcfce7;color:#166534}    .sc-rt-loss{background:#fee2e2;color:#991b1b}    .sc-rt-pending{background:#fef3c7;color:#92400e}    .sc-rt-detail{padding:10px 12px;border-top:1px solid #e5e7eb;color:#374151}    .sc-rt-detail p{margin:6px 0 0}    .sc-rt-highlight{outline:3px solid #f59e0b;outline-offset:3px;transition:outline-color .2s}  `),
      document.head.appendChild(t));
  }
  var ft = 0;
  function q() {
    (clearTimeout(ft), (ft = setTimeout(lt, 100)));
  }
  function mt() {
    if (document.body) {
      (q(), ie());
      return;
    }
    document.addEventListener("DOMContentLoaded", mt, { once: !0 });
  }
  function ie() {
    if (!window.__scRestaurantToolWatching) {
      window.__scRestaurantToolWatching = !0;
      for (let t of ["pushState", "replaceState"]) {
        let e = history[t];
        history[t] = function (...n) {
          let r = e.apply(this, n);
          return (q(), r);
        };
      }
      (window.addEventListener("popstate", q),
        new MutationObserver(q).observe(document.body, {
          childList: !0,
          subtree: !0,
        }));
    }
  }
  J();
  mt();
})();
