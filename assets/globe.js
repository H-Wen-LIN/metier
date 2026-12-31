/* Le globe de l'accueil : chaque pays où il y a des offres s'allume, plus ou moins fort selon leur nombre.
   Survol = nom + nombre d'offres ; clic (ou clic dans la liste) = le globe tourne vers le pays et propose ses offres.
   Bibliothèques : globe.gl (three.js) + world-atlas (frontières Natural Earth 1:110 m), chargées depuis jsDelivr. */
const Globe3D = (() => {
  // Nom affiché sur le site -> nom dans world-atlas, et centre (lat, lng) pour y tourner le globe.
  const PAYS = {
    "France": ["France", 46.6, 2.4], "Royaume-Uni": ["United Kingdom", 54, -2], "États-Unis": ["United States of America", 39, -98],
    "Canada": ["Canada", 56, -100], "Australie": ["Australia", -25, 134], "Inde": ["India", 22, 79], "Pologne": ["Poland", 52, 19],
    "Brésil": ["Brazil", -10, -52], "Espagne": ["Spain", 40, -3.7], "Allemagne": ["Germany", 51, 10], "Belgique": ["Belgium", 50.6, 4.6],
    "Suisse": ["Switzerland", 46.8, 8.2], "Tunisie": ["Tunisia", 34, 9.5], "Algérie": ["Algeria", 28, 2.6], "Roumanie": ["Romania", 45.9, 25], "Argentine": ["Argentina", -34, -64],
    "Portugal": ["Portugal", 39.6, -8], "Pays-Bas": ["Netherlands", 52.2, 5.3], "Italie": ["Italy", 42.8, 12.5], "Autriche": ["Austria", 47.6, 14.1],
    "Mexique": ["Mexico", 23.6, -102], "Nouvelle-Zélande": ["New Zealand", -41.5, 172.5], "Singapour": ["Singapore", 1.35, 103.8],
    "Afrique du Sud": ["South Africa", -29, 24], "Chili": ["Chile", -33, -71], "Pérou": ["Peru", -9.2, -75], "Lettonie": ["Latvia", 56.9, 24.6],
    "Estonie": ["Estonia", 58.6, 25],
    "Lituanie": ["Lithuania", 55.2, 23.9], "Équateur": ["Ecuador", -1.5, -78.4], "Panama": ["Panama", 8.6, -80.1], "Venezuela": ["Venezuela", 7, -66], "Serbie": ["Serbia", 44, 20.9], "Hongrie": ["Hungary", 47.2, 19.4], "Nigeria": ["Nigeria", 9.1, 8.7], "Ghana": ["Ghana", 7.9, -1], "Kenya": ["Kenya", 0.2, 37.9], "Ouganda": ["Uganda", 1.4, 32.3], "Égypte": ["Egypt", 26.8, 30.8], "Arabie saoudite": ["Saudi Arabia", 23.9, 45.1], "Pakistan": ["Pakistan", 30.4, 69.3], "Vietnam": ["Vietnam", 14.1, 108.3], "Suède": ["Sweden", 62, 15],
    "Colombie": ["Colombia", 4.6, -74.1], "Croatie": ["Croatia", 45.1, 15.2], "Bulgarie": ["Bulgaria", 42.7, 25.5], "Géorgie": ["Georgia", 42.3, 43.4], "Malaisie": ["Malaysia", 4.2, 101.9], "Sénégal": ["Senegal", 14.5, -14.5], "Népal": ["Nepal", 28.4, 84.1], "Islande": ["Iceland", 64.9, -19], "Macédoine du Nord": ["Macedonia", 41.6, 21.7],
  };
  const fr = s => s.toLocaleString("fr-FR");

  /* globe.gl pèse ~1,5 Mo : chargé seulement quand le globe approche de l'écran et que la page est prête,
     pour que le texte et la recherche s'affichent sans attendre. Empreinte d'intégrité vérifiée. */
  const chargerGlobe = boite => new Promise(ok => {
    if (typeof Globe === "function") return ok();
    const go = () => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/globe.gl@2.32.4/dist/globe.gl.min.js";
      s.integrity = "sha384-zqhnJnypIyNWo6qIub2j5pzePqr8wz8xwqmNtywyD9elDwAvvBlbchL6gZiUZees"; s.crossOrigin = "anonymous";
      s.onload = s.onerror = () => ok();
      document.head.appendChild(s);
    };
    const quand = () => (window.requestIdleCallback || (f => setTimeout(f, 200)))(go, { timeout: 1500 });
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); quand(); } }, { rootMargin: "300px" }).observe(boite);
  });

  async function lancer(boite, liste, comptes) {
    // comptes : [[pays, nombre], …] du plus grand au plus petit
    const parNom = new Map(comptes.map(([p, k]) => [PAYS[p] ? PAYS[p][0] : p, [p, k]]));
    const max = Math.max(...comptes.map(c => c[1]), 1);
    const force = k => Math.pow(Math.log(1 + k) / Math.log(1 + max), 1.2);       // 0..1, échelle log : la France n'écrase pas tout
    const teinte = k => `rgba(232, 213, 163, ${0.18 + 0.6 * force(k)})`;

    liste.innerHTML = parContinent(comptes).map(([c, l]) => `<p class="continent">${c} <small>· ${fr(l.reduce((t, x) => t + x[1], 0))} offres</small></p>` +
      l.map(([p, k]) => `<button type="button" data-pays="${p}"><span>${drapeau(p)} ${p}</span><b>${fr(k)}</b></button>`).join("")).join("");
    const fiche = document.createElement("div");
    fiche.className = "globe-fiche";
    boite.appendChild(fiche);
    const montrer = p => {
      const k = (comptes.find(c => c[0] === p) || [, 0])[1];
      fiche.innerHTML = `<span class="globe-pays">${drapeau(p)} ${p}</span><b>${fr(k)}</b> offres, tous métiers
        <a href="offres.html?pays=${encodeURIComponent(p)}">Voir les offres</a> <a href="pays.html#pays-${encodeURIComponent(p)}" class="discret">La fiche du pays</a>`;
      fiche.classList.add("vue");
      liste.querySelectorAll("button").forEach(b => b.classList.toggle("actif", b.dataset.pays === p));
    };

    boite.classList.add("en-charge");
    await chargerGlobe(boite);
    boite.classList.remove("en-charge");
    if (typeof Globe !== "function" || typeof topojson === "undefined") {        // bibliothèque absente : la liste suffit
      boite.classList.add("sans-globe");
    } else {
      let monde;
      try { monde = await (await fetch("assets/countries-110m.json")).json(); }
      catch (e) { boite.classList.add("sans-globe"); }
      if (monde) {
        const terres = topojson.feature(monde, monde.objects.countries).features.filter(f => f.properties.name !== "Antarctica");
        const zone = document.createElement("div");
        zone.className = "globe-zone";
        boite.prepend(zone);
        const g = Globe()(zone)
          .backgroundColor("rgba(0,0,0,0)")
          .showAtmosphere(true).atmosphereColor("#8fb8ff").atmosphereAltitude(0.16)
          // Style « trait fin » : contours dorés très fins, pays remplis selon le nombre d'offres.
          .polygonsData(terres)
          .polygonAltitude(f => parNom.has(f.properties.name) ? 0.012 : 0.004)
          .polygonCapColor(f => parNom.has(f.properties.name) ? teinte(parNom.get(f.properties.name)[1]) : "rgba(150, 170, 215, 0.05)")
          .polygonSideColor(() => "rgba(232, 213, 163, 0.08)")
          .polygonStrokeColor(f => parNom.has(f.properties.name) ? "rgba(255, 240, 200, 0.9)" : "rgba(170, 190, 235, 0.35)")
          .polygonLabel(f => {
            const c = parNom.get(f.properties.name);
            return c ? `<div class="globe-bulle">${drapeau(c[0])} <b>${c[0]}</b><br>${fr(c[1])} offres — cliquer pour les voir</div>` : "";
          })
          .onPolygonClick(f => { const c = parNom.get(f.properties.name); if (c) aller(c[0]); })
          .onPolygonHover(f => { zone.style.cursor = f && parNom.has(f.properties.name) ? "pointer" : ""; })
          .polygonsTransitionDuration(0)
          // Singapour est trop petit pour la carte au 1:110 m : un point le remplace.
          .pointsData(comptes.filter(([p]) => p === "Singapour").map(([p, k]) => ({ p, k, lat: 1.35, lng: 103.8 })))
          .pointColor(() => "#e8d5a3").pointAltitude(0.02).pointRadius(0.7)
          .pointLabel(d => `<div class="globe-bulle">${drapeau(d.p)} <b>${d.p}</b><br>${fr(d.k)} offres</div>`)
          .onPointClick(d => aller(d.p));
        const mat = g.globeMaterial();
        mat.color.set("#0b1226"); mat.emissive && mat.emissive.set("#060a18"); mat.shininess = 4;
        // Netteté plafonnée : au-delà de 1,5 pixel par point, l'œil ne voit rien de plus et le téléphone chauffe.
        g.renderer().setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        const ctl = g.controls();
        const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
        ctl.autoRotate = !calme; ctl.autoRotateSpeed = 0.45; ctl.enableZoom = false;
        g.pointOfView({ lat: 30, lng: 5, altitude: 2.2 });
        const taille = () => { g.width(zone.clientWidth); g.height(zone.clientHeight); };
        taille(); new ResizeObserver(taille).observe(zone);
        // L'utilisateur prend la main : le globe arrête de tourner, puis repart après 8 s sans geste.
        let minuteur;
        const pause = () => { ctl.autoRotate = false; clearTimeout(minuteur); minuteur = setTimeout(() => ctl.autoRotate = !calme, 8000); };
        zone.addEventListener("pointerdown", pause);
        // Hors écran, on n'anime pas (batterie, téléphone).
        new IntersectionObserver(([e]) => e.isIntersecting ? g.resumeAnimation() : g.pauseAnimation()).observe(zone);
        Globe3D.tourner = p => { const c = PAYS[p]; if (c) { pause(); g.pointOfView({ lat: c[1], lng: c[2], altitude: 1.7 }, 1200); } };
      }
    }
    function aller(p) { montrer(p); Globe3D.tourner && Globe3D.tourner(p); }
    liste.addEventListener("click", e => { const b = e.target.closest("button[data-pays]"); if (b) aller(b.dataset.pays); });
  }
  return { lancer, tourner: null };
})();
