/* =========================================================
   SPRINGFEVER 2027 – ONLINE-QUALIFIKATION
   Darstellung der Quali-Seite.

   Der Code kennt keine Teams und keine Farben. Teams, Spieler,
   Farben und Logos kommen aus Google Sheets (siehe
   ../event_config.js und ../../0allgemein/teamdaten.js).

   In einer Begegnung gibt es nur "Team 1" und "Team 2"
   (Spalten Team_1 / Team_2 im Spielplan). Das bestimmt die
   Reihenfolge, nicht die Farbe: Jedes Team bringt seine
   eigene Farbe aus dem Teams-Tab mit.
========================================================= */


/* =========================================================
   1. EINSTELLUNGEN UND DATEN
========================================================= */

const CAMPAIGNS_PER_MATCH = EVENT_CONFIG.kampagnenProBegegnung;

const FINAL_PLACES = EVENT_CONFIG.finalplaetze;

// Pfade relativ zu dieser Seite.
TeamDaten.setup({
    logoPfad: "../Teamlogos/",
    spielerPfad: "../../../../spielerfolder/"
});

const {
    clean,
    escapeHTML,
    formatPoints
} = TeamDaten;

let spielplan = [];

let ergebnisse = [];

let teams = [];

let finale = [];


/* =========================================================
   2. ZUGRIFF AUF DIE GEMEINSAMEN TEAMDATEN
========================================================= */

function qualiData() {
    return { spielplan, ergebnisse, teams, finale };
}

function findTeam(identifier) {
    return TeamDaten.findTeam(teams, identifier);
}

function groupAllResultsByMatch() {
    return TeamDaten.groupResultsByMatch(ergebnisse);
}

function isCampaignComplete(rows) {
    return TeamDaten.isCampaignComplete(rows);
}

function calculateCampaign(rows) {
    return TeamDaten.calculateCampaign(rows);
}

function calculateRanking() {
    return TeamDaten.calculateRanking(qualiData(), CAMPAIGNS_PER_MATCH);
}

function getCompletedCampaignsForMatch(matchID) {
    const campaigns = groupAllResultsByMatch()[clean(matchID)] || {};

    return Object.entries(campaigns)
        .filter(([campaignID, rows]) => isCampaignComplete(rows))
        .map(([campaignID, rows]) => ({ campaignID, rows }));
}

function getPlayerImage(team, playerName) {
    return team?.playerImages?.[playerName] || null;
}


/* =========================================================
   3. TEAMFARBEN
   Die Farben werden als CSS-Variablen an die Elemente
   gehängt. Das Stylesheet nutzt nur diese Variablen.
========================================================= */

// Einzelnes Team (Rangliste, Finale): --team-color, --team-text, ...
function teamStyle(team) {
    const vars = TeamDaten.cssVars(team, "--team");
    return vars ? ` style="${vars}"` : "";
}

// Begegnung: --team-1-... und --team-2-... an der ganzen Karte.
// Die Klassen .team-1 / .team-2 im CSS greifen darauf zu.
function matchStyle(team1, team2) {
    const vars = [
        TeamDaten.cssVars(team1, "--team-1"),
        TeamDaten.cssVars(team2, "--team-2")
    ].filter(Boolean).join(";");

    return vars ? ` style="${vars}"` : "";
}


/* =========================================================
   4. TEAMLOGOS UND ANSTOSSZEITEN
========================================================= */

// Kleines Teamlogo für die geschlossenen Ticket-Karten.
// Ohne Logo erscheint der Anfangsbuchstabe als Platzhalter.
function renderTicketLogo(team, teamName) {
    const name = teamName || "Team";

    if (team?.logo) {
        return `
            <img
                class="match-ticket-logo"
                src="${escapeHTML(team.logo)}"
                alt=""
                loading="lazy"
                onerror="this.style.visibility='hidden'"
            >
        `;
    }

    return `
        <span class="match-ticket-logo match-ticket-logo-placeholder" aria-hidden="true">
            ${escapeHTML(name.charAt(0).toUpperCase())}
        </span>
    `;
}



// Anstoßzeit einer Begegnung.
// Steht im Datum eine Uhrzeit (z. B. "09.01.2027 21:00"), gilt diese.
// Sonst: Mittwoch 18:00 Uhr, Samstag erstes Spiel 21:00 Uhr,
// zweites Spiel 23:00 Uhr (Reihenfolge wie im Spielplan).
function getMatchTime(match) {
    const raw = clean(match && match.Datum);

    const explicitTime = raw.match(/(\d{1,2})[:.](\d{2})\s*(?:uhr)?\s*$/i);

    if (explicitTime && /\s/.test(raw)) {
        return `${explicitTime[1].padStart(2, "0")}:${explicitTime[2]}`;
    }

    const date = parseDate(raw);

    if (!date) return "";

    const weekday = date.getDay();

    if (weekday === 3) return "18:00";

    if (weekday === 6) {
        const sameDay = spielplan.filter(row => {
            const other = parseDate(row.Datum);
            return other && other.toDateString() === date.toDateString();
        });

        const position = sameDay.findIndex(row =>
            clean(row.Match_ID) === clean(match.Match_ID)
        );

        return position > 0 ? "23:00" : "21:00";
    }

    return "";
}

