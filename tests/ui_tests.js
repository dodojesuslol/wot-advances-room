// Laeuft in Firefox (run_ui.py) mit der echten app.js. sent = was die Oberflaeche an Python schickt.
const results = [];
function check(name, ok, info) {
    results.push((ok ? "ok   " : "FAIL ") + name + (ok || info === undefined ? "" : " -> " + JSON.stringify(info)));
}
const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 5)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (s) => document.querySelector(s);
const clone = (o) => JSON.parse(JSON.stringify(o));
async function push(change) {
    change(room);
    window.model.data = JSON.stringify(room);
    onData();
    await frame();
}
function mouse(type, el, button, dx, dy) {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: button || 0, clientX: r.left + (dx === undefined ? r.width / 2 : dx), clientY: r.top + (dy === undefined ? r.height / 2 : dy) }));
}
function click(sel) {
    const el = q(sel);
    if (!el) throw new Error("fehlt: " + sel);
    sent.length = 0;
    ["mousedown", "mouseup", "click"].forEach((t) => mouse(t, el));
    return sent.map((a) => a.action);
}
const last = () => sent[sent.length - 1];

async function run() {
    await wait(100);
    check("uiReady gemeldet", sent.some((a) => a.action === "uiReady"));
    await push((d) => { d.reserveOptions = null; d.dev = false; d.autoReady = false; });

    // --- Buttons ---
    for (const [sel, action] of [["[data-act=minimize]", "minimize"], ["[data-act=close]", "close"], ["[data-act=wgRoom]", "wgRoom"], ["[data-act=invite]", "invite"],
        ["[data-act=toggleOpen]", "toggleOpen"], ["[data-act=configure]", "configure"], ["[data-act=ready]", "ready"], ["[data-act=chooseVehicle]", "chooseVehicle"],
        ["[data-act=kick]", "kick"], [".slot [data-act=leaveSlot]", "leaveSlot"], ["[data-act=reserveOpen]", "reserveOpen"], ["[data-act=copyLink]", "copyLink"]])
        check("Klick " + action, click(sel).join() === action, sent);
    check("Klick Freiwilliger = assignNext", click(".cand .name").join() === "assignNext", sent);
    // Ziehen auf einen Platz
    sent.length = 0;
    mouse("mousedown", q(".cand .name"));
    q(".cand .name").dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 700, clientY: 500 }));
    await frame();
    check("Ziehen: Plaetze markiert", document.querySelectorAll(".slot.hl").length > 0 && !!q("#dragghost"));
    mouse("mouseup", q("[data-drop]"));
    check("Ziehen: assign", last().action === "assign" && last().slot === 11, sent);
    check("Ziehen: aufgeraeumt", !q("#dragghost") && !q(".slot.hl"));
    // Teammitglied zurueck zu den Freiwilligen
    sent.length = 0;
    mouse("mousedown", q("[data-member] .name"));
    q("[data-member] .name").dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 5, clientY: 5 }));
    await frame();
    mouse("mouseup", q("[data-dropout]"));
    check("Ziehen: Mitglied raus", last().action === "leaveSlot", sent);
    // Rechtsklick
    sent.length = 0;
    mouse("mousedown", q(".slot:nth-child(2) .name"), 2);
    check("Rechtsklick Spieler", last() && last().action === "contextMenu", sent);
    mouse("mousedown", q("[data-chatname]"), 2);
    check("Rechtsklick Chatname", last().action === "contextMenuName" && last().name === "_Waxer_", last());
    // Karte
    await push((d) => { d.grid = { clickEnabled: true, points: [] }; });
    sent.length = 0;
    const map = q("#gmap").getBoundingClientRect();
    mouse("mousedown", q("#gmap"), 0, map.width * 0.75, map.height * 0.25);
    check("Karte: richtige Stelle", last() && Math.abs(last().x - 0.75) < 0.01 && Math.abs(last().y - 0.25) < 0.01, last());
    // Sortieren
    click("[data-act=sort][data-key=name]");
    const names = Array.from(document.querySelectorAll(".slot.taken .name")).map((e) => e.textContent.toLowerCase());
    check("Sortieren nach Name", names.join() === names.slice().sort().join() && last().key === "name", names);
    click("[data-act=sort][data-key=name]");
    check("Sortieren aus", last().dir === 0 && q(".slot .no").textContent === "1");
    // Reserven
    await push((d) => { d.reserveOptions = clone(reserveOptions); });
    check("Reserven offen", !!q(".rpopup"));
    check("Reserve waehlen", click(".rpopup [data-act=reserveSelect]").join() === "reserveSelect", sent);
    sent.length = 0;
    document.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 27, bubbles: true }));
    check("Esc schliesst Reserven", !q(".rpopup") && last().slot === -1, sent);
    await push((d) => { d.reserveOptions = null; });
    // Chat
    const input = q("#chatinput");
    input.focus();
    input.value = "halber Satz";
    input.setSelectionRange(3, 3);
    await push((d) => { d.chat.lines.push(d.chat.lines[0].replace("good ??", "neue Zeile")); d.slots[2].player.readyState = true; });
    check("Chat: Eingabe bleibt samt Cursor", q("#chatinput") === input && input.value === "halber Satz" && input.selectionStart === 3 && document.activeElement === input);
    const log = q("#chatlog");
    check("Chat: neue Zeile, am Ende", log.textContent.indexOf("neue Zeile") > 0 && log.scrollTop + log.clientHeight >= log.scrollHeight - 2);
    log.scrollTop = 20;
    await push((d) => { d.chat.lines.push(d.chat.lines[1]); });
    check("Chat: hochgescrollt bleibt", Math.abs(q("#chatlog").scrollTop - 20) < 2, q("#chatlog").scrollTop);
    sent.length = 0;
    input.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 13, bubbles: true }));
    check("Enter sendet", last().action === "chatSend" && last().text === "halber Satz" && input.value === "", sent);
    sent.length = 0;
    input.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 13, bubbles: true }));
    check("leere Nachricht nicht gesendet", sent.length === 0);
    input.dispatchEvent(new KeyboardEvent("keydown", { keyCode: 27, bubbles: true }));
    check("Esc verlaesst den Chat", document.activeElement !== input);
    // Meldungen
    for (const code of ["wait", "saved", "ready", "frozen", "level", "filter", "battle", "broken", "locked", "refused", "timeout"]) {
        await push((d) => { d.tankMessage = { code: code, tank: "Leopard 1", arg: "X" }; });
        const el = q(".readybar .state");
        const error = code !== "wait" && code !== "saved";
        check("Meldung " + code, el.textContent.indexOf("Leopard 1") >= 0 && el.textContent.indexOf("{") < 0 && el.className.indexOf("error") >= 0 === error && el.scrollWidth <= el.clientWidth + 1, [el.textContent, el.scrollWidth, el.clientWidth]);
    }
    await push((d) => { d.tankMessage = null; });
    // Nur Geaendertes wird neu gezeichnet
    const touched = async (change) => {
        const before = Object.keys(parts).map((n) => [n, parts[n].el]);
        await push(change);
        return before.filter(([n, el]) => parts[n].el !== el).map(([n]) => n).join();
    };
    check("gleiche Daten: nichts neu", (await touched(() => {})) === "");
    check("Chatzeile: nur Chat neu", (await touched((d) => d.chat.lines.push(d.chat.lines[2]))) === "chatlog");
    check("Kommentar: nur Fusszeile neu", (await touched((d) => { d.comment = "neu"; })) === "footer");
    const bereit = await touched((d) => { d.slots[3].player.readyState = !d.slots[3].player.readyState; d.slots[3].playerStatus = 0; });
    check("Spieler bereit: nur Liste neu", bereit === "slots", bereit);
    // Status ohne Farbe
    await push((d) => { d.slots[1].playerStatus = 0; d.slots[1].player.readyState = false; d.slots[4].playerStatus = 3; d.slots[1].player.tags = ["friend"]; d.slots[4].player.tags = ["ignored"]; });
    check("Status: leer / Haken / Gefecht", !!q(".slot:nth-child(2) .sbox:not(.yes)") && !!q(".slot:nth-child(1) .sbox.yes .tick") && !!q(".slot:nth-child(5) .sicon"));
    check("Freund / ignoriert", !!q(".slot:nth-child(2) .friend") && !!q(".slot:nth-child(5) .name.ignored"));
    // Uhr
    await push((d) => { d.timer = { deltaTime: 8 }; });
    check("Timer: Endphase", q("#timer").className === "timer alert" && /00:0[78]/.test(q("#timer").textContent), q("#timer").textContent);
    await push((d) => { d.timer = null; });
    check("ohne Timer kein Takt", clock === 0);
    await push((d) => { d.timer = { deltaTime: 100 }; });
    check("mit Timer Takt", clock !== 0);
    await push((d) => { d.passive = true; });
    check("WG-Fenster offen: versteckt, kein Takt", q("#panel").className.indexOf("passive") > 0 && clock === 0 && area.join() === "0,0,1,1", area);
    await push((d) => { d.passive = false; });
    // Suche, Wartung
    await push((d) => { d.search = { label: "Suche", seconds: 5, dir: 1, canCancel: true }; });
    check("Suche: Uhr + kein X", /00:0[56]/.test(q("#stimer").textContent) && !q("[data-act=close]"));
    check("Suche abbrechen", click("[data-act=searchCancel]").join() === "searchCancel");
    await push((d) => { d.search = null; d.maintenance = { header: "Wartung", body: "b", button: "neu" }; });
    check("Wartung", click("[data-act=maintenanceRefresh]").join() === "maintenanceRefresh");
    await push((d) => { d.maintenance = null; });
    // Fortschritt zuruecksetzen
    await push((d) => { d.eventReset = { visible: true, active: true, stage: 3, spareParts: 1, reward: 2, texts: { "reset_progress_overlay_content.button_confirm": "Zurueck", "reset_progress_overlay_content.button_cancel": "Nein" } }; });
    click("[data-act=eventResetAsk]");
    check("Reset fragt erst nach", sent.length === 0 && !!q(".resetbox"));
    await push((d) => { d.eventReset.busy = true; });
    check("Reset gesperrt waehrend er laeuft", !q("[data-act=eventResetConfirm]"));
    await push((d) => { d.eventReset.busy = false; });
    check("Reset bestaetigt", click("[data-act=eventResetConfirm]").join() === "eventReset" && !q(".resetbox"));
    await push((d) => { d.eventReset = null; });
    // kein Kommandant
    await push((d) => { d.me.isCommander = false; d.rally.isCommander = false; d.me.isInSlot = false; d.slots[11].canBeTaken = true; });
    check("Platz nehmen", click("[data-act=takeSlot]").join() === "takeSlot" && last().slot === 11, sent);
    check("Nach dem Gefecht bereit", click("[data-act=autoReady]").join() === "autoReady");
    // Fenster ziehen, Mausflaeche
    const s = viewEnv.getScale();
    const c = viewEnv.getClientSizePx();
    check("Mausflaeche = Raum", Math.abs(area[2] - 1038 * s) < 2 && Math.abs(area[3] - 707 * s) < 2 && Math.abs(area[0] - q("#panel").getBoundingClientRect().left - window.scrollX) < 2, area);
    const bar = q(".ttext");
    mouse("mousedown", bar);
    check("Ziehen: ganzer Schirm", area[2] === c.width, area);
    const r = bar.getBoundingClientRect();
    document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: r.left + r.width / 2 + 5000, clientY: r.top + r.height / 2 + 30 * s }));
    await frame();
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 }));
    await frame();
    check("ueber den Rand: Flaeche nur bis zum Rand", area[0] + area[2] <= c.width + 1 && area[2] > 50 && area[2] < 1038 * s && !inputAreaRetry && last().action === "savePos", area);
    // Groesse aendern: Ecke ziehen, dann muss alles weiter treffen
    pos = { x: 20, y: 10 };
    const dragGrip = async (dx, dy) => {
        const g = q("[data-grip]").getBoundingClientRect();
        mouse("mousedown", q("[data-grip]"));
        document.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: g.left + g.width / 2 + dx, clientY: g.top + g.height / 2 + dy }));
        await frame();
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 }));
        await frame();
    };
    const max = Math.min(c.width / s / 1038, c.height / s / 707); // mehr passt nicht auf den Schirm
    for (const wish of [Math.min(1.25, max), 0.8]) {
        pos = { x: 20, y: 10 };
        zoomWish = 1;
        placePanel();
        sent.length = 0;
        await dragGrip((wish - 1) * 1038 * s, (wish - 1) * 707 * s);
        const box = q("#panel").getBoundingClientRect();
        const real = box.width / (1038 * s);
        check("Groesse " + wish.toFixed(2), Math.abs(real - wish) < 0.011 && last().action === "saveZoom" && Math.abs(last().zoom - real) < 0.001, [real, sent]);
        check("Groesse " + wish.toFixed(2) + ": Mausflaeche", Math.abs(area[2] - box.width) < 2 && Math.abs(area[3] - box.height) < 2, [area, box.width, box.height]);
        await push((d) => { d.me.isCommander = true; d.rally.isCommander = true; d.grid = { clickEnabled: true, points: [] }; });
        sent.length = 0;
        const m = q("#gmap").getBoundingClientRect();
        mouse("mousedown", q("#gmap"), 0, m.width * 0.25, m.height * 0.75);
        check("Groesse " + wish.toFixed(2) + ": Karte trifft", last() && Math.abs(last().x - 0.25) < 0.01 && Math.abs(last().y - 0.75) < 0.01, sent);
        while (room.chat.lines.length < 60) room.chat.lines.push(room.chat.lines[1]);
        await push(() => {});
        const bar = q("[data-sbar=chatlog]");
        mouse("mousedown", bar, 0, 1, bar.getBoundingClientRect().height / 2);
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0 }));
        const list = q("#chatlog");
        check("Groesse " + wish.toFixed(2) + ": Rollbalken trifft", Math.abs(list.scrollTop / (list.scrollHeight - list.clientHeight) - 0.5) < 0.05, list.scrollTop / (list.scrollHeight - list.clientHeight));
    }
    await dragGrip(9000, 9000);
    const big = q("#panel").getBoundingClientRect();
    check("nie groesser als der Schirm", big.width <= c.width + 1 && big.height <= c.height + 1 && area[1] + big.height <= c.height + 2 && area[0] + big.width <= c.width + 2, [area, big.width, big.height]);
    await dragGrip(-9000, -9000);
    check("nie zu klein", zoom() === 0.7, zoom());
    q("[data-grip]").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    check("Doppelklick: Originalgroesse", zoom() === 1 && last().zoom === 1, sent);
    // leere und halbe Daten
    for (const empty of [{ lang: "de" }, { lang: "xx", slots: [], candidates: [], chat: { lines: [] } }, { lang: "de", slots: [null, {}, { player: null }], candidates: [{ headerText: "x" }] }]) {
        errors.length = 0;
        window.model.data = JSON.stringify(empty);
        onData();
        await frame();
        check("leere Daten " + JSON.stringify(empty).slice(0, 40), errors.length === 0 && !!q(".titlebar") && !sent.some((a) => /bad model/.test(a.msg)), [errors, sent]);
    }
    window.model.data = "{kaputt";
    onData();
    check("kaputte Daten: Raum bleibt", !!q(".titlebar"));
    // Rohdaten hin und zurueck
    await push((d) => { d.dev = true; });
    click("[data-act=raw]");
    check("Rohdaten", !!q(".raw") && !q(".slots"));
    click("[data-act=raw]");
    check("zurueck zum Raum", !!q(".slots") && !q(".raw"));
    // Zeichenzeit im Browser (nicht im Spiel)
    room.dev = false;
    const time = (n, fn) => { const t = performance.now(); for (let i = 0; i < n; i++) fn(i); return ((performance.now() - t) / n).toFixed(3); };
    results.push("info Chatzeile: " + time(200, (i) => { room.chat.lines[0] = "z" + i; window.model.data = JSON.stringify(room); onData(); document.body.offsetHeight; }) + " ms, Spieler bereit: " + time(200, (i) => { room.slots[1].player.readyState = i % 2 === 0; window.model.data = JSON.stringify(room); onData(); document.body.offsetHeight; }) + " ms");
    check("keine Skriptfehler", errors.length === 0, errors);
}
run().catch((e) => results.push("FAIL Abbruch: " + e + " " + (e.stack || ""))).then(() => fetch("/result", { method: "POST", body: results.join("\n") }));
