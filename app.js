{
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sb = CONFIG.SUPABASE_URL && window.supabase ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY) : null;
const T = Object.assign(Object.create(null), Object.fromEntries(TVURCI.map((t) => [t.id, t])));
const LS = "czr_hlasy";
let stav = {}; // id -> {aura, hlasu, rk, rk0}
let mojeHlasy = 0;
let liga = "vse";

// Barva avataru z id (stabilní), iniciály
const hue = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const init = (jm) => jm.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const av = (t, cls = "av") => `<div class="${cls}" style="background:hsl(${hue(t.id)} 70% 62%)">${esc(init(t.jm))}</div>`;
const titul = (rk) => TITULY[Math.min(Math.max(rk, 1) - 1, TITULY.length - 1)];
const pohyb = (s) => (s.rk0 || s.rk) - s.rk;
const odkaz = (id) => `https://${WEB}/#t/${encodeURIComponent(id)}`;

// Týden = cyklus. Začátek cyklu: pondělí 00:00 místního času.
function zacatekCyklu() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const START = new Date(2026, 11, 21);
const TYDEN = 6048e5;
const cyklus = Math.max(1, Math.round((zacatekCyklu() - START) / TYDEN) + 1);
const denCyklu = ((new Date().getDay() + 6) % 7) + 1;
const denIdx = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);

// Skóre: výhry s priorem (5 výher z 10), aura = skóre * 2000. Stejný vzorec jako SQL view.
function spocti(hlasy, pred) {
  const w = {}, g = {};
  for (const [v, p, t] of hlasy) { if (pred && t >= pred) continue; w[v] = (w[v] || 0) + 1; g[v] = (g[v] || 0) + 1; g[p] = (g[p] || 0) + 1; }
  const s = {};
  for (const id in T) s[id] = { aura: Math.round(((w[id] || 0) + 5) / ((g[id] || 0) + 10) * 2000), hlasu: g[id] || 0 };
  return s;
}
function poradi(s) { return Object.keys(s).sort((a, b) => s[b].aura - s[a].aura || a.localeCompare(b)); }

function lokalniHlasy() { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } }

async function nacti() {
  if (sb) {
    const { data, error } = await sb.from("poradi").select("id,aura,hlasu,rk,rk0");
    if (!error && data) { stav = {}; for (const r of data) if (T[r.id]) stav[r.id] = r; for (const id in T) stav[id] ||= { aura: 1000, hlasu: 0 }; doplnRk(); $("rezim").textContent = ""; return; }
  }
  const h = lokalniHlasy();
  const ted = spocti(h), minule = spocti(h, zacatekCyklu().getTime());
  const r1 = poradi(ted), r0 = poradi(minule);
  stav = {}; r1.forEach((id, i) => (stav[id] = { ...ted[id], rk: i + 1, rk0: r0.indexOf(id) + 1 }));
  $("rezim").textContent = "Demo režim: hlasy se zatím počítají jen v tomto prohlížeči.";
}
// Pořadí přepočítáme vždy na klientu (view nezná tvůrce bez hlasů), rk0 z view necháme.
function doplnRk() { const r = poradi(stav); r.forEach((id, i) => { stav[id].rk = i + 1; stav[id].rk0 ||= stav[id].rk; }); }

