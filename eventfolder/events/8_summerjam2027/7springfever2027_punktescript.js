/* ======================================
   SPRINGFEVER 2027 – LAN-FINALE

   Der Code kennt keine Teams und keine Farben.
   - Finalist 1 (links) und Finalist 2 (rechts) kommen aus der
     Rangliste der Quali bzw. aus dem Tab "Finale" im Quali-Sheet.
   - Namen, Logos, Spieler und Farben kommen aus dem Teams-Tab.
   - Die Punkte kommen aus dem Finale-Sheet
     (Spalten Finalist_1_Kum / Finalist_2_Kum).
   Alle Links stehen in event_config.js.
====================================== */

/* ======================================
   EINSTELLUNGEN
====================================== */

// Pfade relativ zu dieser Seite.
TeamDaten.setup({
    logoPfad: "Teamlogos/",
    spielerPfad: "../../../spielerfolder/"
});

const { escapeHTML, parseNumber } = TeamDaten;

let pointsChart = null;

// Die beiden Finalisten. null = noch nicht feststehend.
let finalists = [null, null];


/* ======================================
   HILFSFUNKTIONEN
====================================== */

function formatNumber(value) {
    return Number(value || 0).toLocaleString("de-DE");
}

// Anzeigename eines Finalisten.
function finalistName(index) {
    return finalists[index]?.name || `Finalist ${index + 1}`;
}

// Aktueller Farbwert einer CSS-Variable (für das Diagramm).
function cssValue(name) {
    return getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
}


/* ======================================
   DATEN LADEN
====================================== */

async function loadScores() {

    // Finalisten aus der Quali. Schlägt das fehl, läuft die
    // Seite mit neutralen Namen und Standardfarben weiter.
    try {

        const quali = await TeamDaten.loadQualification(EVENT_CONFIG.quali);

        finalists = TeamDaten.determineFinalists(
            quali,
            EVENT_CONFIG.kampagnenProBegegnung,
            EVENT_CONFIG.finalplaetze
        );

    } catch (error) {

        console.error("Quali-Daten Fehler:", error);

    }

    renderFinalists();

    try {

        const rows = await TeamDaten.loadCSV(
            EVENT_CONFIG.lan.ergebnisse,
            ["Kampagne", "Kapitel", "Max_Punkte", "Finalist_1_Kum", "Finalist_2_Kum"]
        );

        processData(rows);

    } catch (error) {

        console.error("CSV Fehler:", error);

    }

}


/* ======================================
   FINALISTEN ANZEIGEN
   Namen, Logos, Spieler und Teamfarben
====================================== */

function renderFinalists() {

    const root = document.documentElement;

    finalists.forEach((team, index) => {

        const side = index + 1;

        // Teamfarben für die ganze Seite: --team-1-... / --team-2-...
        // Ohne Finalisten gelten die Standardfarben aus dem CSS.
        TeamDaten.applyVars(root, team, `--team-${side}`);

        setText(`team${side}Name`, finalistName(index));

        const logo = document.getElementById(`team${side}Logo`);

        if (logo) {
            if (team?.logo) {
                logo.src = team.logo;
                logo.alt = team.name;
                logo.style.visibility = "";
            } else {
                logo.removeAttribute("src");
                logo.alt = "";
                logo.style.visibility = "hidden";
            }
        }

        renderRoster(
            document.getElementById(`team${side}Roster`),
            team
        );

    });

}

// Spieler in die vorhandenen Plätze der Aufstellung schreiben.
function renderRoster(roster, team) {

    if (!roster) return;

    const slots = Array.from(roster.children);
    const players = team?.players || [];

    slots.forEach((slot, index) => {

        const player = players[index];
        const name = slot.querySelector("span");
        const image = slot.querySelector("img");

        slot.style.visibility = player ? "" : "hidden";

        if (name) name.textContent = player || "";

        if (image) {
            const path = player ? team.playerImages[player] : null;

            if (path) {
                image.src = path;
                image.alt = player;
                image.style.visibility = "";
            } else {
                image.removeAttribute("src");
                image.alt = "";
                image.style.visibility = "hidden";
            }
        }

    });

}


/* ======================================
   CSV VERARBEITEN
====================================== */

function processData(rows) {

    const campaigns = {};

    rows.forEach(row => {

        const campaign = row.Kampagne?.trim();
        const chapter = row.Kapitel?.trim();

        if (!campaign || !chapter) {
            return;
        }

        campaigns[campaign] ??= { chapters: [] };

        campaigns[campaign].chapters.push({
            chapter,
            team1Cum: parseNumber(row.Finalist_1_Kum),
            team2Cum: parseNumber(row.Finalist_2_Kum),
            maxPoints: parseNumber(row.Max_Punkte)
        });

    });

    calculateStatistics(campaigns);

}


/* ======================================
   STATISTIKEN BERECHNEN
====================================== */

