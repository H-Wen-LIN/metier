/* ============================================================
   espace.js — le ciel de fond, dessiné en code (aucune image).
   - la Voie lactée : une bande de dizaines de milliers de micro-étoiles, un bulbe chaud,
     des nuages de poussière sombres ; peinte une fois par taille d'écran, puis seulement recopiée ;
   - des étoiles fines qui scintillent, les plus brillantes avec des aigrettes à six branches
     (comme sur les images de James Webb) ;
   - de rares étoiles filantes, au trait fin.
   Une toile fixe derrière la page ; pause si l'onglet est caché ; image fixe si l'on demande
   moins de mouvement ; masquée en thème clair (commun.css).
   ============================================================ */
(() => {
  const toile = document.createElement("canvas");
  toile.id = "espace"; toile.setAttribute("aria-hidden", "true");
  document.body.prepend(toile);
  const ctx = toile.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let L, H, ciel, etoiles = [], filantes = [], defil = 0;

  // Générateur pseudo-aléatoire à graine : le ciel est le même à chaque visite.
  let graine = 42;
  const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0, v = 0; while (!u) u = alea(); while (!v) v = alea(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // La Voie lactée, peinte une fois. Bande diagonale ; « along » le long de la bande, « across » en travers.
  function peindreCiel() {
    graine = 42;
    const c = document.createElement("canvas"); c.width = L; c.height = Math.round(H * 1.3);
    const g = c.getContext("2d"), Hc = c.height;
    const angle = -0.42, cx = L * .5, cy = Hc * .45, long = Math.hypot(L, Hc) * .75;
    const pos = (along, across) => [cx + Math.cos(angle) * along - Math.sin(angle) * across, cy + Math.sin(angle) * along + Math.cos(angle) * across];

    // 1. Lueur diffuse : chaude au bulbe, froide aux bords.
    for (let i = 0; i < 60; i++) {
      const along = (alea() - .5) * long * 1.6, near = Math.exp(-((along - long * .12) ** 2) / (2 * (long * .22) ** 2));
      const [x, y] = pos(along, gauss() * 40);
      const r = 90 + alea() * 160;
      const halo = g.createRadialGradient(x, y, 0, x, y, r);
      halo.addColorStop(0, near > .5 ? `rgba(255,214,170,${.05 * near})` : "rgba(170,190,255,.025)");
      halo.addColorStop(1, "transparent");
      g.fillStyle = halo; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 2. Poussière d'étoiles : très dense au centre de la bande, éparse ailleurs.
    const n = Math.min(30000, Math.round(L * Hc / 40));   // assez dense à l'œil, deux fois moins de calcul
    for (let i = 0; i < n; i++) {
      const along = (alea() - .5) * long * 1.7, largeur = 55 + 35 * Math.exp(-((along - long * .12) ** 2) / (2 * (long * .25) ** 2));
      const across = gauss() * largeur * (alea() < .25 ? 2.6 : 1);
      const [x, y] = pos(along, across);
      const b = alea(), a = (.18 + .5 * b * b) * Math.exp(-(across * across) / (2 * (largeur * 2.2) ** 2));
      const chaud = alea() < .35 && Math.abs(across) < largeur;
      g.fillStyle = chaud ? `rgba(255,226,196,${a})` : `rgba(220,230,255,${a})`;
      g.fillRect(x, y, b > .97 ? 1.2 : .7, b > .97 ? 1.2 : .7);
    }
    // 3. Nuages de poussière sombres le long de l'axe (flou appliqué une seule fois).
    g.save(); g.filter = "blur(9px)"; g.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 26; i++) {
      const along = (alea() - .5) * long * 1.3, [x, y] = pos(along, gauss() * 14);
      g.fillStyle = `rgba(0,0,0,${.25 + alea() * .35})`;
      g.beginPath(); g.ellipse(x, y, 40 + alea() * 120, 6 + alea() * 14, angle + (alea() - .5) * .4, 0, 7); g.fill();
    }
    g.restore();
    return c;
  }

  function dimensionner() {
    // Les étoiles fines restent nettes sur écran Retina ; la Voie lactée, déjà floue, reste en résolution 1.
    L = innerWidth; H = innerHeight;
    toile.width = L; toile.height = H;
    ciel = peindreCiel();
    graine = 7;
    const n = Math.min(420, Math.round(L * H / 3500));
    etoiles = Array.from({ length: n }, () => {
      const b = alea() ** 3;                                   // beaucoup de faibles, très peu de brillantes
      const t = alea();
      return { x: alea() * L, y: alea() * H * 1.5, prof: b > .5 ? 2 : b > .1 ? 1 : 0, eclat: b, r: .35 + b * 1.1,
               teinte: t < .18 ? "255,214,180" : t < .4 ? "200,218,255" : "255,255,255",
               phase: alea() * 6.28, vit: .4 + alea() * 1.6, aigrette: b > .6 };
    });
  }

  // Aigrettes à six branches, très fines, comme les étoiles des images de James Webb.
  function aigrette(x, y, lg, a, teinte) {
    ctx.lineWidth = .5;
    for (let k = 0; k < 3; k++) {
      const ang = k * Math.PI / 3 + Math.PI / 2, dx = Math.cos(ang) * lg, dy = Math.sin(ang) * lg;
      const gr = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
      gr.addColorStop(0, "transparent"); gr.addColorStop(.5, `rgba(${teinte},${a})`); gr.addColorStop(1, "transparent");
      ctx.strokeStyle = gr; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    }
  }

  // 30 images par seconde suffisent à un scintillement lent : moitié moins de travail pour le processeur.
  let derniere = 0;
  function image(ms) {
    if (!calme && ms - derniere < 33) { requestAnimationFrame(image); return; }
    derniere = ms;
    const t = ms / 1000;
    ctx.clearRect(0, 0, L, H);
    ctx.drawImage(ciel, 0, -defil * .05 % (ciel.height - H || 1));
    for (const e of etoiles) {
      const y = ((e.y - defil * [.03, .07, .12][e.prof]) % (H * 1.5) + H * 1.5) % (H * 1.5);
      if (y > H) continue;
      const a = calme ? .7 : (.45 + .55 * e.eclat) * (.7 + .3 * Math.sin(t * e.vit + e.phase));
      ctx.fillStyle = `rgba(${e.teinte},${a})`;
      ctx.beginPath(); ctx.arc(e.x, y, e.r, 0, 7); ctx.fill();
      if (e.aigrette) {
        const halo = ctx.createRadialGradient(e.x, y, 0, e.x, y, e.r * 6);
        halo.addColorStop(0, `rgba(${e.teinte},${a * .35})`); halo.addColorStop(1, "transparent");
        ctx.fillStyle = halo; ctx.fillRect(e.x - e.r * 6, y - e.r * 6, e.r * 12, e.r * 12);
        aigrette(e.x, y, 8 + e.eclat * 16, a * .55, e.teinte);
      }
    }
    if (!calme && Math.random() < .0025 && filantes.length < 1)
      filantes.push({ x: Math.random() * L * .7, y: Math.random() * H * .35, vx: 7 + Math.random() * 5, vy: 2.5 + Math.random() * 2, vie: 1 });
    filantes = filantes.filter(f => (f.vie -= .016) > 0);
    for (const f of filantes) {
      f.x += f.vx; f.y += f.vy;
      const g = ctx.createLinearGradient(f.x, f.y, f.x - f.vx * 14, f.y - f.vy * 14);
      g.addColorStop(0, `rgba(255,255,255,${f.vie * .9})`); g.addColorStop(1, "transparent");
      ctx.strokeStyle = g; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 14, f.y - f.vy * 14); ctx.stroke();
    }
    if (!calme) requestAnimationFrame(image);
  }

  // Le ciel est peint après l'affichage de la page : le texte apparaît d'abord, le décor ensuite.
  const demarrer = () => { dimensionner(); requestAnimationFrame(image); };
  if (document.readyState === "complete") setTimeout(demarrer, 50); else addEventListener("load", () => setTimeout(demarrer, 50), { once: true });
  // Sur téléphone, la barre d'adresse qui se replie change la hauteur : on ne repeint que si la largeur change.
  let attente, largeur = innerWidth;
  addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => { if (innerWidth !== largeur || innerHeight > H) { largeur = innerWidth; dimensionner(); } }, 200); });
  addEventListener("scroll", () => { defil = scrollY; if (calme && ciel) requestAnimationFrame(image); }, { passive: true });
})();