function kresliZebricek() {
  const r = Object.keys(stav).sort((a, b) => stav[a].rk - stav[b].rk);
  $("cyklus").textContent = `Cyklus ${cyklus} · ověřeno asociací`;
  const pod = [r[1], r[0], r[2]].filter(Boolean);
  $("podium").innerHTML = pod.map((id) => { const t = T[id], k = stav[id].rk; return `<a class="pod p${k}" href="#t/${esc(id)}"><div class="n">${k}</div>${av(t)}<b>${esc(t.jm)}</b><div class="elo">${stav[id].aura} aury</div></a>`; }).join("");
  $("ligy").innerHTML = LIGY.filter(([k]) => k === "vse" || TVURCI.some((t) => t.k === k)).map(([k, n]) => `<button class="liga${k === liga ? " on" : ""}" data-k="${k}">${esc(n)}</button>`).join("");
  $("list").innerHTML = r.filter((id) => liga === "vse" || T[id].k === liga).map((id) => {
    const t = T[id], s = stav[id], d = pohyb(s);
    const mv = d > 0 ? `<span class="mv u">▲ ${d}</span>` : d < 0 ? `<span class="mv d">▼ ${-d}</span>` : `<span class="mv elo">=</span>`;
    return `<div class="row"><div class="rk">${s.rk}</div>${av(t)}<a class="nm" href="#t/${esc(id)}"><b>${esc(t.jm)}</b><small>${esc(titul(s.rk))} · ${s.aura} aury · bitev: ${s.hlasu}</small></a><div class="rr">${mv}<button class="cert" data-cert="${esc(id)}" aria-label="Certifikát aury: ${esc(t.jm)}">Certifikát</button></div></div>`;
  }).join("");
  kresliNews(r);
  kresliHook(r);
  if (location.hash.startsWith("#t/")) kresliTvurce();
}

function kresliNews(r) {
  const pick = (a, i) => a[i % a.length];
  const tah = r.map((id) => ({ id, d: pohyb(stav[id]) })).sort((a, b) => b.d - a.d);
  const z = [];
  const lidr = T[r[0]];
  z.push(["Breaking", pick(NEWS_SABLONY.lidr, cyklus).replace("{jm}", lidr.jm).replace("{c}", cyklus)]);
  if (tah[0]?.d > 0) z.push(["Raketa cyklu", pick(NEWS_SABLONY.skok, cyklus).replace("{jm}", T[tah[0].id].jm).replace("{d}", tah[0].d)]);
  const dno = tah[tah.length - 1];
  if (dno?.d < 0) z.push(["Propad cyklu", pick(NEWS_SABLONY.pad, cyklus).replace("{jm}", T[dno.id].jm).replace("{d}", -dno.d)]);
  const celkem = Object.values(stav).reduce((a, s) => a + s.hlasu, 0) / 2;
  NEWS_SABLONY.asociace.forEach((x) => { if (!x.includes("{v}") || celkem >= 10) z.push(["Bulletin asociace", x.replace("{v}", Math.round(celkem))]); });
  $("clanky").innerHTML = z.map(([k, t]) => { const [h, ...p] = t.split(/(?<=\.)\s/); return `<article class="art"><small>${esc(k)}</small><h2>${esc(h)}</h2><p>${esc(p.join(" "))}</p></article>`; }).join("");
  $("tick").textContent = (z.map((x) => x[1]).join("   ·   ") + "   ·   ").repeat(2);
}

// Denní hook: lídr, největší skok, největší pád. Šablona se mění každý den.
function vyplnHook(sablona, id, d) {
  return sablona.split("{jm}").map((cast) => esc(cast).replace("{d}", d).replace("{den}", denCyklu)).join(`<a href="#t/${esc(id)}">${esc(T[id].jm)}</a>`);
}
function kresliHook(r) {
  if (!r.length) return;
  const pick = (a, k) => a[(denIdx + k) % a.length];
  const tah = r.map((id) => ({ id, d: pohyb(stav[id]) })).sort((a, b) => b.d - a.d);
  const casti = [vyplnHook(pick(HOOK_SABLONY.lidr, 0), r[0], 0)];
  const top = tah[0], dno = tah[tah.length - 1];
  if (top.d > 0) casti.push(vyplnHook(pick(HOOK_SABLONY.skok, 1), top.id, top.d));
  if (dno.d < 0) casti.push(vyplnHook(pick(HOOK_SABLONY.pad, 2), dno.id, -dno.d));
  if (casti.length === 1) casti.push(esc(pick(HOOK_SABLONY.klid, 3)));
  const dnes = new Date().toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric" });
  $("hook").innerHTML = `<b class="anton">Dnes nahoře · ${esc(dnes)}</b><span>${casti.join(" <i>·</i> ")}</span><a class="hookgo" href="#bitva">Hlasuj</a>`;
}

