/* ================= ============
   AnnuairePro — logique du site
   Pages : index, services, ajouter
   Affichage immédiat avec les données de base, puis enrichissement
   avec les entreprises ajoutées et les avis (stockage en ligne).
================================ */

const params = new URLSearchParams(window.location.search);

let AVIS = {};
let ALL_LISTINGS = LISTINGS.slice();

function cardHtml(listing, layout) {
  const cat = getCategory(listing.category);
  const banner = cat ? cat.icon : "🏢";
  const color = cat ? cat.color : "#64748b";
  const bannerStyle = `background:linear-gradient(160deg, rgba(255,255,255,.18), rgba(0,0,0,.25)), ${color}`;
  const { rating, count } = computeRating(listing, AVIS);
  const zipTxt = listing.zip ? ` (${listing.zip})` : "";
  const openBadge = listing.openNow
    ? '<span class="badge badge-open">Ouvert</span>'
    : '<span class="badge badge-closed">Fermé</span>';
  const verified = listing.verified ? '<span class="badge badge-pro">✔ Vérifié</span>' : "";
  const webBadge = listing.onlineFound === true ? '<span class="badge badge-web">🌐 Web vérifié</span>' : "";
  const siteUrl = listing.site ? (String(listing.site).startsWith("http") ? listing.site : "https://" + listing.site) : "";
  const lienFiche = `entreprise.html?id=${encodeURIComponent(listing.id)}`;
  const phone = `<a href="tel:${listing.phone.replace(/\s/g, "")}">📞 ${listing.phone}</a>`;

  if (layout === "row") {
    return `
      <article class="listing-row">
        <div class="listing-banner" style="${bannerStyle}">${banner}</div>
        <div class="listing-body">
          <div><span class="listing-cat">${cat ? cat.name : ""}</span></div>
          <h3 class="listing-title"><a href="${lienFiche}">${escapeHtml(listing.name)}</a></h3>
          <div class="rating-line">
            <span class="stars">${starsHtml(rating)}</span>
            <span class="rating-num">${rating.toFixed(1)}</span>
            <span class="rating-count">(${count} avis)</span>
          </div>
          <p class="listing-loc">📍 ${escapeHtml(listing.city)}${zipTxt}</p>
          <p>${escapeHtml(listing.description)}</p>
          <div class="listing-meta">
            ${openBadge} ${verified} ${webBadge}
            <span class="listing-actions">${phone}</span>
            ${siteUrl ? `<a href="${escapeHtml(siteUrl)}" target="_blank" rel="noopener">🌐 Site web</a>` : ""}
            <a href="${lienFiche}">Voir la fiche →</a>
          </div>
        </div>
      </article>`;
  }

  return `
    <article class="listing-card">
      <div class="listing-banner" style="${bannerStyle}">${banner}</div>
      <div class="listing-body">
        <span class="listing-cat">${cat ? cat.name : ""}</span>
        <h3 class="listing-title"><a href="${lienFiche}">${escapeHtml(listing.name)}</a></h3>
        <div class="rating-line">
          <span class="stars">${starsHtml(rating)}</span>
          <span class="rating-num">${rating.toFixed(1)} / 5</span>
          <span class="rating-count">(${count} avis)</span>
        </div>
        <p class="listing-loc">📍 ${escapeHtml(listing.city)}${zipTxt}</p>
        <div class="listing-meta">${openBadge} ${verified} ${webBadge}
          <span class="listing-actions">
            <a href="tel:${listing.phone.replace(/\s/g, "")}">📞 Appeler</a>
            <a href="${lienFiche}">Voir la fiche →</a>
          </span>
        </div>
      </div>
    </article>`;
}

/* Vérifie la présence en ligne d'une entreprise via un moteur de recherche.
   Retourne true (trouvée), false (absente) ou null (vérification impossible). */
