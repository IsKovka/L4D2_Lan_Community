/* =========================================================
   SAFEROOM LAN – EVENTÜBERSICHT
   Füllt die Karte "Als Nächstes" (Event mit Quali):
   Teams, Status, Termine und Fortschritt.

   Termine und Phase kommen aus dem gleichen Sheet-Tab
   "Startseite" wie auf der Startseite (event_config.js).
   Hier muss nichts gepflegt werden.
========================================================= */


/* =========================================================
   1. STANDARDWERTE (nur falls das Sheet nicht lädt)
========================================================= */

const NEXT_EVENT = {
    phase: "quali",
    qualiStart: "",
    qualiHinweis: "Start voraussichtlich ab 05.01.2027",
    finaleStart: "",
    finaleHinweis: "Termin folgt",
    finaleDauerStunden: 24,
    logoPfad: "eventfolder/events/7springfever2027/Teamlogos/",
    spielerPfad: "spielerfolder/"
};


/* =========================================================
   2. HTML-ELEMENTE
========================================================= */

const nextEl = {
    status: document.getElementById("nextStatus"),
    teams: document.getElementById("nextTeams"),
    quali: document.getElementById("stageQuali"),
    qualiInfo: document.getElementById("stageQualiInfo"),
    progress: document.getElementById("stageProgress"),
    progressFill: document.getElementById("progressFill"),
    progressText: document.getElementById("progressText"),
    finale: document.getElementById("stageFinale"),
    finaleInfo: document.getElementById("stageFinaleInfo"),
    finalists: document.getElementById("stageFinalists")
};


/* =========================================================
   3. HILFSFUNKTIONEN
========================================================= */

function esc(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function cleanText(value) {
    return String(value ?? "").trim();
}

function pad(number) {
    return String(number).padStart(2, "0");
}

// Liest "05.01.2027", "05.01.2027 18:00" oder "2027-01-05T18:00".
function parseDateTime(value) {
    const input = cleanText(value);
    if (!input) return null;

    const german = input.match(
        /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?:\s+(\d{1,2})[:.](\d{2}))?/
    );

    if (german) {
        let year = Number(german[3]);
        if (year < 100) year += 2000;

        const date = new Date(
            year,
            Number(german[2]) - 1,
            Number(german[1]),
            Number(german[4] || 0),
            Number(german[5] || 0)
        );

        return isNaN(date.getTime()) ? null : date;
    }

    const iso = new Date(input);
    return isNaN(iso.getTime()) ? null : iso;
}

// "05.01.2027 · 18:00" (Uhrzeit nur, wenn eine eingetragen ist)
function formatDate(date) {
    const day = `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
    const hasTime = date.getHours() !== 0 || date.getMinutes() !== 0;
    return hasTime ? `${day} · ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
}

// "noch 25 Tage", "noch 1 Tag", "noch 5 Stunden"
function formatRemaining(date) {
    const hours = Math.max(0, Math.floor((date.getTime() - Date.now()) / 3600000));
    const days = Math.floor(hours / 24);

    if (days > 1) return `noch ${days} Tage`;
    if (days === 1) return "noch 1 Tag";
    if (hours > 1) return `noch ${hours} Stunden`;
    return "gleich geht's los";
}

function teamVars(team) {
    const vars = team ? TeamDaten.cssVars(team, "--team") : "";
    return vars ? ` style="${esc(vars)}"` : "";
}

function teamLogo(team) {
    if (!team?.logo) return "";

    return `
        <img
            class="team-logo"
            src="${esc(team.logo)}"
            alt="${esc(team.name)}"${teamVars(team)}
            onerror="this.style.display='none'">
    `;
}


/* =========================================================
   4. ANZEIGE
========================================================= */

function setStatus(text, live = false) {
    nextEl.status.hidden = !text;
    nextEl.status.textContent = text || "";
    nextEl.status.classList.toggle("is-live", live);
}

function setStage(el, state) {
    el.classList.toggle("is-active", state === "active");
    el.classList.toggle("is-done", state === "done");

    const num = el.querySelector(".stage-num");
    num.textContent = state === "done" ? "✓" : num.dataset.num || num.textContent;
}

function countFinishedMatches(data) {
    const grouped = TeamDaten.groupResultsByMatch(data.ergebnisse);
    const perMatch = EVENT_CONFIG.kampagnenProBegegnung;

    const finished = data.spielplan.filter(match => {
        const campaigns = Object.values(grouped[cleanText(match.Match_ID)] || {});
        const done = campaigns.filter(rows => TeamDaten.isCampaignComplete(rows)).length;
        return done >= perMatch;
    }).length;

    return { finished, total: data.spielplan.length };
}