// Karta tvůrce (#t/<id>): smysl musí dávat i člověku, který přišel z cizího odkazu.
function historie(id) {
  const s = stav[id], out = [];
  if (!sb) {
    const h = lokalniHlasy();
    for (let k = 1; k < cyklus; k++) {
      const p = poradi(spocti(h, START.getTime() + k * TYDEN));
      out.push([`Cyklus ${k}`, p.indexOf(id) + 1]);
    }
  } else if (cyklus > 1) out.push([`Cyklus ${cyklus - 1}`, s.rk0 || s.rk]);
  out.push([`Cyklus ${cyklus} (teď)`, s.rk]);
  return out.reverse();
}
function kresliTvurce() {
  let id = ""; try { id = decodeURIComponent(location.hash.slice(3)); } catch {}
  const t = T[id], s = t && Object.hasOwn(stav, id) ? stav[id] : null;
  if (!t || !s) {
    $("tvurce").innerHTML = `<span class="stamp">Spis asociace</span><h1 class="h1s">Spis nenalezen</h1><p class="note">Tenhle tvůrce v žebříčku není, nebo požádal o vyřazení. Asociace respektuje.</p><p><a class="go btnl" href="#zebricek">Celý žebříček</a></p>`;
    return;
  }
  const d = pohyb(s), dTxt = d > 0 ? `▲ ${d}` : d < 0 ? `▼ ${-d}` : "=";
  const n = Object.keys(T).length;
  $("tvurce").innerHTML = `
  <span class="stamp">Úřední spis tvůrce · cyklus ${cyklus}</span>
  <p class="intro">Oficiální žebříček aury CZ TikToku. Pořadí určuje lid v bitvách 1v1, asociace jen razítkuje. Tohle je úřední karta tvůrce.</p>
  <div class="spis">
   <div class="spis-l">${av(t, "av big")}<div class="rkbig anton">#${s.rk}</div><div class="elo">z ${n} tvůrců</div></div>
   <div class="spis-r">
    <h1 class="h1s">${esc(t.jm)}</h1>
    <div class="elo">${esc(t.h)}</div>
    <div class="tit">${esc(titul(s.rk))}</div>
    <div class="stats"><div><small>Aura</small><b class="anton">${s.aura}</b></div><div><small>Za týden</small><b class="anton ${d > 0 ? "u" : d < 0 ? "d" : ""}">${esc(dTxt)}</b></div><div><small>Bitev</small><b class="anton">${s.hlasu}</b></div></div>
    <div class="akce">
     <button class="go" data-fan="${esc(id)}">Bojuj za ${esc(t.jm)}</button>
     <button class="skip" data-cert="${esc(id)}">Certifikát aury</button>
     <button class="skip" data-odkaz="${esc(id)}">Sdílet odkaz</button>
    </div>
    <p class="ok" id="odkaz_ok" hidden>Odkaz zkopírován.</p>
   </div>
  </div>
  <h2 class="h2s">Historie v žebříčku</h2>
  <ol class="hist">${historie(id).map(([k, r]) => `<li><span>${esc(k)}</span><b>#${r}</b></li>`).join("")}</ol>
  <p class="note"><a href="#zebricek">Celý žebříček</a> · Parodie. Hodnotí se aura a vibe, ne člověk. Kdo chce ze žebříčku pryč, napíše a hned zmizí.</p>`;
}

// Bitva: dvojice, častěji blízko sebe v žebříčku (napínavější). Fan mód: jeden tvůrce je v každé bitvě.
let par = [];
let fan = null;
function novaDvojice() {
  const ids = Object.keys(T); if (ids.length < 2) return;
  const a = fan && T[fan] ? fan : ids[Math.floor(Math.random() * ids.length)];
  const blizko = ids.filter((x) => x !== a && Math.abs((stav[x]?.rk || 0) - (stav[a]?.rk || 0)) <= 3);
  let z = Math.random() < 0.7 && blizko.length ? blizko : ids.filter((x) => x !== a);
  const nove = z.filter((x) => !par.includes(x));
  if (nove.length) z = nove;
  const b = z[Math.floor(Math.random() * z.length)];
  par = Math.random() < 0.5 ? [a, b] : [b, a];
  $("arena").innerHTML = `${bojovnik(par[0])}<div class="vs">VS</div>${bojovnik(par[1])}`;
  $("fanbar").hidden = !fan;
  if (fan) $("fanbar").innerHTML = `Bojuješ za <b>${esc(T[fan].jm)}</b>. Každá bitva je teď o téhle auře. <button class="skip" id="fan_x">Zrušit</button>`;
}
function bojovnik(id) { const t = T[id]; return `<button class="fighter" data-id="${esc(id)}">${av(t)}<h2>${esc(t.jm)}</h2><div class="t">${esc(t.h)}</div><div class="elo">#${stav[id]?.rk ?? "-"} · ${stav[id]?.aura ?? 1000} aury</div></button>`; }

let zamceno = false;
let posledni = null; // {v, p, dv, dp}
async function hlasuj(v) {
  if (zamceno) return; zamceno = true;
  const p = par.find((x) => x !== v);
  const a0 = { v: stav[v]?.aura ?? 1000, p: stav[p]?.aura ?? 1000 };
  document.querySelectorAll(".fighter").forEach((b) => b.classList.add(b.dataset.id === v ? "win" : "lose"));
  try {
    let ok = true;
    if (sb) { const { error } = await sb.rpc("hlasuj", { v, p }); if (error) ok = false; }
    else { const h = lokalniHlasy(); h.push([v, p, Date.now()]); try { localStorage.setItem(LS, JSON.stringify(h.slice(-5000))); } catch {} }
    if (!ok) { $("pocet").textContent = "Asociace tě zpomaluje: moc hlasů naráz. Chvíli počkej."; return; }
    mojeHlasy++; $("pocet").textContent = `Tvoje hlasy: ${mojeHlasy}`;
    try { localStorage.setItem("czr_moje", mojeHlasy); } catch {}
    await nacti(); kresliZebricek();
    posledni = { v, p, dv: (stav[v]?.aura ?? a0.v) - a0.v, dp: (stav[p]?.aura ?? a0.p) - a0.p };
    kresliPosledni();
  } catch (e) { console.error(e); }
  finally { setTimeout(() => { zamceno = false; novaDvojice(); }, 550); }
}
function kresliPosledni() {
  if (!posledni) return;
  const { v, p, dv } = posledni;
  $("posledni").hidden = false;
  $("posledni").innerHTML = `<span>Poslední bitva: <b>${esc(T[v].jm)}</b> vs ${esc(T[p].jm)}${dv > 0 ? `, vítěz bere +${dv} aury` : ""}.</span><span class="pb"><button class="go sm" data-bitvakarta="1">Karta bitvy</button><button class="skip sm" data-cert="${esc(v)}">Certifikát vítěze</button></span>`;
}

// ---------- Sdílené karty (canvas 1080×1920, TikTok 9:16) ----------
const W = 1080, H = 1920;
const BARVY = { bg: "#0b0b0c", panel: "#151517", line: "#2a2a2e", ink: "#f3f0e8", mut: "#9a968c", gold: "#e9c46a", red: "#ff3b3b", up: "#3ddc84" };
const F = (s, w = "") => `${w ? w + " " : ""}${s}px ${w ? "Inter" : "Anton"}, ${w ? "system-ui, sans-serif" : "Impact, sans-serif"}`;
const ZNAKY = "AÁBCČDĎEÉĚFGHIÍJKLMNŇOÓPQRŘSŠTŤUÚŮVWXYÝZŽaábcčdďeéěfghiíjklmnňoópqrřsštťuúůvwxyýzž0123456789#+-.·:@";
let fontyHotove = null;
function fonty() {
  fontyHotove ||= Promise.all([F(100), F(40, "800"), F(40, "600"), F(40, "400")].map((f) => document.fonts.load(f, ZNAKY))).catch(() => {});
  return fontyHotove;
}
function hash(s) { return [...s].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381); }

