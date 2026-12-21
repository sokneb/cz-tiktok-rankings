{
const $ = (i) => document.getElementById(i);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sb = CONFIG.SUPABASE_URL && window.supabase ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY) : null;
const T = Object.fromEntries(TVURCI.map((t) => [t.id, t]));
const LS = "czr_hlasy";
let stav = {}; // id -> {aura, hlasu, rk, rk0}
let mojeHlasy = 0;
let liga = "vse";

// Barva avataru z id (stabilní), iniciály
const hue = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const init = (jm) => jm.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const av = (t, cls = "av") => `<div class="${cls}" style="background:hsl(${hue(t.id)} 70% 62%)">${esc(init(t.jm))}</div>`;

// Týden = cyklus. Začátek cyklu: pondělí 00:00 místního času.
function zacatekCyklu() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
const START = new Date(2026, 11, 21);
const cyklus = Math.max(1, Math.floor((zacatekCyklu() - START) / 6048e5) + 1);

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
function doplnRk() { const r = poradi(stav); r.forEach((id, i) => { stav[id].rk ||= i + 1; stav[id].rk0 ||= stav[id].rk; }); }

function kresliZebricek() {
  const r = Object.keys(stav).sort((a, b) => stav[a].rk - stav[b].rk);
  $("cyklus").textContent = `Cyklus ${cyklus} · ověřeno asociací`;
  const pod = [r[1], r[0], r[2]].filter(Boolean);
  $("podium").innerHTML = pod.map((id) => { const t = T[id], k = stav[id].rk; return `<div class="pod p${k}"><div class="n">${k}</div>${av(t)}<b>${esc(t.jm)}</b><div class="elo">${stav[id].aura} aury</div></div>`; }).join("");
  $("ligy").innerHTML = LIGY.filter(([k]) => k === "vse" || TVURCI.some((t) => t.k === k)).map(([k, n]) => `<button class="liga${k === liga ? " on" : ""}" data-k="${k}">${esc(n)}</button>`).join("");
  $("list").innerHTML = r.filter((id) => liga === "vse" || T[id].k === liga).map((id) => {
    const t = T[id], s = stav[id], d = s.rk0 - s.rk;
    const mv = d > 0 ? `<span class="mv u">▲ ${d}</span>` : d < 0 ? `<span class="mv d">▼ ${-d}</span>` : `<span class="mv elo">=</span>`;
    return `<div class="row"><div class="rk">${s.rk}</div>${av(t)}<div class="nm"><b>${esc(t.jm)}</b><small>${esc(TITULY[Math.min(s.rk - 1, TITULY.length - 1)])} · ${s.aura} aury · bitev: ${s.hlasu}</small></div>${mv}</div>`;
  }).join("");
  kresliNews(r);
}

function kresliNews(r) {
  const pick = (a, i) => a[i % a.length];
  const tah = r.map((id) => ({ id, d: stav[id].rk0 - stav[id].rk })).sort((a, b) => b.d - a.d);
  const z = [];
  const lidr = T[r[0]];
  z.push(["Breaking", pick(NEWS_SABLONY.lidr, cyklus).replace("{jm}", lidr.jm).replace("{c}", cyklus)]);
  if (tah[0]?.d > 0) z.push(["Raketa cyklu", pick(NEWS_SABLONY.skok, cyklus).replace("{jm}", T[tah[0].id].jm).replace("{d}", tah[0].d)]);
  const dno = tah[tah.length - 1];
  if (dno?.d < 0) z.push(["Propad cyklu", pick(NEWS_SABLONY.pad, cyklus).replace("{jm}", T[dno.id].jm).replace("{d}", -dno.d)]);
  const celkem = Object.values(stav).reduce((a, s) => a + s.hlasu, 0) / 2;
  NEWS_SABLONY.asociace.forEach((x, i) => { if (!x.includes("{v}") || celkem >= 10) z.push(["Bulletin asociace", x.replace("{v}", Math.round(celkem))]); });
  $("clanky").innerHTML = z.map(([k, t]) => { const [h, ...p] = t.split(/(?<=\.)\s/); return `<article class="art"><small>${esc(k)}</small><h2>${esc(h)}</h2><p>${esc(p.join(" "))}</p></article>`; }).join("");
  $("tick").textContent = (z.map((x) => x[1]).join("   ·   ") + "   ·   ").repeat(2);
}

// Bitva: dvojice, častěji blízko sebe v žebříčku (napínavější)
let par = [];
function novaDvojice() {
  const ids = Object.keys(T); if (ids.length < 2) return;
  const a = ids[Math.floor(Math.random() * ids.length)];
  const blizko = ids.filter((x) => x !== a && Math.abs((stav[x]?.rk || 0) - (stav[a]?.rk || 0)) <= 3);
  const z = Math.random() < 0.7 && blizko.length ? blizko : ids.filter((x) => x !== a);
  par = [a, z[Math.floor(Math.random() * z.length)]];
  $("arena").innerHTML = `${bojovnik(par[0])}<div class="vs">VS</div>${bojovnik(par[1])}`;
}
function bojovnik(id) { const t = T[id]; return `<button class="fighter" data-id="${esc(id)}">${av(t)}<h2>${esc(t.jm)}</h2><div class="t">${esc(t.h)}</div><div class="elo">#${stav[id]?.rk ?? "-"} · ${stav[id]?.aura ?? 1000} aury</div></button>`; }

let zamceno = false;
async function hlasuj(v) {
  if (zamceno) return; zamceno = true;
  const p = par.find((x) => x !== v);
  document.querySelectorAll(".fighter").forEach((b) => b.classList.add(b.dataset.id === v ? "win" : "lose"));
  mojeHlasy++; $("pocet").textContent = `Tvoje hlasy: ${mojeHlasy}`;
  try { localStorage.setItem("czr_moje", mojeHlasy); } catch {}
  if (sb) { const { error } = await sb.rpc("hlasuj", { v, p }); if (error) $("pocet").textContent = "Asociace tě zpomaluje: moc hlasů naráz. Chvíli počkej."; }
  else { const h = lokalniHlasy(); h.push([v, p, Date.now()]); try { localStorage.setItem(LS, JSON.stringify(h.slice(-5000))); } catch {} }
  await nacti(); kresliZebricek();
  setTimeout(() => { zamceno = false; novaDvojice(); }, 550);
}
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

// Navigace přes #hash
const sekce = ["zebricek", "bitva", "news", "lexikon", "prihlaska"];
function ukaz() {
  const h = location.hash.slice(1); const s = sekce.includes(h) ? h : "zebricek";
  sekce.forEach((x) => $(x).classList.toggle("on", x === s));
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + s));
  if (s === "bitva" && !par.length) novaDvojice();
  scrollTo(0, 0);
}
addEventListener("hashchange", ukaz);

try { mojeHlasy = +localStorage.getItem("czr_moje") || 0; } catch {}
$("pocet").textContent = `Tvoje hlasy: ${mojeHlasy}`;
nacti().then(() => { kresliZebricek(); ukaz(); });
}
