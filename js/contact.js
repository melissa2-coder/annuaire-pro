/* Formulaire de contact — AnnuairePro
 * Le formulaire prépare un e-mail avec le message du visiteur.
 * Deux options : « Envoyer » (ouvre l'application e-mail du visiteur,
 * message déjà rempli) ou « Copier le message » (pour le coller ailleurs).
 */
(function () {
  "use strict";

  // 👉 POUR MÉLISSA : mets ton adresse e-mail ici, entre les guillemets.
  // Exemple : var EMAIL_CONTACT = "melissa@exemple.fr";
  var EMAIL_CONTACT = "";

  function lireFormulaire(form) {
    var donnees = new FormData(form);
    var nom = String(donnees.get("nom") || "").trim();
    var email = String(donnees.get("email") || "").trim();
    var message = String(donnees.get("message") || "").trim();
    var sujet = "AnnuairePro — message de " + (nom || "un visiteur");
    var corps = "Nom : " + nom + "\nE-mail : " + email + "\n\nMessage :\n" + message;
    return { sujet: sujet, corps: corps };
  }

  function ecrireStatut(statut, texte) {
    if (statut) statut.textContent = texte;
  }

  function copierTexte(texte) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(texte);
    }
    return new Promise(function (resolve, reject) {
      try {
        var zone = document.createElement("textarea");
        zone.value = texte;
        zone.style.position = "fixed";
        zone.style.opacity = "0";
        document.body.appendChild(zone);
        zone.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(zone);
        if (ok) resolve(); else reject(new Error("copie impossible"));
      } catch (err) {
        reject(err);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("contact-form");
    if (!form) return;
    var statut = document.getElementById("contact-status");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var infos = lireFormulaire(form);
      if (!EMAIL_CONTACT) {
        ecrireStatut(statut, "⚠️ L'adresse e-mail de contact n'est pas encore configurée. Utilisez le bouton « Copier le message », puis collez-le dans votre application e-mail.");
        return;
      }
      var lien = "mailto:" + EMAIL_CONTACT +
        "?subject=" + encodeURIComponent(infos.sujet) +
        "&body=" + encodeURIComponent(infos.corps);
      window.location.href = lien;
      ecrireStatut(statut, "✅ Votre application e-mail devrait s'ouvrir avec le message déjà rempli !");
    });

    var boutonCopier = document.getElementById("btn-copier-message");
    if (boutonCopier) {
      boutonCopier.addEventListener("click", function () {
        var infos = lireFormulaire(form);
        if (!infos.corps.replace(/^(Nom : \nE-mail : \n\nMessage :\n)?$/, "").trim()) {
          ecrireStatut(statut, "✏️ Remplissez d'abord le formulaire avant de copier.");
          return;
        }
        copierTexte("Sujet : " + infos.sujet + "\n\n" + infos.corps).then(function () {
          ecrireStatut(statut, "✅ Message copié ! Collez-le dans votre e-mail.");
        }).catch(function () {
          ecrireStatut(statut, "❌ La copie n'a pas marché sur ce navigateur. Sélectionnez le texte à la main.");
        });
      });
    }
  });
})();