function calculateStatistics(campaigns) {

    let total1 = 0;
    let total2 = 0;

    let campaignWins1 = 0;
    let campaignWins2 = 0;

    let chapterWins1 = 0;
    let chapterWins2 = 0;

    let campaignCount = 0;
    let chapterCount = 0;

    const chartLabels = [];
    const chartTeam1 = [];
    const chartTeam2 = [];

    Object.entries(campaigns).forEach(([name, data]) => {

        campaignCount++;

        let previous1 = 0;
        let previous2 = 0;

        data.chapters.forEach(chapter => {

            chapterCount++;

            const points1 = chapter.team1Cum - previous1;
            const points2 = chapter.team2Cum - previous2;

            previous1 = chapter.team1Cum;
            previous2 = chapter.team2Cum;

            if (points1 > points2) {
                chapterWins1++;
            } else if (points2 > points1) {
                chapterWins2++;
            }

        });

        total1 += previous1;
        total2 += previous2;

        if (previous1 > previous2) {
            campaignWins1++;
        } else if (previous2 > previous1) {
            campaignWins2++;
        }

        chartLabels.push(name);
        chartTeam1.push(previous1);
        chartTeam2.push(previous2);

    });

    updateHero(total1, total2);

    updateKPIs({
        campaignWins1,
        campaignWins2,
        chapterWins1,
        chapterWins2,
        campaignCount,
        chapterCount,
        total1,
        total2
    });

    updateChart(chartLabels, chartTeam1, chartTeam2);

    renderCampaigns(campaigns);

    updateFooter();

}


/* ======================================
   HERO AKTUALISIEREN
====================================== */

function updateHero(total1, total2) {

    setText("team1Total", formatNumber(total1));
    setText("team2Total", formatNumber(total2));

}


/* ======================================
   KPI CARDS AKTUALISIEREN
====================================== */

function percentages(value1, value2) {

    const sum = value1 + value2;

    return sum > 0
        ? [(value1 / sum) * 100, (value2 / sum) * 100]
        : [50, 50];

}

function updateBattle(prefix, wins1, wins2) {

    const [percent1, percent2] = percentages(wins1, wins2);

    setText(`${prefix}Wins1`, wins1);
    setText(`${prefix}Wins2`, wins2);

    document.getElementById(`${prefix}Bar1`).style.width = percent1 + "%";
    document.getElementById(`${prefix}Bar2`).style.width = percent2 + "%";

    setText(`${prefix}Percent1`, percent1.toFixed(0) + "%");
    setText(`${prefix}Percent2`, percent2.toFixed(0) + "%");

}

function updateKPIs(stats) {

    updateBattle("campaign", stats.campaignWins1, stats.campaignWins2);
    updateBattle("chapter", stats.chapterWins1, stats.chapterWins2);

    const isMobile = window.innerWidth <= 768;

    setText(
        "campaignSubtitle",
        isMobile ? "" : "von " + stats.campaignCount + " Kampagnen"
    );

    setText(
        "chapterSubtitle",
        isMobile ? "" : "von " + stats.chapterCount + " Kapiteln"
    );

    // Punktedifferenz
    const rawDiff = stats.total1 - stats.total2;
    const leaderPoints = Math.max(stats.total1, stats.total2);
    const loserPoints = Math.min(stats.total1, stats.total2);

    const percent = loserPoints > 0
        ? ((leaderPoints - loserPoints) / loserPoints) * 100
        : 0;

    setText("pointDifference", formatNumber(Math.abs(rawDiff)));
    setText("differencePercent", percent.toFixed(1) + "%");

    let leaderText = "Gleichstand";
    let color = "#ffffff";

    if (rawDiff > 0) {
        leaderText = finalistName(0) + " führt";
        color = "var(--team-1-text)";
    } else if (rawDiff < 0) {
        leaderText = finalistName(1) + " führt";
        color = "var(--team-2-text)";
    }

    setText("differenceLeader", leaderText);

    document.getElementById("pointDifference").style.color = color;
    document.getElementById("differencePercent").style.color = color;

}


/* ======================================
   VERGLEICHSCHART
====================================== */

function updateChart(labels, team1, team2) {

    const ctx = document.getElementById("punkteChart");

    if (pointsChart) {
        pointsChart.destroy();
    }

    pointsChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: finalistName(0),
                    data: team1,
                    backgroundColor: cssValue("--team-1-color"),
                    borderColor: cssValue("--team-1-text"),
                    borderWidth: 1
                },
                {
                    label: finalistName(1),
                    data: team2,
                    backgroundColor: cssValue("--team-2-color"),
                    borderColor: cssValue("--team-2-text"),
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: "#ffffff"
                    }
                },
                y: {
                    ticks: {
                        color: "#ffffff"
                    }
                }
            }
        }
    });

}


/* ======================================
   KAMPAGNENLISTE GENERIEREN
====================================== */

