/* ============================================================
   commun.js — ce que les cinq pages partagent.
   Chargé par index.html, salaires.html, exigences.html,
   recruteurs.html et mouvement.html, après Chart.js.

   Tout est déclaré au premier niveau : le petit script de chaque
   page peut donc appeler directement euro(), barres(), NIVEAUX…
   Une page ne fait plus que deux choses : son HTML de section, et
   Commun.demarrer(rendre) où rendre(offres, D) dessine SES
   graphiques à chaque changement de filtre.
   ============================================================ */

/* ============================================================
   1) UTILITAIRES
   ============================================================ */
const euro = (n, pas = 1) => n == null || !isFinite(n) ? "—" : (Math.round(n / pas) * pas).toLocaleString("fr-FR") + " €";
const net = brutAnnuel => brutAnnuel * 0.78 / 12;
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const mediane = a => quantile(a, .5);
function quantile(a, q) {
  const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y);
  if (!s.length) return null;
  const p = (s.length - 1) * q, bas = Math.floor(p), haut = Math.ceil(p);
  return bas === haut ? s[bas] : s[bas] + (s[haut] - s[bas]) * (p - bas);
}
const compter = (liste, cle) => { const c = new Map(); for (const x of liste) { const k = cle(x); if (k == null || k === "") continue; c.set(k, (c.get(k) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1]); };
// Texte venu d'une annonce, inséré dans du HTML : les autres sources ne garantissent pas qu'il soit propre.
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const court = (s, n) => !s ? "—" : (s.length > n ? s.slice(0, n - 1) + "…" : s);
/* Le libellé de salaire de France Travail, rendu lisible : « Mensuel de 2500.0 Euros à
   2500.0 Euros » -> « 2 500 € brut par mois ». Le commentaire libre qui suit un tiret
   (« - Salaire horaire : Smic horaire (+ majoration…) ») est coupé : il fait trois lignes
   dans une liste compacte et n'ajoute rien au chiffre. */
function salaireCourt(o) {
  const lib = String(o.salaire || "").split(" - ")[0].trim();
  if (!lib) return "";
  const m = /^(annuel|mensuel|horaire)\s+de\s+([\d.,]+)\s*euros(?:\s*à\s*([\d.,]+)\s*euros)?/i.exec(lib);
  if (!m) return court(lib, 60);
  const periode = { annuel: "par an", mensuel: "par mois", horaire: "de l'heure" }[m[1].toLowerCase()];
  const nb = v => Number(String(v).replace(",", "."));
  const somme = v => nb(v).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " €";
  const haut = m[3] && nb(m[3]) > nb(m[2]) ? somme(m[3]) : null;
  return (haut ? somme(m[2]) + " à " + haut : somme(m[2])) + " brut " + periode;
}
/* Coupe un libellé long en lignes courtes : Chart.js affiche un tableau sur
   plusieurs lignes, donc rien n'est tronqué, même sur un écran de 400 px. */
function enLignes(texte, max = 28) {
  const lignes = [];
  let ligne = "";
  for (const mot of String(texte).split(" ")) {
    if (ligne && (ligne + " " + mot).length > max) { lignes.push(ligne); ligne = mot; }
    else ligne = ligne ? ligne + " " + mot : mot;
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}
const ans = v => v == null ? "—" : v === 0 ? "débutant" : v < 1 ? Math.round(v * 12) + " mois" : (Math.round(v * 10) / 10).toLocaleString("fr-FR") + (v >= 2 ? " ans" : " an");
// 2026-09-22 -> 22/09/2026 (ou 22/09 pour les étiquettes de graphique).
const dateFr = (s, bref = false) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? (bref ? `${m[3]}/${m[2]}` : `${m[3]}/${m[2]}/${m[1]}`) : (s || "?"); };
// Âge d'une annonce en jours, par rapport à la date d'extraction.
const age = o => { const jour = Date.parse((D || Commun.amorce || {}).date), t = Date.parse(o.date); return (isFinite(jour) && isFinite(t)) ? (jour - t) / 86400000 : null; };

const couleur = "#e8d5a3", pale = "rgba(232,213,163,.25)";
const COULEURS = { Marketing: "#e8d5a3", Digital: "#8fb8ff", Frontière: "#8a8f9c" };
// Palette des niveaux : du clair au foncé, assistant → directeur, « autre » en gris. Valable sur toute la page.
const COUL_NIV = { assistant: "#cfe0fb", charge: "#8fb8ff", responsable: "#e8d5a3", directeur: "#f0a8a0", autre: "#8a8f9c" };
// Teintes lumineuses, lisibles sur fond sombre comme clair : le texte des étiquettes est toujours foncé.
const ENCRE_FONCEE = new Set(["assistant", "charge", "responsable", "directeur", "autre"]);
const NIVEAUX_DEFAUT = [["assistant", "Assistant·e / junior"], ["charge", "Chargé·e"], ["responsable", "Responsable"], ["directeur", "Directeur·rice"], ["autre", "Autre"]];
const FORMATIONS_DEFAUT = ["< Bac", "Bac", "Bac+2", "Bac+3/4", "Bac+5"];
// Six familles de contrat, exclusives : une offre tombe dans une seule.
const CONTRATS = [["cdi", "CDI"], ["cdd", "CDD"], ["alt", "Alternance"], ["mis", "Intérim"], ["indep", "Indépendant"], ["autre", "Autre"]];
const AURA = new Set(["01", "03", "07", "15", "26", "38", "42", "43", "63", "69", "73", "74"]);
const IDF = new Set(["75", "77", "78", "91", "92", "93", "94", "95"]);
// Les sources d'offres, fusionnées dans data/resume.json par scripts/resumer.py.
const SOURCES = ["France Travail", "Adzuna", "Welcome to the Jungle", "Adzuna Royaume-Uni", "Adzuna États-Unis", "Adzuna Canada", "Adzuna Australie", "Adzuna Inde", "Adzuna Pologne", "Adzuna Brésil", "TanitJobs (Tunisie)", "eJobs (Roumanie)", "Naukri (Inde)", "Catho (Brésil)", "Bumeran (Argentine)", "ZonaJobs (Argentine)", "Adzuna Espagne", "Adzuna Allemagne", "Adzuna Belgique", "Adzuna Suisse", "Expresso Emprego (Portugal)", "Adzuna Pays-Bas", "Adzuna Italie", "Adzuna Autriche", "Adzuna Mexique", "Adzuna Nouvelle-Zélande", "Adzuna Singapour", "Adzuna Afrique du Sud", "VDAB (Belgique)", "ICTjob (Belgique)", "Laborum (Chili)", "Bumeran (Pérou)", "CV.lv (Lettonie)", "CV Keskus (Estonie)", "CVonline (Lituanie)", "Multitrabajos (Équateur)", "Konzerta (Panama)", "Bumeran (Venezuela)", "Bumeran (Mexique)", "Infostud (Serbie)", "Profession.hu (Hongrie)", "Jobberman (Nigeria)", "Jobberman (Ghana)", "BrighterMonday (Kenya)", "BrighterMonday (Ouganda)", "Wuzzuf (Égypte)", "Wuzzuf (Arabie saoudite)", "Rozee (Pakistan)", "VietnamWorks (Vietnam)", "Jobbird (Pays-Bas)", "Platsbanken (Suède)", "Arbeitnow (Allemagne)", "Magneto (Colombie)", "Posao.hr (Croatie)", "Zaplata (Bulgarie)", "Maukerja (Malaisie)", "Trabajando (Chili)", "JustJoin.it (Pologne)", "EmploiDakar (Sénégal)", "Merojob (Népal)", "Alfred (Islande)", "Vrabotuvanje (Macédoine du Nord)", "HR.ge (Géorgie)", "Rozee (Pakistan)", "MyCareersFuture (Singapour)", "Emploitic (Algérie)"];
const srcOffre = o => o.source || "France Travail";
// Pays d'une offre, déduit de sa source : « Adzuna Espagne » -> Espagne, « Catho (Brésil) » -> Brésil, sinon France.
const paysOffre = o => { const s = srcOffre(o), m = s.match(/\(([^)]+)\)$/) || s.match(/^Adzuna (.+)$/); return m ? m[1] : "France"; };
const DRAPEAUX = { "France": "🇫🇷", "Royaume-Uni": "🇬🇧", "États-Unis": "🇺🇸", "Canada": "🇨🇦", "Australie": "🇦🇺", "Inde": "🇮🇳", "Pologne": "🇵🇱", "Brésil": "🇧🇷", "Espagne": "🇪🇸", "Allemagne": "🇩🇪", "Belgique": "🇧🇪", "Suisse": "🇨🇭", "Tunisie": "🇹🇳", "Algérie": "🇩🇿", "Roumanie": "🇷🇴", "Argentine": "🇦🇷", "Portugal": "🇵🇹", "Pays-Bas": "🇳🇱", "Italie": "🇮🇹", "Autriche": "🇦🇹", "Mexique": "🇲🇽", "Nouvelle-Zélande": "🇳🇿", "Singapour": "🇸🇬", "Afrique du Sud": "🇿🇦", "Chili": "🇨🇱", "Pérou": "🇵🇪", "Lettonie": "🇱🇻", "Estonie": "🇪🇪", "Lituanie": "🇱🇹", "Équateur": "🇪🇨", "Panama": "🇵🇦", "Venezuela": "🇻🇪", "Serbie": "🇷🇸", "Hongrie": "🇭🇺", "Nigeria": "🇳🇬", "Ghana": "🇬🇭", "Kenya": "🇰🇪", "Ouganda": "🇺🇬", "Égypte": "🇪🇬", "Arabie saoudite": "🇸🇦", "Pakistan": "🇵🇰", "Vietnam": "🇻🇳", "Suède": "🇸🇪", "Colombie": "🇨🇴", "Croatie": "🇭🇷", "Bulgarie": "🇧🇬", "Malaisie": "🇲🇾", "Sénégal": "🇸🇳", "Népal": "🇳🇵", "Islande": "🇮🇸", "Macédoine du Nord": "🇲🇰" , "Géorgie": "🇬🇪"};
/* Intitulé affiché : la traduction française quand l'offre est étrangère (scripts/traduire.py), sinon l'original. */
const titreFr = o => o.titre_fr || o.intitule || "";
/* Pays : code ISO (pour le drapeau en image, lisible partout, Windows compris) et continent. */
const PAYS_INFO = {"France": ["fr", "Europe"], "Royaume-Uni": ["gb", "Europe"], "États-Unis": ["us", "Amérique du Nord"], "Canada": ["ca", "Amérique du Nord"], "Australie": ["au", "Océanie"], "Inde": ["in", "Asie"], "Pologne": ["pl", "Europe"], "Brésil": ["br", "Amérique latine"], "Espagne": ["es", "Europe"], "Allemagne": ["de", "Europe"], "Belgique": ["be", "Europe"], "Suisse": ["ch", "Europe"], "Tunisie": ["tn", "Afrique"], "Algérie": ["dz", "Afrique"], "Roumanie": ["ro", "Europe"], "Argentine": ["ar", "Amérique latine"], "Portugal": ["pt", "Europe"], "Pays-Bas": ["nl", "Europe"], "Italie": ["it", "Europe"], "Autriche": ["at", "Europe"], "Mexique": ["mx", "Amérique latine"], "Nouvelle-Zélande": ["nz", "Océanie"], "Singapour": ["sg", "Asie"], "Afrique du Sud": ["za", "Afrique"], "Chili": ["cl", "Amérique latine"], "Pérou": ["pe", "Amérique latine"], "Lettonie": ["lv", "Europe"], "Estonie": ["ee", "Europe"], "Lituanie": ["lt", "Europe"], "Équateur": ["ec", "Amérique latine"], "Panama": ["pa", "Amérique latine"], "Venezuela": ["ve", "Amérique latine"], "Serbie": ["rs", "Europe"], "Hongrie": ["hu", "Europe"], "Nigeria": ["ng", "Afrique"], "Ghana": ["gh", "Afrique"], "Kenya": ["ke", "Afrique"], "Ouganda": ["ug", "Afrique"], "Égypte": ["eg", "Afrique"], "Arabie saoudite": ["sa", "Moyen-Orient"], "Pakistan": ["pk", "Asie"], "Vietnam": ["vn", "Asie"], "Suède": ["se", "Europe"], "Colombie": ["co", "Amérique latine"], "Croatie": ["hr", "Europe"], "Bulgarie": ["bg", "Europe"], "Malaisie": ["my", "Asie"], "Sénégal": ["sn", "Afrique"], "Népal": ["np", "Asie"], "Islande": ["is", "Europe"], "Macédoine du Nord": ["mk", "Europe"], "Géorgie": ["ge", "Europe"]};
const CONTINENTS = ["Europe", "Amérique du Nord", "Amérique latine", "Afrique", "Moyen-Orient", "Asie", "Océanie", "Autre"];
const continentDe = p => (PAYS_INFO[p] || [, "Autre"])[1];
const drapeau = p => PAYS_INFO[p] ? `<span class="fi fi-${PAYS_INFO[p][0]}" role="img" aria-label="${p}"></span>` : `<span class="fi fi-xx"></span>`;
/* [[continent, [[pays, n], …]], …] dans l'ordre de CONTINENTS, pays du plus grand au plus petit. */
const parContinent = comptes => CONTINENTS.map(c => [c, comptes.filter(([p]) => continentDe(p) === c)]).filter(([, l]) => l.length);
(() => { const l = document.createElement("link"); l.rel = "stylesheet";
  l.href = "https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/css/flag-icons.min.css"; l.integrity = "sha384-aQuvIWWIbpu/mSqULLDiUveyYiPoJzPKAWjUmGJ+Elm+N/LJhzfZqsutsfw870JS"; l.crossOrigin = "anonymous"; document.head.appendChild(l); })();