// Rozdělí text na řádky, které se vejdou do šířky; zmenšuje písmo až na min.
function radky(c, text, font, max, min, sirka, maxRadku) {
  const slova = String(text).split(/\s+/).filter(Boolean);
  for (let s = max; s >= min; s -= 2) {
    c.font = font(s);
    const out = []; let r = "";
    for (const w of slova) { const z = r ? r + " " + w : w; if (c.measureText(z).width <= sirka || !r) r = z; else { out.push(r); r = w; } }
    if (r) out.push(r);
    if (out.length <= maxRadku && out.every((x) => c.measureText(x).width <= sirka)) return { s, out };
  }
  c.font = font(min);
  // Nevejde se ani na min: poslední řádek nese zbytek, fillText s maxWidth ho stlačí.
  const out = []; let r = "";
  for (const w of slova) { const z = r ? r + " " + w : w; if (c.measureText(z).width <= sirka || !r) r = z; else { out.push(r); r = w; } }
  if (r) out.push(r);
  return { s: min, out: [...out.slice(0, maxRadku - 1), out.slice(maxRadku - 1).join(" ")] };
}
function text(c, t, x, y, font, barva, sirka = W - 160, zarovnani = "center") {
  c.font = font; c.fillStyle = barva; c.textAlign = zarovnani; c.fillText(t, x, y, sirka);
}
function pozadi(c) {
  c.fillStyle = BARVY.bg; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, 640, 40, W / 2, 640, 900);
  g.addColorStop(0, "rgba(233,196,106,.16)"); g.addColorStop(1, "rgba(233,196,106,0)");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = BARVY.gold; c.lineWidth = 4; c.strokeRect(36, 36, W - 72, H - 72);
  c.lineWidth = 1.5; c.strokeRect(54, 54, W - 108, H - 108);
  for (const [x, y] of [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]]) { c.fillStyle = BARVY.gold; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
}
function pecet(c, x, y, r) {
  c.strokeStyle = BARVY.gold; c.lineWidth = r * 0.08; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
  c.fillStyle = BARVY.gold; c.beginPath(); c.arc(x, y, r * 0.72, 0, 7); c.fill();
  c.textBaseline = "middle"; text(c, "CZ", x, y + r * 0.04, F(Math.round(r * 0.72)), "#111"); c.textBaseline = "alphabetic";
}
function hlavicka(c, nadpis) {
  pecet(c, W / 2, 160, 58);
  if ("letterSpacing" in c) c.letterSpacing = "6px";
  text(c, "OFICIÁLNÍ ASOCIACE CZ TIKTOKU", W / 2, 262, F(34, "800"), BARVY.gold);
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  text(c, nadpis, W / 2, 400, F(112), BARVY.ink);
  const dnes = new Date().toLocaleDateString("cs-CZ");
  text(c, `Cyklus ${cyklus} · vydáno ${dnes}`, W / 2, 448, F(30, "400"), BARVY.mut);
}
function pruh(c, y, t) {
  c.fillStyle = BARVY.red; c.fillRect(54, y, W - 108, 72);
  if ("letterSpacing" in c) c.letterSpacing = "4px";
  text(c, t, W / 2, y + 49, F(32, "800"), "#fff");
  if ("letterSpacing" in c) c.letterSpacing = "0px";
}
function avatar(c, t, x, y, r, tlumeny) {
  c.save();
  if (tlumeny) c.globalAlpha = 0.45;
  c.fillStyle = `hsl(${hue(t.id)},70%,62%)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.strokeStyle = tlumeny ? BARVY.line : BARVY.gold; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r + r * 0.1, 0, 7); c.stroke();
  c.textBaseline = "middle"; text(c, init(t.jm), x, y + r * 0.05, F(Math.round(r * 0.85)), "#111", r * 1.6); c.textBaseline = "alphabetic";
  c.restore();
}
function razitko(c, x, y, r, uhel, nahore, stred) {
  c.save(); c.translate(x, y); c.rotate(uhel); c.globalAlpha = 0.88;
  c.strokeStyle = BARVY.red; c.fillStyle = BARVY.red;
  c.lineWidth = 7; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 16, 0, 7); c.stroke();
  c.font = F(Math.round(r * 0.2), "800"); c.textAlign = "center"; c.textBaseline = "middle";
  const znaky = [...nahore], krok = (Math.PI * 1.25) / Math.max(znaky.length - 1, 1);
  znaky.forEach((z, i) => { c.save(); c.rotate(-Math.PI * 0.625 + i * krok); c.fillText(z, 0, -(r - 36)); c.restore(); });
  c.font = F(Math.round(r * 0.27)); c.fillText(stred, 0, r * 0.08, r * 1.1);
  c.font = F(Math.round(r * 0.14), "800"); c.fillText("• PLATNÉ •", 0, r * 0.48);
  c.restore();
}
function paticka(c, vyzva) {
  text(c, vyzva, W / 2, 1758, F(32, "600"), BARVY.ink);
  const u = radky(c, WEB, (s) => F(s, "800"), 46, 26, W - 160, 1);
  text(c, u.out[0], W / 2, 1818, F(u.s, "800"), BARVY.gold);
  text(c, "Parodie. Hodnotí se aura a vibe, ne člověk.", W / 2, 1858, F(22, "400"), BARVY.mut);
}
// Jméno na 1 řádek do max, na 2 řádky do max2. Vrací baseline posledního řádku.
function jmeno(c, jm, y, max, max2, min, barva) {
  let j = radky(c, jm.toUpperCase(), (s) => F(s), max, min, W - 180, 1);
  if (j.out.length > 1 || j.s < max2) j = radky(c, jm.toUpperCase(), (s) => F(s), max2, min, W - 180, 2);
  const lh = j.s * 1.3;
  j.out.forEach((r, i) => text(c, r, W / 2, y + i * lh, F(j.s), barva, W - 180));
  return y + (j.out.length - 1) * lh;
}

function kreslitCertifikat(c, t, s) {
  pozadi(c);
  hlavicka(c, "CERTIFIKÁT AURY");
  pruh(c, 488, "ÚŘEDNĚ OVĚŘENÉ POŘADÍ");
  text(c, "MÍSTO V ŽEBŘÍČKU", W / 2, 626, F(28, "600"), BARVY.mut);
  const rk = `#${s.rk}`;
  text(c, rk, W / 2, 880, F(rk.length > 3 ? 240 : 280), BARVY.gold, 700);
  avatar(c, t, W / 2, 1020, 100);
  let y = jmeno(c, t.jm, 1250, 110, 80, 52, BARVY.ink);
  text(c, t.h, W / 2, y + 58, F(34, "600"), BARVY.mut);
  const tt = radky(c, titul(s.rk).toUpperCase(), (z) => F(z), 64, 36, W - 180, 1);
  text(c, tt.out[0], W / 2, y + 140, F(tt.s), BARVY.gold, W - 180);
  const vz = VYZNAMENANI[hash(t.id + ":" + cyklus) % VYZNAMENANI.length];
  text(c, "Vyznamenání: " + vz, W / 2, y + 192, F(30, "400"), BARVY.ink, W - 180);
  // Statistiky
  const d = pohyb(s);
  const box = [["AURA", String(s.aura), BARVY.ink], ["POHYB ZA TÝDEN", d > 0 ? `+${d}` : d < 0 ? `-${-d}` : "0", d > 0 ? BARVY.up : d < 0 ? BARVY.red : BARVY.mut], ["BITEV", String(s.hlasu), BARVY.ink]];
  const by = Math.min(y + 222, 1556), bw = 292, gap = 22, bx = (W - 3 * bw - 2 * gap) / 2;
  box.forEach(([l, v, b], i) => {
    const x = bx + i * (bw + gap);
    c.fillStyle = BARVY.panel; c.strokeStyle = BARVY.line; c.lineWidth = 2;
    c.beginPath(); c.roundRect ? c.roundRect(x, by, bw, 140, 18) : c.rect(x, by, bw, 140); c.fill(); c.stroke();
    text(c, l, x + bw / 2, by + 44, F(24, "600"), BARVY.mut, bw - 20);
    text(c, v, x + bw / 2, by + 116, F(66), b, bw - 30);
  });
  razitko(c, 856, 740, 124, -0.26, "OVĚŘENO ASOCIACÍ", `CYKLUS ${cyklus}`);
  paticka(c, "Nesouhlasíš? Rozhodni v bitvě:");
}

