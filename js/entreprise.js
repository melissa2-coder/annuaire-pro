/* =========================
   AnnuairePro — page fiche entreprise
   Détails, avis clients et carte
================================ */

(async () => {
  initThemeToggle();

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  const entries = window.Store ? await Store.getEntries() : [];
  let avisMap = window.Store ? await Store.getAvis() : {};
  const listing = LISTINGS.concat(entries).find(l => String(l.id) === String(id));

  const contenu = document.getElementById("fiche-contenu");
  const introuvable = document.getElementById("fiche-introuvable");
  if (!listing) {
    introuvable.hidden = false;
    return;
  }

  const cat = getCategory(listing.category);
  document.title = `${listing.name} — AnnuairePro`;

  const siteUrl = listing.site ? (String(listing.site).startsWith("http") ? listing.site : "https://" + listing.site) : "";
  const zipTxt = listing.zip ? ` (${listing.zip})` : "";
  const openBadge = listing.openNow
    ? '<span class="badge badge-open">Ouvert</span>'
    : '<span class="badge badge-closed">Fermé</span>';
  const verified = listing.verified ? '<span class="badge badge-pro">✔ Vérifié</span>' : "";
  const webBadge = listing.onlineFound === true ? '<span class="badge badge-web">🌐 Web vérifié</span>' : "";

  contenu.innerHTML = `
    <div class="card fiche-card">
      <div class="fiche-head">
        <div class="listing-banner" style="background:${cat ? cat.color : "#64748b"}">${cat ? cat.icon : "🏢"}</div>
        <div>
          <span class="listing-cat">${cat ? cat.name : ""}</span>
          <h1 class="fiche-titre">${escapeHtml(listing.name)}</h1>
          <div class="rating-line" id="fiche-rating"></div>
          <p class="listing-loc">📍 ${escapeHtml(listing.city)}${zipTxt}</p>
          <div class="fiche-badges">${openBadge} ${verified} ${webBadge}</div>
        </div>
      </div>
      <p class="fiche-description">${escapeHtml(listing.description)}</p>
      <div class="fiche-actions">
        <a class="btn btn-primary" href="tel:${listing.phone.replace(/\s/g, "")}">📞 ${escapeHtml(listing.phone)}</a>
        ${siteUrl ? `<a class="btn btn-ghost" href="${escapeHtml(siteUrl)}" target="_blank" rel="noopener">🌐 Site web</a>` : ""}
        <a class="btn btn-ghost" href="https://www.google.com/search?q=${encodeURIComponent(`${listing.name} ${listing.city}`)}" target="_blank" rel="noopener">🔎 Voir sur Google</a>
        <button class="btn btn-ghost" id="btn-partage" type="button">📤 Partager</button>
      </div>
    </div>`;

  const btnPartage = document.getElementById("btn-partage");
  if (btnPartage) {
    btnPartage.addEventListener("click", async () => {
      const lien = window.location.href;
      if (navigator.share) {
        try {
          await navigator.share({
            title: `${listing.name} — AnnuairePro`,
            text: `Découvre ${listing.name} à ${listing.city} sur AnnuairePro !`,
            url: lien
          });
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      let copie = false;
      try {
        await navigator.clipboard.writeText(lien);
        copie = true;
      } catch (e) {
        try {
          const tmp = document.createElement("input");
          tmp.value = lien;
          document.body.appendChild(tmp);
          tmp.select();
          copie = document.execCommand("copy");
          tmp.remove();
        } catch (e2) { /* copie impossible */ }
      }
      btnPartage.textContent = copie ? "✅ Lien copié !" : "❌ Copie impossible";
      setTimeout(() => { btnPartage.textContent = "📤 Partager"; }, 2000);
    });
  }

  function majRating() {
    const { rating, count } = computeRating(listing, avisMap);
    document.getElementById("fiche-rating").innerHTML =
      `<span class="stars">${starsHtml(rating)}</span>
       <span class="rating-num">${rating.toFixed(1)}</span>
       <span class="rating-count">(${count} avis)</span>`;
  }
  majRating();

  const avisListe = document.getElementById("avis-liste");
  const avisForm = document.getElementById("avis-form");
  const avisMessage = document.getElementById("avis-message");

  function afficherAvis() {
    const liste = avisMap[String(listing.id)] || [];
    if (!liste.length) {
      avisListe.innerHTML = `<p class="avis-vide">Aucun avis pour le moment. Sois le premier à donner le tien !</p>`;
      return;
    }
    avisListe.innerHTML = liste.slice().reverse().map(a => `
      <div class="avis-item">
        <div class="avis-tete">
          <strong>${escapeHtml(a.author || "Anonyme")}</strong>
          <span class="stars">${starsHtml(Number(a.note) || 0)}</span>
        </div>
        ${a.comment ? `<p>${escapeHtml(a.comment)}</p>` : ""}
        <span class="avis-date">${new Date(a.date).toLocaleDateString("fr-FR")}</span>
      </div>`).join("");
  }
  afficherAvis();

  if (avisForm && window.Store) {
    avisForm.addEventListener("submit", async e => {
      e.preventDefault();
      const author = document.getElementById("avis-author").value.trim() || "Anonyme";
      const note = Number(document.getElementById("avis-note").value);
      const comment = document.getElementById("avis-comment").value.trim();
      if (!note || note < 1 || note > 5) return;

      avisForm.querySelector('button[type="submit"]').disabled = true;
      const res = await Store.addAvis(listing.id, { author, note, comment });
      avisMap = await Store.getAvis();
      afficherAvis();
      majRating();
      avisForm.querySelector('button[type="submit"]').disabled = false;
      avisForm.reset();
      avisMessage.hidden = false;
      avisMessage.className = "verify-status ok";
      avisMessage.textContent = res.shared
        ? "✅ Merci ! Ton avis est publié et visible par tout le monde."
        : "✅ Merci ! Ton avis est enregistré (il sera synchronisé plus tard).";
    });
  }

  /* Carte OpenStreetMap centrée sur la ville de l'entreprise */
  const zone = document.getElementById("map-zone");
  if (zone) {
    try {
      const q = encodeURIComponent(`${listing.city} ${listing.zip || ""} France`.trim());
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`);
      const data = await res.json();
      if (data && data.length) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        const d = 0.02;
        zone.innerHTML = `<iframe class="map-frame" loading="lazy" title="Carte" src="https://www.openstreetmap.org/export/embed.html?bbox=${lon - d}%2C${lat - d / 2}%2C${lon + d}%2C${lat + d / 2}&layer=mapnik&marker=${lat}%2C${lon}"></iframe>`;
      } else {
        zone.textContent = "Carte indisponible pour cette ville.";
      }
    } catch (err) {
      zone.textContent = "Carte indisponible pour le moment.";
    }
  }
})();