const estFT = o => srcOffre(o) === "France Travail";
/* Nom d'employeur nettoyé : « iSCOD », « ISCOD », « Iscod Alternance » -> un seul nom ; « Ltd », « Stage »… ne sont pas des employeurs. */
const FAUX_NOMS = new Set(["ltd", "stage", "confidential", "confidencial", "confidencial empresa", "empresa confidencial", "confidentiel", "confidentielle", "n/a", "na", "-", "entreprise", "company", "anonyme", "private", "undisclosed"]);
const cleEmployeur = n => (n || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\b(alternance|recrutement|recruitment|sas|sa|sarl|inc|llc|gmbh)\.?$/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function employeurs(offres) {
  // [nom affiché, nombre] — le nom affiché est l'orthographe la plus fréquente du groupe.
  const g = new Map();
  for (const o of offres) { const k = cleEmployeur(o.entreprise); if (!k || FAUX_NOMS.has(k)) continue;
    if (!g.has(k)) g.set(k, { n: 0, noms: new Map() }); const x = g.get(k); x.n++; x.noms.set(o.entreprise.trim(), (x.noms.get(o.entreprise.trim()) || 0) + 1); }
  return [...g.entries()].map(([k, x]) => [[...x.noms].sort((a, b) => b[1] - a[1])[0][0], x.n, k]).sort((a, b) => b[1] - a[1]);
}
/* « L'essentiel » : quelques phrases courtes en tête de page, calculées sur la sélection.
   La première dit toujours sur quoi portent les chiffres. */
/* Pendant le chargement, la place de « L'essentiel » est réservée : la page ne saute pas quand les chiffres arrivent. */
document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("essentiel") || ["index.html", "offres.html", "cv.html", "recruteurs.html", "analyse.html"].includes(PAGE_ICI)) return;
  const ap = document.querySelector("details.carte") || document.getElementById("sous"); if (!ap) return;
  const el = document.createElement("div"); el.id = "essentiel"; el.className = "carte essentiel en-attente"; el.setAttribute("aria-busy", "true");
  el.classList.remove("en-attente"); el.removeAttribute("aria-busy");
  el.innerHTML = `<h2 class="essentiel-titre">L'essentiel</h2><ul><li>Chargement des offres…</li></ul>`;
  ap.after(el);
});
function essentiel(points) {
  let el = document.getElementById("essentiel");
  if (!el) { const ap = document.querySelector("details.carte") || document.getElementById("sous"); if (!ap) return;
    el = document.createElement("div"); el.id = "essentiel"; el.className = "carte essentiel"; (document.getElementById("aucune") || ap).after(el); }
  const n = Commun.n, t = D.offres.length;
  const base = `Calculé sur <b>${n.toLocaleString("fr-FR")}</b> offres sur ${t.toLocaleString("fr-FR")}` + (n < t ? ` (vos filtres).` : ".");
  el.classList.remove("en-attente"); el.removeAttribute("aria-busy");
  // La réponse d'abord (en grand), le reste en liste, la base de calcul en note : l'essentiel se lit en 5 secondes.
  const [tete, ...reste] = points.filter(Boolean);
  el.innerHTML = `<h2 class="essentiel-titre">L'essentiel</h2>${tete ? `<p class="essentiel-reponse">${tete}</p>` : ""}`
    + (reste.length ? `<ul>${reste.map(p => `<li>${p}</li>`).join("")}</ul>` : "") + `<p class="note essentiel-base">${base}</p>`;
}
const EXPS = ["Débutant accepté", "Moins d'un an", "1 à 2 ans", "3 à 4 ans", "5 ans et plus", "Non précisé"];

