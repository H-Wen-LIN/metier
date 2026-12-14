/* ============================================================
   espace.js — le fond spatial animé, dessiné en code (aucune image).
   - étoiles sur trois profondeurs : scintillement, parallaxe au défilement ;
   - étoiles filantes de temps en temps ;
   - une planète : texture de surface procédurale qui tourne, face nocturne, halo d'atmosphère.
   Une seule toile fixe derrière la page. Pause quand l'onglet est caché (requestAnimationFrame),
   image fixe si l'on demande moins de mouvement ; masquée en thème clair (voir commun.css).
   ============================================================ */
(() => {
  const toile = document.createElement("canvas");
  toile.id = "espace"; toile.setAttribute("aria-hidden", "true");
  document.body.prepend(toile);
  const ctx = toile.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let L, H, etoiles = [], filantes = [], planete, defil = 0;

  // Bruit de valeur lissé : base de la texture de la planète (calculée une fois).
  function bruit(largeur, hauteur, graine) {
    let s = graine; const alea = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const grille = (n) => Array.from({ length: n * n }, alea);
    const octave = (taille, poids, g) => (x, y) => {
      const fx = x * taille, fy = y * taille, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const v = (i, j) => g[((j % taille + taille) % taille) * taille + ((i % taille + taille) % taille)];
      const lisse = t => t * t * (3 - 2 * t), a = lisse(tx), b = lisse(ty);
      return poids * ((v(x0, y0) * (1 - a) + v(x0 + 1, y0) * a) * (1 - b) + (v(x0, y0 + 1) * (1 - a) + v(x0 + 1, y0 + 1) * a) * b);
    };
    const octaves = [[4, .5], [8, .25], [16, .15], [32, .1]].map(([t, p]) => octave(t, p, grille(t)));
    const out = new Float32Array(largeur * hauteur);
    for (let y = 0; y < hauteur; y++) for (let x = 0; x < largeur; x++) {
      let v = 0; for (const o of octaves) v += o(x / largeur, y / hauteur);
      out[y * largeur + x] = v;
    }
    return out;
  }

  // Texture équirectangulaire : océans profonds, continents, banquises, nuages. Deux fois la largeur pour boucler.
  function texturePlanete() {
    const W = 1024, Hh = 512, sol = bruit(W, Hh, 7), nuages = bruit(W, Hh, 91);
    const c = document.createElement("canvas"); c.width = W * 2; c.height = Hh;
    const img = c.getContext("2d").createImageData(W * 2, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W * 2; x++) {
      const i = y * W + (x % W), h = sol[i], lat = Math.abs(y / Hh - .5) * 2, n = nuages[i];
      let r, g, b;
      if (lat > .86 - h * .15) { r = 225; g = 235; b = 245; }                         // banquise
      else {
        const p = Math.min(1, h / .5), oc = [12 + 20 * p, 34 + 50 * p, 78 + 70 * p];                // océan
        const q = Math.min(1, Math.max(0, (h - .53) / .3)), te = [70 + 70 * q, 95 + 30 * q, 55 + 20 * q]; // terres
        const m = Math.min(1, Math.max(0, (h - .495) / .03));                                      // côte douce
        r = oc[0] + (te[0] - oc[0]) * m; g = oc[1] + (te[1] - oc[1]) * m; b = oc[2] + (te[2] - oc[2]) * m;
      }
      const nu = Math.max(0, (n - .52) * 3.2);                                         // voile nuageux
      r += (240 - r) * Math.min(.85, nu); g += (244 - g) * Math.min(.85, nu); b += (250 - b) * Math.min(.85, nu);
      const k = (y * W * 2 + x) * 4; img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
    }
    c.getContext("2d").putImageData(img, 0, 0);
    return c;
  }

  function dimensionner() {
    // Résolution 1 : le fond n'a pas besoin de la finesse Retina, et ça divise le travail par 4.
    L = toile.width = innerWidth; H = toile.height = innerHeight;
    const densite = Math.min(520, Math.round(L * H / 2600));
    etoiles = Array.from({ length: densite }, () => {
      const prof = Math.random() < .6 ? 0 : Math.random() < .7 ? 1 : 2;     // 0 loin … 2 proche
      const t = Math.random();                                                // température : bleutée, blanche ou orangée
      return { x: Math.random() * L, y: Math.random() * H * 1.6, prof, r: [.5, .9, 1.5][prof] * (.7 + Math.random() * .6),
               teinte: t < .15 ? "255,210,170" : t < .35 ? "190,210,255" : "255,255,255", phase: Math.random() * 6.28, vit: .5 + Math.random() * 2 };
    });
    const r = Math.max(140, Math.min(L, H) * .3);
    planete = planete && planete.r === r ? planete : { r, tex: planete ? planete.tex : texturePlanete() };
  }

  function dessinerPlanete(t) {
    const { r, tex } = planete, cx = L - r * .3, cy = H - r * .2 - defil * .04;   // coin bas droit, à demi hors écran
    if (cy - r * 1.3 > H) return;
    // Halo d'atmosphère.
    const halo = ctx.createRadialGradient(cx, cy, r * .92, cx, cy, r * 1.35);
    halo.addColorStop(0, "rgba(110,170,255,.3)"); halo.addColorStop(.35, "rgba(90,120,255,.12)"); halo.addColorStop(1, "transparent");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, 7); ctx.fill();
    // Surface : la texture défile derrière un masque circulaire (rotation de la planète).
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
    const largeur = r * 4, decal = (t * 4) % (largeur / 2);
    ctx.globalAlpha = .55; ctx.imageSmoothingQuality = "high"; ctx.drawImage(tex, cx - r - decal, cy - r, largeur, r * 2); ctx.globalAlpha = 1;
    // Relief sphérique : bords assombris (limbe), puis face nocturne avec terminateur doux.
    const limbe = ctx.createRadialGradient(cx - r * .3, cy - r * .3, r * .1, cx, cy, r);
    limbe.addColorStop(0, "rgba(255,255,255,.08)"); limbe.addColorStop(.75, "rgba(0,0,20,.15)"); limbe.addColorStop(1, "rgba(0,0,20,.75)");
    ctx.fillStyle = limbe; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const nuit = ctx.createLinearGradient(cx - r * .9, cy - r * .9, cx + r * .6, cy + r * .6);
    nuit.addColorStop(0, "rgba(4,6,18,0)"); nuit.addColorStop(.45, "rgba(4,6,18,.15)"); nuit.addColorStop(.75, "rgba(4,6,18,.85)"); nuit.addColorStop(1, "rgba(4,6,18,.97)");
    ctx.fillStyle = nuit; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    // Liseré lumineux côté soleil.
    ctx.strokeStyle = "rgba(150,200,255,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r - 1, Math.PI * .95, Math.PI * 1.75); ctx.stroke();
  }

  function image(ms) {
    const t = ms / 1000;
    ctx.clearRect(0, 0, L, H);
    for (const e of etoiles) {
      const y = ((e.y - defil * [.02, .06, .12][e.prof]) % (H * 1.6) + H * 1.6) % (H * 1.6);
      if (y > H) continue;
      const a = calme ? .8 : .55 + .45 * Math.sin(t * e.vit + e.phase);
      ctx.fillStyle = `rgba(${e.teinte},${a})`;
      ctx.beginPath(); ctx.arc(e.x, y, e.r, 0, 7); ctx.fill();
      if (e.prof === 2 && a > .9) {           // les plus proches brillent en croix quand elles scintillent
        ctx.strokeStyle = `rgba(${e.teinte},${(a - .9) * 3})`; ctx.lineWidth = .6;
        ctx.beginPath(); ctx.moveTo(e.x - 5, y); ctx.lineTo(e.x + 5, y); ctx.moveTo(e.x, y - 5); ctx.lineTo(e.x, y + 5); ctx.stroke();
      }
    }
    if (!calme && Math.random() < .004 && filantes.length < 2)
      filantes.push({ x: Math.random() * L * .8, y: Math.random() * H * .4, vx: 9 + Math.random() * 6, vy: 3 + Math.random() * 3, vie: 1 });
    filantes = filantes.filter(f => (f.vie -= .02) > 0);
    for (const f of filantes) {
      f.x += f.vx; f.y += f.vy;
      const g = ctx.createLinearGradient(f.x, f.y, f.x - f.vx * 10, f.y - f.vy * 10);
      g.addColorStop(0, `rgba(255,255,255,${f.vie})`); g.addColorStop(1, "transparent");
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - f.vx * 10, f.y - f.vy * 10); ctx.stroke();
    }
    dessinerPlanete(calme ? 0 : t);
    if (!calme) requestAnimationFrame(image);
  }

  dimensionner();
  let attente; addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(dimensionner, 150); });
  addEventListener("scroll", () => { defil = scrollY; if (calme) requestAnimationFrame(image); }, { passive: true });
  requestAnimationFrame(image);
})();
