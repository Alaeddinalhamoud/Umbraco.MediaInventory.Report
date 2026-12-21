import { UMB_AUTH_CONTEXT as oe } from "@umbraco-cms/backoffice/auth";
import "@umbraco-cms/backoffice/imaging";
import { UmbElementMixin as ae } from "@umbraco-cms/backoffice/element-api";
import { umbConfirmModal as ne } from "@umbraco-cms/backoffice/modal";
import { UMB_NOTIFICATION_CONTEXT as se } from "@umbraco-cms/backoffice/notification";
const de = [
  {
    name: "Media Inventory Report Entrypoint",
    alias: "Umbraco.MediaInventory.Report.Entrypoint",
    type: "backofficeEntryPoint",
    js: () => Promise.resolve().then(() => qe)
  },
  {
    type: "dashboard",
    alias: "Umbraco.MediaInventory.Report.MediaInventoryDashboard",
    name: "Media Inventory Dashboard",
    weight: 100,
    meta: {
      label: "Media Inventory",
      icon: "icon-picture",
      pathname: "media-inventory"
    },
    conditions: [{ alias: "Umb.Condition.SectionAlias", match: "Umb.Section.Media" }],
    element: () => Promise.resolve().then(() => Be)
  }
], Ye = [
  ...de
], W = {
  bodySerializer: (t) => JSON.stringify(t, (e, i) => typeof i == "bigint" ? i.toString() : i)
};
function le({
  onRequest: t,
  onSseError: e,
  onSseEvent: i,
  responseTransformer: a,
  responseValidator: o,
  sseDefaultRetryDelay: s,
  sseMaxRetryAttempts: n,
  sseMaxRetryDelay: d,
  sseSleepFn: r,
  url: p,
  ...l
}) {
  let c;
  const g = r ?? ((h) => new Promise((m) => setTimeout(m, h)));
  return { stream: async function* () {
    let h = s ?? 3e3, m = 0;
    const w = l.signal ?? new AbortController().signal;
    for (; !w.aborted; ) {
      m++;
      const M = l.headers instanceof Headers ? l.headers : new Headers(l.headers);
      c !== void 0 && M.set("Last-Event-ID", c);
      try {
        const T = {
          redirect: "follow",
          ...l,
          body: l.serializedBody,
          headers: M,
          signal: w
        };
        let q = new Request(p, T);
        t && (q = await t(p, T));
        const y = await (l.fetch ?? globalThis.fetch)(q);
        if (!y.ok) throw new Error(`SSE failed: ${y.status} ${y.statusText}`);
        if (!y.body) throw new Error("No body in SSE response");
        const $ = y.body.pipeThrough(new TextDecoderStream()).getReader();
        let v = "";
        const U = () => {
          try {
            $.cancel();
          } catch {
          }
        };
        w.addEventListener("abort", U);
        try {
          for (; ; ) {
            const { done: ee, value: te } = await $.read();
            if (ee) break;
            v += te, v = v.replace(/\r\n?/g, `
`);
            const O = v.split(`

`);
            v = O.pop() ?? "";
            for (const ie of O) {
              const re = ie.split(`
`), C = [];
              let D;
              for (const k of re)
                if (k.startsWith("data:"))
                  C.push(k.replace(/^data:\s*/, ""));
                else if (k.startsWith("event:"))
                  D = k.replace(/^event:\s*/, "");
                else if (k.startsWith("id:"))
                  c = k.replace(/^id:\s*/, "");
                else if (k.startsWith("retry:")) {
                  const H = Number.parseInt(k.replace(/^retry:\s*/, ""), 10);
                  Number.isNaN(H) || (h = H);
                }
              let E, N = !1;
              if (C.length) {
                const k = C.join(`
`);
                try {
                  E = JSON.parse(k), N = !0;
                } catch {
                  E = k;
                }
              }
              N && (o && await o(E), a && (E = await a(E))), i?.({
                data: E,
                event: D,
                id: c,
                retry: h
              }), C.length && (yield E);
            }
          }
        } finally {
          w.removeEventListener("abort", U), $.releaseLock();
        }
        break;
      } catch (T) {
        if (e?.(T), n !== void 0 && m >= n)
          break;
        const q = Math.min(h * 2 ** (m - 1), d ?? 3e4);
        await g(q);
      }
    }
  }() };
}
const ce = (t) => {
  switch (t) {
    case "label":
      return ".";
    case "matrix":
      return ";";
    case "simple":
      return ",";
    default:
      return "&";
  }
}, pe = (t) => {
  switch (t) {
    case "form":
      return ",";
    case "pipeDelimited":
      return "|";
    case "spaceDelimited":
      return "%20";
    default:
      return ",";
  }
}, he = (t) => {
  switch (t) {
    case "label":
      return ".";
    case "matrix":
      return ";";
    case "simple":
      return ",";
    default:
      return "&";
  }
}, Y = ({
  allowReserved: t,
  explode: e,
  name: i,
  style: a,
  value: o
}) => {
  if (!e) {
    const d = (t ? o : o.map((r) => encodeURIComponent(r))).join(pe(a));
    switch (a) {
      case "label":
        return `.${d}`;
      case "matrix":
        return `;${i}=${d}`;
      case "simple":
        return d;
      default:
        return `${i}=${d}`;
    }
  }
  const s = ce(a), n = o.map((d) => a === "label" || a === "simple" ? t ? d : encodeURIComponent(d) : j({
    allowReserved: t,
    name: i,
    value: d
  })).join(s);
  return a === "label" || a === "matrix" ? s + n : n;
}, j = ({
  allowReserved: t,
  name: e,
  value: i
}) => {
  if (i == null)
    return "";
  if (typeof i == "object")
    throw new Error(
      "Deeply-nested arrays/objects aren’t supported. Provide your own `querySerializer()` to handle these."
    );
  return `${e}=${t ? i : encodeURIComponent(i)}`;
}, G = ({
  allowReserved: t,
  explode: e,
  name: i,
  style: a,
  value: o,
  valueOnly: s
}) => {
  if (o instanceof Date)
    return s ? o.toISOString() : `${i}=${o.toISOString()}`;
  if (a !== "deepObject" && !e) {
    let r = [];
    Object.entries(o).forEach(([l, c]) => {
      r = [...r, l, t ? c : encodeURIComponent(c)];
    });
    const p = r.join(",");
    switch (a) {
      case "form":
        return `${i}=${p}`;
      case "label":
        return `.${p}`;
      case "matrix":
        return `;${i}=${p}`;
      default:
        return p;
    }
  }
  const n = he(a), d = Object.entries(o).map(
    ([r, p]) => j({
      allowReserved: t,
      name: a === "deepObject" ? `${i}[${r}]` : r,
      value: p
    })
  ).join(n);
  return a === "label" || a === "matrix" ? n + d : d;
}, fe = /\{[^{}]+\}/g, ue = ({ path: t, url: e }) => {
  let i = e;
  const a = e.match(fe);
  if (a)
    for (const o of a) {
      let s = !1, n = o.substring(1, o.length - 1), d = "simple";
      n.endsWith("*") && (s = !0, n = n.substring(0, n.length - 1)), n.startsWith(".") ? (n = n.substring(1), d = "label") : n.startsWith(";") && (n = n.substring(1), d = "matrix");
      const r = t[n];
      if (r == null)
        continue;
      if (Array.isArray(r)) {
        i = i.replace(o, Y({ explode: s, name: n, style: d, value: r }));
        continue;
      }
      if (typeof r == "object") {
        i = i.replace(
          o,
          G({
            explode: s,
            name: n,
            style: d,
            value: r,
            valueOnly: !0
          })
        );
        continue;
      }
      if (d === "matrix") {
        i = i.replace(
          o,
          `;${j({
            name: n,
            value: r
          })}`
        );
        continue;
      }
      const p = encodeURIComponent(
        d === "label" ? `.${r}` : r
      );
      i = i.replace(o, p);
    }
  return i;
}, me = ({
  baseUrl: t,
  path: e,
  query: i,
  querySerializer: a,
  url: o
}) => {
  const s = o.startsWith("/") ? o : `/${o}`;
  let n = (t ?? "") + s;
  e && (n = ue({ path: e, url: n }));
  let d = i ? a(i) : "";
  return d.startsWith("?") && (d = d.substring(1)), d && (n += `?${d}`), n;
};
function B(t) {
  const e = t.body !== void 0;
  if (e && t.bodySerializer)
    return "serializedBody" in t ? t.serializedBody !== void 0 && t.serializedBody !== "" ? t.serializedBody : null : t.body !== "" ? t.body : null;
  if (e)
    return t.body;
}
const ge = async (t, e) => {
  const i = typeof e == "function" ? await e(t) : e;
  if (i)
    return t.scheme === "bearer" ? `Bearer ${i}` : t.scheme === "basic" ? `Basic ${btoa(i)}` : i;
}, J = ({
  parameters: t = {},
  ...e
} = {}) => (a) => {
  const o = [];
  if (a && typeof a == "object")
    for (const s in a) {
      const n = a[s];
      if (n == null)
        continue;
      const d = t[s] || e;
      if (Array.isArray(n)) {
        const r = Y({
          allowReserved: d.allowReserved,
          explode: !0,
          name: s,
          style: "form",
          value: n,
          ...d.array
        });
        r && o.push(r);
      } else if (typeof n == "object") {
        const r = G({
          allowReserved: d.allowReserved,
          explode: !0,
          name: s,
          style: "deepObject",
          value: n,
          ...d.object
        });
        r && o.push(r);
      } else {
        const r = j({
          allowReserved: d.allowReserved,
          name: s,
          value: n
        });
        r && o.push(r);
      }
    }
  return o.join("&");
}, be = (t) => {
  if (!t)
    return "stream";
  const e = t.split(";")[0]?.trim();
  if (e) {
    if (e.startsWith("application/json") || e.endsWith("+json"))
      return "json";
    if (e === "multipart/form-data")
      return "formData";
    if (["application/", "audio/", "image/", "video/"].some((i) => e.startsWith(i)))
      return "blob";
    if (e.startsWith("text/"))
      return "text";
  }
}, xe = (t, e) => e ? !!(t.headers.has(e) || t.query?.[e] || t.headers.get("Cookie")?.includes(`${e}=`)) : !1;
async function ye(t) {
  for (const e of t.security ?? []) {
    if (xe(t, e.name))
      continue;
    const i = await ge(e, t.auth);
    if (!i)
      continue;
    const a = e.name ?? "Authorization";
    switch (e.in) {
      case "query":
        t.query || (t.query = {}), t.query[a] = i;
        break;
      case "cookie":
        t.headers.append("Cookie", `${a}=${i}`);
        break;
      default:
        t.headers.set(a, i);
        break;
    }
  }
}
const P = (t) => me({
  baseUrl: t.baseUrl,
  path: t.path,
  query: t.query,
  querySerializer: typeof t.querySerializer == "function" ? t.querySerializer : J(t.querySerializer),
  url: t.url
}), _ = (t, e) => {
  const i = { ...t, ...e };
  return i.baseUrl?.endsWith("/") && (i.baseUrl = i.baseUrl.substring(0, i.baseUrl.length - 1)), i.headers = Z(t.headers, e.headers), i;
}, ve = (t) => {
  const e = [];
  return t.forEach((i, a) => {
    e.push([a, i]);
  }), e;
}, Z = (...t) => {
  const e = new Headers();
  for (const i of t) {
    if (!i)
      continue;
    const a = i instanceof Headers ? ve(i) : Object.entries(i);
    for (const [o, s] of a)
      if (s === null)
        e.delete(o);
      else if (Array.isArray(s))
        for (const n of s)
          e.append(o, n);
      else s !== void 0 && e.set(
        o,
        typeof s == "object" ? JSON.stringify(s) : s
      );
  }
  return e;
};
class L {
  constructor() {
    this.fns = [];
  }
  clear() {
    this.fns = [];
  }
  eject(e) {
    const i = this.getInterceptorIndex(e);
    this.fns[i] && (this.fns[i] = null);
  }
  exists(e) {
    const i = this.getInterceptorIndex(e);
    return !!this.fns[i];
  }
  getInterceptorIndex(e) {
    return typeof e == "number" ? this.fns[e] ? e : -1 : this.fns.indexOf(e);
  }
  update(e, i) {
    const a = this.getInterceptorIndex(e);
    return this.fns[a] ? (this.fns[a] = i, e) : !1;
  }
  use(e) {
    return this.fns.push(e), this.fns.length - 1;
  }
}
const we = () => ({
  error: new L(),
  request: new L(),
  response: new L()
}), $e = J({
  allowReserved: !1,
  array: {
    explode: !0,
    style: "form"
  },
  object: {
    explode: !0,
    style: "deepObject"
  }
}), ke = {
  "Content-Type": "application/json"
}, K = (t = {}) => ({
  ...W,
  headers: ke,
  parseAs: "auto",
  querySerializer: $e,
  ...t
}), Se = (t = {}) => {
  let e = _(K(), t);
  const i = () => ({ ...e }), a = (l) => (e = _(e, l), i()), o = we(), s = async (l) => {
    const c = {
      ...e,
      ...l,
      fetch: l.fetch ?? e.fetch ?? globalThis.fetch,
      headers: Z(e.headers, l.headers),
      serializedBody: void 0
    };
    c.security && await ye(c), c.requestValidator && await c.requestValidator(c), c.body !== void 0 && c.bodySerializer && (c.serializedBody = c.bodySerializer(c.body)), (c.body === void 0 || c.serializedBody === "") && c.headers.delete("Content-Type");
    const g = c, b = P(g);
    return { opts: g, url: b };
  }, n = async (l) => {
    const c = l.throwOnError ?? e.throwOnError, g = l.responseStyle ?? e.responseStyle;
    let b, f;
    try {
      const { opts: h, url: m } = await s(l), w = {
        redirect: "follow",
        ...h,
        body: B(h)
      };
      b = new Request(m, w);
      for (const y of o.request.fns)
        y && (b = await y(b, h));
      const M = h.fetch;
      f = await M(b);
      for (const y of o.response.fns)
        y && (f = await y(f, b, h));
      const T = {
        request: b,
        response: f
      };
      if (f.ok) {
        const y = (h.parseAs === "auto" ? be(f.headers.get("Content-Type")) : h.parseAs) ?? "json";
        if (f.status === 204 || f.headers.get("Content-Length") === "0") {
          let v;
          switch (y) {
            case "arrayBuffer":
            case "blob":
            case "text":
              v = await f[y]();
              break;
            case "formData":
              v = new FormData();
              break;
            case "stream":
              v = f.body;
              break;
            default:
              v = {};
              break;
          }
          return h.responseStyle === "data" ? v : {
            data: v,
            ...T
          };
        }
        let $;
        switch (y) {
          case "arrayBuffer":
          case "blob":
          case "formData":
          case "text":
            $ = await f[y]();
            break;
          case "json": {
            const v = await f.text();
            $ = v ? JSON.parse(v) : {};
            break;
          }
          case "stream":
            return h.responseStyle === "data" ? f.body : {
              data: f.body,
              ...T
            };
        }
        return y === "json" && (h.responseValidator && await h.responseValidator($), h.responseTransformer && ($ = await h.responseTransformer($))), h.responseStyle === "data" ? $ : {
          data: $,
          ...T
        };
      }
      const q = await f.text();
      let I;
      try {
        I = JSON.parse(q);
      } catch {
      }
      throw I ?? q;
    } catch (h) {
      let m = h;
      for (const w of o.error.fns)
        w && (m = await w(m, f, b, l));
      if (m = m || {}, c)
        throw m;
      return g === "data" ? void 0 : {
        error: m,
        request: b,
        response: f
      };
    }
  }, d = (l) => (c) => n({ ...c, method: l }), r = (l) => async (c) => {
    const { opts: g, url: b } = await s(c);
    return le({
      ...g,
      body: g.body,
      method: l,
      onRequest: async (f, h) => {
        let m = new Request(f, h);
        for (const w of o.request.fns)
          w && (m = await w(m, g));
        return m;
      },
      serializedBody: B(g),
      url: b
    });
  };
  return {
    buildUrl: (l) => P({ ...e, ...l }),
    connect: d("CONNECT"),
    delete: d("DELETE"),
    get: d("GET"),
    getConfig: i,
    head: d("HEAD"),
    interceptors: o,
    options: d("OPTIONS"),
    patch: d("PATCH"),
    post: d("POST"),
    put: d("PUT"),
    request: n,
    setConfig: a,
    sse: {
      connect: r("CONNECT"),
      delete: r("DELETE"),
      get: r("GET"),
      head: r("HEAD"),
      options: r("OPTIONS"),
      patch: r("PATCH"),
      post: r("POST"),
      put: r("PUT"),
      trace: r("TRACE")
    },
    trace: d("TRACE")
  };
}, S = Se(K({ baseUrl: "https://localhost:5000/" })), Te = async (t, e) => {
  (await t.getContext(oe))?.configureClient(S);
}, ze = (t, e) => {
}, qe = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  onInit: Te,
  onUnload: ze
}, Symbol.toStringTag, { value: "Module" })), z = "/umbraco/umbracomediainventoryreport/api/v1/media-inventory", u = (t) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${{ refresh: '<path d="M20 11a8 8 0 0 0-15-3L3 10m0-6v6h6M4 13a8 8 0 0 0 15 3l2-2m0 6v-6h-6"/>', download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19v2h16v-2"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>', chevron: '<path d="m9 18 6-6-6-6"/>', trash: '<path d="M4 7h16M10 11v6m4-6v6M9 7l1-3h4l1 3m-9 0 1 14h10l1-14"/>', folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', link: '<path d="M10 13a5 5 0 0 0 7 .1l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7-.1l-2 2A5 5 0 0 0 12 20l1-1"/>', media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 18 5.5-5 3.5 3 2.5-2 4.5 4"/>', check: '<path d="m5 12 4 4L19 6"/>', warning: '<path d="M12 3 3 19h18L12 3Zm0 6v4m0 3h.01"/>' }[t]}</svg>`, x = (t) => t.replace(/[&<>"']/g, (e) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[e]), Q = "00000000-0000-0000-0000-000000000000", A = (t) => t.key && t.key !== Q ? `/umbraco/section/media/workspace/media/edit/${t.key.toLowerCase()}` : t.url, F = (t) => `<a class="preview" href="${x(A(t))}" tabindex="-1" aria-hidden="true">${t.type === "Image" && t.key && t.key !== Q ? `<umb-media-thumbnail unique="${x(t.key)}" width="128" height="128" mode="Crop"></umb-media-thumbnail>` : u(t.type === "Folder" ? "folder" : "media")}</a>`, V = (t) => t ? new Intl.DateTimeFormat(void 0, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(t)) : "—", Ee = (t) => {
  const e = t.querySelector(".search .i");
  e && (e.style.cssText = "position:absolute;left:11px;top:50%;transform:translateY(-50%);color:#6c7d82;pointer-events:none");
}, Me = (t, e) => {
  let i = t.querySelector("#media-insights");
  i || (i = document.createElement("section"), i.id = "media-insights", t.querySelector(".filters")?.before(i));
  const a = e.inUseTotal + e.unusedTotal, o = e.typeCounts.reduce((l, c) => l + c.count, 0);
  i.dataset.typeTotal = o.toLocaleString();
  const s = ["#007c72", "#635bff", "#ed8b37", "#d9577a", "#3b82c4"];
  let n = 0;
  const d = e.typeCounts.map((l, c) => {
    const g = n + l.count / Math.max(1, o) * 100, b = `${s[c % s.length]} ${n}% ${g}%`;
    return n = g, b;
  }).join(","), r = e.inUseTotal + e.unusedTotal || 1, p = Math.round(e.inUseTotal / r * 100);
  i.innerHTML = `<div style="display:flex;align-items:baseline;justify-content:space-between;margin:20px 0 10px"><div><p style="margin:0;color:#007c72;font-size:11px;font-weight:800;letter-spacing:.1em">MEDIA HEALTH</p><h3 style="margin:3px 0 0;font-size:18px;color:#263a42">Library at a glance</h3></div><span style="color:#718188;font-size:12px">Totals follow your search. The chart follows every filter.</span></div><div style="display:grid;grid-template-columns:repeat(3,minmax(130px,1fr)) minmax(300px,2fr);gap:12px"><div style="padding:16px;border:1px solid #dce8e7;border-radius:12px;background:#fff"><span style="color:#718188;font-size:11px;font-weight:700;letter-spacing:.06em">MEDIA ITEMS</span><strong style="display:block;margin-top:7px;color:#263a42;font-size:26px">${a.toLocaleString()}</strong></div><div style="padding:16px;border:1px solid #c8e8d8;border-radius:12px;background:#f3fbf7"><span style="color:#28734c;font-size:11px;font-weight:700;letter-spacing:.06em">IN USE</span><strong style="display:block;margin-top:7px;color:#176a43;font-size:26px">${e.inUseTotal.toLocaleString()}</strong></div><div style="padding:16px;border:1px solid #f0d8b6;border-radius:12px;background:#fff9ef"><span style="color:#9a681a;font-size:11px;font-weight:700;letter-spacing:.06em">UNUSED</span><strong style="display:block;margin-top:7px;color:#8b5c15;font-size:26px">${e.unusedTotal.toLocaleString()}</strong></div><div style="display:flex;align-items:center;gap:16px;padding:14px 18px;border:1px solid #dce8e7;border-radius:12px;background:#fff"><div style="flex:0 0 76px;width:76px;height:76px;border-radius:50%;background:conic-gradient(${d || "#e5eeee 0 100%"});position:relative"><span style="position:absolute;inset:11px;display:grid;place-items:center;border-radius:50%;background:#fff;color:#52666c;font-size:11px;font-weight:700">Types</span></div><div style="min-width:0;flex:1"><strong style="font-size:13px;color:#30464c">Media by type</strong><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${e.typeCounts.map((l, c) => `<span style="display:inline-flex;align-items:center;gap:4px;color:#5d7076;font-size:11px"><i style="display:block;width:8px;height:8px;border-radius:50%;background:${s[c % s.length]}"></i>${l.type} ${l.count}</span>`).join("")}</div><div style="margin-top:11px;height:7px;overflow:hidden;border-radius:99px;background:#edf2f1"><span style="display:block;width:${p}%;height:100%;border-radius:inherit;background:#007c72"></span></div><span style="display:block;margin-top:5px;color:#60737a;font-size:11px">${p}% of media is in use</span></div></div></div>`, i.style.cssText = "max-width:100%;overflow:auto";
}, Ce = (t) => {
  if (!t.querySelector("#media-health-polish")) {
    const n = document.createElement("style");
    n.id = "media-health-polish", n.textContent = "#media-insights{position:relative}#media-insights>div:first-child h3{font-size:24px!important;letter-spacing:-.035em}#media-insights>div:first-child p{font-size:11px!important}#media-insights>div:nth-child(2)>div{transition:transform .18s ease,box-shadow .18s ease;background:linear-gradient(135deg,#fff,#fbfdff)!important}#media-insights>div:nth-child(2)>div:not(:last-child):hover{transform:translateY(-2px);box-shadow:0 10px 24px rgb(20 55 72 / 12%)!important}#media-insights strong{letter-spacing:-.035em}#media-insights .insight-icon{box-shadow:inset 0 1px 0 rgb(255 255 255 / 85%),0 4px 10px rgb(30 80 120 / 8%)}#media-insights .insight-chevron{transition:transform .18s ease}#media-insights>div:nth-child(2)>div:not(:last-child):hover .insight-chevron{transform:translate(3px,-50%)}#media-insights>div:nth-child(2)>div:last-child{background:linear-gradient(110deg,#fff,#fcfefe)!important;box-shadow:0 7px 22px rgb(20 55 72 / 7%)!important}#media-insights>div:nth-child(2)>div:last-child>div:first-child{box-shadow:0 7px 18px rgb(0 124 114 / 10%)}@media(prefers-reduced-motion:reduce){#media-insights>div:nth-child(2)>div,#media-insights .insight-chevron{transition:none!important}}", t.append(n);
  }
  if (!t.querySelector("#inventory-action-polish")) {
    const n = document.createElement("style");
    n.id = "inventory-action-polish", n.textContent = ".hero .actions button{transition:transform .18s ease,box-shadow .18s ease,background .18s ease,border-color .18s ease}.hero .actions button:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 8px 18px rgb(20 55 72 / 16%)}.hero .actions .primary:hover:not(:disabled){box-shadow:0 9px 20px rgb(0 124 114 / 28%)}.hero .actions button:active:not(:disabled){transform:translateY(0);box-shadow:0 3px 8px rgb(20 55 72 / 12%)}@media(prefers-reduced-motion:reduce){.hero .actions button{transition:none!important}.hero .actions button:hover:not(:disabled){transform:none!important}}", t.append(n);
  }
  if (!t.querySelector("#inventory-action-accessibility")) {
    const n = document.createElement("style");
    n.id = "inventory-action-accessibility", n.textContent = ".hero .actions{position:relative;z-index:2}.hero .actions button{position:relative;z-index:1}.hero .actions button:hover:not(:disabled){transform:none!important}.hero .actions button:focus-visible{outline:3px solid #78b8ff;outline-offset:3px;z-index:3}", t.append(n);
  }
  if (!t.querySelector("#inventory-primary-hover-colour")) {
    const n = document.createElement("style");
    n.id = "inventory-primary-hover-colour", n.textContent = ".hero .actions button.primary:hover:not(:disabled),.hero .actions button.primary:focus-visible{color:#fff!important}", t.append(n);
  }
  const e = t.querySelector("#media-insights"), i = e?.querySelector(":scope > div:nth-child(2)");
  if (!e || !i) return;
  const a = [...i.children].slice(0, 4), o = ["media", "check", "warning", "media"];
  a.forEach((n, d) => {
    n.style.cssText += ";position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;padding:15px 22px 15px 84px;min-height:96px", d === 3 && n.querySelector("span[style*='position:absolute']")?.remove();
    const r = n.querySelector(".insight-icon");
    if (r)
      r.style.cssText += ";left:16px;right:auto;top:50%;transform:translateY(-50%);width:48px;height:48px;border-radius:50%";
    else {
      const p = document.createElement("span");
      p.className = "insight-icon", p.innerHTML = u(o[d]), p.style.cssText = `position:absolute;left:16px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:${d === 0 ? "#e8f3ff" : d === 1 ? "#dff6ed" : d === 2 ? "#fff0d8" : "#e8f0ff"};color:${d === 0 ? "#2475c5" : d === 1 ? "#009476" : d === 2 ? "#b66b04" : "#2464d7"}`, n.append(p);
    }
    if (d === 3) {
      const p = n.querySelector(".insight-icon");
      p && (p.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v7c0 1.7 3.1 3 7 3s7-1.3 7-3V5M5 12v7c0 1.7 3.1 3 7 3s7-1.3 7-3v-7"/></svg>');
    }
    n.querySelector(".insight-chevron")?.remove();
  });
  const s = i.lastElementChild;
  if (s) {
    s.style.cssText += ";display:flex;align-items:center;gap:34px;padding:22px 32px";
    const n = s.querySelector("div"), d = e.dataset.typeTotal || "0", r = n?.querySelector("span");
    r && (r.innerHTML = `<strong style="font-size:17px;color:#17325b">${d}</strong><small style="display:block;margin-top:1px;font-size:9px;font-weight:700;color:#647895;text-transform:uppercase;letter-spacing:.06em">items</small>`), n && (n.style.cssText += ";flex:0 0 114px;width:114px;height:114px;box-shadow:0 8px 20px rgb(23 72 110 / 12%)");
    const l = n?.nextElementSibling?.querySelector("strong");
    l && (l.textContent = "Media by type", l.style.cssText += ";font-size:18px;color:#17325b");
    const c = l?.nextElementSibling;
    c && (c.style.cssText += ";display:flex;gap:9px;flex-wrap:wrap;margin-top:10px", c.querySelectorAll("span").forEach((f) => {
      f.style.cssText += ";padding:5px 8px;border:1px solid #e5edf4;border-radius:999px;background:#fbfdff;font-size:11px;font-weight:600";
    }));
    const g = c?.nextElementSibling;
    if (g && n) {
      const f = n.style.background.replace("conic-gradient(", "linear-gradient(90deg,");
      g.style.cssText = `position:relative;margin-top:14px;height:10px;overflow:hidden;border-radius:99px;background:${f};box-shadow:inset 0 1px 2px rgb(11 42 74 / 12%),0 2px 5px rgb(34 77 123 / 9%)`;
      const h = g.firstElementChild;
      h && (h.style.display = "none");
      const m = document.createElement("span");
      m.style.cssText = "position:absolute;inset:0;background:linear-gradient(180deg,rgb(255 255 255 / 28%),transparent 55%);pointer-events:none", g.append(m);
    }
    const b = g?.nextElementSibling;
    if (b) {
      b.style.cssText += ";margin-top:8px;color:#637b99;font-size:12px;font-weight:600";
      const f = c?.children.length ?? 0;
      b.textContent = `${b.textContent} · ${f} media types`;
    }
  }
}, je = (t) => {
  Ce(t);
  const e = t.querySelector("#media-insights");
  e && (e.style.marginBottom = "24px");
}, Ie = (t) => {
  const e = t.querySelectorAll("#media-insights div[style*='grid-template-columns'] > div");
  ["media", "check", "warning"].forEach((i, a) => {
    const o = e[a];
    if (!o || o.querySelector(".insight-icon")) return;
    o.style.position = "relative";
    const s = document.createElement("span");
    s.className = "insight-icon", s.innerHTML = u(i), s.style.cssText = `position:absolute;right:14px;top:14px;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:${a === 0 ? "#e7f4f2" : a === 1 ? "#dff3e7" : "#fff0d8"};color:${a === 0 ? "#007c72" : a === 1 ? "#217147" : "#a46c15"}`, o.append(s);
  });
}, R = (t) => t < 1024 ? `${t} B` : t < 1048576 ? `${(t / 1024).toFixed(1)} KB` : t < 1073741824 ? `${(t / 1048576).toFixed(1)} MB` : `${(t / 1073741824).toFixed(2)} GB`, Le = (t, e) => {
  const i = t.querySelector("#media-insights div[style*='grid-template-columns']");
  if (!i || i.querySelector(".storage-card")) return;
  const a = document.createElement("div");
  a.className = "storage-card", a.style.cssText = "position:relative;padding:16px;border:1px solid #cbdcf5;border-radius:12px;background:#f4f8ff;box-shadow:0 3px 12px rgb(23 55 63 / 5%)", a.innerHTML = `<span style="color:#416eac;font-size:11px;font-weight:700;letter-spacing:.06em">LIBRARY STORAGE</span><strong style="display:block;margin-top:7px;color:#295a9b;font-size:26px">${R(e.totalFileSizeBytes)}</strong><span style="position:absolute;right:14px;top:14px;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:#dceaff;color:#356eae">${u("media")}</span>`, i.insertBefore(a, i.lastElementChild);
  const o = i.lastElementChild;
  o && (o.style.gridColumn = "span 2");
}, Ae = (t, e, i, a) => {
  const o = t.querySelector("#media-insights>div:nth-child(2)");
  if (!o) return;
  const s = document.createElement("button");
  s.type = "button", s.className = "duplicate-card", s.disabled = !e.duplicateTotal && !i, s.setAttribute("aria-pressed", String(i)), s.innerHTML = `<span class="badge">${u("copy")}</span><span class="label">DUPLICATE IMAGES</span><strong>${e.duplicateTotal.toLocaleString()}</strong><span class="detail">${e.duplicateTotal ? `${e.duplicateGroupTotal.toLocaleString()} ${e.duplicateGroupTotal === 1 ? "picture" : "pictures"} · ${R(e.duplicateSurplusBytes)} extra` : "No identical images found"}</span>`, s.onclick = a, o.insertBefore(s, o.lastElementChild);
}, Re = (t) => {
  if (t.querySelector("#inventory-additions")) return;
  const e = document.createElement("style");
  e.id = "inventory-additions", e.textContent = "#media-insights>div:nth-child(2){grid-template-columns:repeat(auto-fit,minmax(205px,1fr))!important}#media-insights>div:nth-child(2)>div:not(:last-child){padding:15px 12px 15px 76px!important}#media-insights>div:nth-child(2)>div:not(:last-child)>strong{font-size:24px!important;white-space:nowrap}#media-insights .duplicate-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;min-height:96px;padding:12px 12px 12px 76px;font-family:inherit;border:1px solid #d9b8ef;border-radius:10px;background:linear-gradient(135deg,#fff,#fdfaff);box-shadow:0 4px 14px rgb(20 55 72 / 6%);text-align:left;white-space:normal}#media-insights .duplicate-card:hover:not(:disabled),#media-insights .duplicate-card[aria-pressed=true]{border-color:#7a3ea8;color:inherit;box-shadow:0 0 0 1px #7a3ea8}#media-insights .duplicate-card:disabled{opacity:1;cursor:default}#media-insights .duplicate-card:focus-visible{outline:3px solid #78b8ff;outline-offset:2px}.duplicate-card .badge{position:absolute;left:16px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#f3e8fb;color:#7a3ea8}.duplicate-card .label{color:#7a3ea8;font-size:11px;font-weight:700;letter-spacing:.06em}.duplicate-card strong{color:#5f2c87;font-size:24px;line-height:1.1}.duplicate-card .detail{color:#6b5a78;font-size:11px;font-weight:400;line-height:1.35}.preview-cell{width:84px;padding-right:4px!important}.preview{display:grid;place-items:center;width:64px;height:64px;overflow:hidden;border:1px solid #dbe7e6;border-radius:8px;background:#f1f7f6;color:#39847b}.preview:hover{border-color:#007c72}.preview .i{width:24px;height:24px}.name a.title{color:#0b63b5;font-weight:700;text-decoration:none}.name a.title:hover{text-decoration:underline}.name a.file{display:block;max-width:300px;margin-top:4px;overflow:hidden;color:#5f7288;font-size:11px;font-weight:400;text-overflow:ellipsis;white-space:nowrap;text-decoration:none}.name a.file:hover{text-decoration:underline}.numeric{color:#60737a;white-space:nowrap;font-variant-numeric:tabular-nums}button.pill.duplicate{min-height:0;margin-left:6px;border:0;background:#f3e8fb;color:#6d3399;font-family:inherit;font-size:11px;font-weight:700}button.pill.duplicate:hover{background:#e8d5f6;color:#5f2c87}.remove-copies{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:0 0 14px;padding:14px 18px;border:1px solid #d9b8ef;border-radius:10px;background:#fdfaff;color:#4d3b5c;font-size:13px}.remove-copies p{margin:0}button.trash-copies{border-color:#b23732;color:#b23732;font-family:inherit}button.trash-copies:hover:not(:disabled){border-color:#8f2622;background:#fff0ef;color:#8f2622}.copies .trash-copies{margin-top:12px}.copies{margin-top:12px;padding-top:12px;border-top:1px solid #edf1f1}.copies h4{margin:0 0 8px;color:#5f2c87;font-size:13px}.copies ul{display:flex;flex-wrap:wrap;gap:12px;margin:0;padding:0;list-style:none}.copies li{display:flex;align-items:center;gap:10px;font-size:12px}.copies li span{display:block;color:#5f7288;font-size:11px}", t.append(e);
}, Ue = (t) => {
  if (t.querySelector("#inventory-modern-theme")) return;
  const e = document.createElement("style");
  e.id = "inventory-modern-theme", e.textContent = ":host{background:#f6f8f9}.inventory{padding:32px 28px 44px!important}.hero{border:0!important;border-radius:18px!important;box-shadow:0 10px 30px rgb(24 67 65 / 9%)!important}.filters,.table-wrap{border:0!important;border-radius:14px!important;box-shadow:0 5px 20px rgb(23 55 63 / 7%)!important}.filters{overflow:hidden}.filters>div:first-child{padding:18px 20px 0!important}.toolbar{padding:16px 20px 20px!important;background:linear-gradient(180deg,#fff,#fbfdfd)}.toolbar label{color:#5c7076!important}.toolbar select,.search input{border-color:#d8e3e5!important;background:#fff!important;box-shadow:0 1px 2px rgb(23 55 63 / 3%)}.toolbar select:hover,.search input:hover{border-color:#90bdb8!important}.status{box-shadow:0 2px 5px rgb(25 108 69 / 7%)}#media-insights>div:first-child{margin-top:26px!important}#media-insights>div:nth-child(2){grid-template-columns:repeat(3,minmax(145px,1fr)) minmax(330px,2fr)!important}#media-insights>div:nth-child(2)>div{box-shadow:0 3px 12px rgb(23 55 63 / 5%)}.content{margin-top:20px!important}.summary{padding-left:2px}.table-wrap table th{background:#f1f6f6!important}.table-wrap table td{padding-top:15px!important;padding-bottom:15px!important}.table-wrap tbody tr:hover{background:#f2faf8!important}.pager{padding:16px 3px!important}.pager button,.pager select{box-shadow:0 1px 2px rgb(23 55 63 / 4%)}@media(max-width:1050px){#media-insights>div:nth-child(2){grid-template-columns:repeat(3,1fr)!important}#media-insights>div:nth-child(2)>div:last-child{grid-column:1/-1}}@media(max-width:700px){.inventory{padding:18px 14px 32px!important}.hero{padding:20px!important}.hero-icon{width:46px!important;height:46px!important}.intro h2{font-size:24px!important}#media-insights>div:first-child{align-items:flex-start!important;gap:8px;flex-direction:column}#media-insights>div:nth-child(2){grid-template-columns:1fr!important}#media-insights>div:nth-child(2)>div:last-child{grid-column:auto}.filters>div:first-child{padding-left:16px!important}.toolbar{padding:14px 16px 18px!important}.hero-actions{width:100%}.actions button{min-height:42px}}", t.append(e);
}, Oe = (t) => {
  const e = t.querySelector("#status"), i = t.querySelector(".hero .actions");
  !e || !i || (i.append(e), e.style.cssText = "width:100%;justify-content:center;margin:2px 0 0;white-space:nowrap");
}, De = (t) => {
  if (t.querySelector("#inventory-screenshot-theme")) return;
  const e = document.createElement("style");
  e.id = "inventory-screenshot-theme", e.textContent = ":host{background:radial-gradient(circle at 55% 0,#f1fbfb 0,#f7f9fc 36%,#f4f7fb 100%)}.inventory{max-width:1480px!important}.hero{min-height:110px!important;padding:20px 28px!important;background:linear-gradient(105deg,#fff 0%,#fbfefe 65%,#f1fbfa 100%)!important}.hero-icon{border-radius:15px!important}.intro h2{font-size:27px!important}.actions{max-width:405px!important;justify-content:flex-end}.status{font-size:12px!important;background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}.status .i{color:#009b86!important}#media-insights{margin-top:24px!important}#media-insights>div:first-child{margin:0 0 10px!important}#media-insights>div:nth-child(2){display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:16px!important}#media-insights>div:nth-child(2)>div{min-height:93px!important;border-radius:10px!important;box-shadow:0 4px 14px rgb(20 55 72 / 6%)!important}#media-insights>div:nth-child(2)>div:nth-child(1){border-color:#d7e2ec!important}#media-insights>div:nth-child(2)>div:nth-child(2){border-color:#18ab8d!important}#media-insights>div:nth-child(2)>div:nth-child(3){border-color:#f0b644!important}#media-insights>div:nth-child(2)>div:nth-child(4){border-color:#a8c8ff!important}#media-insights>div:nth-child(2)>div:last-child{grid-column:1 / -1!important;min-height:148px!important;margin-top:4px!important;padding:22px 32px!important}.filters{border:1px solid #e2eaf2!important;border-radius:11px!important}.filters>div:first-child{padding-top:16px!important}.filters h3{font-size:21px!important;color:#142b52!important}.filters-head{display:flex;align-items:center;justify-content:space-between;gap:16px}.reset-filters{min-height:auto;padding:5px 0;border:0;background:transparent;color:#008b7c;font-size:12px}.toolbar{gap:16px!important;padding-top:14px!important}.toolbar label{font-size:10px!important;color:#55708e!important}.toolbar select,.search input{height:40px!important;border-color:#cbdbea!important;border-radius:7px!important}.search{min-width:330px!important}.type-summary{border-top:1px solid #edf2f7!important;padding-top:12px!important}.type-summary button{border-radius:99px!important}.table-wrap{border:1px solid #e0eaf3!important;border-radius:10px!important}.table-wrap table th{background:#eef5fb!important;color:#1c365a!important}.table-wrap table td{border-color:#e4edf5!important}.name{color:#19335b!important}.pill{border-radius:99px!important}.url a{font-weight:600!important}.pager{color:#536b85!important}@media(max-width:920px){#media-insights>div:nth-child(2){grid-template-columns:repeat(2,minmax(0,1fr))!important}.search{min-width:260px!important}}@media(max-width:620px){#media-insights>div:nth-child(2){grid-template-columns:1fr!important}.hero{padding:18px!important}.actions{max-width:none!important}.search{min-width:100%!important}}", t.append(e);
}, Ne = (t) => {
  const i = t.querySelector("#media-insights>div:nth-child(2)")?.lastElementChild;
  i && (i.style.gridColumn = "1 / -1");
}, He = (t) => {
  const e = t.querySelector("#sort");
  !e || e.querySelector("option[value='createdDate:desc']") || e.insertAdjacentHTML("beforeend", '<option value="duplicates:desc">Duplicate groups</option><option value="createdDate:desc">Newest uploads</option><option value="createdDate:asc">Oldest uploads</option>');
};
class X extends ae(HTMLElement) {
  constructor() {
    super(...arguments), this.page = 1, this.size = 50, this.search = "", this.type = "", this.refs = "true", this.duplicates = !1, this.sort = "name", this.direction = "asc", this.items = [];
  }
  connectedCallback() {
    super.connectedCallback(), this.innerHTML = `<style>${this.css()}</style><section class="inventory" aria-busy="true"><header class="hero"><div class="hero-icon">${u("media")}</div><div class="intro"><small>MEDIA MANAGEMENT</small><h2>Media inventory</h2><p>Explore your library, see where files are used and keep things tidy.</p></div><div class="actions"><button id="export" class="quiet">${u("download")} Export CSV</button><button id="refresh" class="primary">${u("refresh")} Refresh inventory</button></div></header><div id="status" class="status" role="status">${u("refresh")} Loading media inventory…</div><div class="filters"><div><h3>Find media</h3><span>Filter the inventory</span></div><div class="toolbar"><label class="search">${u("search")}<input id="search" type="search" placeholder="Search by name or ID" aria-label="Search by name or ID"></label><label>Media type<select id="type"><option value="">All media types</option><option>Image</option><option>File</option><option>Folder</option><option>Video</option><option>Audio</option></select></label><label>References<select id="refs"><option value="">All items</option><option value="true">In use</option><option value="false">Not in use</option></select></label><label>Duplicates<select id="duplicates"><option value="">All items</option><option value="true">Duplicate images only</option></select></label><label>Sort by<select id="sort"><option value="name:asc">Name, A–Z</option><option value="name:desc">Name, Z–A</option><option value="type:asc">Type</option><option value="references:desc">Most references</option><option value="references:asc">Fewest references</option></select></label></div><div id="type-summary" class="type-summary" aria-live="polite"></div></div><main id="content" class="content"><p class="loading">${u("refresh")} Loading inventory…</p></main><footer class="package-footer">Umbraco Media Inventory Report <span aria-hidden="true">·</span> <a id="repository" href="https://github.com/Alaeddinalhamoud/Umbraco.MediaInventory.Report" target="_blank" rel="noopener noreferrer">GitHub repository</a> <span aria-hidden="true">·</span> <span id="package-version"></span></footer></section>`, this.bind(), this.load();
  }
  css() {
    return ":host{display:block;color:#263a42;font-family:var(--uui-font-family,inherit)}*{box-sizing:border-box}.inventory{max-width:1520px;margin:auto;padding:24px}.hero{display:flex;align-items:center;gap:18px;padding:26px 30px;border:1px solid #d7ebe7;border-radius:16px;background:linear-gradient(120deg,#fff,#edf9f7);box-shadow:0 5px 18px #17434212}.hero-icon{display:grid;place-items:center;width:54px;height:54px;border-radius:14px;background:#007c72;color:white;box-shadow:0 5px 12px #007c723d}.hero-icon .i{width:29px;height:29px}.intro small{color:#007c72;font-size:11px;font-weight:800;letter-spacing:.1em}.intro h2{margin:3px 0 0;font-size:28px;letter-spacing:-.035em}.intro p{margin:6px 0 0;color:#5d6d74;font-size:14px}.actions{display:flex;gap:9px;margin-left:auto;flex-wrap:wrap}button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:0 13px;border:1px solid #bdcccf;border-radius:7px;background:#fff;color:#30434a;font:600 13px inherit;cursor:pointer;transition:.16s}.primary{background:#007c72;border-color:#007c72;color:#fff}.primary:hover{background:#006b63}.quiet:hover,button:not(:disabled):hover{border-color:#007c72;color:#007c72}.primary:hover{color:#fff}button:disabled{opacity:.45;cursor:not-allowed}.i{width:17px;height:17px;flex:none}.status{display:inline-flex;align-items:center;gap:7px;margin:17px 0;padding:8px 12px;border:1px solid #c5e6d5;border-radius:999px;background:#effaf4;color:#196c45;font-size:12px;font-weight:600}.filters,.table-wrap{border:1px solid #e0e8ea;border-radius:12px;background:#fff;box-shadow:0 3px 12px #17373f0c}.filters>div:first-child{display:flex;align-items:baseline;gap:9px;padding:15px 18px 0}.filters h3{margin:0;font-size:15px}.filters span{color:#74848a;font-size:12px}.toolbar{display:flex;align-items:end;gap:12px;flex-wrap:wrap;padding:14px 18px 18px}.toolbar label{display:grid;gap:5px;color:#53656d;font-size:11px;font-weight:700;letter-spacing:.025em;text-transform:uppercase}.toolbar select,.search input{height:38px;border:1px solid #cbd8db;border-radius:7px;background:#fff;color:#24373e;font:400 13px inherit}.toolbar select{min-width:142px;padding:0 10px}.search{position:relative;min-width:280px}.search .i{position:absolute;top:29px;left:11px;color:#6c7d82}.search input{width:100%;padding:0 10px 0 34px}.content{margin-top:16px}.summary{margin:0 0 9px;color:#64757c;font-size:13px}.summary strong{color:#273c44}.table-wrap{overflow:auto}table{width:100%;min-width:770px;border-collapse:collapse}th{padding:12px 14px;background:#f5f8f8;color:#66787e;font-size:10px;font-weight:800;letter-spacing:.085em;text-align:left;text-transform:uppercase}td{padding:13px 14px;border-top:1px solid #edf1f2;font-size:13px;vertical-align:middle}tbody tr:hover{background:#f6fbfa}.expand,.icon-button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:#547077;cursor:pointer}.expand:hover,.icon-button:hover{background:#e7f4f2;color:#007c72}.expand.open .i{transform:rotate(90deg)}.name{font-weight:700}.pill{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;background:#eef3f4;color:#536c73;font-size:11px;font-weight:700;white-space:nowrap}.pill.use{background:#edf8f2;color:#237147}.pill.unused{background:#f4f5f5;color:#78868a}.pill .i{width:13px;height:13px}.url{max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.url a,.reference-list a,.package-footer a{color:#007c72;text-decoration:none}.url a:hover,.reference-list a:hover,.package-footer a:hover{text-decoration:underline}.actions-cell{width:58px;text-align:center}.danger:hover{background:#fff0ef;color:#b23732}.refs{padding:0 18px 16px 54px!important;background:#f6fbfa}.reference-list{padding:13px 15px;border-left:3px solid #74c8be;background:#fff;border-radius:0 8px 8px 0;color:#52656d}.reference-list p{margin:0;padding:7px 0;border-bottom:1px solid #edf1f1;font-size:12px}.reference-list p:last-child{border:0}.pager{display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:13px 2px;color:#61737a;font-size:12px}.pager select,.pager button{height:33px;padding:0 10px;border:1px solid #cbd8db;border-radius:6px;background:#fff;color:#30434a;font:600 12px inherit}.package-footer{display:flex;justify-content:center;gap:8px;margin-top:24px;padding:16px 0 0;border-top:1px solid #dfe8e8;color:#718188;font-size:12px}.empty,.loading,.error{display:flex;align-items:center;gap:9px;margin:0;padding:28px;border:1px dashed #ccd9dc;border-radius:12px;background:#fff;color:#62767c}.error{border-style:solid;border-color:#f0c4c0;background:#fff6f5;color:#a33a32}@media(max-width:720px){.inventory{padding:16px}.hero{align-items:flex-start;flex-wrap:wrap;padding:20px}.actions{width:100%;margin:0}.actions button{flex:1}.toolbar label,.search{width:100%}.search input,.toolbar select{width:100%}.pager{justify-content:center;flex-wrap:wrap}.package-footer{align-items:center;flex-wrap:wrap}.refs{padding-left:18px!important}}";
  }
  q(e) {
    return this.querySelector(e);
  }
  bind() {
    Ue(this), De(this), Oe(this), Ee(this), He(this), Re(this);
    const e = this.q("#package-version");
    fetch("/umbraco/umbracomediainventoryreport/api/v1/package/version").then((o) => o.ok ? o.json() : Promise.reject()).then((o) => {
      e.textContent = `v${o}`;
    }).catch(() => {
    });
    const i = this.q("#search"), a = () => {
      this.search = i.value.trim(), this.page = 1, this.load();
    };
    i.oninput = a, i.addEventListener("search", a), this.q("#type").onchange = (o) => {
      this.type = o.target.value, this.page = 1, this.load();
    }, this.q("#refs").value = this.refs, this.q("#duplicates").value = this.duplicates ? "true" : "", this.q("#duplicates").onchange = (o) => this.showDuplicates(o.target.value === "true"), this.q("#sort").value = `${this.sort}:${this.direction}`, this.q("#refs").onchange = (o) => {
      this.refs = o.target.value, this.page = 1, this.load();
    }, this.q("#sort").onchange = (o) => {
      [this.sort, this.direction] = o.target.value.split(":"), this.page = 1, this.load();
    }, this.q("#refresh").onclick = () => {
      this.refresh();
    }, this.q("#export").onclick = () => {
      this.export();
    };
  }
  // Copies can be in use or not, so showing duplicates also clears the reference filter and puts each set of copies together.
  showDuplicates(e) {
    this.duplicates = e, this.refs = e ? "" : "true", this.sort = e ? "duplicates" : "name", this.direction = e ? "desc" : "asc", this.page = 1, this.expanded = void 0, this.q("#duplicates").value = e ? "true" : "", this.q("#refs").value = this.refs, this.q("#sort").value = `${this.sort}:${this.direction}`, this.load();
  }
  async load() {
    const e = new URLSearchParams({ page: String(this.page), pageSize: String(this.size), sortBy: this.sort, sortDirection: this.direction });
    this.search && e.set("search", this.search), this.type && e.set("mediaType", this.type), this.refs && e.set("hasReferences", this.refs), this.duplicates && e.set("duplicatesOnly", "true"), this.q("section").setAttribute("aria-busy", "true");
    try {
      const i = await S.get({ url: `${z}?${e}`, security: [{ scheme: "bearer", type: "http" }] });
      if (!i.response?.ok || !i.data) throw Error();
      const a = i.data;
      if (this.items = a.items, !a.items.length && a.total && this.page > 1)
        return this.page = 1, await this.load();
      Me(this, a), Ie(this), Le(this, a), Ne(this), je(this), Ae(this, a, this.duplicates, () => this.showDuplicates(!this.duplicates)), this.show(a), this.renderTypeSummary(a), a.cache.status === "refreshing" && !this.refreshTimer && this.pollRefreshStatus();
    } catch {
      this.q("#content").innerHTML = `<p class="error">${u("warning")} Unable to load the media inventory.</p>`;
    } finally {
      this.q("section").setAttribute("aria-busy", "false");
    }
  }
  show(e) {
    const i = e.total ? (e.page - 1) * e.pageSize + 1 : 0, a = Math.min(e.page * e.pageSize, e.total), o = e.cache.status === "valid";
    this.q("#status").innerHTML = `${u(o ? "check" : "warning")} ${o ? "Up to date" : "Refresh required"} · Last generated ${new Date(e.cache.generatedAt).toLocaleString()}`, this.q("#content").innerHTML = (this.duplicates && e.duplicateTotal ? `<div class="remove-copies"><p>${e.duplicateRemovableTotal ? `<strong>${e.duplicateRemovableTotal.toLocaleString()} unused ${e.duplicateRemovableTotal === 1 ? "copy" : "copies"}</strong> in the library can be removed. One of each picture is always kept, and images in use are never touched.` : "Every remaining copy is in use, so there is nothing to remove."}</p>${e.duplicateRemovableTotal ? `<button type="button" class="trash-copies" data-trash-copies="">${u("trash")} Move unused copies to recycle bin</button>` : ""}</div>` : "") + (e.items.length ? `<p class="summary">Showing <strong>${i.toLocaleString()}–${a.toLocaleString()}</strong> of <strong>${e.total.toLocaleString()}</strong> media items</p><div class="table-wrap"><table><thead><tr><th></th><th>Preview</th><th>Name</th><th>Type</th><th>File size</th><th>Uploaded</th><th>References</th><th>Actions</th></tr></thead><tbody>${e.items.map((r) => `<tr><td><button class="expand ${this.expanded === r.id ? "open" : ""}" data-expand="${r.id}" aria-label="Show references for ${x(r.name)}">${u("chevron")}</button></td><td class="preview-cell">${F(r)}</td><td class="name"><a class="title" href="${x(A(r))}">${x(r.name)}</a>${r.url ? `<a class="file" href="${x(r.url)}" target="_blank" rel="noopener" title="Open the file in a new tab">${x(r.url)}</a>` : ""}</td><td><span class="pill">${x(r.type)}</span></td><td class="numeric">${r.type === "Folder" ? "—" : R(r.fileSizeBytes)}</td><td class="numeric">${V(r.createdDate)}</td><td><span class="pill ${r.hasReferences ? "use" : "unused"}">${u(r.hasReferences ? "link" : "media")}${r.hasReferences ? "In use" : "Not in use"}</span>${r.duplicateCount > 1 ? `<button class="pill duplicate" data-expand="${r.id}" title="Show the identical images">${u("copy")}${r.duplicateCount} identical</button>` : ""}</td><td class="actions-cell">${r.hasReferences ? "" : `<button class="icon-button danger" data-trash="${r.id}" data-name="${x(r.name)}" title="Move to trash" aria-label="Move ${x(r.name)} to trash">${u("trash")}</button>`}</td></tr>${this.expanded === r.id ? `<tr><td colspan="8" class="refs" id="refs-${r.id}"><div class="reference-list">Loading references…</div>${r.duplicateCount > 1 ? `<div class="reference-list copies" id="copies-${r.id}">Loading identical images…</div>` : ""}</td></tr>` : ""}`).join("")}</tbody></table></div><div class="pager"><button id="prev" ${this.page === 1 ? "disabled" : ""}>Previous</button><span>Page ${this.page}</span><button id="next" ${a >= e.total ? "disabled" : ""}>Next</button><label>Rows <select id="size">${[25, 50, 100, 250].map((r) => `<option ${r === this.size ? "selected" : ""}>${r}</option>`).join("")}</select></label></div>` : `<p class="empty">${u("media")} No media items match the selected filters.</p>`), this.querySelectorAll(".remove-copies [data-trash-copies]").forEach((r) => r.onclick = () => {
      this.trashCopies(r, e.duplicateRemovableTotal);
    }), this.querySelectorAll("[data-expand]").forEach((r) => r.onclick = () => {
      this.toggle(Number(r.dataset.expand));
    }), this.querySelectorAll("[data-trash]").forEach((r) => r.onclick = () => {
      this.trash(Number(r.dataset.trash), r.dataset.name || "media item");
    });
    const s = this.querySelector("#prev"), n = this.querySelector("#next"), d = this.querySelector("#size");
    s && (s.onclick = () => {
      --this.page, this.load();
    }), n && (n.onclick = () => {
      ++this.page, this.load();
    }), d && (d.onchange = () => {
      this.size = Number(d.value), this.page = 1, this.load();
    }), this.expanded && (this.references(this.expanded), this.copies(this.expanded));
  }
  async toggle(e) {
    this.expanded = this.expanded === e ? void 0 : e, await this.load();
  }
  async references(e) {
    const i = this.querySelector(`#refs-${e} .reference-list`);
    try {
      const a = await S.get({ url: `${z}/${e}/references`, security: [{ scheme: "bearer", type: "http" }] });
      if (!a.response?.ok) throw Error();
      const o = a.data ?? [];
      i && (i.innerHTML = o.length ? o.map((s) => `<p><strong>${x(s.name)}</strong> · ${x(s.nodeType)} · ${x(s.path)}${s.url ? ` <a href="${x(s.url)}">Open →</a>` : ""}</p>`).join("") : "No references found.");
    } catch {
      i && (i.textContent = "Unable to load references.");
    }
  }
  async copies(e) {
    const i = this.querySelector(`#copies-${e}`);
    if (i)
      try {
        const a = await S.get({ url: `${z}/${e}/duplicates`, security: [{ scheme: "bearer", type: "http" }] });
        if (!a.response?.ok) throw Error();
        const o = a.data ?? [], s = this.items.find((l) => l.id === e), n = s ? [s, ...o] : o, d = n.filter((l) => !l.hasReferences).length, r = Math.min(d, n.length - 1);
        i.innerHTML = `<h4>Identical ${o.length === 1 ? "image" : "images"}</h4><ul>${o.map((l) => `<li>${F(l)}<div><a href="${x(A(l))}">${x(l.name)}</a><span>${l.hasReferences ? "In use" : "Not in use"} · uploaded ${V(l.createdDate)}</span></div></li>`).join("")}</ul>${r > 0 ? `<button type="button" class="trash-copies">${u("trash")} Move ${r} unused ${r === 1 ? "copy" : "copies"} to recycle bin</button>` : ""}`;
        const p = i.querySelector(".trash-copies");
        p && (p.onclick = () => {
          this.trashCopies(p, r, e);
        });
      } catch {
        i.textContent = "Unable to load the identical images.";
      }
  }
  async trashCopies(e, i, a) {
    const o = `${i.toLocaleString()} unused ${i === 1 ? "copy" : "copies"}`;
    try {
      await ne(this, { headline: `Move ${o} to the recycle bin?`, content: `${a === void 0 ? "This covers the whole media library, whatever filters are set. " : ""}One of each picture is kept and images in use are not touched. Umbraco can't see images linked by a typed address, for example in a template. You can restore anything from the Media recycle bin.`, color: "danger", confirmLabel: "Move to recycle bin" });
    } catch {
      return;
    }
    e.disabled = !0;
    const s = (n, d) => {
      this.getContext(se).then((r) => r?.peek(n, { data: { headline: "Duplicate images", message: d } }));
    };
    try {
      const n = await S.post({ url: `${z}/duplicates/trash${a === void 0 ? "" : `?mediaId=${a}`}`, security: [{ scheme: "bearer", type: "http" }] });
      if (!n.response?.ok || !n.data) {
        s("danger", n.response?.status === 409 ? "The inventory is being refreshed. Try again when it has finished." : n.response?.status === 403 ? "You don't have access to all of these images." : "The copies could not be moved to the recycle bin.");
        return;
      }
      const { removed: d, skipped: r } = n.data;
      s(r ? "warning" : "positive", `${d.toLocaleString()} ${d === 1 ? "copy" : "copies"} moved to the Media recycle bin.${r ? ` ${r.toLocaleString()} left alone because something changed since the last refresh. Refresh the inventory to check them again.` : ""}`);
    } catch {
      s("danger", "The copies could not be moved to the recycle bin.");
    } finally {
      e.disabled = !1, this.expanded = void 0, await this.load();
    }
  }
  async refresh() {
    if (!confirm("Refresh Media Inventory in the background?")) return;
    if (!(await S.post({ url: `${z}/refresh`, security: [{ scheme: "bearer", type: "http" }] })).response?.ok) {
      alert("Unable to start the inventory refresh.");
      return;
    }
    this.q("#refresh").disabled = !0, this.pollRefreshStatus();
  }
  async pollRefreshStatus() {
    try {
      const e = await S.get({ url: `${z}/refresh/status`, security: [{ scheme: "bearer", type: "http" }] });
      if (!e.response?.ok || !e.data) throw Error();
      const i = e.data, a = i.total > 0 ? `Refreshing inventory · ${i.percentage}% · ${i.processed.toLocaleString()} / ${i.total.toLocaleString()} items` : i.message;
      if (this.q("#status").innerHTML = `${u(i.isRunning ? "refresh" : i.status === "completed" ? "check" : "warning")} ${i.isRunning ? a : i.message}`, i.isRunning) {
        this.refreshTimer = window.setTimeout(() => {
          this.pollRefreshStatus();
        }, 1e3);
        return;
      }
      this.q("#refresh").disabled = !1, await this.load();
    } catch {
      this.q("#status").innerHTML = `${u("warning")} Unable to retrieve refresh progress.`, this.q("#refresh").disabled = !1;
    }
  }
  async export() {
    const e = await S.post({ url: `${z}/export`, security: [{ scheme: "bearer", type: "http" }], headers: { "Content-Type": "application/json" }, bodySerializer: W.bodySerializer, body: { search: this.search, mediaType: this.type, hasReferences: this.refs === "" ? null : this.refs === "true", duplicatesOnly: this.duplicates, sortBy: this.sort, sortDirection: this.direction }, parseAs: "blob" });
    if (!e.response?.ok || !e.data) {
      alert("Unable to export the inventory.");
      return;
    }
    const i = document.createElement("a");
    i.href = URL.createObjectURL(e.data), i.download = "media-inventory.csv", i.click(), URL.revokeObjectURL(i.href);
  }
  async trash(e, i) {
    if (!confirm(`Move “${i}” to the recycle bin? This may affect references.`)) return;
    (await S.post({ url: `${z}/${e}/trash`, security: [{ scheme: "bearer", type: "http" }] })).response?.ok ? (alert(`“${i}” was moved to the recycle bin.`), this.load()) : alert("Unable to move media to the recycle bin.");
  }
  renderTypeSummary(e) {
    const i = this.q("#type-summary"), a = e.typeCounts?.map((o) => `<button data-summary-type="${x(o.type)}" style="display:inline-flex;align-items:center;gap:7px;padding:7px 10px;border:1px solid ${this.type === o.type ? "#72beb6" : "#dbe8e7"};border-radius:8px;background:${this.type === o.type ? "#e9f7f4" : "#f7fbfa"};color:${this.type === o.type ? "#007c72" : "#466169"};font:600 12px inherit;cursor:pointer"><strong style="display:grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:6px;background:${this.type === o.type ? "#007c72" : "#dff1ed"};color:${this.type === o.type ? "#fff" : "#007c72"};font-size:12px">${o.count}</strong>${x(o.type)}</button>`).join("") ?? "";
    i.innerHTML = a ? `<span style="align-self:center;margin-right:2px;color:#718188;font-size:11px;font-weight:700;letter-spacing:.06em">BY TYPE</span>${a}` : "", i.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;padding:0 18px 18px", this.querySelectorAll("[data-summary-type]").forEach((o) => o.onclick = () => {
      this.type = o.dataset.summaryType || "", this.q("#type").value = this.type, this.page = 1, this.load();
    });
  }
}
customElements.get("media-inventory-report") || customElements.define("media-inventory-report", X);
const Be = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  default: X
}, Symbol.toStringTag, { value: "Module" }));
export {
  Ye as manifests
};
//# sourceMappingURL=umbraco-media-inventory-report.js.map
