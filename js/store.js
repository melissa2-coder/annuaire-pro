/* =========================
   AnnuairePro — stockage partagé
   Enregistre les entreprises ajoutées, les avis clients et compte les visites.
   Service utilisé : textdb.dev (gratuit, sans clé d'API).
   Si le service est indisponible, repli automatique sur localStorage.
========================= */

const Store = (() => {
  const STORE_ID = "annuaire-pro-melissa2-coder-7f3a9k2m";
  const STORE_URL = `https://textdb.dev/api/data/${STORE_ID}`;
  const LS_KEY = "annuairepro_store_v2";

  let shared = null;
  let fetchDone = false;

  function normalize(data) {
    return {
      visits: Number(data.visits) || 0,
      entries: Array.isArray(data.entries) ? data.entries : [],
      avis: (data.avis && typeof data.avis === "object" && !Array.isArray(data.avis)) ? data.avis : {}
    };
  }

  function readLocal() {
    try {
      const data = JSON.parse(localStorage.getItem(LS_KEY));
      if (data && typeof data === "object") return normalize(data);
    } catch (e) { /* stockage local indisponible */ }
    return normalize({});
  }

  function writeLocal(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }

  async function loadShared() {
    if (fetchDone) return shared;
    fetchDone = true;
    try {
      const res = await fetch(STORE_URL, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!res.ok) return null;
      const text = (await res.text()).trim();
      if (!text) {
        shared = normalize({});
      } else {
        shared = normalize(JSON.parse(text));
      }
    } catch (e) {
      shared = null;
    }
    return shared;
  }

  async function saveShared(data) {
    try {
      const res = await fetch(STORE_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(10000)
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  function fusionner(distante, locale) {
    const tous = distante.slice();
    locale.forEach(e => { if (!tous.some(x => x.id === e.id)) tous.push(e); });
    return tous;
  }

  async function getEntries() {
    const remote = await loadShared();
    const local = readLocal();
    if (!remote) return local.entries.slice();
    return fusionner(remote.entries, local.entries);
  }

  async function getAvis() {
    const remote = await loadShared();
    const local = readLocal();
    if (!remote) return JSON.parse(JSON.stringify(local.avis));
    const avis = {};
    Object.keys(remote.avis).forEach(k => { avis[k] = remote.avis[k].slice(); });
    Object.keys(local.avis).forEach(k => {
      avis[k] = fusionner(avis[k] || [], local.avis[k]);
    });
    return avis;
  }

  async function addEntry(entry) {
    const remote = await loadShared();
    const local = readLocal();
    if (!entry.id) entry.id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    if (remote) {
      remote.entries = fusionner(remote.entries, local.entries).filter(e => e.id !== entry.id).concat([entry]);
      if (await saveShared(remote)) {
        writeLocal({ visits: local.visits, entries: [], avis: local.avis });
        return { shared: true, entry };
      }
    }
    local.entries = local.entries.filter(e => e.id !== entry.id).concat([entry]);
    writeLocal(local);
    return { shared: false, entry };
  }

  async function addAvis(listingId, avis) {
    const remote = await loadShared();
    const local = readLocal();
    if (!avis.id) avis.id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    if (!avis.date) avis.date = new Date().toISOString();
    const key = String(listingId);
    if (remote) {
      const enAttente = (local.avis[key] || []).filter(a => !(remote.avis[key] || []).some(x => x.id === a.id));
      remote.avis[key] = (remote.avis[key] || []).concat(enAttente, [avis]);
      if (await saveShared(remote)) {
        writeLocal({ visits: local.visits, entries: local.entries, avis: {} });
        return { shared: true, avis };
      }
    }
    local.avis[key] = (local.avis[key] || []).concat([avis]);
    writeLocal(local);
    return { shared: false, avis };
  }

  async function registerVisit() {
    const remote = await loadShared();
    const local = readLocal();
    if (remote) {
      remote.visits = (remote.visits || 0) + 1;
      if (await saveShared(remote)) {
        return { first: remote.visits === 1, shared: true, visits: remote.visits };
      }
    }
    local.visits = (local.visits || 0) + 1;
    writeLocal(local);
    return { first: local.visits === 1, shared: false, visits: local.visits };
  }

  const store = { getEntries, getAvis, addEntry, addAvis, registerVisit };
  window.Store = store;
  return store;
})();

/* Note moyenne d'une fiche : note de base + avis des visiteurs */
function computeRating(listing, avisMap) {
  const liste = (avisMap && avisMap[String(listing.id)]) || [];
  const count = (Number(listing.reviews) || 0) + liste.length;
  const base = Number(listing.rating) || 0;
  if (!count) return { rating: base, count: 0 };
  const somme = base * (Number(listing.reviews) || 0) +
    liste.reduce((s, a) => s + (Number(a.note) || 0), 0);
  return { rating: Math.round((somme / count) * 10) / 10, count };
}