// Datumsabschnitt links in den geschlossenen Ticket-Karten.
function renderTicketDate(value, time) {
    const parsedDate = parseDate(value);
    const date = getDateParts(value);

    if (!parsedDate) {
        return `
            <div class="match-ticket-date">
                <strong>--</strong>
                <span>TERMIN</span>
                <small>OFFEN</small>
            </div>
        `;
    }

    return `
        <div class="match-ticket-date">
            <strong>${date.day}</strong>
            <span>${escapeHTML(date.month)}</span>
            <small>${date.year}</small>
            ${time ? `<em class="match-ticket-time">${escapeHTML(time)}</em>` : ""}
        </div>
    `;
}


/* =========================================================
   6. DATUMSFUNKTIONEN
========================================================= */

function parseDate(value) {

    const input = clean(value);

    if (!input) return null;

    // Deutsches Format: 27.12.2026 oder 27.12.26

    const germanDate = input.match(

        /^(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})(?:\s.*)?$/

    );

    if (germanDate) {

        const day = Number(germanDate[1]);

        const month = Number(germanDate[2]) - 1;

        let year = Number(germanDate[3]);

        if (year < 100) {

            year += year <= 69 ? 2000 : 1900;

        }

        const date = new Date(year, month, day);

        if (

            date.getFullYear() !== year ||

            date.getMonth() !== month ||

            date.getDate() !== day

        ) {

            return null;

        }

        return date;

    }

    // ISO-Format: 2026-12-27

    const isoDate = input.match(

        /^(\d{4})-(\d{2})-(\d{2})/

    );

    if (isoDate) {

        const year = Number(isoDate[1]);

        const month = Number(isoDate[2]) - 1;

        const day = Number(isoDate[3]);

        const date = new Date(year, month, day);

        if (

            date.getFullYear() !== year ||

            date.getMonth() !== month ||

            date.getDate() !== day

        ) {

            return null;

        }

        return date;

    }

    return null;

}


function formatDate(value) {

    const date = parseDate(value);

    if (!date) return clean(value);

    return date.toLocaleDateString("de-DE", {

        day: "2-digit",

        month: "2-digit",

        year: "numeric"

    });

}


function getDateParts(value) {

    const date = parseDate(value);

    if (!date) {

        return {

            day: "--",

            month: "",

            year: ""

        };

    }

    return {

        day: String(date.getDate()).padStart(2, "0"),

        month: date.toLocaleDateString("de-DE", {

            month: "short"

        }).replace(".", "").toUpperCase(),

        year: date.getFullYear()

    };

}



/* =========================================================
   12. RANGLISTE ANZEIGEN
========================================================= */