Chart.defaults.font.family = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

/* ---- Thème sombre (défaut) ou clair : mémorisé, appliqué avant le premier dessin ---- */
const THEME = { lire() { try { return localStorage.getItem("theme"); } catch (e) { return null; } } };
if (THEME.lire() === "clair") document.documentElement.dataset.theme = "clair";
function couleursGraphiques() {
  const v = getComputedStyle(document.documentElement);
  Chart.defaults.color = v.getPropertyValue("--gris").trim();
  Chart.defaults.borderColor = v.getPropertyValue("--trait").trim();
}
couleursGraphiques();
function basculerTheme() {
  const clair = document.documentElement.dataset.theme !== "clair";
  if (clair) document.documentElement.dataset.theme = "clair"; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem("theme", clair ? "clair" : "sombre"); } catch (e) {}
  document.querySelectorAll(".theme").forEach(b => { b.textContent = clair ? "☾" : "☀"; b.setAttribute("aria-label", clair ? "Passer au thème sombre" : "Passer au thème clair"); });
  couleursGraphiques();
  if (Commun.D) Commun.rafraichir();        // les graphiques reprennent les couleurs du thème
}

/* ---- Effets : chiffres qui défilent, sections qui apparaissent (sauf si l'on demande moins de mouvement) ---- */
const CALME = matchMedia("(prefers-reduced-motion: reduce)").matches;
function compterJusqua(el) {
  const m = el.textContent.match(/^([^\d]*)([\d\s\u202f\u00a0]+)(.*)$/);   // « 18 431 », « 54 % » ; « 22 600 € → … » laissé tel quel
  if (CALME || !m || /\d/.test(m[3])) return;
  const cible = parseInt(m[2].replace(/\D/g, ""), 10); if (!(cible > 0)) return;
  const t0 = performance.now(), duree = 900;
  const pas = t => { const x = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - x, 3);
    el.textContent = m[1] + Math.round(cible * e).toLocaleString("fr-FR") + m[3]; if (x < 1) requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
}
const observateur = "IntersectionObserver" in window && !CALME
  ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("vu"); observateur.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" })
  : null;
function reveler() {
  // Plus rien n'est caché en attendant le défilement : les sections invisibles laissaient de grands vides noirs
  // au chargement (et sur une capture pleine page). Seule une courte apparition en fondu, à l'arrivée des données.
  document.body.classList.add("pret");
}
Chart.defaults.plugins.legend.display = false;

let D, graphiques = {};
let NIVEAUX = NIVEAUX_DEFAUT, FORMATIONS = FORMATIONS_DEFAUT;