// Video-Button einer Seite (POV von Finalist 1 oder 2).
function renderVideoButton(link, side, campaignName) {

    const content = link
        ? `
            <a
                href="${escapeHTML(link)}"
                target="_blank"
                rel="noopener noreferrer"
                class="campaign-video-btn team-${side}-video"
                title="POV ${escapeHTML(finalistName(side - 1))}"
                aria-label="POV ${escapeHTML(finalistName(side - 1))}: ${escapeHTML(campaignName)}"
                onclick="event.stopPropagation()">
                ▶
            </a>
        `
        : `<span class="campaign-video-pending"></span>`;

    return `
        <div class="campaign-actions team-${side}-actions">
            ${content}
        </div>
    `;

}

function renderCampaigns(campaigns) {

    const container = document.getElementById("campaignContainer");

    if (!container) {
        return;
    }

    container.innerHTML = "";

    const name1 = escapeHTML(finalistName(0));
    const name2 = escapeHTML(finalistName(1));

    let campaignIndex = 1;

    Object.entries(campaigns).forEach(([campaignName, data]) => {

        const meta = campaignMeta[campaignName] || {};

        let previous1 = 0;
        let previous2 = 0;
        let totalMax = 0;

        const chapterRows = data.chapters.map((chapter, chapterIndex) => {

            const points1 = chapter.team1Cum - previous1;
            const points2 = chapter.team2Cum - previous2;

            previous1 = chapter.team1Cum;
            previous2 = chapter.team2Cum;

            const maxPoints = chapter.maxPoints || 0;
            totalMax += maxPoints;

            const diff = points1 - points2;

            return `
                <div class="chapter-row">
                    <img src="../0allgemein/Kampagnencover/${campaignIndex}_${chapterIndex + 1}.png">
                    <span>${escapeHTML(chapter.chapter)}</span>
                    <span>${formatNumber(maxPoints)}</span>
                    <span class="team-1-score">${formatNumber(points1)}</span>
                    <span class="team-2-score">${formatNumber(points2)}</span>
                    <span class="${diff >= 0 ? "diff-positive" : "diff-negative"}">
                        ${formatNumber(Math.abs(diff))}
                    </span>
                </div>
            `;

        });

        const campaign1 = previous1;
        const campaign2 = previous2;
        const campaignDiff = campaign1 - campaign2;

        const progress1 = totalMax > 0 ? (campaign1 / totalMax) * 100 : 0;
        const progress2 = totalMax > 0 ? (campaign2 / totalMax) * 100 : 0;

        container.insertAdjacentHTML("beforeend", `
            <div class="campaign-card">

                <div class="campaign-header" onclick="toggleCampaign(this)">

                    <div class="campaign-left">
                        <img
                        src="../0allgemein/Kampagnencover/${campaignIndex}_0.png"
                        class="campaign-cover">
                        <div class="campaign-meta">
                            <h3>${escapeHTML(campaignName)}</h3>
                            <span>${data.chapters.length} Kapitel</span>
                        </div>
                    </div>

                    <div class="campaign-results">

                        ${renderVideoButton(meta.youtube1 || meta.youtube, 1, campaignName)}

                        <div class="team-result team-result-1">
                            <div class="result-top">
                                <span class="team-label team-1-text">${name1}</span>
                                <span class="score-value team-1-text">${formatNumber(campaign1)}</span>
                            </div>
                            <div class="progress">
                                <div class="team-1-bar" style="width:${progress1}%"></div>
                            </div>
                        </div>

                        <div class="team-result team-result-2">
                            <div class="result-top">
                                <span class="team-label team-2-text">${name2}</span>
                                <span class="score-value team-2-text">${formatNumber(campaign2)}</span>
                            </div>
                            <div class="progress">
                                <div class="team-2-bar" style="width:${progress2}%"></div>
                            </div>
                        </div>

                        ${renderVideoButton(meta.youtube2, 2, campaignName)}

                    </div>

                </div>

                <div class="campaign-body collapsed">

                    <div class="chapter-header">
                        <span></span>
                        <span>Kapitel</span>
                        <span>Max</span>
                        <span class="team-1-text">${name1}</span>
                        <span class="team-2-text">${name2}</span>
                        <span>Diff</span>
                    </div>

                    ${chapterRows.join("")}

                    <div class="campaign-total">
                        <span></span>
                        <span class="total-label">Gesamt</span>
                        <span>${formatNumber(totalMax)}</span>
                        <span class="team-1-score">${formatNumber(campaign1)}</span>
                        <span class="team-2-score">${formatNumber(campaign2)}</span>
                        <span class="${campaignDiff >= 0 ? "diff-positive" : "diff-negative"}">
                            ${formatNumber(Math.abs(campaignDiff))}
                        </span>
                    </div>

                </div>

            </div>
        `);

        campaignIndex++;

    });

}


/* ======================================
   FOOTER
====================================== */

function updateFooter() {

    setText(
        "lastUpdate",
        "Letztes Update: " + new Date().toLocaleTimeString("de-DE")
    );

}


/* ======================================
   TOGGLE KAMPAGNEN
====================================== */

function toggleCampaign(header) {

    header.nextElementSibling.classList.toggle("collapsed");

}


/* ======================================
   INITIALISIERUNG
====================================== */

window.addEventListener("DOMContentLoaded", () => {
    loadScores();
});