function renderRanking() {

    const container = document.getElementById(
        "rankingContainer"
    );

    if (!container) return;

    const ranking = calculateRanking();

    if (ranking.length === 0) {

        container.innerHTML = `

            <div class="empty-results">

                <h3>KEINE TEAMS GEFUNDEN</h3>

                <p>Die Teamdaten konnten nicht verarbeitet werden.</p>

            </div>

        `;

        return;

    }


    // Finalisten (inkl. Überschreibung aus dem Tab "Finale")
    // bekommen die Qualifiziert-Markierung.
    const finalistIDs = TeamDaten
        .determineFinalists(qualiData(), CAMPAIGNS_PER_MATCH, FINAL_PLACES)
        .filter(Boolean)
        .map(team => team.id);

    container.innerHTML = ranking.map((team, index) => {

        const position = index + 1;

        const qualified = finalistIDs.length > 0
            ? finalistIDs.includes(team.id)
            : position <= FINAL_PLACES;

        const status = qualified ? "qualified" : "eliminated";

        const logoPath = team.logo;

        const logoHTML = logoPath

            ? `

                <img

                    class="ranking-team-logo"

                    src="${escapeHTML(logoPath)}"

                    alt="${escapeHTML(team.name)}"

                >

            `

            : "";


        const playerHTML = team.players.map(playerName => {

            const imagePath = getPlayerImage(team, playerName);

            const avatar = imagePath

                ? `

                    <img

                        src="${escapeHTML(imagePath)}"

                        alt="${escapeHTML(playerName)}"

                        loading="lazy"

                        onerror="this.style.display='none'"

                    >

                `

                : `

                    <span class="ranking-player-placeholder">

                        ${escapeHTML(playerName.charAt(0).toUpperCase())}

                    </span>

                `;

            return `

                <div class="ranking-player">

                    ${avatar}

                    <span>${escapeHTML(playerName)}</span>

                </div>

            `;

        }).join("");


        return `

            <article

                class="ranking-row ${status}"${teamStyle(team)}

                data-team-id="${escapeHTML(team.id)}"

                data-position="${position}"

            >

                <div class="ranking-position">

                    <span class="position-number">

                        ${String(position).padStart(2, "0")}

                    </span>

                </div>

                <div class="ranking-team">

                    ${logoHTML}

                    <div class="ranking-team-info">

                        <strong>${escapeHTML(team.name)}</strong>

                        <div class="ranking-player-list">

                            ${playerHTML}

                        </div>

                    </div>

                </div>

                <div class="ranking-games">

                    <strong>

                        ${team.playedMatches} / ${team.scheduledMatches}

                    </strong>

                    <span>Begegnungen</span>

                </div>

                <div class="ranking-points">

                    ${formatPoints(team.totalPoints)}

                    <span>PUNKTE</span>

                </div>

            </article>

        `;

    }).join("");


    /* -----------------------------------------------------
       GEMEINSAME SPIELERSPALTEN FÜR ALLE TEAMS

       Die Breite jeder Spalte richtet sich nach dem längsten
       Spielereintrag an derselben Position über alle Teams.

       Dadurch bleiben sämtliche Spielerbilder senkrecht
       untereinander, ohne unnötige Freiräume.
    ----------------------------------------------------- */

    const playerLists = Array.from(

        container.querySelectorAll(".ranking-player-list")

    );

    const columnWidths = [0, 0, 0, 0];


    // Für die Messung zunächst natürliche Inhaltsbreiten nutzen.

    playerLists.forEach(list => {

        list.style.gridTemplateColumns = "repeat(4, max-content)";

    });


    // Größten Eintrag je Spalte über alle Teams ermitteln.

    playerLists.forEach(list => {

        Array.from(list.children).forEach((player, index) => {

            const column = index % 4;

            const width = player.getBoundingClientRect().width;

            columnWidths[column] = Math.max(

                columnWidths[column],

                width

            );

        });

    });


    // Gemeinsame Spaltenbreiten als CSS-Variablen hinterlegen.

    const widths = columnWidths.map(width =>

        Math.max(60, Math.ceil(width))

    );

    container.style.setProperty(

        "--ranking-player-col-1",

        `${widths[0]}px`

    );

    container.style.setProperty(

        "--ranking-player-col-2",

        `${widths[1]}px`

    );

    container.style.setProperty(

        "--ranking-player-col-3",

        `${widths[2]}px`

    );

    container.style.setProperty(

        "--ranking-player-col-4",

        `${widths[3]}px`

    );

    // Gemeinsame Breiten für die Tablet-Ansicht mit zwei Spalten.

    container.style.setProperty(

        "--ranking-player-col-13",

        `${Math.max(widths[0], widths[2])}px`

    );

    container.style.setProperty(

        "--ranking-player-col-24",

        `${Math.max(widths[1], widths[3])}px`

    );

    // Größte Breite für die einspaltige Smartphone-Ansicht.

    container.style.setProperty(

        "--ranking-player-col-all",

        `${Math.max(...widths)}px`

    );


    // Temporäre Messwerte entfernen. Die CSS-Variablen übernehmen.

    playerLists.forEach(list => {

        list.style.gridTemplateColumns = "";

    });

}



/* =========================================================
   13. MATCHDATEN UND STATUS
========================================================= */

function getMatchData(match) {

    const matchID = clean(match.Match_ID);

    const grouped = groupAllResultsByMatch();

    const assignedCampaigns = grouped[matchID] || {};

    const completedCampaigns =

        getCompletedCampaignsForMatch(matchID);

    const completedCount = completedCampaigns.length;

    let team1Total = 0;

    let team2Total = 0;

    completedCampaigns.forEach(item => {

        const campaign = calculateCampaign(item.rows);

        team1Total += campaign.team1Total;

        team2Total += campaign.team2Total;

    });

    const campaignNames = Object.values(assignedCampaigns)

        .map(rows => clean(rows[0]?.Kampagne))

        .filter(Boolean);

    let status;

    let statusClass;

    if (completedCount >= CAMPAIGNS_PER_MATCH) {

        status = "ABGESCHLOSSEN";

        statusClass = "completed";

    } else if (completedCount > 0) {

        status = "IN BEARBEITUNG";

        statusClass = "in-progress";

    } else {

        status = "AUSSTEHEND";

        statusClass = "upcoming";

    }

    return {

        completedCount,

        team1Total,

        team2Total,

        campaignNames,

        status,

        statusClass

    };

}


/* =========================================================
   14. ANSTEHENDE BEGEGNUNGEN – MATCH DOSSIER
========================================================= */

// Liefert die zu einer Begegnung eingetragenen Kampagnen
// einschließlich ihrer Vorschaubilder.

function getAssignedCampaignsForMatch(matchID) {

    const grouped = groupAllResultsByMatch();

    const assignedCampaigns = grouped[clean(matchID)] || {};

    return Object.entries(assignedCampaigns).map(

        ([campaignID, rows]) => {

            const campaignName = clean(rows[0]?.Kampagne);

            const imageNumber = getCampaignImageNumber(campaignID);

            const cover = imageNumber

                ? `../../0allgemein/Kampagnencover/${imageNumber}_0.png`

                : null;

            return {

                id: campaignID,

                name: campaignName || "Kampagne",

                cover,

                chapterCount: rows.length,

                complete: isCampaignComplete(rows)

            };

        }

    );

}


// =========================================================
// GEÖFFNETE KARTEN – GEMEINSAME BAUSTEINE
// Werden von den anstehenden Begegnungen und der
// Match-History gleichermaßen genutzt.
// =========================================================