async function checkCompanyOnline(nom, ville) {
  const q = encodeURIComponent(`${nom} ${ville}`.trim());
  const target = `https://html.duckduckgo.com/html/?q=${q}`;
  try {
    const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`, {
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const hits = (html.match(/class="result__a"/g) || []).length;
    if (hits > 0) return true;
    if (/no results|did not match any documents/i.test(html)) return false;
    return null;
  } catch (e) {
    return null;
  }
}

function googleSearchUrl(nom, ville) {
  return `https://www.google.com/search?q=${encodeURIComponent(`${nom} ${ville}`.trim())}`;
}

/* ---------- Suggestions de recherche ---------- */
function initSuggestions(input, getChoix, onChoix) {
  if (!input) return;
  const champ = input.closest(".search-field") || input.parentElement;
  const box = document.createElement("div");
  box.className = "suggest-box";
  box.hidden = true;
  champ.appendChild(box);

  const sansAccent = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function fermer() {
    box.hidden = true;
    box.innerHTML = "";
  }

  function afficher() {
    const q = sansAccent(input.value.trim());
    if (q.length < 2) {
      fermer();
      return;
    }
    const matches = getChoix()
      .filter(c => sansAccent(c.label).includes(q))
      .sort((a, b) =>
        (sansAccent(a.label).startsWith(q) ? 0 : 1) -
        (sansAccent(b.label).startsWith(q) ? 0 : 1))
      .slice(0, 6);
    if (!matches.length) {
      fermer();
      return;
    }
    box.innerHTML = "";
    matches.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.innerHTML = `${c.icon ? c.icon + " " : ""}${escapeHtml(c.label)}${c.hint ? ` <span class="suggest-cat">${escapeHtml(c.hint)}</span>` : ""}`;
      b.addEventListener("pointerdown", e => {
        e.preventDefault();
        input.value = c.label;
        fermer();
        onChoix(c);
      });
      box.appendChild(b);
    });
    box.hidden = false;
  }

  input.addEventListener("input", afficher);
  input.addEventListener("focus", afficher);
  input.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
  document.addEventListener("click", e => { if (!champ.contains(e.target)) fermer(); });
}