/* Famille de contrat d'une offre : l'alternance l'emporte sur le CDI/CDD qui la porte. */
function familleContrat(o) {
  const c = o.contrat || "", nat = o.nature || "";
  if (o.alternance || nat === "apprentissage" || nat === "professionnalisation") return "alt";
  if (c === "MIS") return "mis";
  if (c === "LIB" || c === "FRA" || c === "CCE" || nat === "non_salarie") return "indep";
  if (c === "CDI") return "cdi";
  if (c === "CDD") return "cdd";
  return "autre";
}
const niv = o => (o && COUL_NIV[o.niveau]) ? o.niveau : "autre";
const libNiv = k => (NIVEAUX.find(x => x[0] === k) || [k, k])[1];
const libContrat = code => (D && D.contrats && D.contrats[code]) || code || "Non précisé";
/* Le contrat tel qu'on l'annonce au lecteur : l'alternance passe devant le CDI/CDD
   qui la porte, pour dire partout la même chose que le filtre. */
const libContratOffre = o => familleContrat(o) === "alt" ? "Alternance" : libContrat(o.contrat);

/* Une offre ouverte aux débutants. L'accueil annonce ce chiffre dans son lien vers
   « Ce qu'on vous demande », qui l'affiche aussi : une seule règle écrite une fois,
   pour que les deux pages ne puissent pas se contredire. */
const debutantAccepte = o => o.exp_exige === "D" || o.exp_ans === 0;
/* Stage : contrat « STG » (France Travail, Adzuna, WTTJ) ou le mot dans l'intitulé, dans les langues collectées. */
const RE_STAGE = /\b(stage|stagiaire|intern|internship|est[aá]gi|pr[aá]cticas|becari|praktik|werkstudent|trainee)/i;
const estStage = o => o.contrat === "STG" || RE_STAGE.test(o.intitule || "");
/* Télétravail : indiqué par la source, ou écrit dans l'intitulé. */
const RE_DISTANCE = /t[ée]l[ée]travail|remote|home.?office|teletrabajo|remoto|full.?remote|hybrid|hybride/i;
const teletravail = o => !!o.teletravail || RE_DISTANCE.test(o.intitule || "");

/* Tranche d'expérience demandée. */
function trancheExp(o) {
  if (o.exp_exige === "D" || o.exp_ans === 0) return "Débutant accepté";
  if (o.exp_ans == null) return "Non précisé";
  if (o.exp_ans < 1) return "Moins d'un an";
  if (o.exp_ans < 3) return "1 à 2 ans";
  if (o.exp_ans < 5) return "3 à 4 ans";
  return "5 ans et plus";
}

/* Secteurs : libellés officiels très longs, on les rend lisibles. */
const RACCOURCIS = [
  [/agences de travail temporaire/i, "Agences d'intérim"],
  [/placement de main-d'?œuvre|placement de main-d'?oeuvre/i, "Placement de main-d'œuvre"],
  [/mise à disposition de ressources humaines/i, "Mise à disposition de personnel"],
  [/relations publiques et communication/i, "Conseil en communication"],
  [/conseil pour les affaires et autres conseils de gestion/i, "Conseil en gestion"],
  [/programmation informatique/i, "Programmation informatique"],
  [/portails internet/i, "Portails internet"],
  [/régie publicitaire/i, "Régie publicitaire"],
  [/agences de publicité/i, "Agences de publicité"],
  [/commerce de détail/i, "Commerce de détail"],
];
function secteurCourt(s) {
  if (!s) return null;
  for (const [re, lib] of RACCOURCIS) if (re.test(s)) return lib;
  return court(s.replace(/^Activités? (de(s)? |d'|du )?/i, "").replace(/^./, c => c.toUpperCase()), 48);
}

/* ============================================================
   2) GRAPHIQUES : création la première fois, mise à jour ensuite
   ============================================================ */
function dessiner(id, type, data, options) {
  const el = document.getElementById(id);
  if (!el) return null;
  // resize() avant update() : la hauteur de la zone peut avoir changé avec le nombre de barres.
  if (graphiques[id]) { const g = graphiques[id]; g.data.labels = data.labels; g.data.datasets = data.datasets; g.resize(); g.update(); return g; }
  graphiques[id] = new Chart(el, { type, data, options: Object.assign({ responsive: true, maintainAspectRatio: false, animation: false }, options) });
  return graphiques[id];
}

/* Un graphique en barres horizontales doit grandir avec le nombre de barres :
   sinon Chart.js masque une étiquette sur deux et on ne sait plus qui est qui. */
function zoneSelonBarres(id, n, parBarre) {
  const el = document.getElementById(id);
  if (el) el.parentNode.style.height = Math.max(220, 56 + n * parBarre) + "px";
}

/* Barres simples, une seule série. */
function barres(id, etiquettes, valeurs, horizontal = true, suffixe = "", teinte = couleur) {
  dessiner(id, "bar",
    { labels: etiquettes, datasets: [{ data: valeurs, backgroundColor: teinte, borderRadius: 4 }] },
    { indexAxis: horizontal ? "y" : "x",
      plugins: { tooltip: { callbacks: { label: c => c.parsed[horizontal ? "x" : "y"] + suffixe } } },
      scales: { x: { grid: { display: !horizontal }, beginAtZero: true },
                y: { grid: { display: horizontal }, ticks: { autoSkip: !horizontal } } } });
}

/* Barres empilées par niveau de poste. */
function empilees(id, etiquettes, offresParEtiquette, horizontal = false) {
  // Un niveau décoché dans les filtres n'a plus aucune barre : on le retire aussi de la
  // légende, sinon elle annonce cinq couleurs dont deux ne sont nulle part sur le graphique.
  const datasets = NIVEAUX.map(([k, lib]) => ({
    label: lib, backgroundColor: COUL_NIV[k], borderRadius: 3,
    data: etiquettes.map((_, i) => (offresParEtiquette[i] || []).filter(o => niv(o) === k).length),
  })).filter(d => d.data.some(v => v > 0));
  // Total de chaque barre, pour dire dans l'infobulle « 320 offres sur 900, soit 36 % ».
  const totaux = etiquettes.map((_, i) => datasets.reduce((s, d) => s + d.data[i], 0));
  dessiner(id, "bar", { labels: etiquettes, datasets },
    { indexAxis: horizontal ? "y" : "x",
      plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 12, boxHeight: 12, padding: 12 } },
                 tooltip: { callbacks: {
                   title: c => `${c[0].label} — ${totaux[c[0].dataIndex]} offres`,
                   label: c => { const v = c.parsed[horizontal ? "x" : "y"], t = totaux[c.dataIndex];
                     return `${c.dataset.label} : ${v} offre${v > 1 ? "s" : ""}${t ? ` (${Math.round(100 * v / t)} % de la barre)` : ""}`; } } } },
      scales: { x: { stacked: true, beginAtZero: true, grid: { display: !horizontal },
                     title: horizontal ? { display: true, text: "nombre d'offres" } : undefined },
                y: { stacked: true, beginAtZero: true, grid: { display: horizontal }, ticks: { autoSkip: !horizontal },
                     title: horizontal ? undefined : { display: true, text: "nombre d'offres" } } } });
}

