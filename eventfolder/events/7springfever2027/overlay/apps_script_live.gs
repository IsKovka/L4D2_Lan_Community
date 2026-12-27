/* =========================================================
   SAFEROOM LAN – LIVE-SCHNITTSTELLE FÜRS STREAM-OVERLAY

   Liest das Quali-Sheet (und das Finale-Sheet) bei jedem Aufruf
   frisch aus und gibt alles als JSON zurück. Damit entfällt die
   Verzögerung von "Im Web veröffentlichen" (bis zu 5 Minuten).

   EINRICHTEN (einmalig):
   1. Das Quali-Sheet (Datei 1) öffnen.
   2. Erweiterungen → Apps Script.
   3. Den ganzen Inhalt von Code.gs durch diese Datei ersetzen.
   4. Unten bei FINALE_DATEI_ID die ID der Finale-Datei (Datei 2)
      eintragen: der lange Teil in der Adresszeile zwischen
      /d/ und /edit.
   5. Speichern, dann oben rechts: Bereitstellen → Neue Bereitstellung
        Typ: Web-App
        Ausführen als: Ich
        Zugriff: Jeder
      → Bereitstellen, Zugriff erlauben.
   6. Die angezeigte Web-App-URL (endet auf /exec) kopieren und in
      event_config.js bei  live: "..."  eintragen.

   Nach späteren Änderungen an diesem Script:
   Bereitstellen → Bereitstellungen verwalten → Bearbeiten (Stift)
   → Version: Neue Version → Bereitstellen. Die URL bleibt gleich.
========================================================= */

// ID der Finale-Datei (Datei 2) mit den Tabs "Finale" und den LAN-Punkten.
const FINALE_DATEI_ID = "";

// Tabs über ihre gid (die Zahl hinter gid= in den CSV-Links).
// So funktioniert es auch, wenn ein Tab umbenannt wird.
const TABS = {
    spielplan:  { datei: "quali",  gid: 0 },
    ergebnisse: { datei: "quali",  gid: 887910007 },
    teams:      { datei: "quali",  gid: 276869345 },
    finale:     { datei: "finale", gid: 907294960 },
    lan:        { datei: "finale", gid: 0 }
};

function doGet(e) {
    const dateien = { quali: SpreadsheetApp.getActiveSpreadsheet(), finale: null };

    if (FINALE_DATEI_ID) {
        try {
            dateien.finale = SpreadsheetApp.openById(FINALE_DATEI_ID);
        } catch (error) {
            console.warn("Finale-Datei nicht lesbar: " + error);
        }
    }

    const antwort = { stand: new Date().toISOString() };

    Object.keys(TABS).forEach(name => {
        const tab = TABS[name];
        const datei = dateien[tab.datei];
        const blatt = datei
            ? datei.getSheets().find(s => s.getSheetId() === tab.gid)
            : null;
        antwort[name] = blatt ? zeilen(blatt) : [];
    });

    const json = JSON.stringify(antwort);

    // Mit ?callback=name kommt die Antwort als Script zurück (JSONP).
    // So kann das Overlay die Daten auch im OBS-Browser laden, der
    // normale Abrufe von anderen Seiten blockiert.
    const callback = e && e.parameter && e.parameter.callback;
    if (callback && /^[A-Za-z_$][\w$]*$/.test(callback)) {
        return ContentService
            .createTextOutput(callback + "(" + json + ");")
            .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService
        .createTextOutput(json)
        .setMimeType(ContentService.MimeType.JSON);
}

// Tabelle → Liste von Objekten mit den Spaltennamen der ersten Zeile.
// getDisplayValues liefert die Werte so, wie sie im Sheet zu sehen sind
// (genau wie der CSV-Export), damit die Website-Logik gleich bleibt.
function zeilen(blatt) {
    const werte = blatt.getDataRange().getDisplayValues();
    if (werte.length < 2) return [];

    const kopf = werte[0].map(h => String(h).replace(/^\uFEFF/, "").trim());

    return werte.slice(1)
        .filter(zeile => zeile.some(zelle => String(zelle).trim() !== ""))
        .map(zeile => {
            const objekt = {};
            kopf.forEach((spalte, i) => {
                if (spalte) objekt[spalte] = zeile[i];
            });
            return objekt;
        });
}
