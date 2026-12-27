/* =========================================================
   SPRINGFEVER 2027 – EVENT-KONFIGURATION

   Die einzige Stelle mit Event-Angaben. Teams, Spieler,
   Farben und Logos kommen ausschließlich aus Google Sheets.

   Für ein neues Event: Ordner kopieren, hier die
   veröffentlichten CSV-Links der neuen Sheets eintragen.
========================================================= */

const EVENT_CONFIG = {

    // Live-Schnittstelle fürs Stream-Overlay (Google Apps Script,
    // siehe overlay/apps_script_live.gs). Liest das Sheet ohne die
    // Verzögerung von "Im Web veröffentlichen". Leer = CSV wie bisher.
    live: "https://script.google.com/macros/s/AKfycbxe7XEtFTcCsZcjEDBA8PeKwRwsDBJrwoP7uU0nCcOTDTnjBr9MCL67dXb8Y7sIhbbbcQ/exec",

    // Quali-Sheet (Datei 1)
    quali: {

        spielplan:
            "https://docs.google.com/spreadsheets/d/e/2PACX-1vQbGuQj2xs_VuNjc927UZJ3D1lm2Dzxnzu2zdwKEjlQK_q5QIFM1BoDxqlS0Y66aiw-yxLT1D6YE-60/pub?gid=0&single=true&output=csv",

        ergebnisse:
            "https://docs.google.com/spreadsheets/d/e/2PACX-1vQbGuQj2xs_VuNjc927UZJ3D1lm2Dzxnzu2zdwKEjlQK_q5QIFM1BoDxqlS0Y66aiw-yxLT1D6YE-60/pub?gid=887910007&single=true&output=csv",

        teams:
            "https://docs.google.com/spreadsheets/d/e/2PACX-1vQbGuQj2xs_VuNjc927UZJ3D1lm2Dzxnzu2zdwKEjlQK_q5QIFM1BoDxqlS0Y66aiw-yxLT1D6YE-60/pub?gid=276869345&single=true&output=csv",

        // Tab "Finale" (Platz | Team_ID). Leer lassen ("") =
        // Finalisten kommen immer automatisch aus der Rangliste.
        finale: "https://docs.google.com/spreadsheets/d/e/2PACX-1vSEzLAat9ecGXb_Ewevw8mPX76YAlxPS4hrvReOibwVuA9pCxWLmGnGdLBx3LQRqr_-_PYjR9bM52jA/pub?gid=907294960&single=true&output=csv",

        // Tab "Startseite" (Einstellung | Wert): Phase und Termine
        // für den Hero der Startseite. Leer lassen ("") = es gelten
        // die Standardwerte oben in indexfolder/startseite.js.
        startseite: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQbGuQj2xs_VuNjc927UZJ3D1lm2Dzxnzu2zdwKEjlQK_q5QIFM1BoDxqlS0Y66aiw-yxLT1D6YE-60/pub?gid=646734875&single=true&output=csv"

    },

    // Finale-Sheet (Datei 2): Tab mit den LAN-Punkten
    lan: {

        ergebnisse:
            "https://docs.google.com/spreadsheets/d/e/2PACX-1vSEzLAat9ecGXb_Ewevw8mPX76YAlxPS4hrvReOibwVuA9pCxWLmGnGdLBx3LQRqr_-_PYjR9bM52jA/pub?gid=0&single=true&output=csv"

    },

    // Kampagnen pro Begegnung in der Quali
    kampagnenProBegegnung: 2,

    // Anzahl der Finalplätze (Platz 1 links, Platz 2 rechts)
    finalplaetze: 2,

    // Lesbarkeit der Teamfarben als Schrift auf dunklem Hintergrund.
    // 0   = Farben exakt wie im Sheet (keine Aufhellung)
    // 3   = leicht aufhellen, nur sehr dunkle Farben
    // 4.5 = gut lesbar (Webstandard)
    // 5.5 = sehr hell
    farbKontrast: 0

};
