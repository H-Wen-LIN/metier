/* ============================================================
   concept.js — l'animation d'accueil qui explique le site, en style « fine ligne » :
   traits d'un demi-pixel, étoiles ponctuelles, orbites en pointillés, légendes en italique.
     1. les offres naissent sur les sites d'emploi de nombreux pays (des étoiles) ;
     2. elles gravitent vers ce site, qui les réunit et les trie chaque matin ;
     3. elles en repartent vers ce que vous en faites : chercher, suivre, postuler.
   Canvas 2D, sans bibliothèque, net sur écran Retina. S'arrête hors écran ; image fixe si l'on
   demande moins de mouvement.
   Appel : Concept.lancer(conteneur, { pays: [...], offres: n, sources: n })
   ============================================================ */
const Concept = (() => {
  const ETAPES = [
    ["Des offres, partout", "{sources} sources dans {pays} pays — autant de sites à surveiller"],
    ["Réunies ici, chaque matin", "{offres} offres collectées, dédoublonnées, débarrassées des annonces périmées"],
    ["Vous ne gardez que l'essentiel", "chercher · suivre ses candidatures · postuler à la source"],
  ];
  const SORTIES = ["chercher", "suivre", "postuler"];

  function lancer(boite, infos) {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    const legende = document.createElement("div"); legende.className = "legende-concept";
    const etapes = document.createElement("div"); etapes.className = "etapes"; etapes.innerHTML = "<i></i><i></i><i></i>";
    boite.append(canvas, legende, etapes);
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const OR = "232,213,163", GLACE = "200,222,255", BLANC = "255,255,255";

    let L = 0, H = 0, noeuds = [], hub = null, cibles = [], parts = [], poussiere = [], etape = -1, t0 = performance.now(), visible = true, actif = false;

    function dimensionner() {
      const ratio = Math.min(2, devicePixelRatio || 1);
      L = boite.clientWidth; H = canvas.clientHeight || 380;
      canvas.width = L * ratio; canvas.height = H * ratio; ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const etroit = L < 600, haut = 40, bas = H - 100;
      const liste = infos.pays.slice(0, etroit ? 7 : 11);
      // Les pays forment une constellation à gauche (positions légèrement irrégulières, fixes).
      noeuds = liste.map((p, i) => {
        const a = liste.length > 1 ? i / (liste.length - 1) : .5, j = Math.sin(i * 12.9898) * .5;
        return { nom: p, x: (etroit ? 70 : L * .12) + Math.sin(a * Math.PI) * L * .06 + j * 18, y: haut + a * (bas - haut), phase: i * 1.7 };
      });
      hub = { x: L * (etroit ? .5 : .52), y: (haut + bas) / 2, r: etroit ? 26 : 34 };
      cibles = SORTIES.map((s, i) => ({ nom: s, x: L * (etroit ? .84 : .87), y: haut + 20 + i * (bas - haut - 40) / 2 }));
      poussiere = Array.from({ length: Math.round(L * H / 900) }, (_, i) => ({ x: (Math.sin(i * 78.233) * .5 + .5) * L, y: (Math.sin(i * 12.989) * .5 + .5) * H, a: .1 + (Math.sin(i * 3.1) * .5 + .5) * .35 }));
    }

    function nouvelle(depart, arrivee, vitesse, teinte) {
      const mx = (depart.x + arrivee.x) / 2, my = (depart.y + arrivee.y) / 2 + (Math.random() - .5) * H * .3;
      parts.push({ a: depart, c: { x: mx, y: my }, b: arrivee, t: 0, v: vitesse * (.75 + Math.random() * .5), teinte });
    }
    const point = (p, t) => ({ x: (1 - t) ** 2 * p.a.x + 2 * (1 - t) * t * p.c.x + t * t * p.b.x, y: (1 - t) ** 2 * p.a.y + 2 * (1 - t) * t * p.c.y + t * t * p.b.y });
    const texte = s => s.replace("{sources}", infos.sources).replace("{pays}", infos.pays.length).replace("{offres}", infos.offres.toLocaleString("fr-FR"));

    function changerEtape(k) {
      if (k === etape) return; etape = k;
      legende.style.opacity = 0;
      setTimeout(() => { legende.innerHTML = `<em>${ETAPES[k][0]}</em><small>${texte(ETAPES[k][1])}</small>`; legende.style.opacity = 1; }, calme ? 0 : 300);
      etapes.querySelectorAll("i").forEach((el, i) => el.classList.toggle("on", i === k));
    }

    // Petite étoile à quatre branches, au trait fin.
    function etoile(x, y, taille, a, teinte) {
      ctx.strokeStyle = `rgba(${teinte},${a})`; ctx.lineWidth = .6;
      ctx.beginPath(); ctx.moveTo(x - taille, y); ctx.lineTo(x + taille, y); ctx.moveTo(x, y - taille); ctx.lineTo(x, y + taille); ctx.stroke();
      ctx.fillStyle = `rgba(${teinte},${a})`; ctx.beginPath(); ctx.arc(x, y, 1.2, 0, 7); ctx.fill();
    }

    function dessiner(maintenant) {
      const temps = (maintenant - t0) / 1000, cycle = temps % 18, k = cycle < 6 ? 0 : cycle < 12 ? 1 : 2;
      changerEtape(k);
      ctx.clearRect(0, 0, L, H);

      // Fond : poussière d'étoiles immobile.
      for (const p of poussiere) { ctx.fillStyle = `rgba(${BLANC},${p.a * .5})`; ctx.fillRect(p.x, p.y, .6, .6); }

      if (!calme && Math.random() < (k === 0 ? .22 : .32)) nouvelle(noeuds[Math.floor(Math.random() * noeuds.length)], hub, .005, Math.random() < .6 ? GLACE : BLANC);
      if (!calme && k >= 1 && Math.random() < (k === 2 ? .2 : .07)) nouvelle(hub, cibles[Math.floor(Math.random() * cibles.length)], .008, OR);

      // Constellation : chaque pays relié au suivant, trait très fin.
      ctx.lineWidth = .5; ctx.strokeStyle = `rgba(${BLANC},.18)`;
      ctx.beginPath(); noeuds.forEach((n, i) => i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y)); ctx.stroke();
      // Trajectoires pressenties vers le centre, en pointillés.
      ctx.setLineDash([1, 5]); ctx.strokeStyle = `rgba(${BLANC},.12)`;
      for (const n of noeuds) { ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.quadraticCurveTo((n.x + hub.x) / 2, (n.y + hub.y) / 2 - 20, hub.x, hub.y); ctx.stroke(); }
      for (const c of cibles) { ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(c.x - 10, c.y); ctx.stroke(); }
      ctx.setLineDash([]);

      // Particules : un point et une longue traînée ténue.
      parts = parts.filter(p => p.t < 1);
      for (const p of parts) {
        p.t += p.v;
        const q = point(p, p.t), r = point(p, Math.max(0, p.t - .12));
        const g = ctx.createLinearGradient(r.x, r.y, q.x, q.y); g.addColorStop(0, "transparent"); g.addColorStop(1, `rgba(${p.teinte},.9)`);
        ctx.strokeStyle = g; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.quadraticCurveTo(point(p, Math.max(0, p.t - .06)).x, point(p, Math.max(0, p.t - .06)).y, q.x, q.y); ctx.stroke();
        ctx.fillStyle = `rgba(${p.teinte},1)`; ctx.beginPath(); ctx.arc(q.x, q.y, .9, 0, 7); ctx.fill();
      }

      // Pays : étoiles fines, nom en petites capitales espacées.
      ctx.font = `500 ${L < 600 ? 9 : 10}px Inter, system-ui, sans-serif`; ctx.textBaseline = "middle"; ctx.textAlign = "right";
      for (const n of noeuds) {
        const a = .6 + .4 * Math.sin(temps * 1.6 + n.phase);
        etoile(n.x, n.y, 3.5 + a * 2, a, GLACE);
        ctx.fillStyle = `rgba(${BLANC},${k === 0 ? .85 : .45})`;
        ctx.letterSpacing = "1.5px"; ctx.fillText(n.nom.toUpperCase(), n.x - 12, n.y); ctx.letterSpacing = "0px";
      }

      // Le site : un astre au centre, trois orbites en pointillés qui tournent à des vitesses différentes.
      const intense = k === 1 ? 1 : .6;
      const halo = ctx.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, hub.r * 3);
      halo.addColorStop(0, `rgba(${OR},${.22 * intense})`); halo.addColorStop(1, "transparent");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(hub.x, hub.y, hub.r * 3, 0, 7); ctx.fill();
      [[1, 1, [2, 4]], [1.55, -.6, [1, 6]], [2.2, .35, [12, 8]]].forEach(([f, v, tirets], i) => {
        ctx.save(); ctx.translate(hub.x, hub.y); ctx.rotate(temps * v * .25); ctx.setLineDash(tirets);
        ctx.strokeStyle = `rgba(${i === 0 ? OR : BLANC},${i === 0 ? .7 : .28})`; ctx.lineWidth = .6;
        ctx.beginPath(); ctx.ellipse(0, 0, hub.r * f, hub.r * f * (i === 2 ? .42 : 1), i === 2 ? -.3 : 0, 0, 7); ctx.stroke();
        ctx.restore();
      });
      ctx.setLineDash([]);
      etoile(hub.x, hub.y, 7 + Math.sin(temps * 2) * 1.5, 1, OR);
      ctx.font = `italic 400 ${L < 600 ? 13 : 15}px "Instrument Serif", Georgia, serif`; ctx.textAlign = "center";
      ctx.fillStyle = `rgba(${OR},.95)`; ctx.fillText("votre site", hub.x, hub.y + hub.r * 2.2 * .42 + 22);

      // Usages : mot en italique, souligné d'un trait fin, qui s'allume à l'étape 3.
      ctx.textAlign = "left"; ctx.font = `italic 400 ${L < 600 ? 15 : 19}px "Instrument Serif", Georgia, serif`;
      for (const c of cibles) {
        const a = k === 2 ? 1 : .35, w = ctx.measureText(c.nom).width;
        c.x = Math.min(c.x, L - w - 14);
        etoile(c.x - 10, c.y, 3, a, OR);
        ctx.fillStyle = `rgba(${BLANC},${a})`; ctx.fillText(c.nom, c.x, c.y);
        ctx.strokeStyle = `rgba(${OR},${a * .6})`; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(c.x, c.y + 11); ctx.lineTo(c.x + w, c.y + 11); ctx.stroke();
      }
      if (!calme && visible) requestAnimationFrame(dessiner); else actif = false;
    }

    function demarrer() { if (!actif) { actif = true; requestAnimationFrame(dessiner); } }
    dimensionner();
    if (calme) { changerEtape(1); dessiner(t0 + 7000); return; }
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) demarrer(); }).observe(boite);
    let attente; addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { dimensionner(); parts = []; }, 150); });
    demarrer();
  }
  return { lancer };
})();