// Kurzname eines Teams: das letzte Wort ("Dagestani Bears" -> "Bears").
function getTeamShortName(teamName) {
    const fullName = clean(teamName);
    const words = fullName.split(/\s+/).filter(Boolean);

    return words.length > 1 ? words[words.length - 1] : fullName;
}

// Teamname mit Kurzform. Die Kurzform erscheint nur dort,
// wo der volle Name nicht genug Platz hat (per CSS gesteuert).
function renderTeamLabel(teamName) {
    const fullName = clean(teamName) || "Team";
    const shortName = getTeamShortName(fullName);

    if (shortName === fullName) {
        return escapeHTML(fullName);
    }

    return `<span class="team-name-full">${escapeHTML(fullName)}</span><span class="team-name-short">${escapeHTML(shortName)}</span>`;
}

// Spieler eines Teams für das Duell-Panel.
function renderDuelPlayers(team) {
    if (!team || !team.players || team.players.length === 0) {
        return `<span class="match-duel-empty">Keine Spielerdaten</span>`;
    }

    return team.players.map(playerName => {
        const imagePath = getPlayerImage(team, playerName);

        const avatar = imagePath
            ? `
                <img
                    class="match-duel-avatar"
                    src="${escapeHTML(imagePath)}"
                    alt=""
                    loading="lazy"
                    onerror="this.style.visibility='hidden'"
                >
            `
            : `
                <span class="match-duel-avatar match-duel-avatar-placeholder" aria-hidden="true">
                    ${escapeHTML(playerName.charAt(0).toUpperCase())}
                </span>
            `;

        return `
            <div class="match-duel-player">
                ${avatar}
                <span class="match-duel-name">${escapeHTML(playerName)}</span>
            </div>
        `;
    }).join("");
}

// Duell-Panel: beide Aufstellungen symmetrisch um das VS.
// Die Avatare stehen bei beiden Teams direkt am VS,
// die Namen laufen nach außen.
function renderMatchDuel(team1, team2) {
    return `
        <div class="match-duel">
            <div class="match-duel-team team-1">
                ${renderDuelPlayers(team1)}
            </div>
            <span class="match-duel-vs">VS</span>
            <div class="match-duel-team team-2">
                ${renderDuelPlayers(team2)}
            </div>
        </div>
    `;
}

// Cover-Banner einer Kampagne mit Name und Zusatzzeile.
// Das Cover wird scharf in fester Breite gezeigt (nicht gestreckt),
// eine unscharfe Kopie füllt den Hintergrund der ganzen Karte.
function renderCampaignBanner(name, cover, subline, index) {
    const coverHTML = cover
        ? `
            <img
                class="match-campaign-backdrop"
                src="${escapeHTML(cover)}"
                alt=""
                aria-hidden="true"
                loading="lazy"
                onerror="this.remove()"
            >
            <img
                class="match-campaign-cover"
                src="${escapeHTML(cover)}"
                alt=""
                loading="lazy"
                onerror="this.style.visibility='hidden'"
            >
        `
        : `
            <span class="match-campaign-cover match-campaign-number" aria-hidden="true">
                ${String(index + 1).padStart(2, "0")}
            </span>
        `;

    return `
        <div class="match-campaign-banner">
            ${coverHTML}
            <div class="match-campaign-title">
                <strong>${escapeHTML(name)}</strong>
                <span>${escapeHTML(subline)}</span>
            </div>
        </div>
    `;
}


// Kleine Kampagnenvorschau für die geschlossene Karte.

function renderScheduleCampaignPreview(campaign, index) {

    const coverHTML = campaign.cover

        ? `

            <img

                class="schedule-preview-cover"

                src="${escapeHTML(campaign.cover)}"

                alt="${escapeHTML(campaign.name)}"

                loading="lazy"

            >

        `

        : `

            <span class="schedule-preview-placeholder">

                ${String(index + 1).padStart(2, "0")}

            </span>

        `;

    return `

        <div class="schedule-preview-campaign">

            ${coverHTML}

            <span class="schedule-preview-name">

                ${escapeHTML(campaign.name)}

            </span>

        </div>

    `;

}


// Kampagnenkarte für die geöffnete Begegnung.

function renderScheduleCampaign(campaign, index) {
    const chapterLabel = campaign.chapterCount
        ? `${campaign.chapterCount} Kapitel`
        : `Kampagne ${index + 1}`;

    return `
        <article class="match-campaign">
            ${renderCampaignBanner(campaign.name, campaign.cover, chapterLabel, index)}
        </article>
    `;
}