function kreslitBitvu(c, b) {
  const { v, p, sv, sp } = b;
  pozadi(c);
  hlavicka(c, "VÝSLEDEK BITVY");
  pruh(c, 488, "BITVA O AURU · ROZHODL LID");
  avatar(c, v, W / 2, 790, 100);
  // koruna
  c.fillStyle = BARVY.gold; c.beginPath();
  c.moveTo(460, 672); c.lineTo(476, 604); c.lineTo(508, 640); c.lineTo(540, 590); c.lineTo(572, 640); c.lineTo(604, 604); c.lineTo(620, 672); c.closePath(); c.fill();
  let y = jmeno(c, v.jm, 1040, 100, 80, 50, BARVY.ink);
  text(c, b.dv > 0 ? `+${b.dv} AURY` : "AURA PŘIPSÁNA", W / 2, y + 96, F(78), BARVY.up);
  text(c, `#${sv.rk} · ${titul(sv.rk)}`, W / 2, y + 150, F(32, "600"), BARVY.gold, W - 180);
  const vy = y + 250;
  c.strokeStyle = BARVY.line; c.lineWidth = 2; c.beginPath(); c.moveTo(120, vy - 28); c.lineTo(420, vy - 28); c.moveTo(660, vy - 28); c.lineTo(960, vy - 28); c.stroke();
  text(c, "VS", W / 2, vy, F(80), BARVY.red);
  avatar(c, p, W / 2, vy + 90, 52, true);
  const py = jmeno(c, p.jm, vy + 205, 64, 44, 34, BARVY.mut);
  text(c, b.dp < 0 ? `${b.dp} AURY` : `#${sp.rk}`, W / 2, py + 54, F(44), BARVY.red);
  razitko(c, 862, 760, 112, 0.22, "ROZHODNUTO LIDEM", "VÍTĚZ");
  paticka(c, "Nesouhlasíš? Vrať úder:");
}

