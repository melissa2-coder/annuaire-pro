/* =========================
   AnnuairePro — fonctions partagées entre les pages
========================= */

function getCategory(id) {
  return CATEGORIES.find(c => c.id === id) || null;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function starsHtml(rating) {
  const full = Math.round(rating);
  return [1, 2, 3, 4, 5]
    .map(i => `<span class="${i <= full ? "" : "muted"}">★</span>`)
    .join("");
}

/* Thème clair / nuit */
function appliquerTheme() {
  try {
    if (localStorage.getItem("annuairepro-theme") === "dark") document.body.classList.add("dark");
  } catch (e) { /* ignore */ }
}
appliquerTheme();

function initThemeToggle() {
  const btn = document.querySelector(".theme-toggle");
  if (!btn) return;
  const maj = () => {
    btn.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
  };
  maj();
  btn.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    try {
      localStorage.setItem("annuairepro-theme", document.body.classList.contains("dark") ? "dark" : "light");
    } catch (e) { /* ignore */ }
    maj();
  });
}