function renderSchedule() {

    const container = document.getElementById(

        "upcomingMatchesContainer"

    );

    const counter = document.getElementById(

        "upcomingMatchCount"

    );

    if (!container) return;


    // Begegnungen chronologisch sortieren.

    const sortedMatches = [...spielplan].sort((a, b) => {

        const dateA = parseDate(a.Datum);

        const dateB = parseDate(b.Datum);

        if (!dateA && !dateB) return 0;

        if (!dateA) return 1;

        if (!dateB) return -1;

        return dateA - dateB;

    });


    // Nur noch nicht vollständig abgeschlossene Begegnungen.

    const upcomingMatches = sortedMatches.filter(match => {

        const data = getMatchData(match);

        return data.completedCount < CAMPAIGNS_PER_MATCH;

    });


    if (counter) {

        counter.textContent =

            `${upcomingMatches.length} BEGEGNUNGEN`;

    }


    if (upcomingMatches.length === 0) {

        container.innerHTML = `

            <div class="empty-results">

                <div class="empty-results-icon">✓</div>

                <h3>ALLE BEGEGNUNGEN ABGESCHLOSSEN</h3>

                <p>

                    Aktuell stehen keine offenen Begegnungen mehr aus.

                    Die Ergebnisse findest du in der Match-History.

                </p>

            </div>

        `;

        return;

    }


    container.innerHTML = upcomingMatches.map((match, index) => {

        const team1 = findTeam(match.Team_1);

        const team2 = findTeam(match.Team_2);

        const team1Name = team1?.name || match.Team_1;

        const team2Name = team2?.name || match.Team_2;




        // Kleine Logos für die geschlossene Ticket-Karte.
        const team1LogoHTML = renderTicketLogo(team1, team1Name);

        const team2LogoHTML = renderTicketLogo(team2, team2Name);


        // Kampagnen laden.

        const campaigns = getAssignedCampaignsForMatch(

            match.Match_ID

        );

        const previewCampaigns = campaigns

            .slice(0, 2)

            .map(renderScheduleCampaignPreview)

            .join("");

        const campaignHTML = campaigns.length > 0

            ? campaigns.map(renderScheduleCampaign).join("")

            : `

                <div class="match-campaign-empty">

                    Keine Kampagneninformationen verfügbar

                </div>

            `;

        // Platzhalter, falls noch keine Kampagnen zugeteilt sind.
        const ticketCampaigns = previewCampaigns
            || `<span class="match-ticket-empty">Kampagnen folgen</span>`;


        // Kompakte, geschlossene Ansicht.

        return `

            <details

                class="schedule-match-card"${matchStyle(team1, team2)}

                data-match-id="${escapeHTML(match.Match_ID)}"

            >

                <summary class="schedule-match-summary">

                    <div class="schedule-summary-collapsed match-ticket">

                        ${renderTicketDate(match.Datum, getMatchTime(match))}

                        <div class="match-ticket-main">

                            <div class="match-ticket-top">

                                <div class="match-ticket-teams">

                                    <div class="match-ticket-team team-1">
                                        ${team1LogoHTML}
                                        <strong class="match-ticket-name">${escapeHTML(team1Name)}</strong>
                                    </div>

                                    <div class="match-ticket-team team-2">
                                        ${team2LogoHTML}
                                        <strong class="match-ticket-name">${escapeHTML(team2Name)}</strong>
                                    </div>

                                </div>

                                <span class="schedule-expand-indicator match-ticket-indicator"></span>

                            </div>

                            <div class="match-ticket-campaigns">
                                ${ticketCampaigns}
                            </div>

                        </div>

                        <!-- Match-ID bleibt intern verfügbar. -->
                        <span class="schedule-match-id sr-only">
                            ${escapeHTML(match.Match_ID)}
                        </span>

                    </div>

                </summary>


                <!-- GEÖFFNETE DETAILANSICHT -->

                <div class="schedule-match-expanded">

                    ${renderMatchDuel(team1, team2)}

                    <div class="match-campaign-section">
                        <span class="match-section-label">KAMPAGNEN</span>
                        <div class="match-campaign-grid">
                            ${campaignHTML}
                        </div>
                    </div>

                </div>

            </details>

        `;

    }).join("");


    // Geöffnete Karte auch durch Klick in den Inhalt schließen.

    container.onclick = function(event) {

        const card = event.target.closest(

            ".schedule-match-card[open]"

        );

        if (!card) return;

        // Klick auf den Summary-Kopf übernimmt das native
        // Öffnen und Schließen des Details-Elements.

        if (event.target.closest(".schedule-match-summary")) {

            return;

        }

        card.open = false;

    };

}



/* =========================================================
   15. AUFSTELLUNG IN DER MATCH-HISTORY
   Nutzt dasselbe Duell-Panel wie die anstehenden
   Begegnungen (renderMatchDuel).
========================================================= */


/* =========================================================
   16. MATCH-HISTORY – KAMPAGNEN UND KAPITEL
========================================================= */

// Ordnet jeder Kampagne eine Bildnummer zu.
// Beispiel: Kampagne 1 -> 1_0.png, Kapitel 1 -> 1_1.png.

function getCampaignImageNumber(campaignID) {

    // Die Bildnummer kommt direkt aus der Kampagnen-ID:
    // K01 -> 1 (Bilder 1_0 bis 1_x), K11 -> 11 (Bilder 11_0 bis 11_x).
    // So bleibt die Zuordnung richtig, egal in welcher Reihenfolge
    // die Kampagnen im Spielplan stehen.

    const match = clean(campaignID).match(/(\d+)/);

    if (!match) return null;

    const number = Number(match[1]);

    return number > 0 ? number : null;

}