let karta = null; // {blob, url, nazev, text, link}
async function ukazKartu(kresli, nazev, popis, link) {
  await fonty();
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  kresli(cv.getContext("2d"));
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  if (!blob) return;
  if (karta?.url) URL.revokeObjectURL(karta.url);
  karta = { blob, url: URL.createObjectURL(blob), nazev, text: popis, link };
  $("m_img").src = karta.url;
  $("m_dl").href = karta.url; $("m_dl").download = nazev;
  const soubor = new File([blob], nazev, { type: "image/png" });
  $("m_share").hidden = !(navigator.canShare && navigator.canShare({ files: [soubor] }));
  $("modal").hidden = false;
  $("m_x").focus();
}
function otevriCert(id) {
  const t = T[id], s = t && Object.hasOwn(stav, id) ? { ...stav[id] } : null; if (!s) return;
  ukazKartu((c) => kreslitCertifikat(c, t, s), `certifikat-aury-${id}.png`, `${t.jm}: #${s.rk} v oficiálním žebříčku aury CZ TikToku. Nesouhlasíš? Hlasuj:`, odkaz(id));
}
function otevriBitvu() {
  if (!posledni) return;
  const { v, p, dv, dp } = posledni;
  if (!T[v] || !T[p] || !Object.hasOwn(stav, v) || !Object.hasOwn(stav, p)) return;
  const b = { v: T[v], p: T[p], sv: { ...stav[v] }, sp: { ...stav[p] }, dv, dp };
  ukazKartu((c) => kreslitBitvu(c, b), `bitva-${v}-vs-${p}.png`, `${b.v.jm} vs ${b.p.jm}: rozhodnuto. Nesouhlasíš? Vrať úder:`, odkaz(p));
}
$("m_share").addEventListener("click", async () => {
  if (!karta) return;
  try { await navigator.share({ files: [new File([karta.blob], karta.nazev, { type: "image/png" })], title: "Oficiální žebříček CZ TikToku", text: `${karta.text} ${karta.link}` }); } catch {}
});
const zavri = () => { $("modal").hidden = true; };
$("m_x").addEventListener("click", zavri);
$("modal").addEventListener("click", (e) => { if (e.target === $("modal")) zavri(); });
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("modal").hidden) zavri(); });

