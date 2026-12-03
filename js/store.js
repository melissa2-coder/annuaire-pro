/* =========================
   AnnuairePro — stockage partagé
   Enregistre les entreprises ajoutées par les visiteurs et compte les visites.
   Service utilisé : textdb.dev (gratuit, sans clé d'API).
   Si le service est indisponible, repli automatique sur localStorage.
========================= */

const Store = (() => {
  const STORE_ID = "annuaire-pro-melissa2-coder-7f3a9k2m";
  const STORE_URL = `https://textdb.dev/api/data/${STORE_ID}`;
  const LS_KEY = "annuairepro_store_v1";

  let shared = null;
  let fetchDone = false;

  function readLocal() {
    try {
      const data = JSON.parse(localStorage.getItem(LS_KEY));
      if (data && typeof data === "object") {
        return {
          visits: Number(data.visits) || 0,
          entries: Array.isArray(data.entries) ? data.entries : []
        };
      }
    } catch (e) { /* stockage local indisponible */ }
    return { visits: 0, entries: [] };
  }

  function writeLocal(data) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }

  async function loadShared() {
    if (fetchDone) return shared;
    fetchDone = true;
    try {
      const res = await fetch(STORE_URL, { cache: "no-store" });
      if (!res.ok) return null;
      const text = (await res.text()).trim();
      if (!text) {
        shared = { visits: 0, entries: [] };
      } else {
        const data = JSON.parse(text);
        shared = {
          visits: Number(data.visits) || 0,
          entries: Array.isArray(data.entries) ? data.entries : []
        };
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
        body: JSON.stringify(data)
      });
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  async function getEntries() {
    const remote = await loadShared();
    const local = readLocal();
    if (!remote) return local.entries.slice();
    const all = remote.entries.slice();
    local.entries.forEach(e => {
      if (!all.some(x => x.id === e.id)) all.push(e);
    });
    return all;
  }

  async function addEntry(entry) {
    const remote = await loadShared();
    const local = readLocal();
    if (!entry.id) entry.id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    if (remote) {
      const merged = remote.entries.filter(e => e.id !== entry.id)
        .concat(local.entries.filter(e => e.id !== entry.id), [entry]);
      remote.entries = merged;
      if (await saveShared(remote)) {
        writeLocal({ visits: local.visits, entries: [] });
        return { shared: true };
      }
    }
    local.entries = local.entries.filter(e => e.id !== entry.id).concat([entry]);
    writeLocal(local);
    return { shared: false };
  }

  async function registerVisit() {
    const remote = await loadShared();
    const local = readLocal();
    if (remote) {
      remote.visits = (remote.visits || 0) + 1;
      if (await saveShared(remote)) {
        return { first: remote.visits === 1, shared: true };
      }
    }
    local.visits = (local.visits || 0) + 1;
    writeLocal(local);
    return { first: local.visits === 1, shared: false };
  }

  const store = { getEntries, addEntry, registerVisit };
  window.Store = store;
  return store;
})();
