// Réception des listes de la bourse aux vêtements -> feuille Google Sheets
// + envoi d'un e-mail récapitulatif au parent.
var FEUILLE = "Articles";
var EN_TETES = ["Date d'envoi","Déposant","E-mail","Liste","N° article","Code-barres","Type","Taille","État","Coloris","Prix (€)","Reçu vendeur (€)","Description"];
var MAX_ARTICLES = 90;
var PAR_LISTE = 30;
var REPONDRE_A = "bmj44@protonmail.com";           // adresse qui reçoit les réponses des parents
var NOM_EXPEDITEUR = "Bourse aux vêtements";
var PAGE_BOURSE = "https://bmj44.github.io/bourse-apeej/";
var MAILS_MAX_PAR_ADRESSE = 3;                      // anti-abus : 3 e-mails max / adresse / 6 h

function propre(v, max){
  var t = String(v == null ? "" : v).replace(/[\r\n\t]+/g, " ").trim().slice(0, max || 200);
  if (/^[=+\-@]/.test(t)) t = "'" + t;   // empêche l'exécution de formules
  return t;
}

function reponse(obj){
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function esc(v){
  return String(v == null ? "" : v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function eur(n){ return (Math.round(n * 100) / 100).toFixed(2).replace(".", ",") + " €"; }
function sansApostrophe(t){ return String(t).replace(/^'/, ""); }   // retire le ' ajouté contre les formules

// Construit l'e-mail récapitulatif (texte + HTML)
function construireMail(nom, lignes, maintenant){
  var total = 0, recu = 0;
  lignes.forEach(function(r){ total += r.prix * 100; recu += r.recu * 100; });
  total = Math.round(total) / 100; recu = Math.round(recu) / 100;
  var retenue = Math.round((total - recu) * 100) / 100;
  var engagements = [];
  if (lignes.length > 0) engagements.push("Liste 1 : engagement de 2 € à régler à l’association.");
  if (lignes.length > PAR_LISTE) engagements.push("Liste 2 : engagement de 2 € à régler à l’association.");
  if (lignes.length > PAR_LISTE * 2) engagements.push("Liste 3 : engagement de 1 h de bénévolat dans l’association.");
  var date = Utilities.formatDate(maintenant, "Europe/Paris", "dd/MM/yyyy 'à' HH:mm");

  var texte = "Bonjour " + nom + ",\n\nVotre liste de la bourse aux vêtements a bien été reçue le " + date + ".\n\n";
  lignes.forEach(function(r){
    texte += r.ref + " – " + r.type + ", " + r.taille + " – " + r.coul + " – " + r.etat + "\n   Prix : " + eur(r.prix) + " – vous recevez : " + eur(r.recu) + "\n   " + r.desc + "\n";
  });
  texte += "\nArticles : " + lignes.length + "\nTotal des prix de vente : " + eur(total) + "\nRetenue association (20 %) : - " + eur(retenue) +
           "\nVous percevrez : " + eur(recu) + " (si tous vos articles sont vendus)\n";
  if (engagements.length) texte += "\n" + engagements.join("\n") + " (non déduit du montant ci-dessus)\n";
  texte += "\nConservez cet e-mail comme trace de votre dépôt. Pour modifier votre liste, renvoyez-la depuis " + PAGE_BOURSE +
           " avec la même adresse e-mail : elle remplacera celle-ci.\n";

  var h = '<div style="font-family:Arial,Helvetica,sans-serif;color:#1c2a29;max-width:600px;margin:0 auto;font-size:15px;line-height:1.45">' +
    '<h2 style="color:#0f5e5b;margin:0 0 6px">Bourse aux vêtements</h2>' +
    '<p style="margin:0 0 14px">Bonjour ' + esc(nom) + ',<br>votre liste a bien été reçue le ' + esc(date) + '.</p>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">';
  lignes.forEach(function(r){
    h += '<tr style="border-top:1px solid #d5dfdc"><td style="padding:10px 8px 10px 0;vertical-align:top;color:#5b6c6a;font-size:12px;white-space:nowrap">' + esc(r.ref) + '</td>' +
      '<td style="padding:10px 8px;vertical-align:top"><b>' + esc(r.type) + '</b> – ' + esc(r.taille) +
      '<br><span style="color:#5b6c6a;font-size:13px">' + esc(r.coul) + ' · ' + esc(r.etat) + '</span>' +
      '<br><span style="color:#5b6c6a;font-size:13px">' + esc(r.desc) + '</span></td>' +
      '<td style="padding:10px 0 10px 8px;vertical-align:top;text-align:right;white-space:nowrap"><b>' + eur(r.prix) + '</b>' +
      '<br><span style="color:#0f5e5b;font-size:13px">vous recevez ' + eur(r.recu) + '</span></td></tr>';
  });
  h += '</table>' +
    '<div style="background:#eef6f4;border:1.5px solid #0f5e5b;border-radius:10px;padding:14px;margin:16px 0">' +
    '<div style="font-weight:bold;margin-bottom:6px">Récapitulatif</div>' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="3">' +
    '<tr><td>Articles</td><td align="right"><b>' + lignes.length + '</b></td></tr>' +
    '<tr><td>Total des prix de vente</td><td align="right"><b>' + eur(total) + '</b></td></tr>' +
    '<tr><td>Retenue association (20 %)</td><td align="right"><b>− ' + eur(retenue) + '</b></td></tr>' +
    '<tr><td style="border-top:1px solid #0f5e5b;padding-top:8px;color:#0f5e5b;font-size:17px"><b>Vous percevrez</b></td>' +
    '<td align="right" style="border-top:1px solid #0f5e5b;padding-top:8px;color:#0f5e5b;font-size:20px"><b>' + eur(recu) + '</b></td></tr></table>' +
    '<div style="color:#5b6c6a;font-size:13px;margin-top:8px">Montant si tous vos articles sont vendus.</div>' +
    (engagements.length ? '<div style="color:#5b6c6a;font-size:13px;margin-top:6px">' + esc(engagements.join(" · ")) + ' (non déduit du montant ci-dessus).</div>' : '') +
    '</div>' +
    '<p style="color:#5b6c6a;font-size:13px">Conservez cet e-mail comme trace de votre dépôt. Pour modifier votre liste, renvoyez-la depuis <a href="' + PAGE_BOURSE + '">la page de la bourse</a> avec la même adresse e-mail : elle remplacera celle-ci.</p></div>';
  return { texte: texte, html: h, sujet: "Bourse aux vêtements – récapitulatif de votre liste (" + lignes.length + " article" + (lignes.length > 1 ? "s" : "") + ")" };
}

function envoyerRecap(mail, nom, lignes, maintenant){
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    var m = construireMail(nom, lignes, maintenant);
    MailApp.sendEmail({ to: mail, subject: m.sujet, body: m.texte, htmlBody: m.html, name: NOM_EXPEDITEUR, replyTo: REPONDRE_A });
    return true;
  } catch (err) { return false; }
}

function doPost(e){
  var lock = LockService.getScriptLock();
  var verrou = false, aEnvoyer = null, mailOk = false;
  try {
    lock.waitLock(25000); verrou = true;
    var d = JSON.parse(e.postData.contents);
    var nom = propre(d.nom, 80), mail = String(d.mail || "").trim().toLowerCase().slice(0, 120);
    if (!nom || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) throw new Error("nom ou e-mail invalide");
    if (!Array.isArray(d.items) || d.items.length < 1 || d.items.length > MAX_ARTICLES) throw new Error("liste invalide");

    var now = new Date();
    var lignes = [];
    var nouvelles = d.items.map(function(it, i){
      var prix = Number(it.prix);
      if (!(prix >= 1) || prix > 1000) throw new Error("prix invalide");
      var n = i + 1, recu = Math.round(prix * 80) / 100;
      var ligne = [now, nom, mail, Number(it.liste) || 1, n, nom + "-" + ("0" + n).slice(-2),
              propre(it.type, 40), propre(it.taille, 20), propre(it.etat, 40), propre(it.coul, 40),
              prix, recu, propre(it.desc, 300)];
      lignes.push({ ref: ligne[5], type: sansApostrophe(ligne[6]), taille: sansApostrophe(ligne[7]), etat: sansApostrophe(ligne[8]),
                    coul: sansApostrophe(ligne[9]), prix: prix, recu: recu, desc: sansApostrophe(ligne[12]) });
      return ligne;
    });

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(FEUILLE) || ss.insertSheet(FEUILLE);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, EN_TETES.length).setValues([EN_TETES]).setFontWeight("bold");
      sh.setFrozenRows(1);
    }
    // Une seule liste par famille : on remplace l'envoi précédent du même e-mail
    var garde = [], last = sh.getLastRow();
    if (last > 1) {
      var anciennes = sh.getRange(2, 1, last - 1, EN_TETES.length).getValues();
      garde = anciennes.filter(function(r){ return String(r[2]).toLowerCase() !== mail; });
      sh.getRange(2, 1, last - 1, EN_TETES.length).clearContent();
    }
    var tout = garde.concat(nouvelles);
    sh.getRange(2, 1, tout.length, EN_TETES.length).setValues(tout);
    sh.getRange(2, 1, tout.length, 1).setNumberFormat("dd/mm/yyyy hh:mm");
    SpreadsheetApp.flush();

    // Anti-abus : limite le nombre d'e-mails envoyés à une même adresse
    var cache = CacheService.getScriptCache(), cle = "m_" + mail;
    var deja = Number(cache.get(cle) || 0);
    if (deja < MAILS_MAX_PAR_ADRESSE) { cache.put(cle, String(deja + 1), 21600); aEnvoyer = { mail: mail, nom: nom, lignes: lignes, now: now }; }
    lock.releaseLock(); verrou = false;

    if (aEnvoyer) mailOk = envoyerRecap(aEnvoyer.mail, aEnvoyer.nom, aEnvoyer.lignes, aEnvoyer.now);
    return reponse({ ok: true, n: nouvelles.length, mail: mailOk });
  } catch (err) {
    return reponse({ ok: false, error: String(err.message || err) });
  } finally {
    if (verrou) lock.releaseLock();
  }
}

function doGet(){ return reponse({ ok: true, info: "Bourse aux vêtements" }); }

// À exécuter UNE FOIS dans l'éditeur (menu ▶ Exécuter) pour autoriser l'envoi d'e-mails.
function autoriser(){ Logger.log("Quota d'e-mails restant aujourd'hui : " + MailApp.getRemainingDailyQuota()); }