async function sdilejOdkaz(id) {
  const url = odkaz(id), t = T[id];
  if (navigator.share) { try { await navigator.share({ title: t.jm, text: `${t.jm} v oficiálním žebříčku aury CZ TikToku`, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(url); $("odkaz_ok").hidden = false; } catch { prompt("Odkaz:", url); }
}

document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-cert]"); if (c) { e.preventDefault(); otevriCert(c.dataset.cert); return; }
  if (e.target.closest("[data-bitvakarta]")) { otevriBitvu(); return; }
  const f = e.target.closest("[data-fan]"); if (f) { fan = f.dataset.fan; par = []; if (location.hash === "#bitva") novaDvojice(); else location.hash = "#bitva"; return; }
  if (e.target.closest("#fan_x")) { fan = null; novaDvojice(); return; }
  const o = e.target.closest("[data-odkaz]"); if (o) sdilejOdkaz(o.dataset.odkaz);
});
$("arena").addEventListener("click", (e) => { const b = e.target.closest(".fighter"); if (b) hlasuj(b.dataset.id); });
$("ligy").addEventListener("click", (e) => { const b = e.target.closest(".liga"); if (b) { liga = b.dataset.k; kresliZebricek(); } });
$("skip").addEventListener("click", novaDvojice);

$("lex").innerHTML = LEXIKON.map(([s, d]) => `<div><b>${esc(s)}</b><p>${esc(d)}</p></div>`).join("");

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const r = { jm: $("f_jm").value.trim(), h: $("f_h").value.trim(), proc: $("f_p").value.trim() };
  if (sb) await sb.from("navrhy").insert(r);
  else { try { const n = JSON.parse(localStorage.getItem("czr_navrhy") || "[]"); n.push(r); localStorage.setItem("czr_navrhy", JSON.stringify(n)); } catch {} }
  e.target.reset(); $("f_ok").hidden = false;
});

