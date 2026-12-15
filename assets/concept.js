/* ============================================================
   concept.js — le « film » de l'accueil, en 4 plans (≈ 16 s, en boucle).
   Tout ce qui s'affiche vient des données du jour (data/resume.json) :
   vrais intitulés, vrais comptes après chaque filtre, vraie fiche d'offre.
   Rien n'est inventé ; si une donnée manque, le plan s'adapte.
   Concept.lancer(boite, D) — appelé une fois par index.html.
   ============================================================ */
const Concept = (() => {
  const DRAPEAUX = { "France": "🇫🇷", "Royaume-Uni": "🇬🇧", "États-Unis": "🇺🇸", "Canada": "🇨🇦", "Australie": "🇦🇺", "Inde": "🇮🇳",
    "Pologne": "🇵🇱", "Brésil": "🇧🇷", "Espagne": "🇪🇸", "Allemagne": "🇩🇪", "Belgique": "🇧🇪", "Suisse": "🇨🇭", "Tunisie": "🇹🇳",
    "Roumanie": "🇷🇴", "Argentine": "🇦🇷", "Portugal": "🇵🇹" };
  const paysDe = o => { const s = srcOffre(o), m = s.match(/\(([^)]+)\)$/) || s.match(/^Adzuna (.+)$/); return m ? m[1] : "France"; };
  const nb = n => n.toLocaleString("fr-FR");
  const PLANS = [
    ["Des offres partout dans le monde", "chaque site d'emploi publie les siennes"],
    ["Réunies ici, chaque matin", "une seule liste, mise à jour automatiquement"],
    ["Vous gardez ce qui vous va", "pays, contrat, niveau, salaire : en un clic"],
    ["Et vous savez tout avant de postuler", "exigences, lieu, salaire — puis le lien vers l'annonce"],
  ];
  const DUREES = [3600, 3400, 4400, 4800];

  function lancer(boite, D) {
    if (!boite || !D || !D.offres || !D.offres.length) return;
    const offres = D.offres;
    const pays = compter(offres, paysDe);
    const sources = new Set(offres.map(srcOffre)).size;

    // Plan 1 : trois rangées d'intitulés réels, pays mélangés.
    const parPays = new Map();
    offres.forEach(o => { const p = paysDe(o); if (!parPays.has(p)) parPays.set(p, []); if (parPays.get(p).length < 12 && o.intitule && o.intitule.length < 70) parPays.get(p).push(o); });
    const melange = []; for (let i = 0; i < 12; i++) for (const l of parPays.values()) if (l[i]) melange.push(l[i]);
    const rangee = k => { const l = melange.filter((_, i) => i % 3 === k).slice(0, 18);
      const h = l.map(o => `<span class="puce-offre">${DRAPEAUX[paysDe(o)] || "🌐"} ${esc(court(o.intitule, 46))}</span>`).join("");
      return `<div class="defile d${k}"><div>${h}${h}</div></div>`; };

    // Plan 3 : les filtres appliqués un à un, avec le vrai nombre restant à chaque étape.
    const etapes = [["Tous pays", offres]];
    let lot = offres.filter(o => paysDe(o) === "France"); etapes.push(["🇫🇷 France", lot]);
    const alt = lot.filter(o => familleContrat(o) === "alt"); if (alt.length >= 5) { lot = alt; etapes.push(["Alternance", lot]); }
    const deb = lot.filter(debutantAccepte); if (deb.length >= 3) { lot = deb; etapes.push(["Débutant accepté", lot]); }
    const sal = lot.filter(o => o.smin != null); if (sal.length >= 1) { lot = sal; etapes.push(["Salaire affiché", lot]); }

    // Plan 4 : une vraie offre complète (compétences, salaire, formation), de préférence dans le dernier lot.
    const complete = o => o.smin != null && o.competences && o.competences.length >= 3 && o.formation && o.entreprise && o.url;
    const fiche = lot.find(complete) || offres.find(complete) || offres[0];

    boite.innerHTML = `
      <div class="film" aria-hidden="true">
        <div class="plan p0">${rangee(0)}${rangee(1)}${rangee(2)}
          <div class="pays-defile">${pays.map(([p, k]) => `<span>${DRAPEAUX[p] || ""} ${esc(p)} <b>${nb(k)}</b></span>`).join("")}</div></div>
        <div class="plan p1"><div class="noyau"><b data-compte>0</b><span>offres réunies</span>
          <div class="trio"><span><b>${sources}</b> sources</span><span><b>${pays.length}</b> pays</span><span><b>1</b> seul site</span></div></div></div>
        <div class="plan p2"><div class="puces-filtres">${etapes.slice(1).map(([l]) => `<span class="puce-filtre">${l}</span>`).join("")}</div>
          <div class="reste"><b class="reste-n">${nb(offres.length)}</b><span>offres</span></div>
          <div class="mini-liste">${lot.slice(0, 3).map(o => `<div>${esc(court(o.intitule, 52))}<small>${esc(o.entreprise || "employeur non précisé")} · ${esc(o.lieu || paysDe(o))}</small></div>`).join("")}</div></div>
        <div class="plan p3"><div class="fiche-film">
          <div class="ff-tete"><b>${esc(court(fiche.intitule, 70))}</b><small>${esc(fiche.entreprise || "employeur non précisé")} · ${esc(fiche.lieu || paysDe(fiche))}</small></div>
          <div class="ff-tags"><span>${esc(libContratOffre(fiche))}</span>${salaireCourt(fiche) ? `<span class="ff-sal">${esc(salaireCourt(fiche))}</span>` : ""}${fiche.formation ? `<span>${esc(fiche.formation)}</span>` : ""}<span>${esc(trancheExp(fiche))}</span></div>
          ${fiche.competences && fiche.competences.length ? `<ul>${fiche.competences.slice(0, 3).map(c => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
          <span class="ff-bouton">Postuler sur ${esc(srcOffre(fiche))} ↗</span></div></div>
      </div>
      <div class="legende-film"><em></em><small></small></div>
      <div class="etapes">${PLANS.map((p, j) => `<i role="button" tabindex="0" aria-label="Plan ${j + 1} : ${p[0]}"></i>`).join("")}</div>
      <button class="rejouer" type="button" aria-label="Mettre l'animation en pause">❚❚</button>`;

    const film = boite.querySelector(".film"), plans = [...boite.querySelectorAll(".plan")], barres = [...boite.querySelectorAll(".etapes i")];
    const leg = boite.querySelector(".legende-film"), bouton = boite.querySelector(".rejouer");
    const resteN = boite.querySelector(".reste-n"), puces = [...boite.querySelectorAll(".puce-filtre")], noyau = boite.querySelector("[data-compte]");
    let i = -1, minuteries = [], pause = false;
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function compte(el, de, a, duree) {
      if (calme) { el.textContent = nb(a); return; }
      const t0 = performance.now();
      const pas = t => { const x = Math.min(1, (t - t0) / duree), e = 1 - Math.pow(1 - x, 3); el.textContent = nb(Math.round(de + (a - de) * e)); if (x < 1) requestAnimationFrame(pas); };
      requestAnimationFrame(pas);
    }
    const arreter = () => { minuteries.forEach(clearTimeout); minuteries = []; };
    function montrer(k) {
      i = k; arreter();
      plans.forEach((p, j) => p.classList.toggle("on", j === k));
      barres.forEach((b, j) => { b.classList.remove("on"); b.classList.toggle("fait", j < k); b.style.setProperty("--d", DUREES[j] + "ms"); });
      void boite.offsetWidth; barres[k].classList.add("on");
      leg.querySelector("em").textContent = PLANS[k][0]; leg.querySelector("small").textContent = PLANS[k][1];
      leg.classList.remove("on"); void leg.offsetWidth; leg.classList.add("on");
      film.dataset.plan = k;
      if (k === 1) compte(noyau, 0, offres.length, 1600);
      if (k === 2) {
        puces.forEach(p => p.classList.remove("on")); resteN.textContent = nb(offres.length);
        let avant = offres.length;
        etapes.slice(1).forEach(([, l], j) => minuteries.push(setTimeout(() => { puces[j].classList.add("on"); compte(resteN, avant, l.length, 600); avant = l.length; }, 450 + j * 800)));
      }
      if (!pause) minuteries.push(setTimeout(() => montrer((k + 1) % PLANS.length), DUREES[k]));
    }
    bouton.addEventListener("click", () => {
      pause = !pause; boite.classList.toggle("en-pause", pause);
      bouton.textContent = pause ? "▶" : "❚❚"; bouton.setAttribute("aria-label", pause ? "Reprendre l'animation" : "Mettre l'animation en pause");
      if (pause) arreter(); else montrer((i + 1) % PLANS.length);
    });
    barres.forEach((b, j) => { b.addEventListener("click", () => montrer(j)); b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); montrer(j); } }); });
    // Hors de l'écran : on ne joue pas (batterie), on reprend au retour.
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) { arreter(); boite.classList.add("hors-champ"); }
      else if (i < 0 || boite.classList.contains("hors-champ")) { boite.classList.remove("hors-champ"); if (!pause) montrer(i < 0 ? 0 : i); else if (i < 0) montrer(0); }
    }).observe(boite);
    else montrer(0);
  }
  return { lancer };
})();