/* Barres flottantes : de la médiane des minima à la médiane des maxima. */
function fourchette(lot) {
  const mn = mediane(lot.map(o => o.smin).filter(v => v != null));
  if (mn == null) return null;
  const mx = mediane(lot.map(o => (o.smax != null ? o.smax : o.smin)).filter(v => v != null));
  return [mn, Math.max(mx == null ? mn : mx, mn)];
}
function flottantes(id, lignes) {
  // lignes : [{ label, n, paire:[min,max] }]
  dessiner(id, "bar",
    { labels: lignes.map(l => [].concat(l.label, l.n + " offre" + (l.n > 1 ? "s" : ""))),
      datasets: [{ data: lignes.map(l => l.paire), backgroundColor: lignes.map(l => l.teinte || couleur), borderRadius: 4, borderSkipped: false }] },
    { indexAxis: "y",
      plugins: { tooltip: { callbacks: { label: c => { const r = c.raw || []; return r.length < 2 ? "" :
        [`${euro(r[0], 100)} → ${euro(r[1], 100)} brut par an`, `soit ${euro(net(r[0]), 10)} → ${euro(net(r[1]), 10)} net par mois`]; } } } },
      scales: { x: { beginAtZero: true, ticks: { callback: v => Math.round(v / 1000) + " k€" } },
                y: { grid: { display: true }, ticks: { autoSkip: false } } } });
}

/* ============================================================
   3) ÉTAT DES FILTRES
   ============================================================ */
const cochees = sel => new Set([...document.querySelectorAll(sel + " input:checked")].map(i => i.value));
function etatFiltres() {
  return { metiers: cochees("#metiers"), contrats: cochees("#f-contrats"), niveaux: cochees("#f-niveaux"), qualite: cochees("#f-qualite"), sources: cochees("#f-sources") };
}

/* Qualité des annonces : des critères d'exclusion, tous décochés par défaut.
   Cocher un critère écarte les offres qui le remplissent ; les chiffres décrivent
   alors les annonces complètes, plus le marché entier. [groupe, [clé, libellé, règle]…] */
const QUALITE = [
  ["Salaire", [
    ["sans-salaire", "Sans salaire affiché", o => !o.salaire],
    ["salaire-faux", "Salaire invraisemblable", o => !!o.salaire && o.smin == null],
  ]],
  ["Doublons et ancienneté", [
    // _doublon : même intitulé, entreprise et lieu (marquerDoublons) ; doublon : même intitulé et
    // même entreprise qu'une offre d'une autre source (scripts/autres_sources.py).
    ["doublon", "Doublons probables", o => !!o._doublon || !!o.doublon],
    ["ancienne", "Publiée il y a plus de 90 jours", o => { const a = age(o); return a != null && a > 90; }],
  ]],
  ["Informations manquantes", [
    ["sans-entreprise", "Entreprise non nommée", o => !o.entreprise],
    ["exp-floue", "Expérience exigée, sans durée", o => o.exp_exige === "E" && o.exp_ans == null],
    ["sans-position", "Sans position sur la carte", o => o.lat == null],
  ]],
];
const REGLES_QUALITE = Object.fromEntries(QUALITE.flatMap(([, cs]) => cs.map(([k, , r]) => [k, r])));
// « Annonces complètes » : les quatre critères qui touchent le salaire, les doublons et l'employeur.
const QUALITE_COMPLETES = ["sans-salaire", "salaire-faux", "doublon", "sans-entreprise"];
const ecartee = (o, qualite) => [...qualite].some(k => REGLES_QUALITE[k] && REGLES_QUALITE[k](o));

/* Doublon probable : même intitulé, même entreprise, même lieu qu'une autre offre active.
   Dans chaque groupe, la plus récente reste ; les autres sont marquées _doublon. */
function marquerDoublons(offres) {
  const groupes = new Map();
  offres.forEach(o => {
    const cle = [(o.intitule || "").toLowerCase().replace(/\s+/g, " ").trim(),
                 (o.entreprise || "").toLowerCase().trim(), o.lieu || ""].join("|");
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle).push(o);
  });
  groupes.forEach(g => {
    g.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    g.forEach((o, i) => { o._doublon = i > 0; });
  });
}

/* (partagé) */
/* ============================================================
   Partagé entre l'accueil et la page Offres : langue estimée, filtres rapides, profil « Ma sélection »
   ============================================================ */
/* Langue de l'intitulé d'origine, estimée : marqueurs français, sinon anglais, sinon « autre ». */
const PAYS_EN = new Set(["Royaume-Uni", "États-Unis", "Australie", "Nouvelle-Zélande", "Inde", "Singapour", "Afrique du Sud", "Nigeria", "Ghana", "Kenya", "Ouganda", "Malaisie", "Népal", "Égypte", "Arabie saoudite", "Pakistan"]);
const RE_FR = /[éèêàçù]|\b(charg[ée]e?|responsable|stagiaire|stage|alternance|alternant|chef de|assistante|commercial[e]?|h\/f|f\/h|d[ée]veloppeur|conseill[eè]re?|du|des|de la)\b/i;
const RE_EN = /\b(manager|specialist|executive|intern|internship|coordinator|officer|lead|head|senior|junior|associate|director|analyst|assistant|social media|content|growth|brand|marketing|digital|strategist|creator|writer|planner)\b/i;
const RE_AUTRE = /\b(de|del|para|und|für|voor|van|het|em|com|na|ze|dla|și|pentru|och|för|és|za|i)\b|ção|ción|[ăşţőűøåäöñ]/i;
function langueOffre(o) {
  if (o._lg) return o._lg;
  const t = o.intitule || "";
  return o._lg = RE_FR.test(t) && !RE_AUTRE.test(t.replace(/\b(de|des|du|la)\b/gi, "")) ? "fr"
    : PAYS_EN.has(o.pays || paysOffre(o)) || (RE_EN.test(t) && !RE_AUTRE.test(t)) ? "en"
    : (o.pays || paysOffre(o)) === "France" ? "fr" : "autre";
}
const LANGUES = [["fr", "Français"], ["en", "Anglais"], ["autre", "Autre langue"]];
const VITE = [
  ["stage", "Stage", estStage, "contrat"],
  ["alt", "Alternance", o => familleContrat(o) === "alt", "contrat"],
  ["cdi", "CDI", o => familleContrat(o) === "cdi", "contrat"],
  ["debutant", "Débutant accepté", debutantAccepte],
  ["salaire", "Salaire affiché", o => o.smin != null || !!o.salaire],
  ["distance", "Télétravail", teletravail],
  ["recent", "Moins de 7 jours", o => { const a = age(o); return a != null && a >= 0 && a < 7; }],
];
function passeFiltresRapides(o, actifs) {
  const contrats = VITE.filter(v => v[3] === "contrat" && actifs.has(v[0]));
  if (contrats.length && !contrats.some(v => v[2](o))) return false;
  return VITE.filter(v => v[3] !== "contrat" && actifs.has(v[0])).every(v => v[2](o));
}
const sansAccentC = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/* Les offres qui répondent au profil enregistré (pays, type de poste, langue, au moins un mot-clé). */
function offresDuProfil(offres, pr, ecartees = {}, texte) {
  if (!pr) return [];
  const mots = (pr.mots || "").split(",").map(m => sansAccentC(m.trim())).filter(Boolean), vite = new Set(pr.vite || []);
  const txt = texte || (o => o._txtp || (o._txtp = sansAccentC([o.intitule, o.titre_fr, o.entreprise, o.lieu, (o.competences || []).join(" "), (o.outils || []).join(" ")].join(" "))));
  return offres.filter(o => !(o._doublon && o.entreprise) && !ecartees[srcOffre(o) + "|" + o.id]
    && (!pr.pays.length || pr.pays.includes(o.pays || paysOffre(o)))
    && (!(pr.langue || []).length || pr.langue.includes(langueOffre(o)))
    && passeFiltresRapides(o, vite) && (!mots.length || mots.some(m => txt(o).includes(m))));
}