// Kleine Kampagnenvorschau für die geschlossene Matchkarte.

function renderHistoryCampaignPreview(campaign, index) {

    const coverHTML = campaign.cover
        ? `
            <img
                src="${escapeHTML(campaign.cover)}"
                alt="${escapeHTML(campaign.campaignName)}"
                loading="lazy"
                onerror="this.style.display='none'"
            >
        `
        : `
            <span class="history-campaign-preview-placeholder">
                ${String(index + 1).padStart(2, "0")}
            </span>
        `;

    return `
        <div class="history-campaign-preview">

            ${coverHTML}

            <span>
                ${escapeHTML(campaign.campaignName)}
            </span>

        </div>
    `;

}


// Vollständige Kampagnenkarte für die geöffnete Match-History:
// Cover-Banner, Kampagnensummen beider Teams mit Balken
// und die Kapitelübersicht (Maximum klein unter dem Namen).

function renderHistoryCampaignCard(
    campaign,
    team1Name,
    team2Name,
    index
) {

    const maxTotal = campaign.chapters.reduce(
        (sum, chapter) => sum + chapter.maxPoints,
        0
    );

    const team1Progress = maxTotal > 0
        ? Math.min(100, campaign.team1Total / maxTotal * 100)
        : 0;

    const team2Progress = maxTotal > 0
        ? Math.min(100, campaign.team2Total / maxTotal * 100)
        : 0;

    // Gewinnerzahl hervorheben, Verliererzahl gedämpft.
    const pointClass = (own, other, color) =>
        own > other ? `${color} is-win` : color;

    const chapterRows = campaign.chapters.map((chapter, chapterIndex) => {
        const chapterImage = campaign.imageNumber
            ? `../../0allgemein/Kampagnencover/${campaign.imageNumber}_${chapterIndex + 1}.png`
            : "";

        const thumbHTML = chapterImage
            ? `
                <img
                    class="match-chapter-thumb"
                    src="${escapeHTML(chapterImage)}"
                    alt=""
                    loading="lazy"
                    onerror="this.style.visibility='hidden'"
                >
            `
            : `<span class="match-chapter-thumb is-empty"></span>`;

        return `
        <div class="match-chapter-row">
            <div class="match-chapter-name">
                ${thumbHTML}
                <div class="match-chapter-text">
                    <span>${escapeHTML(chapter.chapter)}</span>
                    <small>max. ${formatPoints(chapter.maxPoints)}</small>
                </div>
            </div>
            <span class="${pointClass(chapter.team1Points, chapter.team2Points, "team-1")}">
                ${formatPoints(chapter.team1Points)}
            </span>
            <span class="${pointClass(chapter.team2Points, chapter.team1Points, "team-2")}">
                ${formatPoints(chapter.team2Points)}
            </span>
        </div>
        `;
    }).join("");

    const team1Wins = campaign.team1Total > campaign.team2Total;

    const team2Wins = campaign.team2Total > campaign.team1Total;

    return `
        <article class="match-campaign">

            ${renderCampaignBanner(
                campaign.campaignName,
                campaign.cover,
                `${campaign.chapters.length} Kapitel`,
                index
            )}

            <!-- KAMPAGNENSUMMEN -->
            <div class="match-campaign-scores">

                <div class="match-campaign-score team-1${team1Wins ? " is-winner" : ""}">
                    <span class="match-campaign-team">${renderTeamLabel(team1Name)}</span>
                    <strong>${formatPoints(campaign.team1Total)}</strong>
                    <span class="match-campaign-bar"><span style="width:${team1Progress}%"></span></span>
                </div>

                <div class="match-campaign-score team-2${team2Wins ? " is-winner" : ""}">
                    <span class="match-campaign-team">${renderTeamLabel(team2Name)}</span>
                    <strong>${formatPoints(campaign.team2Total)}</strong>
                    <span class="match-campaign-bar"><span style="width:${team2Progress}%"></span></span>
                </div>

            </div>

            <!-- KAPITELÜBERSICHT -->
            <div class="match-chapter-table">

                <div class="match-chapter-row match-chapter-head">
                    <div class="match-chapter-name">
                        <span class="match-chapter-thumb is-empty"></span>
                        <div class="match-chapter-text">
                            <span>KAPITEL</span>
                        </div>
                    </div>
                    <span class="team-1">${renderTeamLabel(team1Name)}</span>
                    <span class="team-2">${renderTeamLabel(team2Name)}</span>
                </div>

                ${chapterRows}

                <div class="match-chapter-row match-chapter-total">
                    <div class="match-chapter-name">
                        <span class="match-chapter-thumb is-empty"></span>
                        <div class="match-chapter-text">
                            <span>GESAMT</span>
                            <small>max. ${formatPoints(maxTotal)}</small>
                        </div>
                    </div>
                    <span class="${pointClass(campaign.team1Total, campaign.team2Total, "team-1")}">
                        ${formatPoints(campaign.team1Total)}
                    </span>
                    <span class="${pointClass(campaign.team2Total, campaign.team1Total, "team-2")}">
                        ${formatPoints(campaign.team2Total)}
                    </span>
                </div>

            </div>

        </article>
    `;
}


// Gesamte Match-History rendern.