// Výška sticky headeru do CSS (scroll-margin-top sekcí)
const hdr = document.querySelector("header");
const vyska = () => document.documentElement.style.setProperty("--hh", hdr.offsetHeight + "px");
if (window.ResizeObserver) new ResizeObserver(vyska).observe(hdr); vyska();

// Navigace přes #hash
const sekce = ["zebricek", "bitva", "news", "lexikon", "prihlaska", "tvurce"];
function ukaz() {
  const h = location.hash.slice(1);
  const s = h.startsWith("t/") ? "tvurce" : sekce.includes(h) ? h : "zebricek";
  sekce.forEach((x) => $(x).classList.toggle("on", x === s));
  document.body.dataset.s = s;
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + s));
  if (s === "tvurce") kresliTvurce();
  if (s === "bitva" && !par.length) novaDvojice();
  if (s !== "bitva" && s !== "tvurce" && fan) { fan = null; par = []; }
  scrollTo(0, 0);
}
addEventListener("hashchange", ukaz);

try { mojeHlasy = +localStorage.getItem("czr_moje") || 0; } catch {}
$("pocet").textContent = `Tvoje hlasy: ${mojeHlasy}`;
nacti().then(() => { kresliZebricek(); ukaz(); });
fonty();

// Pro testy v konzoli: náhled karty libovolného (i vymyšleného) tvůrce
window.CZR = { cert: (t, s) => ukazKartu((c) => kreslitCertifikat(c, t, s), "test.png", "", ""), bitva: (b) => ukazKartu((c) => kreslitBitvu(c, b), "test.png", "", "") };
}