/* La ligne sous le titre de chaque page : nombre d'offres, sources, date. */
function ligneSous(d) {
  return Array.isArray(d.sources) && d.sources.length > 1
        // Une ligne lisible ; le détail par source reste à un clic.
        ? `<b>${d.offres.length.toLocaleString("fr-FR")}</b> offres · <b>${d.sources.length}</b> sources · mise à jour du <b>${dateFr(d.date)}</b>`
          + `<details class="detail-sources"><summary>Détail des sources</summary>` + d.sources.map(x =>
            `${x.nom} <b>${x.offres.toLocaleString("fr-FR")}</b> (${x.nom === "France Travail" ? "extraction" : "fichier"} du ${dateFr(x.date)})`).join(" · ")
          + ` · ${d.versions_conservees} versions d'annonces France Travail conservées</details>`
        : `${d.source} · ${d.requete} · extraction du <b>${dateFr(d.date)}</b> · ${d.offres.length} offres actives, ${d.versions_conservees} versions d'annonces conservées`;
}

/* Les offres retenues par les quatre filtres. */
function filtrer(f) {
  f = f || etatFiltres();
  return D.offres.filter(o => f.sources.has(srcOffre(o)) && f.metiers.has(o.rome) && f.contrats.has(familleContrat(o)) && f.niveaux.has(niv(o))
    && !ecartee(o, f.qualite));
}

/* ============================================================
   4) NAVIGATION ET PANNEAU DE FILTRES, IDENTIQUES PARTOUT
   ============================================================ */
const PAGES = [
  ["index.html", "Accueil"],
  ["offres.html", "Offres"],
  ["pays.html", "Pays"],
  ["salaires.html", "Salaires"],
  ["exigences.html", "Exigences"],
  ["recruteurs.html", "Recruteurs"],
  ["cv.html", "Mon CV"],
  ["mouvement.html", "Tendances"],
  ["analyse.html", "Étude"],
];

// Chemins relatifs partout : le site vit dans un sous-dossier (/metier/) sur GitHub Pages.
const PAGE_ICI = (location.pathname.split("/").pop() || "index.html");

const HTML_FILTRES = `
  <div class="filtres">
    <div>
      <h2>Les métiers</h2>
      <div class="metiers" id="metiers"></div>
      <div class="boutons">
        <button data-groupe="tous">Tout cocher</button>
        <button data-groupe="aucun">Tout décocher</button>
        <span class="groupes" id="groupes"></span>
      </div>
    </div>
    <div>
      <h2>Type de contrat</h2>
      <div class="cases" id="f-contrats"></div>
      <h2 style="margin-top:16px">Source</h2>
      <div class="cases" id="f-sources"></div>
    </div>
    <div>
      <h2>Niveau de poste</h2>
      <div class="cases" id="f-niveaux"></div>
      <p class="note" style="margin:8px 0 0">Déduit de l'intitulé de l'annonce. Ces couleurs servent de repère dans toute la page.</p>
    </div>
    <div>
      <h2>Qualité des annonces</h2>
      <div class="cases qualite" id="f-qualite"></div>
      <div class="boutons" id="boutons-qualite">
        <button data-qualite="completes">Annonces complètes</button>
        <button data-qualite="aucun">Tout garder</button>
      </div>
      <p class="note" style="margin:8px 0 0">Cocher un critère écarte ces offres : les chiffres décrivent alors les annonces complètes, plus tout le marché.</p>
    </div>
  </div>
  <p class="compte" id="compte"></p>`;

function poserNavEtFiltres() {
  const n = document.getElementById("nav-ici");
  if (n) n.outerHTML = `<nav class="nav">` + PAGES.map(([url, lib]) =>
    `<a href="${url}"${url === PAGE_ICI ? ' class="ici" aria-current="page"' : ""}>${lib}</a>`).join("")
    + `<button class="theme" type="button" aria-label="${document.documentElement.dataset.theme === "clair" ? "Passer au thème sombre" : "Passer au thème clair"}">${document.documentElement.dataset.theme === "clair" ? "☾" : "☀"}</button></nav>`;
  document.querySelector(".theme")?.addEventListener("click", basculerTheme);


  const f = document.getElementById("filtres-ici");
  // Replié partout, y compris l'accueil : les chiffres passent avant le réglage ; le résumé dit l'état des filtres.
  if (f) f.outerHTML = `<details class="carte"><summary id="resume-filtres">Filtres</summary>${HTML_FILTRES}</details>`
    + `<div class="vide" id="aucune" hidden>Aucune offre ne correspond à ces filtres. Recochez un métier, un type de contrat ou un niveau de poste, ou décochez un critère de qualité.</div>`;

  const p = document.getElementById("pied");
  if (p) p.innerHTML = `
    <div class="pied-grille">
      <div><h2 class="pied-titre">D'où viennent les offres</h2><ul>
        <li>API France Travail et API <a href="https://www.adzuna.fr" target="_blank" rel="noopener">Adzuna</a> (la France, plus un pays étranger par jour, à tour de rôle)</li>
        <li>Plans de site publics de sites d'emploi étrangers</li>
        <li>Welcome to the Jungle : un fichier ponctuel, pas quotidien</li></ul></div>
      <div><h2 class="pied-titre">Quand</h2><ul>
        <li>Collecte automatique chaque matin vers 5 h 40 (Paris)</li>
        <li>Hors France Travail, offres de plus de 45 jours retirées ; France Travail : tant que l'offre est active</li>
        <li>Pour postuler, chaque offre renvoie à son site d'origine</li></ul></div>
      <div><h2 class="pied-titre">À lire</h2><ul>
        <li><a href="mouvement.html#limites">Les limites de ces chiffres</a></li>
        <li><a href="pays.html">Les fiches pays</a> · <a href="analyse.html">Le dossier</a></li>
        <li>M2 MOD, IAE Clermont Auvergne — ciel et animations dessinés en code</li></ul></div>
    </div>`;

  // Téléphone : barre d'onglets en bas de l'écran, à portée de pouce (masquée sur ordinateur par le CSS).
  if (!document.querySelector(".barre-bas")) document.body.insertAdjacentHTML("beforeend", `<nav class="barre-bas" aria-label="Raccourcis">`
    + [["index.html", "◦", "Accueil"], ["offres.html", "⌕", "Offres"], ["offres.html#suivi", "★", "Suivi"], ["pays.html", "◍", "Pays"], ["exigences.html", "✓", "Exigences"]]
      .map(([u, i, l]) => `<a href="${u}"${(u === PAGE_ICI && !(u === "offres.html" && location.hash === "#suivi")) || (u === "offres.html#suivi" && PAGE_ICI === "offres.html" && location.hash === "#suivi") ? ' class="ici"' : ""}><i>${i}</i>${l}</a>`).join("") + `</nav>`);
}