function renderMatchHistory() {

    const container = document.getElementById(
        "matchHistoryContainer"
    );

    if (!container) return;


    // Nur Begegnungen übernehmen, bei denen beide Kampagnen
    // vollständig abgeschlossen sind.

    const sortedMatches = [...spielplan]

        .filter(match =>

            getCompletedCampaignsForMatch(

                clean(match.Match_ID)

            ).length >= CAMPAIGNS_PER_MATCH

        )

        .sort((a, b) => {

            const dateA = parseDate(a.Datum)?.getTime() ?? 0;

            const dateB = parseDate(b.Datum)?.getTime() ?? 0;

            if (dateA !== dateB) {

                return dateB - dateA;

            }

            return clean(b.Match_ID).localeCompare(

                clean(a.Match_ID),

                "de",

                { numeric: true }

            );

        });


    // Leerer Zustand.

    if (sortedMatches.length === 0) {

        container.innerHTML = `
            <div class="empty-results">

                <div class="empty-results-icon">—</div>

                <h3>NOCH KEINE ABGESCHLOSSENEN BEGEGNUNGEN</h3>

                <p>
                    Sobald beide Kampagnen einer Begegnung abgeschlossen sind,
                    erscheinen hier die Ergebnisse.
                </p>

            </div>
        `;

        return;

    }


    container.innerHTML = sortedMatches.map((match, index) => {

        const roundNumber = sortedMatches.length - index;

        const matchID = clean(match.Match_ID);


        // Teams und Namen.

        const team1 = findTeam(match.Team_1);

        const team2 = findTeam(match.Team_2);

        const team1Name = team1?.name || match.Team_1;

        const team2Name = team2?.name || match.Team_2;


        // Teamlogos für die geschlossene Ansicht.




        const team1LogoHTML = renderTicketLogo(team1, team1Name);

        const team2LogoHTML = renderTicketLogo(team2, team2Name);


        // Match-Gesamtsummen aus allen abgeschlossenen Kampagnen.

        const matchData = getMatchData(match);


        // Vollständige Teamkarten für die geöffnete Ansicht.

        const playersHTML = renderMatchDuel(team1, team2);


        // Abgeschlossene Kampagnen aufbereiten.

        const completedCampaigns =

            getCompletedCampaignsForMatch(matchID);


        const campaigns = completedCampaigns.map(item => {

            const campaign = calculateCampaign(item.rows);

            const imageNumber = getCampaignImageNumber(

                campaign.campaignID

            );

            return {

                ...campaign,

                imageNumber,

                cover: imageNumber

                    ? `../../0allgemein/Kampagnencover/${imageNumber}_0.png`

                    : null

            };

        });


        // Kleine Kampagnenvorschau für die geschlossene Karte.

        const previewHTML = campaigns
            .slice(0, 2)

            .map(renderHistoryCampaignPreview)

            .join("");


        // Kampagnenkarten mit vollständiger Kapitelübersicht.

        const campaignHTML = campaigns.map(

            (campaign, campaignIndex) =>

                renderHistoryCampaignCard(

                    campaign,

                    team1Name,

                    team2Name,

                    campaignIndex

                )

        ).join("");


        // Das Team mit mehr Punkten bekommt die leuchtende Punktzahl.
        const team1Wins = matchData.team1Total > matchData.team2Total;

        const team2Wins = matchData.team2Total > matchData.team1Total;


        // Geschlossene und geöffnete Ansicht.

        return `
            <details
                class="history-match-card"${matchStyle(team1, team2)}
                data-match-id="${escapeHTML(matchID)}"
            >

                <summary class="history-match-summary">

                    <!-- GESCHLOSSENE ANSICHT -->

                    <div class="history-match-collapsed match-ticket">

                        ${renderTicketDate(match.Datum, getMatchTime(match))}

                        <div class="match-ticket-main">

                            <div class="match-ticket-top">

                                <div class="match-ticket-teams">

                                    <div class="match-ticket-team team-1${team1Wins ? " is-winner" : ""}">
                                        ${team1LogoHTML}
                                        <strong class="match-ticket-name">${escapeHTML(team1Name)}</strong>
                                        <span class="match-ticket-score">${formatPoints(matchData.team1Total)}</span>
                                    </div>

                                    <div class="match-ticket-team team-2${team2Wins ? " is-winner" : ""}">
                                        ${team2LogoHTML}
                                        <strong class="match-ticket-name">${escapeHTML(team2Name)}</strong>
                                        <span class="match-ticket-score">${formatPoints(matchData.team2Total)}</span>
                                    </div>

                                </div>

                                <span class="history-expand-indicator match-ticket-indicator"></span>

                            </div>

                            <div class="match-ticket-campaigns">
                                ${previewHTML || `<span class="match-ticket-empty">Keine Kampagnen</span>`}
                            </div>

                        </div>

                        <!-- Match-ID bleibt verfügbar, wird aber nicht dargestellt -->
                        <span class="history-match-code sr-only">
                            ${escapeHTML(matchID)}
                        </span>

                    </div>

                </summary>


                <!-- GEÖFFNETE ANSICHT -->

                <div class="history-match-expanded">

                    ${playersHTML}

                    <div class="match-campaign-section">
                        <span class="match-section-label">KAMPAGNEN</span>
                        <div class="match-campaign-grid">
                            ${campaignHTML}
                        </div>
                    </div>

                </div>

            </details>
        `;

    }).join("");


    // Klick in den geöffneten Karteninhalt schließt die Karte.
    // Klick auf die Summary-Leiste übernimmt das native Verhalten.

    container.onclick = function(event) {

        const card = event.target.closest(
            ".history-match-card[open]"
        );

        if (!card) return;

        if (event.target.closest(".history-match-summary")) {

            return;

        }

        card.open = false;

    };

}




