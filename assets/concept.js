/* ============================================================
   concept.js — l'animation d'accueil qui explique le site, en trois temps :
     1. des offres partent des sites d'emploi de nombreux pays ;
     2. elles convergent vers ce site, qui les réunit et les filtre chaque jour ;
     3. elles ressortent vers ce que vous en faites : chercher, suivre, postuler.
   Canvas 2D, sans bibliothèque. S'arrête hors écran ; image fixe si l'on demande moins de mouvement.
   Appel : Concept.lancer(conteneur, { pays: [...], offres: n, sources: n })
   ============================================================ */
const Concept = (() => {
  const ETAPES = [
    ["Des offres partout dans le monde", "{sources} sources, {pays} pays, des milliers d'annonces éparpillées"],
    ["Réunies ici, chaque matin", "{offres} offres marketing collectées, triées, débarrassées des doublons et des annonces périmées"],
    ["Vous gardez l'essentiel", "cherchez, mettez une étoile, suivez vos candidatures, postulez sur le site d'origine"],
  ];
  const SORTIES = ["🔎 Chercher", "★ Suivre", "↗ Postuler"];

  function lancer(boite, infos) {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    const legende = document.createElement("div"); legende.className = "legende-concept";
    const etapes = document.createElement("div"); etapes.className = "etapes"; etapes.innerHTML = "<i></i><i></i><i></i>";
    boite.append(canvas, legende, etapes);
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let L = 0, H = 0, ratio = 1, noeuds = [], hub = null, cibles = [], parts = [], etape = -1, t0 = performance.now(), visible = true, actif = false;
    const couleur = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

    function dimensionner() {
      ratio = Math.min(2, window.devicePixelRatio || 1);
      L = boite.clientWidth; H = canvas.clientHeight || 360;
      canvas.width = L * ratio; canvas.height = H * ratio; ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const etroit = L < 600, haut = 30, bas = H - 90;
      // Pays sur un arc à gauche, le site au centre, les trois usages à droite.
      const liste = infos.pays.slice(0, etroit ? 7 : 12);
      noeuds = liste.map((p, i) => {
        const a = liste.length > 1 ? i / (liste.length - 1) : .5;
        return { nom: p, x: (etroit ? 78 : L * .1) + Math.sin(a * Math.PI) * L * (etroit ? .04 : .07), y: haut + a * (bas - haut), phase: Math.random() * 6 };
      });
      hub = { x: L * (etroit ? .48 : .5), y: (haut + bas) / 2, r: etroit ? 34 : 46 };
      cibles = SORTIES.map((s, i) => ({ nom: s, x: L * (etroit ? .86 : .88), y: haut + (i + .5) * (bas - haut) / 3 }));
    }

    // Une particule suit une courbe de Bézier quadratique entre deux points.
    function nouvelle(depart, arrivee, vitesse, teinte) {
      const mx = (depart.x + arrivee.x) / 2, my = (depart.y + arrivee.y) / 2 + (Math.random() - .5) * H * .35;
      parts.push({ a: depart, c: { x: mx, y: my }, b: arrivee, t: 0, v: vitesse * (.7 + Math.random() * .6), teinte });
    }
    const point = (p, t) => ({ x: (1 - t) ** 2 * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x, y: (1 - t) ** 2 * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y });

    function texte(s) { return s.replace("{sources}", infos.sources).replace("{pays}", infos.pays.length).replace("{offres}", infos.offres.toLocaleString("fr-FR")); }
    function changerEtape(k) {
      if (k === etape) return; etape = k;
      legende.style.opacity = 0;
      setTimeout(() => { legende.innerHTML = `${ETAPES[k][0]}<small>${texte(ETAPES[k][1])}</small>`; legende.style.opacity = 1; }, calme ? 0 : 250);
      etapes.querySelectorAll("i").forEach((el, i) => el.classList.toggle("on", i <= k));
    }

    function dessiner(maintenant) {
      const temps = (maintenant - t0) / 1000, cycle = temps % 15, k = cycle < 5 ? 0 : cycle < 10 ? 1 : 2;
      changerEtape(k);
      const ac = couleur("--accent"), ac2 = couleur("--accent-2"), ac3 = couleur("--accent-3"), encre = couleur("--encre"), gris = couleur("--gris"), trait = couleur("--trait");
      ctx.clearRect(0, 0, L, H);

      // Émission : les pays envoient toujours, le site renvoie dès l'étape 2.
      if (!calme && Math.random() < (k === 0 ? .35 : .5)) nouvelle(noeuds[Math.floor(Math.random() * noeuds.length)], hub, .006, Math.random() < .5 ? ac : ac2);
      if (!calme && k >= 1 && Math.random() < (k === 2 ? .3 : .12)) nouvelle(hub, cibles[Math.floor(Math.random() * cibles.length)], .009, ac3);

      // Fils discrets pays -> site -> usages.
      ctx.lineWidth = 1; ctx.strokeStyle = trait;
      for (const n of noeuds) { ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.quadraticCurveTo((n.x + hub.x) / 2, (n.y + hub.y) / 2, hub.x, hub.y); ctx.stroke(); }
      for (const c of cibles) { ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }

      // Particules avec traînée.
      parts = parts.filter(p => p.t < 1);
      for (const p of parts) {
        p.t += p.v;
        const q = point(p, p.t), r = point(p, Math.max(0, p.t - .06));
        const g = ctx.createLinearGradient(r.x, r.y, q.x, q.y); g.addColorStop(0, "transparent"); g.addColorStop(1, p.teinte);
        ctx.strokeStyle = g; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        ctx.fillStyle = p.teinte; ctx.beginPath(); ctx.arc(q.x, q.y, 2.4, 0, 7); ctx.fill();
      }

      // Pays.
      ctx.font = `600 ${L < 600 ? 11 : 12}px Inter, system-ui, sans-serif`; ctx.textBaseline = "middle";
      for (const n of noeuds) {
        const pouls = 3 + Math.sin(temps * 2 + n.phase) * 1.2;
        ctx.fillStyle = ac2; ctx.globalAlpha = .25; ctx.beginPath(); ctx.arc(n.x, n.y, pouls + 5, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(n.x, n.y, pouls, 0, 7); ctx.fill();
        ctx.fillStyle = k === 0 ? encre : gris; ctx.textAlign = "right"; ctx.fillText(n.nom, n.x - 12, n.y);
      }

      // Le site, au centre : halo qui respire, plus fort à l'étape 2.
      const souffle = 1 + Math.sin(temps * 2.4) * .06 + (k === 1 ? .12 : 0);
      const halo = ctx.createRadialGradient(hub.x, hub.y, hub.r * .3, hub.x, hub.y, hub.r * 2.6 * souffle);
      halo.addColorStop(0, ac); halo.addColorStop(1, "transparent");
      ctx.globalAlpha = .55; ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(hub.x, hub.y, hub.r * 2.6 * souffle, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      // Aigrettes à six branches, la signature des étoiles vues par James Webb.
      ctx.save(); ctx.translate(hub.x, hub.y); ctx.rotate(temps * .05);
      for (let i = 0; i < 6; i++) {
        const long = hub.r * (i % 3 === 0 ? 4.2 : 3) * souffle, g = ctx.createLinearGradient(0, 0, long, 0);
        g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "transparent");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.lineTo(long, 0); ctx.lineTo(0, 2.2); ctx.fill(); ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
      const disque = ctx.createLinearGradient(hub.x - hub.r, hub.y - hub.r, hub.x + hub.r, hub.y + hub.r);
      disque.addColorStop(0, ac); disque.addColorStop(1, ac2);
      ctx.fillStyle = disque; ctx.beginPath(); ctx.arc(hub.x, hub.y, hub.r * souffle, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `800 ${hub.r > 40 ? 15 : 12}px "Bricolage Grotesque", Inter, sans-serif`;
      ctx.fillText("votre", hub.x, hub.y - 8); ctx.fillText("site", hub.x, hub.y + 9);

      // Les trois usages, qui s'allument à l'étape 3.
      ctx.font = `700 ${L < 600 ? 11 : 13}px Inter, system-ui, sans-serif`;
      for (const c of cibles) {
        const w = ctx.measureText(c.nom).width + (L < 600 ? 16 : 26), h = L < 600 ? 26 : 32;
        c.x = Math.min(c.x, L - w / 2 - 10);      // jamais coupée au bord droit
        ctx.globalAlpha = k === 2 ? 1 : .45;
        ctx.fillStyle = k === 2 ? ac3 : trait; ctx.beginPath(); ctx.roundRect(c.x - w / 2, c.y - h / 2, w, h, 16); ctx.fill();
        ctx.fillStyle = k === 2 ? "#fff" : encre; ctx.textAlign = "center"; ctx.fillText(c.nom, c.x, c.y + 1);
        ctx.globalAlpha = 1;
      }
      if (!calme && visible) requestAnimationFrame(dessiner); else actif = false;
    }

    function demarrer() { if (!actif) { actif = true; requestAnimationFrame(dessiner); } }
    dimensionner();
    if (calme) { changerEtape(1); dessiner(t0 + 6000); return; }    // une image fixe, l'étape du milieu
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) demarrer(); }).observe(boite);
    let attente; addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { dimensionner(); parts = []; }, 150); });
    demarrer();
  }
  return { lancer };
})();
