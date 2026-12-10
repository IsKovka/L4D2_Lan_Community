/* =========================================================
   TEAMDATEN – GEMEINSAME BASIS FÜR QUALI- UND LAN-SEITEN

   Diese Datei kennt keine Teams, keine Spieler und keine
   Farben. Alles kommt aus Google Sheets:

   Tab "Teams"      Team_ID | Teamname | Spieler | Farbe | Logo
   Tab "Spielplan"  Match_ID | Datum | Team_1 | Team_2
   Tab "Ergebnisse" Match_ID | Kampagne_ID | Kampagne | Kapitel |
                    Max_Punkte | Team_1_Punkte_kum |
                    Team_2_Punkte_kum | Status
   Tab "Finale"     Platz | Team_ID   (optional, Überschreibung)

   Jede Seite stellt vor der Nutzung die Pfade ein:
   TeamDaten.setup({ logoPfad: "...", spielerPfad: "..." });
========================================================= */

const TeamDaten = (() => {

    /* -----------------------------------------------------
       1. EINSTELLUNGEN
    ----------------------------------------------------- */

    const settings = {
        // Ordner der Teamlogos, relativ zur aufrufenden Seite.
        logoPfad: "",
        // Ordner der Spielerbilder, relativ zur aufrufenden Seite.
        spielerPfad: ""
    };

    // Neutrale Ersatzfarbe, falls im Sheet keine gültige steht.
    const FALLBACK_COLOR = "#888888";

    // Hintergrund der Karten. Daran wird die Lesbarkeit gemessen.
    const CARD_BACKGROUND = "#151515";

    // Spielerbilder: Dateiname je Spielername (klein geschrieben).
    // Steht im Teams-Tab eine Spalte "Spielerbild", hat diese Vorrang.
    const PLAYER_IMAGES = {
        "stun": "Stun.png",
        "schokk": "SchoKK.png",
        "serbia4life88": "serbia4life88.png",
        "salomon sunday": "Salomon.png",
        "chester244": "Chester244.png",
        "joker": "Alex.png",
        "kovka": "Is_Kovka.png",
        "cete": "Cete.png",
        "kenji": "Kenji.png",
        "twarisch52": "Twarisch52.png",
        "jabawoozee": "Jabawoozee.png",
        "psytech": "Psytech.png"
    };

    function setup(options) {
        Object.assign(settings, options || {});
    }


    /* -----------------------------------------------------
       2. HILFSFUNKTIONEN
    ----------------------------------------------------- */

    function clean(value) {
        return String(value ?? "").trim();
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function normalizeName(value) {
        return clean(value).toLowerCase();
    }

    function hasValue(value) {
        return (
            value !== undefined &&
            value !== null &&
            String(value).trim() !== ""
        );
    }

    function parseNumber(value) {
        if (!hasValue(value)) return 0;

        const normalized = String(value)
            .trim()
            .replace(/\./g, "")
            .replace(",", ".");

        const number = Number(normalized);

        return Number.isFinite(number) ? number : 0;
    }

    function formatPoints(value) {
        return Number(value || 0).toLocaleString("de-DE");
    }

    // Pfad zu einer Datei: Steht im Sheet bereits ein Pfad
    // (mit "/"), wird er unverändert genutzt.
    function resolvePath(folder, file) {
        const value = clean(file);

        if (!value) return null;

        if (value.includes("/")) return value;

        return folder + value;
    }


    /* -----------------------------------------------------
       3. CSV LADEN
    ----------------------------------------------------- */

    function loadCSV(url, requiredColumns = [], options = {}) {
        return new Promise((resolve, reject) => {
            if (!url) {
                if (options.optional) {
                    resolve([]);
                    return;
                }

                reject(new Error("CSV-Link fehlt."));
                return;
            }

            Papa.parse(url, {
                download: true,
                header: true,
                skipEmptyLines: true,

                transformHeader: header =>
                    header.replace(/^﻿/, "").trim(),

                complete: results => {
                    const available = results.meta.fields || [];

                    const missing = requiredColumns.filter(
                        column => !available.includes(column)
                    );

                    if (missing.length > 0) {
                        reject(new Error(
                            "Fehlende Spalten: " + missing.join(", ")
                        ));
                        return;
                    }

                    if (results.errors.length > 0) {
                        console.warn("CSV-Hinweise:", results.errors);
                    }

                    resolve(results.data || []);
                },

                error: error => {
                    if (options.optional) {
                        console.warn("Optionale CSV nicht geladen:", error);
                        resolve([]);
                        return;
                    }

                    reject(error);
                }
            });
        });
    }

    // Lädt alle Tabs der Qualifikation auf einmal.
    function loadQualification(urls) {
        return Promise.all([
            loadCSV(urls.spielplan, [
                "Match_ID", "Datum", "Team_1", "Team_2"
            ]),
            loadCSV(urls.ergebnisse, [
                "Match_ID", "Kampagne_ID", "Kampagne", "Kapitel",
                "Max_Punkte", "Team_1_Punkte_kum",
                "Team_2_Punkte_kum", "Status"
            ]),
            loadCSV(urls.teams, [
                "Team_ID", "Teamname", "Spieler", "Farbe", "Logo"
            ]),
            loadCSV(urls.finale, ["Platz", "Team_ID"], { optional: true })
        ]).then(([spielplan, ergebnisse, teamRows, finale]) => ({
            spielplan,
            ergebnisse,
            teams: buildTeams(teamRows),
            finale
        }));
    }


    /* -----------------------------------------------------
       4. FARBEN
       Aus einer Grundfarbe werden lesbare Varianten für den
       dunklen Hintergrund berechnet.
    ----------------------------------------------------- */

    function parseHex(value) {
        let hex = clean(value).replace(/^#/, "");

        if (/^[0-9a-f]{3}$/i.test(hex)) {
            hex = hex.split("").map(char => char + char).join("");
        }

        if (!/^[0-9a-f]{6}$/i.test(hex)) return null;

        return {
            r: parseInt(hex.slice(0, 2), 16),
            g: parseInt(hex.slice(2, 4), 16),
            b: parseInt(hex.slice(4, 6), 16)
        };
    }

    function toHex({ r, g, b }) {
        return "#" + [r, g, b]
            .map(value => Math.round(value).toString(16).padStart(2, "0"))
            .join("");
    }

    function luminance({ r, g, b }) {
        const channel = value => {
            const c = value / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };

        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function contrast(a, b) {
        const la = luminance(a);
        const lb = luminance(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }

    function rgbToHsl({ r, g, b }) {
        r /= 255; g /= 255; b /= 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const l = (max + min) / 2;
        let h = 0;
        let s = 0;

        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;

            h /= 6;
        }

        return { h, s, l };
    }

    function hslToRgb({ h, s, l }) {
        if (s === 0) {
            return { r: l * 255, g: l * 255, b: l * 255 };
        }

        const hue = (p, q, t) => {
            if (t < 0) t += 1;
            if (t > 1) t -= 1;
            if (t < 1 / 6) return p + (q - p) * 6 * t;
            if (t < 1 / 2) return q;
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
            return p;
        };

        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;

        return {
            r: hue(p, q, h + 1 / 3) * 255,
            g: hue(p, q, h) * 255,
            b: hue(p, q, h - 1 / 3) * 255
        };
    }

    // Hellt eine Farbe auf, bis sie auf dem Kartenhintergrund
    // gut lesbar ist. Farbton und Sättigung bleiben erhalten.
    function readableVariant(rgb, minContrast) {
        const background = parseHex(CARD_BACKGROUND);
        const hsl = rgbToHsl(rgb);
        let current = rgb;

        while (contrast(current, background) < minContrast && hsl.l < 0.92) {
            hsl.l = Math.min(0.92, hsl.l + 0.02);
            current = hslToRgb(hsl);
        }

        return current;
    }

    function rgba({ r, g, b }, alpha) {
        return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
    }

    // Alle Farbvarianten eines Teams.
    // color      = Grundfarbe aus dem Sheet (Balken, Flächen)
    // text       = Schriftfarbe (Namen, Punkte); je nach farbKontrast
    //              exakt die Grundfarbe oder eine aufgehellte Variante
    // muted      = etwas transparentere Variante (Punkte des Verlierers)
    // glow       = Leuchten für die Siegerpunktzahl
    // Mindestkontrast für Schrift aus event_config.js (farbKontrast).
    // 0 = Farben exakt wie im Sheet, nichts wird aufgehellt.
    function contrastSetting() {
        if (typeof EVENT_CONFIG !== "undefined" &&
            Number.isFinite(EVENT_CONFIG.farbKontrast)) {
            return EVENT_CONFIG.farbKontrast;
        }

        return 0;
    }

    function buildColors(value) {
        const base = parseHex(value) || parseHex(FALLBACK_COLOR);
        const minContrast = contrastSetting();
        const text = minContrast > 0 ? readableVariant(base, minContrast) : base;

        return {
            color: toHex(base),
            text: toHex(text),
            // Gleicher Farbton, nur etwas transparenter (Verliererpunkte)
            muted: rgba(text, 0.65),
            glow: rgba(text, 0.8),
            glowSoft: rgba(text, 0.45),
            shadow: rgba(base, 0.45)
        };
    }

    // CSS-Variablen eines Teams als Text für ein style-Attribut.
    // prefix "--team"   -> --team-color, --team-text, ...
    // prefix "--team-1" -> --team-1-color, --team-1-text, ...
    function cssVars(team, prefix = "--team") {
        if (!team || !team.colors) return "";

        const c = team.colors;

        return [
            `${prefix}-color:${c.color}`,
            `${prefix}-text:${c.text}`,
            `${prefix}-muted:${c.muted}`,
            `${prefix}-glow:${c.glow}`,
            `${prefix}-glow-soft:${c.glowSoft}`,
            `${prefix}-shadow:${c.shadow}`
        ].join(";");
    }

    // Setzt die Variablen direkt an ein Element.
    function applyVars(element, team, prefix = "--team") {
        if (!element) return;

        const keys = ["color", "text", "muted", "glow", "glow-soft", "shadow"];

        if (!team || !team.colors) {
            keys.forEach(key => element.style.removeProperty(`${prefix}-${key}`));
            return;
        }

        cssVars(team, prefix).split(";").forEach(entry => {
            const [name, value] = entry.split(":");
            element.style.setProperty(name, value);
        });
    }


    /* -----------------------------------------------------
       5. TEAMS
    ----------------------------------------------------- */

    function playerImage(playerName, sheetValue) {
        const fromSheet = resolvePath(settings.spielerPfad, sheetValue);

        if (fromSheet) return fromSheet;

        const file = PLAYER_IMAGES[normalizeName(playerName)];

        return file ? settings.spielerPfad + file : null;
    }

    // Fasst die Spielerzeilen des Teams-Tabs zu Teams zusammen.
    // Farbe und Logo dürfen in jeder Zeile oder nur in der ersten stehen.
    function buildTeams(rows) {
        const teams = new Map();

        rows.forEach(row => {
            const id = clean(row.Team_ID);
            const name = clean(row.Teamname);

            if (!id || !name) return;

            if (!teams.has(id)) {
                teams.set(id, {
                    id,
                    name,
                    colorValue: "",
                    logo: null,
                    players: [],
                    playerImages: {}
                });
            }

            const team = teams.get(id);

            if (!team.colorValue && clean(row.Farbe)) {
                team.colorValue = clean(row.Farbe);
            }

            if (!team.logo && clean(row.Logo)) {
                team.logo = resolvePath(settings.logoPfad, row.Logo);
            }

            const player = clean(row.Spieler);

            if (player && !team.players.includes(player)) {
                team.players.push(player);
                team.playerImages[player] = playerImage(player, row.Spielerbild);
            }
        });

        return Array.from(teams.values()).map(team => ({
            ...team,
            colors: buildColors(team.colorValue)
        }));
    }

    function findTeam(teams, identifier) {
        const value = normalizeName(identifier);

        if (!value) return null;

        return teams.find(team =>
            normalizeName(team.id) === value ||
            normalizeName(team.name) === value
        ) || null;
    }

    // Kurzname: das letzte Wort ("Dagestani Bears" -> "Bears").
    function shortName(teamName) {
        const words = clean(teamName).split(/\s+/).filter(Boolean);
        return words.length > 1 ? words[words.length - 1] : clean(teamName);
    }


    /* -----------------------------------------------------
       6. ERGEBNISSE
    ----------------------------------------------------- */

    function groupResultsByMatch(ergebnisse) {
        const grouped = {};

        ergebnisse.forEach(row => {
            const matchID = clean(row.Match_ID);
            const campaignID = clean(row.Kampagne_ID);

            if (!matchID || !campaignID) return;

            grouped[matchID] ??= {};
            grouped[matchID][campaignID] ??= [];
            grouped[matchID][campaignID].push(row);
        });

        return grouped;
    }

    // Eine Kampagne ist abgeschlossen, wenn alle Kapitel den
    // Status "fertig" haben und beide Punktestände eingetragen sind.
    function isCampaignComplete(rows) {
        if (!rows || rows.length === 0) return false;

        return rows.every(row =>
            clean(row.Status).toLowerCase() === "fertig" &&
            hasValue(row.Team_1_Punkte_kum) &&
            hasValue(row.Team_2_Punkte_kum)
        );
    }

    // Kapitelpunkte aus kumulierten Werten berechnen.
    function calculateCampaign(rows) {
        let previous1 = 0;
        let previous2 = 0;

        const chapters = rows.map(row => {
            const current1 = parseNumber(row.Team_1_Punkte_kum);
            const current2 = parseNumber(row.Team_2_Punkte_kum);

            const chapter = {
                chapter: clean(row.Kapitel),
                maxPoints: parseNumber(row.Max_Punkte),
                team1Cumulative: current1,
                team2Cumulative: current2,
                team1Points: current1 - previous1,
                team2Points: current2 - previous2
            };

            previous1 = current1;
            previous2 = current2;

            return chapter;
        });

        return {
            campaignID: clean(rows[0].Kampagne_ID),
            campaignName: clean(rows[0].Kampagne),
            chapters,
            team1Total: previous1,
            team2Total: previous2
        };
    }


    /* -----------------------------------------------------
       7. RANGLISTE UND FINALISTEN
    ----------------------------------------------------- */

    function calculateRanking(data, campaignsPerMatch) {
        const { teams, spielplan, ergebnisse } = data;
        const grouped = groupResultsByMatch(ergebnisse);

        const ranking = teams.map(team => ({
            ...team,
            totalPoints: 0,
            chapterWins: 0,
            playedCampaigns: 0,
            playedMatches: 0,
            scheduledMatches: 0
        }));

        const entry = identifier => {
            const team = findTeam(teams, identifier);
            return team ? ranking.find(item => item.id === team.id) : null;
        };

        spielplan.forEach(match => {
            const team1 = entry(match.Team_1);
            const team2 = entry(match.Team_2);

            if (!team1 || !team2) return;

            team1.scheduledMatches++;
            team2.scheduledMatches++;

            const campaigns = Object.values(grouped[clean(match.Match_ID)] || {});
            let completed = 0;

            campaigns.forEach(rows => {
                if (!isCampaignComplete(rows)) return;

                completed++;

                const campaign = calculateCampaign(rows);

                team1.totalPoints += campaign.team1Total;
                team2.totalPoints += campaign.team2Total;
                team1.playedCampaigns++;
                team2.playedCampaigns++;

                campaign.chapters.forEach(chapter => {
                    if (chapter.team1Points > chapter.team2Points) {
                        team1.chapterWins++;
                    } else if (chapter.team2Points > chapter.team1Points) {
                        team2.chapterWins++;
                    }
                });
            });

            if (completed >= campaignsPerMatch) {
                team1.playedMatches++;
                team2.playedMatches++;
            }
        });

        // Sortierung: 1. Gesamtpunkte, 2. gewonnene Kapitel.
        ranking.sort((a, b) =>
            b.totalPoints - a.totalPoints ||
            b.chapterWins - a.chapterWins
        );

        return ranking;
    }

    // Finalisten bestimmen. Einträge im Tab "Finale" haben Vorrang,
    // freie Plätze werden aus der Rangliste aufgefüllt.
    // Ohne Ergebnisse und ohne Eintrag bleibt ein Platz leer (null).
    function determineFinalists(data, campaignsPerMatch, places = 2) {
        const ranking = calculateRanking(data, campaignsPerMatch);
        const hasResults = ranking.some(team => team.playedCampaigns > 0);
        const finalists = new Array(places).fill(null);

        (data.finale || []).forEach(row => {
            const place = parseInt(clean(row.Platz), 10);
            const team = findTeam(ranking, row.Team_ID);

            if (team && place >= 1 && place <= places) {
                finalists[place - 1] = { ...team, manual: true };
            }
        });

        if (hasResults) {
            const taken = new Set(finalists.filter(Boolean).map(team => team.id));
            const remaining = ranking.filter(team => !taken.has(team.id));

            for (let i = 0; i < places; i++) {
                if (!finalists[i] && remaining.length > 0) {
                    finalists[i] = { ...remaining.shift(), manual: false };
                }
            }
        }

        return finalists;
    }


    /* -----------------------------------------------------
       8. ÖFFENTLICHE FUNKTIONEN
    ----------------------------------------------------- */

    return {
        setup,
        clean,
        escapeHTML,
        normalizeName,
        hasValue,
        parseNumber,
        formatPoints,
        loadCSV,
        loadQualification,
        buildColors,
        cssVars,
        applyVars,
        buildTeams,
        findTeam,
        shortName,
        groupResultsByMatch,
        isCampaignComplete,
        calculateCampaign,
        calculateRanking,
        determineFinalists
    };

})();