/* =========================================================
   17. SAISONFORTSCHRITT – ABGESCHLOSSENE BEGEGNUNGEN
========================================================= */

function renderSeasonProgress() {

    let completedMatches = 0;

    spielplan.forEach(match => {

        const completedCampaigns =

            getCompletedCampaignsForMatch(clean(match.Match_ID));

        if (completedCampaigns.length >= CAMPAIGNS_PER_MATCH) {

            completedMatches++;

        }

    });

    const countElement = document.getElementById(

        "completedMatchProgress"

    );

    const progressElement = document.getElementById(

        "seasonProgressFill"

    );

    if (countElement) {

        countElement.textContent =

            `${completedMatches} / ${spielplan.length} BEGEGNUNGEN`;

    }

    if (progressElement) {

        const percentage = Math.min(

            100,

            (completedMatches / Math.max(1, spielplan.length)) * 100

        );

        progressElement.style.width = percentage + "%";

    }

}


/* =========================================================
   20. AKTUELLE FINALISTEN
========================================================= */

// Finalplätze im Abschnitt "LAN-Finale": Logo, Platz und Name
// in der jeweiligen Teamfarbe. Platz 1 steht links.
function renderFinalists() {

    const slots = document.querySelectorAll(".final-qualification-team");

    if (slots.length === 0) return;

    const finalists = TeamDaten.determineFinalists(
        qualiData(),
        CAMPAIGNS_PER_MATCH,
        FINAL_PLACES
    );

    slots.forEach((slot, index) => {

        const team = finalists[index] || null;

        TeamDaten.applyVars(slot, team, "--team");

        slot.classList.toggle("is-open", !team);

        const logoHTML = team?.logo
            ? `
                <img
                    class="final-qualification-logo"
                    src="${escapeHTML(team.logo)}"
                    alt=""
                    onerror="this.remove()"
                >
            `
            : "";

        slot.innerHTML = `
            ${logoHTML}
            <span>PLATZ ${index + 1}</span>
            <strong>${escapeHTML(team ? team.name : "NOCH OFFEN")}</strong>
        `;

    });

}


/* =========================================================
   20b. KOPFBEREICH – ANZAHL DER TEAMS
========================================================= */

function renderSeasonMeta() {

    const teamCount = document.getElementById("teamCount");

    if (teamCount) {
        teamCount.textContent = `${teams.length} Teams`;
    }

    const finalPlaces = document.getElementById("finalPlaceCount");

    if (finalPlaces) {
        finalPlaces.textContent = `${FINAL_PLACES} Teams`;
    }

}


/* =========================================================
   21. LETZTES UPDATE
========================================================= */

function renderLastUpdate() {

    const element = document.getElementById("lastUpdate");

    if (!element) return;

    const now = new Date();

    element.textContent =

        "Daten geladen: " +

        now.toLocaleString("de-DE", {

            day: "2-digit",

            month: "2-digit",

            year: "numeric",

            hour: "2-digit",

            minute: "2-digit"

        });

}


/* =========================================================
   22. GESAMTE SEITE AKTUALISIEREN
========================================================= */

function renderPage() {

    renderRanking();

    renderSchedule();

    renderMatchHistory();

    renderSeasonProgress();

    renderFinalists();

    renderSeasonMeta();

    renderLastUpdate();

}



/* =========================================================
   23. DATEN LADEN UND SEITE STARTEN
========================================================= */

async function initQualification() {

    try {

        console.log("Qualifikationsdaten werden geladen.");

        const data = await TeamDaten.loadQualification(EVENT_CONFIG.quali);

        spielplan = data.spielplan;
        ergebnisse = data.ergebnisse;
        teams = data.teams;
        finale = data.finale;

        console.log("CSV-Daten erfolgreich geladen.", data);

        renderPage();

    } catch (error) {

        console.error(
            "Fehler beim Laden der Qualifikationsdaten:",
            error
        );

        const containers = [
            document.getElementById("rankingContainer"),
            document.getElementById("upcomingMatchesContainer"),
            document.getElementById("matchHistoryContainer")
        ];

        containers.forEach(container => {

            if (!container) return;

            container.innerHTML = `
                <div class="data-error">
                    Die Qualifikationsdaten konnten nicht geladen werden.
                    Bitte überprüfe die Google-Sheets-Veröffentlichung
                    und die Spaltennamen.
                    <small>${escapeHTML(error.message || error)}</small>
                </div>
            `;

        });

    }

}


/* =========================================================
   24. START
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    initQualification
);
