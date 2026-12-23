// Eigenes Fenster: ersetzt im Browser die Bruecke von Gameface (window.model, engine, viewEnv).
// Daten holt eine wartende Abfrage vom Spiel (popout.py), Aktionen gehen per POST zurueck.
window.ezPopout = true;
(() => {
    const de = (navigator.language || "").toLowerCase().startsWith("de");
    const T = (a, b) => (de ? a : b);
    const handlers = {};
    let started = null;
    let version = "0";
    let active = true; // false: anderes Fenster hat uebernommen
    const post = (path, body) => fetch(path, { method: "POST", body: body }).catch(() => {});
    window.model = { data: "", dev: "", onAction: (a) => post("action", JSON.stringify(a)) };
    window.engine = { whenReady: new Promise((ok) => (started = ok)), on: (name, fn) => (handlers[name] = fn) };
    window.viewEnv = { addDataChangedCallback() {} };
    window.addEventListener("resize", () => handlers.clientResized && handlers.clientResized());
    window.addEventListener("pagehide", () => active && navigator.sendBeacon("bye"));

    // Hinweis ueber dem ganzen Fenster ("" = weg)
    const note = document.createElement("div");
    note.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:99;display:none;align-items:center;justify-content:center;text-align:center;padding:20px;background:#0E1116;color:#F0F3F7;font:18px Warhelios,sans-serif";
    document.body.appendChild(note);
    const say = (text) => {
        note.textContent = text;
        note.style.display = text ? "flex" : "none";
    };

    // Browser-Tab -> schmales Fenster ohne Leisten; geht nur auf einen Klick hin
    if (window.name !== "ezroom") {
        const button = document.createElement("div");
        button.textContent = T("Als kleines Fenster", "As a small window");
        button.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:98;padding:6px 10px;border:1px solid #F5B041;background:#242B36;color:#F0F3F7;font:13px Warhelios,sans-serif;cursor:pointer";
        button.onclick = () => {
            if (!window.open(location.href, "ezroom", "popup=yes,width=1038,height=707")) return;
            active = false;
            button.remove();
            say(T("Der Raum ist jetzt im kleinen Fenster. Dieser Tab kann zu.", "The room is in the small window now. You can close this tab."));
        };
        document.body.appendChild(button);
    }

    async function poll() {
        while (active) {
            let answer;
            try {
                const response = await fetch("data?v=" + version);
                if (!response.ok) throw new Error(response.status);
                answer = await response.json();
            } catch (e) {
                if (!active) return;
                say(T("Das Spiel antwortet nicht. Nach einem Neustart des Spiels das Fenster dort neu öffnen.", "The game does not answer. After restarting the game, open the window from there again."));
                version = "0";
                await new Promise((ok) => setTimeout(ok, 2000));
                continue;
            }
            if (!active) return;
            if (answer.closed) {
                active = false;
                say(T("Der Raum ist wieder im Spiel. Dieses Fenster kann zu.", "The room is back in the game. You can close this window."));
                window.close();
                return;
            }
            if (answer.wait) continue;
            if (answer.v === version && answer.data) {
                say("");
                continue;
            }
            version = answer.v;
            if (!answer.data) {
                say(T("Kein Raum offen. Er erscheint hier wieder, sobald er im Spiel offen ist.", "No room open. It shows up here again as soon as it is open in the game."));
                continue;
            }
            window.model.data = answer.data;
            say("");
            if (started) {
                started();
                started = null;
            } else if (handlers["viewEnv.onDataChanged"]) handlers["viewEnv.onDataChanged"]();
        }
    }
    say(T("Warte auf den Raum …", "Waiting for the room …"));
    poll();
})();
