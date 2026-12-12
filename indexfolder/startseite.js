/* =========================================================
   SAFEROOM LAN – STARTSEITE
   Steuert den Hero (Status, Countdown, Teams, nächstes Match)
   und den "Weiterlesen"-Knopf der News.

   Pflege: Phase und Termine stehen im Quali-Sheet im Tab
   "Startseite" (Spalten: Einstellung | Wert). Erlaubte
   Einstellungen:

     Phase           quali  oder  finale
     Eventname       z. B. SPRINGFEVER 2027
     Quali_Start     z. B. 05.01.2027 18:00  (leer = noch offen)
     Quali_Hinweis   Text, solange Quali_Start leer ist
     Finale_Start    z. B. 14.03.2027 10:00  (leer = noch offen)
     Finale_Hinweis  Text, solange Finale_Start leer ist

   Fehlt der Tab oder eine Zeile, gelten die Standardwerte
   im Block STARTSEITE unten. Teams, Logos, Farben, Spielplan
   und Punkte kommen wie auf der Quali-Seite aus dem Sheet.
========================================================= */


/* =========================================================
   1. STANDARDWERTE
   Werden vom Sheet-Tab "Startseite" überschrieben.
========================================================= */

const STARTSEITE = {

    // Name im Hero
    eventName: "SPRINGFEVER 2027",

    // Aktuelle Phase:
    // "quali"  = Online-Qualifikation (angekündigt, Countdown, läuft, beendet)
    // "finale" = LAN-Finale der beiden besten Teams
    phase: "quali",

    quali: {

        // Bestätigter Start, z. B. "05.01.2027 18:00".
        // Leer lassen, solange der Termin nicht feststeht.
        // Mit Datum: Countdown, nach dem Start automatisch Live-Ansicht.
        start: "",

        // Text, solange "start" leer ist. Leer = Zeile ausblenden.
        vorlaeufig: "Start voraussichtlich ab 05.01.2027",

        seite: "eventfolder/events/7springfever2027/qualifikation/springfever2027_quali.html"
    },

    finale: {

        // Bestätigter Start, z. B. "14.03.2027 10:00". Leer = "Termin folgt".
        start: "",

        // Text, solange "start" leer ist.
        vorlaeufig: "Termin folgt",

        // So lange gilt die LAN nach dem Start als "läuft".
        dauerStunden: 24,

        seite: "eventfolder/events/7springfever2027/7springfever2027.html"
    },

    // Pfade relativ zur Startseite
    pfade: {
        logos: "eventfolder/events/7springfever2027/Teamlogos/",
        spieler: "spielerfolder/"
    }

};


/* =========================================================
   2. HTML-ELEMENTE
========================================================= */

const hero = {
    subtitle: document.getElementById("heroSubtitle"),
    title: document.getElementById("heroTitle"),
    tagline: document.getElementById("heroTagline"),
    status: document.getElementById("heroStatus"),
    statusText: document.getElementById("heroStatusText"),
    badge: document.getElementById("heroBadge"),
    teams: document.getElementById("heroTeams"),
    live: document.getElementById("heroLive"),
    note: document.getElementById("heroNote"),
    actions: document.getElementById("heroActions")
};

const WEEKDAYS = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];

let countdownTimer = null;


/* =========================================================
   3. HILFSFUNKTIONEN
========================================================= */

const hasTeamData =
    typeof TeamDaten !== "undefined" &&
    typeof EVENT_CONFIG !== "undefined" &&
    typeof Papa !== "undefined";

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

function pad(number) {
    return String(number).padStart(2, "0");
}