function renderQualiPhase(data) {
    const start = parseDateTime(NEXT_EVENT.qualiStart);
    const now = new Date();

    setStage(nextEl.quali, "active");
    setStage(nextEl.finale, "");
    nextEl.finalists.hidden = true;

    // Termin offen
    if (!start) {
        nextEl.qualiInfo.textContent = NEXT_EVENT.qualiHinweis;
        nextEl.progress.hidden = true;
        setStatus("");
        return;
    }

    // Termin steht, noch nicht gestartet
    if (start > now) {
        nextEl.qualiInfo.textContent = formatDate(start);
        nextEl.progress.hidden = true;
        setStatus(formatRemaining(start));
        return;
    }

    // Quali läuft
    nextEl.qualiInfo.textContent = "läuft";
    setStatus("LIVE", true);

    if (data && data.spielplan.length) {
        const { finished, total } = countFinishedMatches(data);
        nextEl.progressFill.style.width = `${Math.round((finished / total) * 100)}%`;
        nextEl.progressText.textContent = `${finished} von ${total} Matches`;
        nextEl.progress.hidden = false;
    }
}

function renderFinalePhase(data) {
    const start = parseDateTime(NEXT_EVENT.finaleStart);
    const now = new Date();

    setStage(nextEl.quali, "done");
    nextEl.qualiInfo.textContent = "beendet";

    // Knöpfe tauschen: Finale zuerst, Quali als Rückblick
    const [primary, secondary] = document.querySelectorAll(".next-actions a");
    if (primary && secondary && !primary.dataset.swapped) {
        const qualiHref = primary.href;
        primary.href = secondary.href;
        primary.textContent = "Zum Finale";
        secondary.href = qualiHref;
        secondary.textContent = "Quali-Rückblick";
        primary.dataset.swapped = "true";
    }
    nextEl.progress.hidden = true;
    setStage(nextEl.finale, "active");

    // Finalisten aus dem Sheet
    if (data) {
        const finalists = TeamDaten.determineFinalists(
            data,
            EVENT_CONFIG.kampagnenProBegegnung,
            EVENT_CONFIG.finalplaetze
        );

        if (finalists[0] && finalists[1]) {
            nextEl.finalists.innerHTML = `
                ${teamLogo(finalists[0])}
                <span>${esc(TeamDaten.shortName(finalists[0].name))}</span>
                <span class="vs">VS</span>
                <span>${esc(TeamDaten.shortName(finalists[1].name))}</span>
                ${teamLogo(finalists[1])}
            `;
            nextEl.finalists.hidden = false;
        }
    }

    if (!start) {
        nextEl.finaleInfo.textContent = NEXT_EVENT.finaleHinweis;
        setStatus("");
        return;
    }

    nextEl.finaleInfo.textContent = formatDate(start);

    const end = new Date(start.getTime() + NEXT_EVENT.finaleDauerStunden * 3600000);

    if (start > now) {
        setStatus(formatRemaining(start));
    } else if (now < end) {
        setStatus("LIVE", true);
    } else {
        setStatus("BEENDET");
    }
}

function renderNextEvent(data) {
    // Teamlogos im Bild
    if (data) {
        nextEl.teams.innerHTML = data.teams.map(teamLogo).join("");
    }

    if (NEXT_EVENT.phase === "finale") {
        renderFinalePhase(data);
    } else {
        renderQualiPhase(data);
    }
}


/* =========================================================
   5. DATEN LADEN
========================================================= */

const SETTINGS_MAP = {
    "phase": value => {
        const phase = value.toLowerCase();
        if (phase === "quali" || phase === "finale") NEXT_EVENT.phase = phase;
    },
    "quali_start": value => { NEXT_EVENT.qualiStart = value; },
    "quali_hinweis": value => { NEXT_EVENT.qualiHinweis = value; },
    "finale_start": value => { NEXT_EVENT.finaleStart = value; },
    "finale_hinweis": value => { NEXT_EVENT.finaleHinweis = value; }
};

async function loadSettings() {
    const url = EVENT_CONFIG.quali.startseite || EVENT_CONFIG.startseite;
    if (!url) return;

    try {
        const rows = await TeamDaten.loadCSV(url, ["Einstellung", "Wert"]);

        rows.forEach(row => {
            const apply = SETTINGS_MAP[cleanText(row.Einstellung).toLowerCase()];
            if (apply) apply(cleanText(row.Wert));
        });
    } catch (error) {
        console.error("Tab \"Startseite\" nicht geladen, Standardwerte aktiv:", error);
    }
}

async function loadTeamData() {
    try {
        return await TeamDaten.loadQualification(EVENT_CONFIG.quali);
    } catch (error) {
        console.error("Quali-Daten nicht geladen:", error);
        return null;
    }
}

async function initEventOverview() {
    if (!nextEl.quali) return;

    // Stufennummern merken (für den Wechsel auf ✓)
    document.querySelectorAll(".stage-num").forEach(num => {
        num.dataset.num = num.textContent.trim();
    });

    const ready =
        typeof TeamDaten !== "undefined" &&
        typeof EVENT_CONFIG !== "undefined" &&
        typeof Papa !== "undefined";

    if (!ready) {
        renderNextEvent(null);
        return;
    }

    TeamDaten.setup({
        logoPfad: NEXT_EVENT.logoPfad,
        spielerPfad: NEXT_EVENT.spielerPfad
    });

    const [, data] = await Promise.all([loadSettings(), loadTeamData()]);

    renderNextEvent(data);

    // Restzeit jede Minute aktualisieren
    setInterval(() => renderNextEvent(data), 60000);
}

initEventOverview();
