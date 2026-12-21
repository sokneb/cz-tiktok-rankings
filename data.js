// Konfigurace backendu. Prázdné = demo režim (hlasy jen v prohlížeči).
const CONFIG = { SUPABASE_URL: "", SUPABASE_KEY: "" };

// Ukázková sestava: veřejní TikTok tvůrci. Ben ji přepíše. id = trvalý klíč (na něm visí hlasy), neměnit.
const TVURCI = [
  { k: "mainstream", id: "kovy", jm: "Kovy", h: "@kovy" },
  { k: "mainstream", id: "jirka-kral", jm: "Jirka Král", h: "@jirkakral" },
  { k: "mainstream", id: "gogo", jm: "GoGo", h: "@gogo" },
  { k: "mainstream", id: "nikol-stibrova", jm: "Nikol Štíbrová", h: "@nikolstibrova" },
  { k: "mainstream", id: "anna-sulcova", jm: "Anna Šulcová", h: "@annasulcova" },
  { k: "mainstream", id: "mikyr", jm: "Mikýř", h: "@mikyr" },
  { k: "mainstream", id: "datel", jm: "Datel", h: "@datel" },
  { k: "mainstream", id: "marek-valasek", jm: "Marek Valášek", h: "@marekvalasek" },
  { k: "hudba", id: "ben-cristovao", jm: "Ben Cristovao", h: "@bencristovao" },
  { k: "hudba", id: "viktor-sheen", jm: "Viktor Sheen", h: "@viktorsheen" },
  { k: "hudba", id: "yzomandias", jm: "Yzomandias", h: "@yzomandias" },
  { k: "mainstream", id: "agata", jm: "Agáta Hanychová", h: "@agatahanychova" },
  // Bizár liga: handle "@?" = chybí, do veřejné verze se nedostane
];

// Ligy (filtr žebříčku). Bitvy jsou napříč ligami.
const LIGY = [["vse", "Celkově"], ["mainstream", "Mainstream"], ["bizar", "Bizár liga"], ["hudba", "Hudba"], ["streameri", "Streameři"]];

// Tituly podle pořadí (asociace je uděluje automaticky)
const TITULY = ["Nejvyšší strážce aury", "Velkovévoda vibu", "Arcikníže FYP", "Rytíř algoritmu", "Hrabě duetů",
  "Kurfiřt komentářů", "Strážce trendu", "Baron live streamu", "Vikomt stitchů", "Panoš For You", "Čekatel aury", "Nováček v řízení"];

const LEXIKON = [
  ["Aura", "Neměřitelná, leč asociací úředně měřená veličina. Jednotka: 1 aura. Ztrácí se trapností, získává se klidem."],
  ["Mog", "Stav, kdy jedna aura zastíní druhou tak, že druhá požádá o azyl."],
  ["FYP", "Posvátná půda. Kdo se na ni dostane, je dočasně šlechticem."],
  ["Cringe", "Úřední opak aury. Při překročení limitu asociace zasedá mimořádně."],
  ["Based", "Výrok, se kterým asociace nesouhlasí, ale respektuje ho."],
  ["NPC", "Občan bez vlastního zvuku. Má právo volit, nemá právo trendovat."],
  ["Rizz", "Schopnost získat odpověď na story. Asociace eviduje, ale neověřuje."],
  ["Stitch", "Diplomatická nóta mezi dvěma tvůrci. Může vést k válce."],
  ["Live", "Přímý přenos, při kterém se aura buď zdvojnásobí, nebo zmizí v Lidlu."],
  ["Sigma", "Člověk, který neodpovídá na komentáře. Asociace jeho mlčení považuje za výrok."],
  ["Brainrot", "Národní kulturní dědictví generace Z. Chráněno asociací."],
  ["Main character", "Status přidělovaný každému, kdo jde na stream ven bez bundy v prosinci."],
];

// Šablony zpráv: jen o pohybech v žebříčku a o asociaci, žádná smyšlená fakta ze života lidí.
const NEWS_SABLONY = {
  skok: ["{jm}: SKOK O {d} MÍST za jediný cyklus. Asociace svolává mimořádné zasedání.",
    "ŠOK V ŽEBŘÍČKU: +{d} pozic pro {jm}. Analytici asociace nestíhají razítkovat."],
  pad: ["{jm}: PROPAD O {d} MÍST. Asociace vyjadřuje soustrast a doporučuje klid.",
    "Krize aury: -{d} pozic pro {jm}. Mluvčí asociace: Každý má horší týden."],
  lidr: ["{jm} NA TRŮNU. Nejvyšší strážce aury podle hlasu lidu. Asociace zvažuje doživotní pečeť.",
    "Čelo žebříčku drží {jm}. Opozice v šoku."],
  asociace: ["Asociace zasedala 4 hodiny a usnesla se, že aura se nedá koupit. Hlasovat se ale dá.",
    "Nový rekord: návštěvníci odevzdali {v} hlasů. Asociace děkuje lidu.",
    "Úřední upozornění: ztráta aury není důvod k odhlášení z TikToku."],
};