function formatShortDate(date) {
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.`;
}

function formatFullDate(date) {
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

function formatTime(date) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Restzeit ausgeschrieben, nur Tage und Stunden:
// "25 Tage 2 Stunden", "1 Tag 1 Stunde", "5 Stunden", "unter 1 Stunde"
function formatCountdown(ms) {
    const totalHours = Math.floor(Math.max(0, ms) / 3600000);

    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;

    const dayText = days === 1 ? "1 Tag" : `${days} Tage`;
    const hourText = hours === 1 ? "1 Stunde" : `${hours} Stunden`;

    if (days > 0 && hours > 0) return `${dayText} ${hourText}`;
    if (days > 0) return dayText;
    if (hours > 0) return hourText;

    return "unter 1 Stunde";
}

function teamVars(team) {
    if (!hasTeamData || !team) return "";
    const vars = TeamDaten.cssVars(team, "--team");
    return vars ? ` style="${esc(vars)}"` : "";
}

function teamLogo(team) {
    const name = team?.name || "?";

    if (team?.logo) {
        return `
            <img
                class="team-logo"
                src="${esc(team.logo)}"
                alt=""
                onerror="this.style.visibility='hidden'">
        `;
    }

    return `
        <span class="team-logo team-logo-placeholder" aria-hidden="true">
            ${esc(name.charAt(0).toUpperCase())}
        </span>
    `;
}

function shortName(team) {
    if (!team) return "";
    return hasTeamData ? TeamDaten.shortName(team.name) : team.name;
}


/* =========================================================
   4. HERO-GRUNDGERÜST
========================================================= */

function setStatus(text, options = {}) {
    if (!hero.status) return;

    if (!text) {
        hero.status.hidden = true;
        return;
    }

    hero.status.hidden = false;
    hero.status.classList.remove("is-date");
    hero.statusText.classList.remove("is-date");
    hero.statusText.textContent = text;

    hero.badge.hidden = !options.badge;
    hero.badge.textContent = options.badge || "";
}

// Bestätigter Termin: Datum, darunter Startzeit, darunter Restzeit
function setDateStatus(startDate) {
    hero.status.hidden = false;
    hero.status.classList.add("is-date");
    hero.statusText.classList.add("is-date");
    hero.badge.hidden = true;

    hero.statusText.innerHTML = `
        <span class="status-date">${formatFullDate(startDate)}</span>
        <span class="status-time">Start ${formatTime(startDate)} Uhr</span>
        <span class="status-countdown">noch ${formatCountdown(startDate.getTime() - Date.now())}</span>
    `;
}

function setSubtitle(text, live = false) {
    hero.subtitle.textContent = text;
    hero.subtitle.classList.toggle("is-live", live);
}

function setNote(text) {
    hero.note.hidden = !text;
    hero.note.textContent = text || "";
}

function setButtons(buttons) {
    hero.actions.innerHTML = buttons.map(button => `
        <a href="${esc(button.href)}" class="${button.secondary ? "secondary-btn" : "primary-btn"}">
            ${esc(button.label)}
        </a>
    `).join("");
}

// Countdown bis "start". Danach wird "onStart" einmal aufgerufen.
function startCountdown(startDate, onStart) {
    clearInterval(countdownTimer);

    const tick = () => {
        if (startDate.getTime() - Date.now() <= 0) {
            clearInterval(countdownTimer);
            onStart();
            return;
        }

        setDateStatus(startDate);
    };

    tick();
    countdownTimer = setInterval(tick, 30000);
}


/* =========================================================
   5. TEAMS (QUALI) UND FINALISTEN
========================================================= */

function renderTeams(teams) {
    if (!teams.length) {
        hero.teams.innerHTML = "";
        return;
    }

    hero.teams.style.setProperty("--team-count", Math.min(teams.length, 4));

    hero.teams.innerHTML = teams.map(team => `
        <div class="hero-team"${teamVars(team)}>
            ${teamLogo(team)}
            <span class="hero-team-name">${esc(shortName(team))}</span>
        </div>
    `).join("");
}

function renderFinalists(finalists) {
    const side = (team, place) => `
        <div class="hero-team"${teamVars(team)}>
            ${teamLogo(team)}
            <span class="hero-team-name">${team ? esc(shortName(team)) : "OFFEN"}</span>
            <small>QUALI-PLATZ ${place}</small>
        </div>
    `;

    hero.teams.innerHTML = `
        <div class="hero-versus">
            ${side(finalists[0], 1)}
            <span class="versus-vs">VS</span>
            ${side(finalists[1], 2)}
        </div>
    `;
}


/* =========================================================
   6. LIVE: NÄCHSTES MATCH UND TABELLE
========================================================= */

// Gleiche Regel wie auf der Quali-Seite: Uhrzeit im Datum gilt,
// sonst Mittwoch 18:00, Samstag 21:00 bzw. 23:00 (2. Spiel).
function matchTime(match, spielplan) {
    const raw = cleanText(match.Datum);

    const explicit = raw.match(/\s(\d{1,2})[:.](\d{2})\s*(?:uhr)?\s*$/i);
    if (explicit) return `${pad(explicit[1])}:${explicit[2]}`;

    const date = parseDateTime(raw);
    if (!date) return "";

    if (date.getDay() === 3) return "18:00";

    if (date.getDay() === 6) {
        const sameDay = spielplan.filter(row => {
            const other = parseDateTime(row.Datum);
            return other && other.toDateString() === date.toDateString();
        });

        const position = sameDay.findIndex(row =>
            cleanText(row.Match_ID) === cleanText(match.Match_ID)
        );

        return position > 0 ? "23:00" : "21:00";
    }

    return "";
}

function findNextMatch(data) {
    const grouped = TeamDaten.groupResultsByMatch(data.ergebnisse);
    const perMatch = EVENT_CONFIG.kampagnenProBegegnung;

    const open = data.spielplan.filter(match => {
        const campaigns = Object.values(grouped[cleanText(match.Match_ID)] || {});
        const done = campaigns.filter(rows => TeamDaten.isCampaignComplete(rows)).length;
        return done < perMatch;
    });

    open.sort((a, b) => {
        const dateA = parseDateTime(a.Datum)?.getTime() ?? Infinity;
        const dateB = parseDateTime(b.Datum)?.getTime() ?? Infinity;
        return dateA - dateB;
    });

    return open[0] || null;
}

function renderTicket(match, data) {
    if (!match) {
        return `
            <div class="live-ticket">
                <div class="live-match">
                    <span class="live-label">ALLE MATCHES GESPIELT</span>
                    <span class="hero-team-name">Die Finalisten stehen fest.</span>
                </div>
            </div>
        `;
    }

    const team1 = TeamDaten.findTeam(data.teams, match.Team_1);
    const team2 = TeamDaten.findTeam(data.teams, match.Team_2);
    const date = parseDateTime(match.Datum);
    const time = matchTime(match, data.spielplan);

    const dateBlock = date
        ? `
            <span>${WEEKDAYS[date.getDay()]}</span>
            <strong>${formatShortDate(date)}</strong>
            ${time ? `<em>${esc(time)}</em>` : ""}
        `
        : `
            <span>TERMIN</span>
            <strong>--</strong>
            <em>OFFEN</em>
        `;

    const side = (team, fallback, css) => `
        <span class="live-team ${css}"${teamVars(team)}>
            ${teamLogo(team || { name: fallback })}
            <span>${esc(team ? shortName(team) : fallback)}</span>
        </span>
    `;

    return `
        <div class="live-ticket">
            <div class="live-date">${dateBlock}</div>
            <div class="live-match">
                <span class="live-label">NÄCHSTES MATCH</span>
                <div class="live-teams">
                    ${side(team1, match.Team_1, "team-1")}
                    <span class="live-vs">VS</span>
                    ${side(team2, match.Team_2, "team-2")}
                </div>
            </div>
        </div>
    `;
}

function renderTable(data) {
    const places = EVENT_CONFIG.finalplaetze;
    const ranking = TeamDaten.calculateRanking(data, EVENT_CONFIG.kampagnenProBegegnung);

    const rows = ranking.map((team, index) => `
        <div class="live-row${index < places ? " is-final" : ""}"${teamVars(team)}>
            <span class="live-rank">${index + 1}</span>
            <span class="live-bar" aria-hidden="true"></span>
            <span class="live-name">${esc(team.name)}</span>
            <span class="live-points">${TeamDaten.formatPoints(team.totalPoints)}</span>
        </div>
    `).join("");

    return `
        <div class="live-table">
            ${rows}
            <span class="live-hint">Platz 1 bis ${places} ziehen ins LAN-Finale ein</span>
        </div>
    `;
}


/* =========================================================
   7. PHASE: QUALIFIKATION
========================================================= */

function showQualiAnnounced(data) {
    const config = STARTSEITE.quali;
    const teams = data?.teams || [];
    const places = hasTeamData ? EVENT_CONFIG.finalplaetze : 2;

    setSubtitle("NÄCHSTES EVENT");
    hero.tagline.textContent = "ONLINE-QUALIFIKATION";
    hero.live.hidden = true;

    renderTeams(teams);

    setNote(teams.length
        ? `${teams.length} Teams · ${places} Plätze für das LAN-Finale`
        : `${places} Plätze für das LAN-Finale`);

    setButtons([{ label: "Zur Qualifikation", href: config.seite }]);

    const start = parseDateTime(config.start);

    if (start && start > new Date()) {
        startCountdown(
            start,
            () => showQualiLive(data)
        );
        return;
    }

    setStatus(config.vorlaeufig, { badge: "VORLÄUFIG" });
}

function showQualiLive(data) {
    const config = STARTSEITE.quali;

    hero.tagline.textContent = "ONLINE-QUALIFIKATION";
    setStatus("");
    setNote("");
    hero.teams.innerHTML = "";

    setButtons([{ label: "Zur Qualifikation", href: config.seite }]);

    // Ohne Sheet-Daten: nur Status anzeigen
    if (!data) {
        setSubtitle("QUALIFIKATION LÄUFT", true);
        hero.live.hidden = true;
        return;
    }

    const next = findNextMatch(data);

    setSubtitle(next ? "QUALIFIKATION LÄUFT" : "QUALIFIKATION BEENDET", Boolean(next));

    hero.live.innerHTML = renderTicket(next, data) + renderTable(data);
    hero.live.hidden = false;
}

function showQuali(data) {
    const start = parseDateTime(STARTSEITE.quali.start);

    if (start && start <= new Date()) {
        showQualiLive(data);
    } else {
        showQualiAnnounced(data);
    }
}


/* =========================================================
   8. PHASE: LAN-FINALE
========================================================= */

function showFinale(data) {
    const config = STARTSEITE.finale;

    hero.tagline.textContent = "LAN-FINALE";
    hero.live.hidden = true;
    setNote("");

    const finalists = data
        ? TeamDaten.determineFinalists(
            data,
            EVENT_CONFIG.kampagnenProBegegnung,
            EVENT_CONFIG.finalplaetze
        )
        : [null, null];

    renderFinalists(finalists);

    setButtons([
        { label: "Zum Finale", href: config.seite },
        { label: "Quali-Rückblick", href: STARTSEITE.quali.seite, secondary: true }
    ]);

    const start = parseDateTime(config.start);
    const now = new Date();

    if (!start) {
        setSubtitle("NÄCHSTES EVENT");
        setStatus(config.vorlaeufig);
        return;
    }

    const end = new Date(start.getTime() + config.dauerStunden * 60 * 60 * 1000);

    if (start > now) {
        setSubtitle("NÄCHSTES EVENT");
        startCountdown(
            start,
            () => showFinale(data)
        );
        return;
    }

    if (now < end) {
        setSubtitle("LAN LÄUFT", true);
        setStatus("Die LAN läuft gerade!");
        return;
    }

    setSubtitle("LAN BEENDET");
    setStatus("Ergebnisse und Rückblick online");
}


/* =========================================================
   9. NEWS: WEITERLESEN
========================================================= */

function initNewsToggle() {
    document.querySelectorAll(".news-more").forEach(button => {
        const text = document.getElementById(button.getAttribute("aria-controls"));
        if (!text) return;

        // Knopf nur zeigen, wenn der Text wirklich gekürzt ist
        if (text.scrollHeight <= text.clientHeight + 2) {
            button.hidden = true;
        }

        button.addEventListener("click", () => {
            const open = text.classList.toggle("is-open");
            button.setAttribute("aria-expanded", String(open));
            button.textContent = open ? "Weniger ‹" : "Weiterlesen ›";
        });
    });
}


/* =========================================================
   10. START
========================================================= */

// Name im Sheet -> Feld in STARTSEITE
const SHEET_SETTINGS = {
    "phase": (value) => {
        const phase = value.toLowerCase();
        if (phase === "quali" || phase === "finale") STARTSEITE.phase = phase;
    },
    "eventname": (value) => { STARTSEITE.eventName = value; },
    "quali_start": (value) => { STARTSEITE.quali.start = value; },
    "quali_hinweis": (value) => { STARTSEITE.quali.vorlaeufig = value; },
    "finale_start": (value) => { STARTSEITE.finale.start = value; },
    "finale_hinweis": (value) => { STARTSEITE.finale.vorlaeufig = value; }
};

// Liest den Tab "Startseite". Eine leere Zelle bei Start
// bedeutet "Termin offen" und überschreibt den Standardwert.
async function loadSettings() {
    const url = EVENT_CONFIG.quali.startseite;
    if (!url) return;

    try {
        const rows = await TeamDaten.loadCSV(url, ["Einstellung", "Wert"]);

        rows.forEach(row => {
            const key = cleanText(row.Einstellung).toLowerCase();
            const apply = SHEET_SETTINGS[key];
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
        console.error("Sheet-Daten für die Startseite nicht geladen:", error);
        return null;
    }
}

async function loadSheetData() {
    if (!hasTeamData) return null;

    TeamDaten.setup({
        logoPfad: STARTSEITE.pfade.logos,
        spielerPfad: STARTSEITE.pfade.spieler
    });

    const [, data] = await Promise.all([loadSettings(), loadTeamData()]);

    return data;
}

function renderHero(data) {
    hero.title.textContent = STARTSEITE.eventName;

    if (STARTSEITE.phase === "finale") {
        showFinale(data);
    } else {
        showQuali(data);
    }
}

async function initStartseite() {
    initNewsToggle();

    if (!hero.subtitle) return;

    // Erst Termine und Teams aus dem Sheet holen, dann einmal
    // zeichnen. Bis dahin steht der Text aus index.html da.
    const data = await loadSheetData();

    renderHero(data);
}

initStartseite();