/* ============================================================
   5) CHARGEMENT ET BOUCLE DE RENDU
   ============================================================ */
const Commun = {
  D: null,          // les données, une fois chargées
  f: null,          // l'état des filtres au dernier rendu
  lib: {},          // code ROME -> { libelle, groupe, … }
  rendre: null,     // le dessinateur de la page

  /* Tout ce qui est commun à chaque rendu : compteurs des cases, ligne de
     synthèse, mémorisation, puis la page dessine ses propres graphiques. */
  rafraichir() {
    const f = etatFiltres();
    Commun.f = f;
    const parMetier = D.offres.filter(o => f.metiers.has(o.rome) && f.sources.has(srcOffre(o)));   // base des compteurs de filtres
    const offres = filtrer(f);
    const n = offres.length, total = D.offres.length;

    // Compteurs dans les cases de filtre + ligne de synthèse
    CONTRATS.forEach(([k]) => { const e = document.getElementById("nb-c-" + k); if (e) e.textContent = parMetier.filter(o => familleContrat(o) === k).length; });
    NIVEAUX.forEach(([k]) => { const e = document.getElementById("nb-n-" + k); if (e) e.textContent = parMetier.filter(o => niv(o) === k).length; });
    SOURCES.forEach((k, i) => { const e = document.getElementById("nb-s-" + i); if (e) e.textContent = D.offres.filter(o => f.metiers.has(o.rome) && srcOffre(o) === k).length; });
    // Qualité : combien d'offres chaque critère écarte parmi celles des trois autres filtres.
    const avantQualite = parMetier.filter(o => f.contrats.has(familleContrat(o)) && f.niveaux.has(niv(o)));
    Object.entries(REGLES_QUALITE).forEach(([k, r]) => { const e = document.getElementById("nb-q-" + k); if (e) e.textContent = avantQualite.filter(r).length; });
    const nEcartees = avantQualite.length - n;
    document.getElementById("compte").innerHTML = `<b>${n}</b> offre${n > 1 ? "s" : ""} sélectionnée${n > 1 ? "s" : ""} sur ${total} — ${f.metiers.size} métier${f.metiers.size > 1 ? "s" : ""} coché${f.metiers.size > 1 ? "s" : ""}`
      + (f.qualite.size ? `, dont <b>${nEcartees}</b> écartée${nEcartees > 1 ? "s" : ""} pour qualité (${f.qualite.size} critère${f.qualite.size > 1 ? "s" : ""}).` : ".");
    document.getElementById("aucune").hidden = n > 0;
    const resume = document.getElementById("resume-filtres");
    if (resume) resume.textContent = `Filtres (${f.metiers.size} métier${f.metiers.size > 1 ? "s" : ""}, ${n} offre${n > 1 ? "s" : ""}`
      + (f.qualite.size ? `, ${nEcartees} écartée${nEcartees > 1 ? "s" : ""} pour qualité)` : ")");
    // Plus rien de sélectionné : le message dit « recochez un métier », le panneau replié
    // doit donc s'ouvrir. Sinon la page réclame une action dont elle cache les cases.
    if (n === 0) { const d = document.querySelector("details.carte"); if (d) d.open = true; }

    // Mémorisation des quatre filtres ensemble : ils suivent d'une page à l'autre.
    try { localStorage.setItem("metiers-filtres", JSON.stringify({ metiers: [...f.metiers], contrats: [...f.contrats], niveaux: [...f.niveaux], qualite: [...f.qualite], sources: [...f.sources] })); } catch (e) {}

    Commun.n = n;
    Commun.rendre(offres, D);
    if (!Commun.anime) { Commun.anime = true; document.querySelectorAll(".chiffre b").forEach(compterJusqua); reveler(); }
  },

  /* rendre(offres, D) : rappelée au chargement puis à chaque changement de filtre.
     initier(D) : facultatif, une seule fois, avant le premier rendu. */
  demarrer(rendre, initier) {
    Commun.rendre = rendre;
    poserNavEtFiltres();
    // Amorce : 7 Ko pour la ligne d'en-tête, affichée avant l'arrivée du gros fichier des offres.
    fetch("data/entete.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(e => {
      const sous = document.getElementById("sous");
      if (e && sous && !D) sous.innerHTML = ligneSous({ ...e, offres: { length: e.n } }) + ` <span class="note">· chargement des offres…</span>`;
    }).catch(() => {});
    // GitHub Pages met le JSON en cache 10 minutes : on le redemande frais à chaque chargement.
    fetch("data/resume.json", { cache: "no-cache" }).then(r => r.json()).then(d => {
      if (!d.metiers || !d.offres) throw new Error("ancien format de resume.json — rechargez la page (Ctrl+F5)");
      D = d;
      Commun.D = d;
      Commun.lib = Object.fromEntries(d.metiers.map(m => [m.code, m]));
      marquerDoublons(d.offres);
      if (Array.isArray(d.niveaux) && d.niveaux.length) NIVEAUX = d.niveaux.filter(x => Array.isArray(x) && x.length === 2);
      if (Array.isArray(d.formations) && d.formations.length) FORMATIONS = d.formations;

      const sous = document.getElementById("sous");
      if (sous) sous.innerHTML = ligneSous(d);

      // Données anciennes : on le dit tout de suite, sinon « moins de 7 jours » ou « nouvelles » paraissent vides sans raison.
      const retard = Math.floor((Date.now() - new Date(d.date + "T12:00:00")) / 864e5);
      if (sous && retard > 2 && !document.getElementById("alerte-donnees")) sous.insertAdjacentHTML("afterend",
        `<p class="alerte-donnees" id="alerte-donnees" role="status">Les offres France Travail et Adzuna datent du <b>${dateFr(d.date)}</b> (il y a ${retard} jours) : la mise à jour quotidienne est en pause. Les sites étrangers ont pu être relevés plus récemment.</p>`);

      let memo = null;
      try { memo = JSON.parse(localStorage.getItem("metiers-filtres")); } catch (e) {}
      if (!memo) { try { const vieux = JSON.parse(localStorage.getItem("metiers-coches")); if (Array.isArray(vieux)) memo = { metiers: vieux }; } catch (e) {} }
      const memoA = (cle, defaut) => (memo && Array.isArray(memo[cle])) ? memo[cle] : defaut;

      // --- Filtre métiers, par groupe ---
      const groupes = [...new Set(d.metiers.map(m => m.groupe))];
      const memoM = memo && Array.isArray(memo.metiers) ? memo.metiers : null;
      document.getElementById("metiers").innerHTML = groupes.map(g => `<h3 class="groupe-metier" style="color:${COULEURS[g] || ""}">${g}</h3>` +
        d.metiers.filter(m => m.groupe === g).map(m =>
          `<label><input type="checkbox" value="${m.code}" data-groupe="${m.groupe}" ${(memoM ? memoM.includes(m.code) : m.coche) ? "checked" : ""}> ${m.libelle} <small>${m.code} · ${m.actives}</small></label>`).join("")).join("");
      // Une case par groupe : cocher/décocher le groupe entier, cumulables ; état intermédiaire si le groupe est partiel.
      document.getElementById("groupes").innerHTML = groupes.map(g =>
        `<label style="color:${COULEURS[g] || ""}"><input type="checkbox" data-groupe-case="${g}"> ${g}</label>`).join("");
      const majGroupes = () => document.querySelectorAll("[data-groupe-case]").forEach(c => {
        const cases = [...document.querySelectorAll(`#metiers input[data-groupe="${c.dataset.groupeCase}"]`)];
        const k = cases.filter(i => i.checked).length;
        c.checked = cases.length > 0 && k === cases.length; c.indeterminate = k > 0 && k < cases.length;
      });
      document.querySelectorAll("[data-groupe-case]").forEach(c => c.addEventListener("change", () => {
        document.querySelectorAll(`#metiers input[data-groupe="${c.dataset.groupeCase}"]`).forEach(i => { i.checked = c.checked; });
        majGroupes(); Commun.rafraichir();
      }));
      document.getElementById("metiers").addEventListener("change", () => { majGroupes(); Commun.rafraichir(); });
      document.querySelectorAll(".boutons button[data-groupe]").forEach(b => b.addEventListener("click", () => {
        document.querySelectorAll("#metiers input").forEach(i => { i.checked = b.dataset.groupe === "tous"; });
        majGroupes(); Commun.rafraichir();
      }));
      majGroupes();

      // --- Filtre type de contrat ---
      const memoC = memoA("contrats", CONTRATS.map(x => x[0]));
      document.getElementById("f-contrats").innerHTML = CONTRATS.map(([k, l]) =>
        `<label><input type="checkbox" value="${k}" ${memoC.includes(k) ? "checked" : ""}> ${l} <small id="nb-c-${k}"></small></label>`).join("");
      // --- Filtre niveau de poste ---
      const memoN = memoA("niveaux", NIVEAUX.map(x => x[0]));
      document.getElementById("f-niveaux").innerHTML = NIVEAUX.map(([k, l]) =>
        `<label><input type="checkbox" value="${k}" ${memoN.includes(k) ? "checked" : ""}> <i class="pastille" style="background:${COUL_NIV[k]}"></i> ${l} <small id="nb-n-${k}"></small></label>`).join("");
      // --- Filtre source : toutes cochées par défaut ---
      const presentes = SOURCES.filter(k => d.offres.some(o => srcOffre(o) === k));
      const memoS = memoA("sources", presentes);
      document.getElementById("f-sources").innerHTML = SOURCES.map((k, i) => presentes.includes(k)
        ? `<label><input type="checkbox" value="${k}" ${memoS.includes(k) ? "checked" : ""}> ${k} <small id="nb-s-${i}"></small></label>`
        // Une source absente du résumé reste « cochée » en silence, pour qu'elle apparaisse quand elle arrive.
        : `<input type="checkbox" value="${k}" checked hidden>`).join("");
      document.getElementById("f-sources").addEventListener("change", Commun.rafraichir);
      document.getElementById("f-contrats").addEventListener("change", Commun.rafraichir);
      document.getElementById("f-niveaux").addEventListener("change", Commun.rafraichir);
      // --- Filtre qualité des annonces : tout décoché par défaut ---
      const memoQ = memoA("qualite", []);
      document.getElementById("f-qualite").innerHTML = QUALITE.map(([g, criteres]) => `<h3 class="groupe-metier">${g}</h3>` +
        criteres.map(([k, l]) =>
          `<label><input type="checkbox" value="${k}" ${memoQ.includes(k) ? "checked" : ""}> ${l} <small id="nb-q-${k}"></small></label>`).join("")).join("");
      document.getElementById("f-qualite").addEventListener("change", Commun.rafraichir);
      document.querySelectorAll("#boutons-qualite button").forEach(b => b.addEventListener("click", () => {
        document.querySelectorAll("#f-qualite input").forEach(i => { i.checked = b.dataset.qualite === "completes" && QUALITE_COMPLETES.includes(i.value); });
        Commun.rafraichir();
      }));

      if (initier) initier(d);
      Commun.rafraichir();
    }).catch(e => { const s = document.getElementById("sous"); if (s) s.textContent = "Impossible de lire data/resume.json : " + e; });
  },
};

/* Ergonomie : bouton « haut de page » sur les longues pages. */
(() => {
  const b = document.createElement("button");
  b.className = "haut-page"; b.type = "button"; b.setAttribute("aria-label", "Revenir en haut de la page"); b.textContent = "↑";
  b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(b));
  window.addEventListener("scroll", () => b.classList.toggle("vu", scrollY > 900), { passive: true });
})();

/* Hors connexion et rechargements plus rapides (sw.js). Pas dans l'aperçu Claude ni en local de fichier. */
if ("serviceWorker" in navigator && location.protocol === "https:" && /github\.io$/.test(location.hostname))
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