/* ---------- Bouton « Autour de moi » (géolocalisation) ---------- */
function initGeolocalisation(input, formulaire) {
  if (!input || !navigator.geolocation) return;
  const champ = input.closest(".search-field");
  if (!champ) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "geo-btn";
  btn.title = "Autour de moi";
  btn.setAttribute("aria-label", "Rechercher autour de moi");
  btn.textContent = "📍";
  champ.appendChild(btn);

  const restaurer = () => {
    btn.disabled = false;
    btn.textContent = "📍";
    btn.title = "Autour de moi";
  };

  const echec = message => {
    btn.textContent = "❌";
    btn.title = message;
    setTimeout(restaurer, 2500);
  };

  btn.addEventListener("click", () => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "⏳";
    btn.title = "Localisation en cours…";
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const { latitude, longitude } = position.coords;
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${latitude}&lon=${longitude}&accept-language=fr`,
          { signal: AbortSignal.timeout(8000) }
        );
        const data = await res.json();
        const adresse = data.address || {};
        const ville = adresse.city || adresse.town || adresse.village || adresse.municipality || "";
        if (!ville) throw new Error("ville introuvable");
        input.value = ville;
        restaurer();
        if (formulaire) formulaire.requestSubmit();
      } catch (e) {
        echec("Impossible de trouver ta ville");
      }
    }, () => echec("Localisation refusée ou indisponible"), {
      timeout: 10000,
      maximumAge: 600000
    });
  });
}

/* Compteur de visites animé */
function animerCompteur(el, cible) {
  const duree = 1200;
  const debut = performance.now();
  function etape(t) {
    const p = Math.min(1, (t - debut) / duree);
    const valeur = Math.round(cible * (1 - Math.pow(1 - p, 3)));
    el.textContent = `👀 ${valeur} visite${valeur > 1 ? "s" : ""}`;
    if (p < 1) requestAnimationFrame(etape);
  }
  requestAnimationFrame(etape);
}

(async () => {
  initThemeToggle();

  const hasStore = typeof Store !== "undefined";

  /* ---------- Accueil : catégories + sélection (affichage immédiat) ---------- */
  const categoriesGrid = document.getElementById("categories-grid");
  function rendreAccueil() {
    if (!categoriesGrid) return;
    categoriesGrid.innerHTML = CATEGORIES.map(cat => {
      const count = ALL_LISTINGS.filter(l => l.category === cat.id).length;
      return `
        <a class="category-card" href="services.html?cat=${cat.id}">
          <span class="cat-icon">${cat.icon}</span>
          <span class="cat-name">${cat.name}</span>
          <span class="cat-count">${count} entreprise${count > 1 ? "s" : ""}</span>
        </a>`;
    }).join("");

    const featured = [...ALL_LISTINGS]
      .sort((a, b) => computeRating(b, AVIS).rating - computeRating(a, AVIS).rating)
      .slice(0, 6);
    document.getElementById("featured-listings").innerHTML =
      featured.map(l => cardHtml(l, "grid")).join("");
  }
  rendreAccueil();

  /* ---------- Page services : recherche, filtres, tri ---------- */
  const listingsContainer = document.getElementById("listings");
  let appliquerServices = null;
  if (listingsContainer) {
    const state = {
      q: params.get("q") || "",
      ville: params.get("ville") || "",
      cat: params.get("cat") || "",
      minRating: 0,
      openOnly: false,
      sort: "rating"
    };

    const qInput = document.getElementById("q");
    const villeInput = document.getElementById("ville");
    qInput.value = state.q;
    villeInput.value = state.ville;

    const sortBy = document.getElementById("sort");

    const catsBox = document.getElementById("filter-cats");
    catsBox.innerHTML = CATEGORIES.map(cat => `
      <label class="filter-option">
        <input type="radio" name="f-cat" value="${cat.id}" ${state.cat === cat.id ? "checked" : ""}>
        ${cat.icon} ${cat.name}
      </label>`).join("") + `
      <label class="filter-option">
        <input type="radio" name="f-cat" value="" ${state.cat === "" ? "checked" : ""}>
        Toutes les catégories
      </label>`;

    const ratingsBox = document.getElementById("filter-ratings");
    ratingsBox.innerHTML = [4.5, 4, 3, 0].map(r => `
      <label class="filter-option">
        <input type="radio" name="f-rating" value="${r}" ${r === 0 ? "checked" : ""}>
        ${r === 0 ? "Toutes les notes" : `${r} ★ et plus`}
      </label>`).join("");

    function apply() {
      let results = ALL_LISTINGS.filter(l => {
        if (state.cat && l.category !== state.cat) return false;
        if (computeRating(l, AVIS).rating < state.minRating) return false;
        if (state.openOnly && !l.openNow) return false;

        if (state.q) {
          const q = state.q.toLowerCase();
          const cat = getCategory(l.category);
          const haystack = `${l.name} ${l.description} ${cat ? cat.name : ""}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        if (state.ville) {
          const v = state.ville.toLowerCase().trim();
          if (!`${l.city} ${l.zip}`.toLowerCase().includes(v)) return false;
        }
        return true;
      });

      results.sort((a, b) => {
        if (state.sort === "name") return a.name.localeCompare(b.name, "fr");
        if (state.sort === "reviews") return computeRating(b, AVIS).count - computeRating(a, AVIS).count;
        return computeRating(b, AVIS).rating - computeRating(a, AVIS).rating ||
          computeRating(b, AVIS).count - computeRating(a, AVIS).count;
      });

      const cat = state.cat ? getCategory(state.cat) : null;
      document.getElementById("results-title").textContent =
        cat ? cat.name : (state.q ? `Résultats : « ${state.q} »` : "Tous les services");
      document.getElementById("results-meta").textContent =
        `${results.length} entreprise${results.length > 1 ? "s" : ""}${state.ville ? ` à ${state.ville}` : ""}`;
      document.getElementById("no-results").hidden = results.length > 0;
      listingsContainer.innerHTML = results.map(l => cardHtml(l, "row")).join("");
    }

    catsBox.addEventListener("change", e => {
      if (e.target.name === "f-cat") { state.cat = e.target.value; apply(); }
    });
    ratingsBox.addEventListener("change", e => {
      if (e.target.name === "f-rating") { state.minRating = parseFloat(e.target.value); apply(); }
    });
    document.getElementById("filter-open").addEventListener("change", e => {
      state.openOnly = e.target.checked; apply();
    });
    sortBy.addEventListener("change", e => { state.sort = e.target.value; apply(); });
    document.getElementById("reset-filters").addEventListener("click", () => {
      state.cat = ""; state.minRating = 0; state.openOnly = false;
      catsBox.querySelectorAll('input[value=""]').forEach(i => { i.checked = true; });
      ratingsBox.querySelectorAll('input[value="0"]').forEach(i => { i.checked = true; });
      document.getElementById("filter-open").checked = false;
      qInput.value = ""; villeInput.value = ""; state.q = ""; state.ville = "";
      apply();
    });

    document.getElementById("results-search").addEventListener("submit", e => {
      e.preventDefault();
      state.q = qInput.value.trim(); state.ville = villeInput.value.trim();
      apply();
    });

    apply();
    appliquerServices = apply;
  }

  /* ---------- Suggestions pendant la saisie (accueil + page services) ---------- */
  const champQ = document.getElementById("q");
  if (champQ) {
    const formulaire = champQ.closest("form");
    initSuggestions(champQ, () => [
      ...ALL_LISTINGS.map(l => {
        const cat = getCategory(l.category);
        return { label: l.name, icon: cat ? cat.icon : "🏢", hint: cat ? cat.name : "" };
      }),
      ...CATEGORIES.map(c => ({ label: c.name, icon: c.icon, hint: "catégorie" }))
    ], () => {
      if (formulaire) formulaire.requestSubmit();
    });
  }

  /* ---------- Bouton « Autour de moi » dans le champ « Où ? » ---------- */
  const champVille = document.getElementById("ville");
  if (champVille) {
    initGeolocalisation(champVille, champVille.closest("form"));
  }

  /* ---------- Page ajouter : formulaire ---------- */
  const addForm = document.getElementById("add-form");
  if (addForm) {
    const catSelect = document.getElementById("f-cat");
    catSelect.innerHTML += CATEGORIES.map(c => `<option value="${c.id}">${c.name}</option>`).join("");

    const formError = document.getElementById("form-error");
    const formSuccess = document.getElementById("form-success");
    const verifyStatus = document.getElementById("verify-status");

    addForm.addEventListener("submit", async e => {
      e.preventDefault();
      const nom = document.getElementById("f-nom").value.trim();
      const cat = catSelect.value;
      const ville = document.getElementById("f-ville").value.trim();
      const tel = document.getElementById("f-tel").value.trim();
      const desc = document.getElementById("f-desc").value.trim();
      const site = document.getElementById("f-site").value.trim();
      const cgu = document.getElementById("f-cgu").checked;

      const ok = nom && cat && ville && tel && cgu;
      formError.hidden = ok;
      if (!ok) {
        formSuccess.hidden = true;
        verifyStatus.hidden = true;
        return;
      }

      const submitBtn = addForm.querySelector('button[type="submit"]');
      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Vérification en cours…";
      formSuccess.hidden = true;
      verifyStatus.hidden = false;
      verifyStatus.className = "verify-status info";
      verifyStatus.textContent = "🔎 Nous vérifions la présence de votre entreprise sur le web…";

      const found = await checkCompanyOnline(nom, ville);

      if (found === true) {
        verifyStatus.className = "verify-status ok";
        verifyStatus.textContent = "✅ Entreprise trouvée en ligne : sa fiche est marquée « Web vérifié » dans l'annuaire.";
      } else if (found === false) {
        verifyStatus.className = "verify-status warn";
        verifyStatus.innerHTML = `⚠️ Aucune trace trouvée en ligne pour le moment. Vous pouvez <a href="${googleSearchUrl(nom, ville)}" target="_blank" rel="noopener">vérifier sur Google</a> et compléter votre site web ci-dessus.`;
      } else {
        verifyStatus.className = "verify-status info";
        verifyStatus.innerHTML = `ℹ️ Vérification automatique indisponible. Vous pouvez <a href="${googleSearchUrl(nom, ville)}" target="_blank" rel="noopener">vérifier sur Google</a>.`;
      }

      const saved = await Store.addEntry({
        name: nom,
        category: cat,
        description: desc || "Fiche ajoutée par le représentant de l'entreprise.",
        city: ville,
        zip: "",
        phone: tel,
        rating: 5,
        reviews: 0,
        openNow: true,
        site,
        verified: false,
        onlineFound: found,
        addedAt: new Date().toISOString()
      });

      formSuccess.hidden = false;
      formSuccess.innerHTML = `✅ Votre entreprise <strong>${escapeHtml(nom)}</strong> est publiée dans l'annuaire${saved.shared ? "" : " (mode local : elle sera synchronisée dès que le service en ligne sera joignable)"} ! <a href="entreprise.html?id=${encodeURIComponent(saved.entry.id)}">Voir ma fiche</a>`;

      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
      Array.from(addForm.elements).forEach(el => {
        if (el.type !== "checkbox" && el.type !== "submit") el.value = "";
      });
      document.getElementById("f-cgu").checked = false;
    });
  }

  /* ---------- Menu mobile ---------- */
  const navToggle = document.querySelector(".nav-toggle");
  const mainNav = document.querySelector(".main-nav");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", () => mainNav.classList.toggle("open"));
  }

  /* ---------- Données partagées : entreprises ajoutées, avis, visites ---------- */
  if (hasStore) {
    Promise.all([Store.getEntries(), Store.getAvis()])
      .then(([entries, avis]) => {
        if (entries.length) ALL_LISTINGS = LISTINGS.concat(entries);
        AVIS = avis || {};
        rendreAccueil();
        if (appliquerServices) appliquerServices();
      })
      .catch(() => { /* service en ligne indisponible : données de base affichées */ });

    Store.registerVisit()
      .then(info => {
        const compteur = document.getElementById("visit-counter");
        if (compteur) animerCompteur(compteur, info.visits);
        if (info.first && categoriesGrid && typeof launchCelebration === "function") {
          launchCelebration("Vous êtes la première personne à vous être connectée. MERCI&nbsp;!");
        }
      })
      .catch(() => { /* ignore */ });
  }
})();
