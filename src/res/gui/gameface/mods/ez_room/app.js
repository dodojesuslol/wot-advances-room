// EZ ROOM for ADV: web UI for the Advances battle room (replaces WG's Flash room since 0.8.0).
// Data comes from the Python view as one JSON string (model.data), built with WG's own builders
// from WG's stronghold unit entity, sent only when it changed; actions go back through
// model.onAction({...}), which calls WG's prb API.
// Window: in "full" mode the view is as big as the screen and transparent; only the room panel
// takes mouse input (Gameface hit test), so it is moved by plain CSS while dragging (no Python,
// no polling). "panel" mode (settings.json "windowMode": "panel") = small window moved by Python.

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const STATUS = { NORMAL: 0, READY: 2, BATTLE: 3, LOCKED: 4, CREATOR: 5 };

let data = {};
const ui = {
    raw: false,
    selCand: 0, // commander: volunteer being dragged onto a slot (green slots = WG's allowed ones)
    dragOut: 0, // commander: team member being dragged onto the volunteers list (= leaveSlot)
    hoverRow: "", // data-user of the row under the mouse (its buttons are shown, see markHover)
    sort: null, // team table sort {key: "clan"|"name"|"rating"|"tank", dir: 1|-1}; null = slot order
    foldTanks: {}, // sorted by tank: tank id -> true = only its first row is shown
    resetConfirm: false, // event progress reset: WG's confirmation is open
};

// own texts: German / English in the code, other client languages from TR (key = the English
// text, "{0}" = a value filled in by F). Missing entries fall back to English.
const TR = {
    pl: {
        "Ready after battle": "Gotowy po bitwie", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Gdy wrócisz z bitwy, EZ ROOM co 2 sekundy przez maksymalnie 30 sekund próbuje ustawić cię na „Gotowy”, aż gra potwierdzi gotowość (tylko twoje miejsce).",
        "Battles": "Bitwy", "Wins": "Wygrane", "Victories": "Zwycięstwa", "Total": "Łącznie", "Session in this room": "Sesja w tym pokoju", "Avg. battle time": "Śr. czas bitwy",
        "Cancel": "Anuluj", "WG room": "Pokój WG",
        "Take {0} away": "Odbierz: {0}", "Give {0}": "Przydziel: {0}", "{0} players with this tank": "{0} graczy z tym czołgiem",
        "Show all": "Pokaż wszystkie", "Artillery strike": "Ostrzał artyleryjski", "Drop onto a highlighted slot (Esc = cancel)": "Upuść na zaznaczone miejsce (Esc = anuluj)",
        "Kick from the room": "Wyrzuć z pokoju", "Ready!": "Gotowy!", "Chat channel": "Kanał czatu", "Clan": "Klan", "Invite": "Zaproś",
        "Remove": "Usuń", "Free slot": "Wolne miejsce", "Volunteers": "Ochotnicy", "Closed": "Zamknięte", "Inspiration": "Inspiracja",
        "Map": "Mapa", "No reserves": "Brak rezerw", "No tank": "Brak czołgu", "Click: copy link": "Kliknij: kopiuj link",
        "Click: next free slot · Drag: onto a slot": "Kliknij: następne wolne miejsce · Przeciągnij: na miejsce",
        "Click: mark a spot for everyone": "Kliknij: zaznacz miejsce dla wszystkich", "Commander": "Dowódca", "Configure": "Konfiguruj",
        "Copied ✓": "Skopiowano ✓", "Legionnaire": "Legionista", "Name": "Nazwa", "Not connected": "Nie połączono", "Nobody waiting": "Nikt nie czeka",
        "Original": "Oryginał", "Tank": "Czołg", "Choose tank": "Wybierz czołg", "Take slot": "Zajmij miejsce", "Room": "Pokój", "Out": "Wyjdź",
        "Determining directions …": "Ustalanie kierunków …", "Raw data": "Surowe dane", "Player": "Gracz", "Team": "Drużyna", "Leave": "Opuść",
        "Rating": "Ocena", "Fold": "Zwiń", "Back to the volunteers": "Z powrotem do ochotników", "Back to the EZ ROOM view": "Powrót do widoku EZ ROOM", "Minimize": "Minimalizuj", "Close": "Zamknij",
    },
    cs: {
        "Ready after battle": "Připraven po bitvě", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Když se vrátíš z bitvy, EZ ROOM se každé 2 sekundy po dobu až 30 sekund pokouší nastavit tě na „Připraven“, dokud hra nepotvrdí připravenost (jen tvé místo).",
        "Battles": "Bitvy", "Wins": "Výhry", "Victories": "Vítězství", "Total": "Celkem", "Session in this room": "Relace v této místnosti", "Avg. battle time": "Prům. délka bitvy",
        "Cancel": "Zrušit", "WG room": "Místnost WG",
        "Take {0} away": "Odebrat: {0}", "Give {0}": "Přidělit: {0}", "{0} players with this tank": "{0} hráčů s tímto tankem",
        "Show all": "Zobrazit vše", "Artillery strike": "Dělostřelecký úder", "Drop onto a highlighted slot (Esc = cancel)": "Přetáhněte na zvýrazněné místo (Esc = zrušit)",
        "Kick from the room": "Vyhodit z místnosti", "Ready!": "Připraven!", "Chat channel": "Kanál chatu", "Clan": "Klan", "Invite": "Pozvat",
        "Remove": "Odebrat", "Free slot": "Volné místo", "Volunteers": "Dobrovolníci", "Closed": "Zavřeno", "Inspiration": "Inspirace",
        "Map": "Mapa", "No reserves": "Žádné zálohy", "No tank": "Žádný tank", "Click: copy link": "Klik: zkopírovat odkaz",
        "Click: next free slot · Drag: onto a slot": "Klik: další volné místo · Tažení: na místo",
        "Click: mark a spot for everyone": "Klik: označit místo pro všechny", "Commander": "Velitel", "Configure": "Nastavit",
        "Copied ✓": "Zkopírováno ✓", "Legionnaire": "Legionář", "Name": "Jméno", "Not connected": "Nepřipojeno", "Nobody waiting": "Nikdo nečeká",
        "Original": "Originál", "Tank": "Tank", "Choose tank": "Vybrat tank", "Take slot": "Obsadit místo", "Room": "Místnost", "Out": "Ven",
        "Determining directions …": "Určování směrů …", "Raw data": "Surová data", "Player": "Hráč", "Team": "Tým", "Leave": "Opustit",
        "Rating": "Hodnocení", "Fold": "Sbalit", "Back to the volunteers": "Zpět k dobrovolníkům", "Back to the EZ ROOM view": "Zpět do zobrazení EZ ROOM", "Minimize": "Minimalizovat", "Close": "Zavřít",
    },
    fr: {
        "Ready after battle": "Prêt après la bataille", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Au retour d'une bataille, EZ ROOM essaie toutes les 2 secondes, pendant 30 secondes au maximum, de te mettre « Prêt » jusqu'à ce que le jeu indique Prêt (seulement ta place).",
        "Battles": "Batailles", "Wins": "Victoires", "Victories": "Victoires", "Total": "Total", "Session in this room": "Session dans ce salon", "Avg. battle time": "Durée moy. de bataille",
        "Cancel": "Annuler", "WG room": "Salon WG",
        "Take {0} away": "Retirer : {0}", "Give {0}": "Attribuer : {0}", "{0} players with this tank": "{0} joueurs avec ce char",
        "Show all": "Tout afficher", "Artillery strike": "Frappe d'artillerie", "Drop onto a highlighted slot (Esc = cancel)": "Déposer sur une place marquée (Échap = annuler)",
        "Kick from the room": "Exclure du salon", "Ready!": "Prêt !", "Chat channel": "Canal de discussion", "Clan": "Clan", "Invite": "Inviter",
        "Remove": "Retirer", "Free slot": "Place libre", "Volunteers": "Volontaires", "Closed": "Fermé", "Inspiration": "Inspiration",
        "Map": "Carte", "No reserves": "Aucune réserve", "No tank": "Aucun char", "Click: copy link": "Clic : copier le lien",
        "Click: next free slot · Drag: onto a slot": "Clic : prochaine place libre · Glisser : sur une place",
        "Click: mark a spot for everyone": "Clic : marquer un point pour tous", "Commander": "Commandant", "Configure": "Configurer",
        "Copied ✓": "Copié ✓", "Legionnaire": "Légionnaire", "Name": "Nom", "Not connected": "Non connecté", "Nobody waiting": "Personne n'attend",
        "Original": "Original", "Tank": "Char", "Choose tank": "Choisir un char", "Take slot": "Prendre la place", "Room": "Salon", "Out": "Sortir",
        "Determining directions …": "Détermination des directions …", "Raw data": "Données brutes", "Player": "Joueur", "Team": "Équipe", "Leave": "Quitter",
        "Rating": "Cote", "Fold": "Replier", "Back to the volunteers": "Retour aux volontaires", "Back to the EZ ROOM view": "Retour à la vue EZ ROOM", "Minimize": "Réduire", "Close": "Fermer",
    },
    es: {
        "Ready after battle": "Listo tras la batalla", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Al volver de una batalla, EZ ROOM intenta cada 2 segundos, durante un máximo de 30 segundos, ponerte en «Listo» hasta que el juego indique Listo (solo tu puesto).",
        "Battles": "Batallas", "Wins": "Victorias", "Victories": "Victorias", "Total": "Total", "Session in this room": "Sesión en esta sala", "Avg. battle time": "Duración media",
        "Cancel": "Cancelar", "WG room": "Sala WG",
        "Take {0} away": "Quitar: {0}", "Give {0}": "Asignar: {0}", "{0} players with this tank": "{0} jugadores con este tanque",
        "Show all": "Mostrar todo", "Artillery strike": "Ataque de artillería", "Drop onto a highlighted slot (Esc = cancel)": "Soltar en un puesto marcado (Esc = cancelar)",
        "Kick from the room": "Expulsar de la sala", "Ready!": "¡Listo!", "Chat channel": "Canal de chat", "Clan": "Clan", "Invite": "Invitar",
        "Remove": "Quitar", "Free slot": "Puesto libre", "Volunteers": "Voluntarios", "Closed": "Cerrado", "Inspiration": "Inspiración",
        "Map": "Mapa", "No reserves": "Sin reservas", "No tank": "Sin tanque", "Click: copy link": "Clic: copiar enlace",
        "Click: next free slot · Drag: onto a slot": "Clic: siguiente puesto libre · Arrastrar: a un puesto",
        "Click: mark a spot for everyone": "Clic: marcar un punto para todos", "Commander": "Comandante", "Configure": "Configurar",
        "Copied ✓": "Copiado ✓", "Legionnaire": "Legionario", "Name": "Nombre", "Not connected": "No conectado", "Nobody waiting": "Nadie espera",
        "Original": "Original", "Tank": "Tanque", "Choose tank": "Elegir tanque", "Take slot": "Ocupar puesto", "Room": "Sala", "Out": "Fuera",
        "Determining directions …": "Determinando direcciones …", "Raw data": "Datos sin procesar", "Player": "Jugador", "Team": "Equipo", "Leave": "Salir",
        "Rating": "Índice", "Fold": "Contraer", "Back to the volunteers": "Volver a los voluntarios", "Back to the EZ ROOM view": "Volver a la vista EZ ROOM", "Minimize": "Minimizar", "Close": "Cerrar",
    },
    it: {
        "Ready after battle": "Pronto dopo la battaglia", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Quando torni da una battaglia, EZ ROOM prova ogni 2 secondi, per un massimo di 30 secondi, a impostarti su «Pronto» finché il gioco non segnala Pronto (solo il tuo posto).",
        "Battles": "Battaglie", "Wins": "Vittorie", "Victories": "Vittorie", "Total": "Totale", "Session in this room": "Sessione in questa stanza", "Avg. battle time": "Durata media",
        "Cancel": "Annulla", "WG room": "Stanza WG",
        "Take {0} away": "Revoca: {0}", "Give {0}": "Assegna: {0}", "{0} players with this tank": "{0} giocatori con questo carro",
        "Show all": "Mostra tutti", "Artillery strike": "Attacco d'artiglieria", "Drop onto a highlighted slot (Esc = cancel)": "Rilascia su un posto evidenziato (Esc = annulla)",
        "Kick from the room": "Espelli dalla stanza", "Ready!": "Pronto!", "Chat channel": "Canale chat", "Clan": "Clan", "Invite": "Invita",
        "Remove": "Rimuovi", "Free slot": "Posto libero", "Volunteers": "Volontari", "Closed": "Chiuso", "Inspiration": "Ispirazione",
        "Map": "Mappa", "No reserves": "Nessuna riserva", "No tank": "Nessun carro", "Click: copy link": "Clic: copia link",
        "Click: next free slot · Drag: onto a slot": "Clic: prossimo posto libero · Trascina: su un posto",
        "Click: mark a spot for everyone": "Clic: segna un punto per tutti", "Commander": "Comandante", "Configure": "Configura",
        "Copied ✓": "Copiato ✓", "Legionnaire": "Legionario", "Name": "Nome", "Not connected": "Non connesso", "Nobody waiting": "Nessuno in attesa",
        "Original": "Originale", "Tank": "Carro", "Choose tank": "Scegli carro", "Take slot": "Prendi posto", "Room": "Stanza", "Out": "Fuori",
        "Determining directions …": "Determinazione delle direzioni …", "Raw data": "Dati grezzi", "Player": "Giocatore", "Team": "Squadra", "Leave": "Lascia",
        "Rating": "Valutazione", "Fold": "Comprimi", "Back to the volunteers": "Torna ai volontari", "Back to the EZ ROOM view": "Torna alla vista EZ ROOM", "Minimize": "Riduci a icona", "Close": "Chiudi",
    },
    tr: {
        "Ready after battle": "Savaştan sonra hazır", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Bir savaştan döndüğünde EZ ROOM, oyun Hazır durumunu bildirene kadar en fazla 30 saniye boyunca her 2 saniyede bir seni “Hazır” yapmayı dener (sadece kendi yerin).",
        "Battles": "Savaşlar", "Wins": "Galibiyet", "Victories": "Zaferler", "Total": "Toplam", "Session in this room": "Bu odadaki oturum", "Avg. battle time": "Ort. savaş süresi",
        "Cancel": "İptal", "WG room": "WG odası",
        "Take {0} away": "Geri al: {0}", "Give {0}": "Ver: {0}", "{0} players with this tank": "Bu tankla {0} oyuncu",
        "Show all": "Tümünü göster", "Artillery strike": "Topçu saldırısı", "Drop onto a highlighted slot (Esc = cancel)": "İşaretli bir yere bırak (Esc = iptal)",
        "Kick from the room": "Odadan at", "Ready!": "Hazır!", "Chat channel": "Sohbet kanalı", "Clan": "Klan", "Invite": "Davet et",
        "Remove": "Kaldır", "Free slot": "Boş yer", "Volunteers": "Gönüllüler", "Closed": "Kapalı", "Inspiration": "İlham",
        "Map": "Harita", "No reserves": "Yedek yok", "No tank": "Tank yok", "Click: copy link": "Tıkla: bağlantıyı kopyala",
        "Click: next free slot · Drag: onto a slot": "Tıkla: sonraki boş yer · Sürükle: bir yere",
        "Click: mark a spot for everyone": "Tıkla: herkes için bir nokta işaretle", "Commander": "Komutan", "Configure": "Yapılandır",
        "Copied ✓": "Kopyalandı ✓", "Legionnaire": "Lejyoner", "Name": "İsim", "Not connected": "Bağlı değil", "Nobody waiting": "Bekleyen yok",
        "Original": "Orijinal", "Tank": "Tank", "Choose tank": "Tank seç", "Take slot": "Yeri al", "Room": "Oda", "Out": "Çıkar",
        "Determining directions …": "Yönler belirleniyor …", "Raw data": "Ham veri", "Player": "Oyuncu", "Team": "Takım", "Leave": "Ayrıl",
        "Rating": "Derece", "Fold": "Daralt", "Back to the volunteers": "Gönüllülere geri", "Back to the EZ ROOM view": "EZ ROOM görünümüne dön", "Minimize": "Simge durumuna küçült", "Close": "Kapat",
    },
    ru: {
        "Ready after battle": "Готов после боя", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot).": "Когда ты вернёшься из боя, EZ ROOM каждые 2 секунды в течение до 30 секунд пытается поставить тебя в «Готов», пока игра не подтвердит готовность (только твоё место).",
        "Battles": "Бои", "Wins": "Победы", "Victories": "Победы", "Total": "Всего", "Session in this room": "Сессия в этой комнате", "Avg. battle time": "Ср. длительность боя",
        "Cancel": "Отмена", "WG room": "Комната WG",
        "Take {0} away": "Забрать: {0}", "Give {0}": "Назначить: {0}", "{0} players with this tank": "Игроков с этим танком: {0}",
        "Show all": "Показать все", "Artillery strike": "Артиллерийский удар", "Drop onto a highlighted slot (Esc = cancel)": "Перетащите на отмеченный слот (Esc = отмена)",
        "Kick from the room": "Исключить из комнаты", "Ready!": "Готов!", "Chat channel": "Канал чата", "Clan": "Клан", "Invite": "Пригласить",
        "Remove": "Убрать", "Free slot": "Свободный слот", "Volunteers": "Добровольцы", "Closed": "Закрыто", "Inspiration": "Вдохновение",
        "Map": "Карта", "No reserves": "Нет резервов", "No tank": "Нет танка", "Click: copy link": "Клик: копировать ссылку",
        "Click: next free slot · Drag: onto a slot": "Клик: следующий свободный слот · Перетащить: в слот",
        "Click: mark a spot for everyone": "Клик: отметить точку для всех", "Commander": "Командир", "Configure": "Настроить",
        "Copied ✓": "Скопировано ✓", "Legionnaire": "Легионер", "Name": "Имя", "Not connected": "Нет подключения", "Nobody waiting": "Никто не ждёт",
        "Original": "Оригинал", "Tank": "Танк", "Choose tank": "Выбрать танк", "Take slot": "Занять слот", "Room": "Комната", "Out": "Убрать",
        "Determining directions …": "Определение направлений …", "Raw data": "Сырые данные", "Player": "Игрок", "Team": "Команда", "Leave": "Покинуть",
        "Rating": "Рейтинг", "Fold": "Свернуть", "Back to the volunteers": "Вернуть к добровольцам", "Back to the EZ ROOM view": "Назад к виду EZ ROOM", "Minimize": "Свернуть окно", "Close": "Закрыть",
    },
};

function L(de, en) {
    if (data.lang === "de") return de;
    const t = TR[data.lang];
    return (t && t[en]) || en;
}

// L with a value: "{0}" in the texts is replaced by v
function F(de, en, v) {
    return L(de, en).replace("{0}", v);
}

function send(args) {
    try {
        window.model.onAction(args);
    } catch (e) {
        console.error("onAction failed", e);
    }
}

function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// WG sends many labels as Flash HTML: keep the text only
function txt(s) {
    return String(s == null ? "" : s)
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .trim();
}

function img(path) {
    if (!path) return "";
    if (path.startsWith("../")) return "img://gui/" + path.slice(3);
    if (path.startsWith("gui/")) return "img://" + path;
    return path;
}

function me() {
    return data.me || {};
}
function rally() {
    return data.rally || {};
}
function isCommander() {
    return !!(me().isCommander || rally().isCommander);
}
function slotOf(dbID) {
    return (data.slots || []).findIndex((s) => s && s.player && s.player.dbID === dbID);
}

// one click kicks the player out of the room (requestToKick)
function kickButton(dbID) {
    return `<div class="ibtn kick" data-act="kick" data-id="${dbID}" data-tip="${esc(L("Aus dem Raum werfen", "Kick from the room"))}">✕</div>`;
}

// --- parts -----------------------------------------------------------------------

// WG's badge before the name (player VO badgeVisualVO: library/badges/24x24/badge_<id>.png)
function badge(p) {
    const b = p && p.badgeVisualVO;
    return b && b.icon ? `<div class="badge" style="background-image:url(${img(b.icon)})"></div>` : "";
}

// WGs Namensfarbe (Clan, Freund, andere ...); der eigene Name und gezogene Spieler: style.css
function nameColor(p) {
    const c = p.dbID === me().dbID || p.dbID === ui.selCand ? "" : color((p.colors || [])[0]);
    return c ? `style="color:${c}"` : "";
}

// Freund / ignoriert zusaetzlich als Zeichen (player VO tags)
function relation(p) {
    const tags = (p && p.tags) || [];
    if (tags.indexOf("ignored") >= 0 || tags.indexOf("tmp_ignored") >= 0) return "ignored";
    return tags.indexOf("friend") >= 0 ? "friend" : "";
}
function friendMark(p) {
    return relation(p) === "friend" ? `<div class="friend" data-tip="${esc(L("Freund", "Friend"))}"></div>` : "";
}
function nameClass(p) {
    return relation(p) === "ignored" ? "ignored" : "";
}
function nameTip(p) {
    return relation(p) === "ignored" ? `data-tip="${esc(L("Ignoriert", "Ignored"))}"` : "";
}

// WG's voice chat: player is speaking right now (data.speaking = dbIDs, live from Python)
function speaking(dbID) {
    return (data.speaking || []).indexOf(dbID) >= 0;
}

function renderHeader() {
    const room = data.room || {};
    const ready = data.readyStatus || [];
    const mine = txt(room.mineClanName);
    const enemy = txt(room.enemyClanName);
    const wait = txt(room.waitForBattleDescr);
    // WG's direction graphic (as_setDirectionS: definition / attack0-5 / defense0-5), own row under
    // the header with the clan names left and right; exported from fortCmp.swf (ConnectedDirectsUI)
    const dir = data.direction && data.direction[0];
    // shown like WG also before the clans are known (e.g. "unit in battle", user 0.7.46)
    const showDir = !!dir;
    // with the direction row the clans sit there and the timer is centred in the header (.hcenter)
    let center = "";
    if (showDir) {
        if (!mine && !enemy && wait) center = `<div class="wait">${esc(wait)}</div>`;
    } else if (mine || enemy) {
        center = `
            <div class="vs">
                <div class="clan mine ${ready[0] ? "ready" : ""}">${esc(mine)}</div>
                <div class="timer" id="timer"></div>
                <div class="clan enemy ${ready[1] ? "ready" : ""}">${esc(enemy)}</div>
            </div>`;
    } else if (wait) {
        center = `<div class="wait">${esc(wait)}</div>`;
    }
    return `
        <div class="header">
            <div class="titles">
                <!-- no own title: WG's window frame above already shows it -->
                <div class="sub">${esc(txt(room.headerDescr))}${data.divisionTip ? `<div class="dinfo" data-tip="${esc(data.divisionTip)}"></div>` : ""}</div>
                ${data.back && data.back.label ? `<div class="back" data-act="back" data-tip="${esc(data.back.tip)}">‹ ${esc(data.back.label)}</div>` : ""}
            </div>
            <div class="center">${center}</div>
            ${showDir ? `<div class="hcenter"><div class="timer" id="timer"></div></div>` : ""}
            ${renderReserves()}
            ${data.dev ? `<div class="tools">${data.testRoom ? `<div class="btn ghost" data-act="testBack">${L("Zurück aus Gefecht", "Back from battle")}</div><div class="btn ghost" data-act="testPrestige">${L("Elitestufe + zurück", "Elite level + back")}</div>` : ""}<div class="btn ghost" data-act="raw">${ui.raw ? L("Raum", "Room") : L("Rohdaten", "Raw data")}</div></div>` : ""}
        </div>`;
}

function renderDirections() {
    const room = data.room || {};
    const ready = data.readyStatus || [];
    const mine = txt(room.mineClanName);
    const enemy = txt(room.enemyClanName);
    const dir = data.direction && data.direction[0];
    if (!dir) return "";
    return `
        <div class="dirrow">
            <div class="clan mine ${ready[0] ? "ready" : ""}">${esc(mine)}</div>
            ${data.readyDirections === false
                ? `<div class="dirimg dirwait">${L("Richtungen werden ermittelt …", "Determining directions …")}</div>`
                : `<div class="dirimg" style="background-image:url(img://gui/maps/icons/ez_room/direction/${esc(dir)}.png)">${renderDirectTips(dir)}</div>`}
            <div class="clan enemy ${ready[1] ? "ready" : ""}">${esc(enemy)}</div>
        </div>`;
}

// WG's tooltips on the direction graphic (ConnectedDirects.as): hover zones over the 6 buildings
// (left to right = WG's index 0-5) and the swords; x ranges in rem measured from the exported frames
const DIRECT_ZONES = [[31, 77], [98, 129], [152, 183], [227, 258], [281, 312], [333, 379]];
const DIRECT_ZONES_DEFINITION = [[12, 58], [78, 109], [132, 163], [246, 277], [300, 331], [352, 398]];
const DIRECT_SWORDS_DEFINITION = [189, 220];

function renderDirectTips(dir) {
    if (!data.directTips) return "";
    const zone = (x, tip) => `<div class="dirzone" style="left:${x[0] - 2}rem;width:${x[1] - x[0] + 4}rem" data-wgtip="${tip}"></div>`;
    const definition = dir === "definition";
    const zones = definition ? DIRECT_ZONES_DEFINITION : DIRECT_ZONES;
    return zones.map((x, i) => zone(x, i)).join("") + (definition ? zone(DIRECT_SWORDS_DEFINITION, "swords") : "");
}

// reserve slots (top right like in WG's room); click opens the list (data.reserveOptions)
function renderReserves() {
    const list = data.reserves || [];
    if (!list.length) return "";
    const enabled = data.reservesEnabled || [];
    const open = data.reserveOptions ? data.reserveOptions.slot : -1;
    return `<div class="reserves">${list
        .map((r, i) => {
            const on = !!enabled[i];
            const tip = txt(String(r.tooltip || "").replace(/\{\/?HEADER\}/g, "").replace(/\{BODY\}/g, " – ").replace(/\{\/BODY\}/g, ""));
            return `<div class="rslot ${on ? "on" : "off"} ${open === i ? "open" : ""} ${r.id ? "set" : ""}" ${on ? `data-act="reserveOpen" data-slot="${i}"` : ""} data-tip="${esc(tip)}">
                <div class="ricon" style="background-image:url(img://gui/maps/icons/reserveTypes/${esc(r.slotType)}.png)"></div>
                ${r.id && r.level ? `<div class="rlvl">${ROMAN[r.level] || r.level}</div>` : ""}
            </div>`;
        })
        .join("")}</div>`;
}

function renderReservePopup() {
    const o = data.reserveOptions;
    if (!o) return "";
    const items = (o.items || [])
        .map(
            (it) => `
        <div class="ropt ${it.selected ? "sel" : ""} ${!it.selected && it.count <= 0 ? "none" : ""}" ${it.selected || it.count > 0 ? `data-act="reserveSelect" data-id="${it.id}" data-remove="${it.selected ? 1 : 0}"` : ""}>
            <div class="ricon" style="background-image:url(img://gui/maps/icons/reserveTypes/${esc(it.type)}.png)"></div>
            <div class="rtext">
                <div class="rtitle">${esc(it.title)} <span class="muted">${ROMAN[it.level] || it.level}</span></div>
                <div class="rdesc">${esc(it.bonus ? it.bonus + " " : "")}${esc(it.desc)}</div>
            </div>
            <div class="rcount">${it.selected ? L("Entfernen", "Remove") : "×" + it.count}</div>
        </div>`
        )
        .join("");
    return `
        <div class="rpopup" data-popup="1">
            <div class="ptitle">${esc(o.title)}</div>
            ${items || `<div class="empty">${L("Keine Reserven", "No reserves")}</div>`}
        </div>`;
}

// volunteers table head "Spieler / Wertung": click = sorted (rating highest first, name A-Z), again = WG's order; sorted inside each
// group (clan members / legionaries), saved in settings.json as candSort
// each column sorts one way only: rating highest first, everything else A-Z / by class
function sortDir(key) {
    return key === "rating" ? -1 : 1;
}

function candSortValue(p, key) {
    if (key === "rating") {
        const n = parseInt(String(p.rating || "").replace(/[^0-9]/g, ""), 10);
        return isNaN(n) ? -1 : n;
    }
    return String(p.userName || p.fullName || "").toLowerCase();
}

function candPresence(p) {
    return p.isOffline ? 2 : p.isInvite ? 1 : 0;
}

function sortedCandidates(list) {
    const sort = ui.candSort;
    if (!sort || !sort.key || !sort.dir) return list;
    const out = [];
    let group = [];
    const flush = () => {
        group.sort((a, b) => {
            // players in the room always on top of their group, then the invited ones who are not
            // in the room yet (isInvite), then offline (user 0.7.51)
            const oa = candPresence(a[0]);
            const ob = candPresence(b[0]);
            if (oa !== ob) return oa - ob;
            const va = candSortValue(a[0], sort.key);
            const vb = candSortValue(b[0], sort.key);
            const c = typeof va === "number" ? va - vb : va < vb ? -1 : va > vb ? 1 : 0;
            return c * sort.dir || a[1] - b[1];
        });
        group.forEach((g) => out.push(g[0]));
        group = [];
    };
    list.forEach((p, i) => {
        if (p.dbID) group.push([p, i]);
        else {
            flush();
            out.push(p);
        }
    });
    flush();
    return out;
}

function renderCandColumns() {
    const sort = ui.candSort || {};
    const head = (key, label, cls) => {
        const on = sort.key === key && sort.dir;
        const arrow = "";
        return `<div class="col ${cls} ${on ? "on" : ""}" data-act="candSort" data-key="${key}">${esc(label)}<span class="arrow">${arrow}</span></div>`;
    };
    return `
        <div class="cols ccols">
            ${head("name", L("Spieler", "Player"), "cc-name")}
            ${head("rating", L("Wertung", "Rating"), "cc-rating")}
        </div>`;
}

function renderCandidates() {
    // the list also holds group headers ({headerText}) and spacers ({emptyRender})
    const list = data.candidates || [];
    const players = list.filter((p) => p.dbID);
    const me = (data.me || {}).dbID;
    const rows = players.length
        ? sortedCandidates(list)
              .map((p) => {
                  if (p.headerText) return `<div class="cgroup">${esc(txt(p.headerText))}</div>`;
                  if (!p.dbID) return "";
                  const own = p.dbID === me;
                  const pick = isCommander() && rally().canAssignToSlot;
                  return `
                    <div data-user="${p.dbID}" class="cand ${p.isOffline ? "offline" : ""} ${own ? "own" : ""} ${pick ? "pickable" : ""} ${ui.selCand === p.dbID ? "sel" : ""}" ${pick ? `data-cand="${p.dbID}" data-tip="${esc(L("Klick: nächster freier Platz · Ziehen: auf einen Platz", "Click: next free slot · Drag: onto a slot"))}"` : ""}>
                        ${p.isInvite ? `<div class="inv"></div>` : ""}
                        ${p.statusIcon ? `<div class="ustatus" style="background-image:url(${img(p.statusIcon)})"></div>` : ""}
                        ${friendMark(p)}${badge(p)}
                        <div class="name ${nameClass(p)} ${speaking(p.dbID) ? "speak" : ""}" ${nameTip(p)} ${nameColor(p)}>${esc(p.userName || p.fullName)}</div>
                        <div class="rating">${esc(p.rating || "")}</div>
                        ${isCommander() && !own ? `<div class="acts">${kickButton(p.dbID)}</div>` : ""}
                    </div>`;
              })
              .join("")
        : `<div class="empty">${L("Niemand wartet", "Nobody waiting")}</div>`;
    return `
        <div class="panel cands ${ui.dragOut ? "dropout" : ""}" ${ui.dragOut ? `data-dropout="1"` : ""}>
            <div class="ptitle">${L("Freiwillige", "Volunteers")}<span class="count">${players.length}</span></div>
            ${players.length ? renderCandColumns() : ""}
            <div class="pwrap">
                <div class="plist" id="candlist" data-scroll="60">${rows}</div>
                ${scrollbar("candlist")}
            </div>
            ${renderRoomActions()}
        </div>`;
}

function renderRoomActions() {
    const opened = data.opened || [];
    const conf = data.configure || {};
    const btns = [];
    if (rally().canInvite) btns.push(`<div class="btn wide" data-act="invite">${L("Einladen", "Invite")}</div>`);
    if (isCommander() && opened[0] && conf.isRoomStatusEnabled !== false) btns.push(`<div class="btn wide" data-act="toggleOpen" data-tip="${esc(txt(opened[2]))}">${esc(txt(opened[0]))}</div>`);
    // like WG: the commander always sees it, greyed out while WG locks it (with WG's tooltips)
    const ctips = data.configureTips || {};
    if (isCommander())
        btns.push(
            conf.isEnabled
                ? `<div class="btn wide" data-act="configure" data-tip="${esc(ctips.on || "")}">${L("Konfigurieren", "Configure")}</div>`
                : `<div class="btn wide disabled" data-tip="${esc(ctips.off || "")}">${L("Konfigurieren", "Configure")}</div>`
        );
    // WG's event page (Clan -> Manoeuvres): "reset progress", only for the roles WG allows;
    // own box with WG's page title and the current stage, button = WG's "Reset" (no icon)
    const er = data.eventReset;
    if (er && er.visible) {
        const t = er.texts || {};
        const label = esc(t["reset_progress_overlay_content.button_confirm"] || "");
        const button = er.active
            ? `<div class="btn wide" data-act="eventResetAsk" data-tip="${esc(t["battle_control_buttons.reset_progress_text"] || "")}">${label}</div>`
            : `<div class="btn wide disabled" data-tip="${esc(t["battle_control_buttons.is_disabled"] || "")}">${label}</div>`;
        btns.push(`
            <div class="resetwrap">
                <div class="resethead"><span>${esc(t["main_page.header_title"] || "")}</span><span class="rstage">${esc(t["step_table.step"] || "")} ${esc(String(er.stage))}</span></div>
                ${button}
            </div>`);
    }
    const status = txt(opened[1]);
    if (!btns.length && !status) return "";
    return `<div class="pfoot">${btns.join("")}${status ? `<div class="pnote">${esc(status)}</div>` : ""}</div>`;
}

function slotStatus(slot) {
    const p = slot.player;
    if (!p) return "";
    // im Gefecht / gesperrt: WGs Symbol, sonst Kaestchen (leer = nicht bereit, Haken = bereit)
    let frame = "";
    if (slot.playerStatus === STATUS.BATTLE) frame = "inBattle";
    else if (slot.playerStatus === STATUS.LOCKED) frame = "locked";
    if (frame) return `<div class="sicon" style="background-image:url(img://gui/maps/icons/ez_room/status/${frame}.png)"></div>`;
    return slot.playerStatus === STATUS.READY || p.readyState ? `<div class="sbox yes"><div class="tick"></div></div>` : `<div class="sbox"></div>`;
}

function renderSlot(slot, idx, tankCount, tankId) {
    if (!slot || typeof slot !== "object") return "";
    const me = (data.me || {}).dbID;
    const p = slot.player;
    const v = slot.selectedVehicle;
    const highlight = ui.selCand && (data.highlight || []).indexOf(idx) !== -1;
    if (slot.isLocked) return "";
    const mine = !!(p && p.dbID === me);
    // ready players: whole row green (same info as the green status dot)
    const ready = !!(p && slot.playerStatus !== STATUS.BATTLE && (slot.playerStatus === STATUS.READY || p.readyState));
    // what a click on the row does
    let rowAct = "";
    if (!p && slot.canBeTaken && !(data.me || {}).isInSlot && !isCommander()) rowAct = `data-act="takeSlot" data-slot="${idx}"`;
    const acts = [];
    if (mine) acts.push(`<div class="ibtn" data-act="leaveSlot" data-id="${p.dbID}">${L("Verlassen", "Leave")}</div>`);
    else if (p && isCommander() && slot.isRemoveAvailable) {
        acts.push(`<div class="ibtn" data-act="leaveSlot" data-id="${p.dbID}" data-tip="${esc(L("Zurück zu den Freiwilligen", "Back to the volunteers"))}">${L("Raus", "Out")}</div>`);
        acts.push(kickButton(p.dbID));
    }
    // equipment roles (slot.roleIcon from WG: gunner / inspire / gunnerAndInspire): icons after the
    // tank name for everyone; the commander gets a give/take button per role in the row
    const role = String(slot.roleIcon || "");
    const hasArt = role.indexOf("gunner") === 0;
    const hasIns = role.indexOf("nspire") !== -1;
    // shown on hover like Raus / kick; in the own row on hover left of "Verlassen" (.roleover)
    // only where WG's context menu would offer the item (data.roleRights from Python, WG's checks)
    const rights = p ? (data.roleRights || {})[String(p.dbID)] : null;
    const roleActs = rights ? `${rights.artillery ? roleButton(p.dbID, "artillery", rights.artillery === "take") : ""}${rights.inspire ? roleButton(p.dbID, "inspire", rights.inspire === "take") : ""}` : "";
    const roleIcons = p ? `${hasArt ? roleIcon("artillery") : ""}${hasIns ? roleIcon("inspire") : ""}` : "";
    let who;
    if (p) {
        const own = p.dbID === me;
        who = `
            <div class="clan">${esc(p.clanAbbrev ? "[" + p.clanAbbrev + "]" : "")}</div>
            <div class="who">
                ${p.isCommander ? `<div class="crown" data-tip="${esc(L("Kommandant", "Commander"))}"></div>` : ""}
                ${friendMark(p)}${badge(p)}
                <div class="name ${own ? "own" : ""} ${nameClass(p)} ${p.isOffline ? "offline" : ""} ${speaking(p.dbID) ? "speak" : ""}" ${nameTip(p)} ${nameColor(p)}>${esc(p.userName || p.fullName)}</div>
                ${slot.isLegionaries ? `<div class="tag leg">${L("Legionär", "Legionnaire")}</div>` : ""}
            </div>`;
    } else {
        const label = txt(slot.slotLabel) || (slot.isClosed ? L("Gesperrt", "Closed") : L("Freier Platz", "Free slot"));
        who = `<div class="clan"></div><div class="who"><div class="name free">${esc(label)}</div></div>`;
    }
    const vehAct = mine ? `data-act="chooseVehicle" data-cd="${v ? v.intCD : 0}"` : "";
    const veh = v
        ? `
            <div class="veh ${mine ? "pick" : ""} ${v.isReadyToFight === false || v.enabled === false ? "bad" : ""}" ${vehAct} data-tip="${esc(v.userName || "")}">
                <!-- no tank image (user, 0.7.19): more room for the name and the role icons -->
                <div class="tier">${ROMAN[v.level] || ""}</div>
                ${tankCount ? `<div class="vfold" data-act="foldTank" data-tank="${esc(tankId)}" data-tip="${esc(ui.foldTanks[tankId] ? L("Alle zeigen", "Show all") : L("Zuklappen", "Fold"))}">${ui.foldTanks[tankId] ? "▶" : "▼"}</div>` : tankId ? `<div class="vfold"></div>` : ""}
                ${TANK_CLASS_ORDER.indexOf(v.type) !== -1 ? `<div class="vclass" style="background-image:url(img://gui/maps/icons/vehicleTypes/${v.type}.png)"></div>` : ""}
                <div class="vname">${esc(v.shortUserName || v.userName)}</div>
                ${tankCount ? `<div class="vcount" data-tip="${esc(F("{0} Spieler mit diesem Panzer", "{0} players with this tank", tankCount))}">×${tankCount}</div>` : ""}
                ${roleIcons}
                ${v.state && v.state !== "frozenVehicle" ? `<div class="vstate">${esc(txt(v.state))}</div>` : ""}
                ${renderFrozen(slot, idx)}
            </div>`
        : mine
          ? `<div class="veh none pick" ${vehAct}>${L("Panzer wählen", "Choose tank")}</div>`
          : `<div class="veh none">${p ? L("Kein Panzer", "No tank") : rowAct.indexOf("takeSlot") !== -1 ? `<span class="take">${L("Platz nehmen", "Take slot")}</span>` : ""}</div>`;
    return `
        <div ${p ? `data-user="${p.dbID}"` : ""} class="slot ${p ? "taken" : "open"} ${mine ? "mine" : ""} ${ready ? "ready" : ""} ${slot.isClosed ? "closed" : ""} ${highlight ? "hl" : ""} ${rowAct ? "clickable" : ""}" ${rowAct} ${highlight && !p ? `data-drop="${idx}"` : ""} ${p && !mine && isCommander() && slot.isRemoveAvailable ? `data-member="${p.dbID}"` : ""}>
            <div class="no">${idx + 1}</div>
            ${who}
            <div class="rating">${p ? esc(slot.rating || "") : ""}</div>
            ${veh}
            <div class="status">${slotStatus(slot)}</div>
            ${mine
                ? `<div class="acts always">${roleActs ? `<div class="roleover">${roleActs}</div>` : ""}${acts.join("")}</div>`
                : roleActs || acts.length ? `<div class="acts">${roleActs}${acts.join("")}</div>` : ""}
        </div>`;
}

// frozen vehicle (stronghold event, vo_converters.makeStrongholdsSlotsVOs): WG's red gear for
// everyone, the gear button "back in service" for clan roles that may unfreeze (SortieSlot.as)
function renderFrozen(slot, idx) {
    const tips = data.frozenTips || {};
    if (slot.canUnfrozeVehicles) {
        const on = slot.unfrozeVehiclesBtnEnabled !== false;
        return `<div class="frzbtn ${on ? "" : "disabled"}" ${on ? `data-act="unfreeze" data-slot="${idx}"` : ""} data-tip="${esc(on ? tips.btn || "" : tips.btnOff || "")}"></div>`;
    }
    if (slot.hasFrozenVehicle) return `<div class="frzicon" data-tip="${esc(tips.icon || "")}"></div>`;
    return "";
}

const ROLE = {
    artillery: { img: "gunner", name: () => L("Artillerieschlag", "Artillery strike") },
    inspire: { img: "inspire", name: () => L("Inspiration", "Inspiration") },
};

function canChangeRoles() {
    return !!(data.me || {}).canChangeRoles;
}

function roleIcon(kind) {
    return `<div class="ricon2" style="background-image:url(img://gui/maps/icons/ez_room/role/${ROLE[kind].img}.png)" data-tip="${esc(ROLE[kind].name())}"></div>`;
}

function roleButton(dbID, kind, has) {
    const tip = has ? F("{0} entziehen", "Take {0} away", ROLE[kind].name()) : F("{0} geben", "Give {0}", ROLE[kind].name());
    return `<div class="ibtn rolebtn ${has ? "on" : ""}" data-act="role" data-id="${dbID}" data-kind="${kind}" data-give="${has ? 0 : 1}" data-tip="${esc(tip)}"><div class="ricon2" style="background-image:url(img://gui/maps/icons/ez_room/role/${ROLE[kind].img}.png)"></div></div>`;
}

// sorted by tank: the first row of each tank shows how many players take it (if more than one)
// and an arrow that folds the other rows of that tank away (ui.foldTanks, not saved)
function renderSlots() {
    const rows = sortedSlots();
    const counts = {};
    const byTank = ui.sort && ui.sort.key === "tank" && ui.sort.dir;
    if (byTank) rows.forEach(([slot]) => {
        const k = tankKey(slot);
        if (k) counts[k] = (counts[k] || 0) + 1;
    });
    const shown = {};
    return rows
        .map(([slot, idx]) => {
            const k = byTank ? tankKey(slot) : "";
            const first = k && !shown[k];
            if (k && !first && ui.foldTanks[k]) return "";
            if (k) shown[k] = true;
            return renderSlot(slot, idx, first && counts[k] > 1 ? counts[k] : 0, k);
        })
        .join("");
}

function tankKey(slot) {
    const v = slot && slot.player && slot.selectedVehicle;
    return v ? String(v.intCD || v.shortUserName || v.userName || "") : "";
}

// next to the members: how many tanks of each class are chosen and how many in total (WG's class
// icons, numbers only; user 0.7.49)
function renderClassCount(slots) {
    const counts = {};
    let total = 0;
    slots.forEach((s) => {
        const v = s && s.player && s.selectedVehicle;
        if (!v) return;
        total++;
        const type = String(v.type || "").replace(/_elite$/, "");
        counts[type] = (counts[type] || 0) + 1;
    });
    const items = TANK_CLASS_ORDER.map((type) => `
        <span class="ccount ${counts[type] ? "" : "zero"}"><span class="vclass" style="background-image:url(img://gui/maps/icons/vehicleTypes/${type}.png)"></span>${counts[type] || 0}</span>`).join("");
    return `<span class="ccounts">${items}<span class="ccount ctotal">${total}</span></span>`;
}

function renderTeamTitle() {
    const header = (data.tableHeader || [])[0];
    const vt = data.vehiclesTitle;
    return `
        <div class="ptitle">
            ${esc(txt(header && header.label) || L("Team", "Team"))}
            ${renderClassCount(data.slots || [])}
            <span class="grow"></span>
            ${vt ? `<span class="muted">${esc(txt(vt[0]))}</span>` : ""}
        </div>`;
}

// --- team table sorting (display only; empty slots always stay below, in slot order) ---
const SORT_COLS = [
    ["clan", () => L("Clan", "Clan")],
    ["name", () => L("Name", "Name")],
    ["rating", () => L("Wertung", "Rating")],
    ["tank", () => L("Panzer", "Tank")],
];

function ratingValue(slot) {
    const n = parseInt(String(slot.rating || (slot.player && slot.player.rating) || "").replace(/[^0-9]/g, ""), 10);
    return isNaN(n) ? -1 : n;
}

function sortValue(slot, key) {
    const p = slot.player;
    const v = slot.selectedVehicle;
    if (key === "clan") return (p.clanAbbrev || "").toLowerCase();
    if (key === "name") return (p.userName || p.fullName || "").toLowerCase();
    if (key === "rating") return ratingValue(slot);
    if (key === "tank") return v ? tankClass(v) + String(1000 + (tankCounts[tankKey(slot)] || 0)) + (v.shortUserName || v.userName || "").toLowerCase() : null;
    return 0;
}

// sorted by tank: heavy, medium, tank destroyer, light, SPG; inside each class the tanks taken
// least often first (single tanks on top), then A-Z (user)
let tankCounts = {};
const TANK_CLASS_ORDER = ["heavyTank", "mediumTank", "AT-SPG", "lightTank", "SPG"];

function tankClass(v) {
    const i = TANK_CLASS_ORDER.indexOf(String(v.type || "").replace(/_elite$/, ""));
    return String(i === -1 ? TANK_CLASS_ORDER.length : i);
}

function sortedSlots() {
    const rows = (data.slots || []).map((slot, idx) => [slot, idx]);
    const sort = ui.sort;
    if (!sort || !sort.key || !sort.dir) return rows;
    const taken = rows.filter(([s]) => s && s.player);
    const rest = rows.filter(([s]) => !(s && s.player));
    tankCounts = {};
    taken.forEach(([s]) => {
        const k = tankKey(s);
        if (k) tankCounts[k] = (tankCounts[k] || 0) + 1;
    });
    taken.sort((a, b) => {
        const va = sortValue(a[0], sort.key);
        const vb = sortValue(b[0], sort.key);
        // players without a value (no clan / no tank) always go below the others
        const ea = va === null || va === "" || va === -1;
        const eb = vb === null || vb === "" || vb === -1;
        if (ea !== eb) return ea ? 1 : -1;
        let c = 0;
        if (typeof va === "number") c = va - vb;
        else c = va < vb ? -1 : va > vb ? 1 : 0;
        return c * sort.dir || a[1] - b[1];
    });
    return taken.concat(rest);
}

function renderColumns() {
    const sort = ui.sort || {};
    const head = (key, label, cls) => {
        const on = sort.key === key && sort.dir;
        // one sort order per column: just marked, no arrow (user 0.7.50 / 0.7.51)
        const arrow = "";
        return `<div class="col ${cls} ${on ? "on" : ""}" data-act="sort" data-key="${key}">${esc(label())}<span class="arrow">${arrow}</span></div>`;
    };
    return `
        <div class="cols">
            <div class="col no"></div>
            ${head("clan", SORT_COLS[0][1], "c-clan")}
            ${head("name", SORT_COLS[1][1], "c-name")}
            ${head("rating", SORT_COLS[2][1], "c-rating")}
            ${head("tank", SORT_COLS[3][1], "c-tank")}
        </div>`;
}

// WG's ready button cooldown (as_setCoolDownS, SET_PLAYER_STATE): button greyed out for the
// seconds WG sends, no countdown (BaseTeamSection.enableFightButton)
let readyCdEnd = 0;
let readyCdTimer = 0;

function setReadyCoolDown(seconds) {
    if (!(seconds > 0)) return;
    readyCdEnd = Date.now() + seconds * 1000;
    if (readyCdTimer) clearTimeout(readyCdTimer);
    readyCdTimer = setTimeout(() => {
        readyCdTimer = 0;
        render();
    }, seconds * 1000 + 20);
}

// Meldungen zum Panzerwechsel (code von impl.py _say); {0} = Panzer, {1} = Zusatz
const TANK_TEXTS = {
    wait: ["{0} wird gesetzt …", "Setting {0} …"],
    saved: ["{0} gemerkt, kommt beim Einsteigen in einen Platz", "{0} saved, it is set when you take a slot"],
    ready: ["{0} nicht gesetzt: Du bist „Bereit“. Erst „Bereit“ zurücknehmen.", "{0} not set: you are \u201cReady\u201d. Undo \u201cReady\u201d first."],
    frozen: ["{0} nicht gesetzt: Raum gerade gesperrt (Countdown, Suche, Gefecht)", "{0} not set: room locked right now (countdown, search, battle)"],
    level: ["{0} nicht gesetzt: falsche Stufe, erlaubt ist {1}", "{0} not set: wrong tier, allowed is {1}"],
    filter: ["{0} nicht gesetzt: auf deinem Platz nicht erlaubt", "{0} not set: not allowed in your slot"],
    battle: ["{0} nicht gesetzt: Der Panzer ist noch im Gefecht", "{0} not set: the tank is still in battle"],
    broken: ["{0} nicht gesetzt: Der Panzer muss repariert werden", "{0} not set: the tank needs repairs"],
    locked: ["{0} nicht gesetzt: Der Panzer ist gesperrt", "{0} not set: the tank is locked"],
    refused: ["{0} nicht gesetzt: vom Server abgelehnt", "{0} not set: refused by the server"],
    timeout: ["{0}: keine Bestätigung vom Server, bitte noch einmal klicken", "{0}: no confirmation from the server, please click again"],
};
function tankText(m) {
    const t = TANK_TEXTS[m.code] || TANK_TEXTS.refused;
    return L(t[0], t[1]).replace("{0}", m.tank || "").replace("{1}", m.arg || "");
}

function renderReadyBar() {
    const ab = Object.assign({}, data.actionButton || {});
    const message = data.tankMessage;
    const error = !!message && message.code !== "wait" && message.code !== "saved";
    if (Date.now() < readyCdEnd) ab.isEnabled = false;
    const state = txt(ab.stateString);
    const hint = ui.selCand ? L("Auf einen markierten Platz ziehen (Esc = abbrechen)", "Drop onto a highlighted slot (Esc = cancel)") : state;
    const label = txt(ab.label) || L("Bereit!", "Ready!");
    return `
        <div class="readybar">
            <div class="state ${ui.selCand || (message && !error) ? "hint" : error ? "error" : ""}">${esc(ui.selCand || !message ? hint : (error ? "! " : "") + tankText(message))}</div>
            <div class="btn readybtn ${ab.isEnabled ? "" : "off"} ${ab.isReady ? "unready" : "ready"}" ${ab.isEnabled ? `data-act="ready"` : ""} data-tip="${esc(ab.toolTipData || "")}">${esc(label)}</div>
            ${isCommander() ? "" : `<div class="autoready ${data.autoReady ? "on" : ""}" data-act="autoReady" data-tip="${esc(L("Kommst du aus einem Gefecht zurück, versucht EZ ROOM bis zu 30 Sekunden lang alle 2 Sekunden, dich auf „Bereit“ zu setzen, bis das Spiel „Bereit“ meldet (nur dein eigener Platz).", "When you come back from a battle, EZ ROOM tries every 2 seconds for up to 30 seconds to set you \u201cReady\u201d until the game reports Ready (only your own slot)."))}">
                <div class="chk">${data.autoReady ? `<div class="tick"></div>` : ""}</div><div>${L("Nach dem Gefecht bereit", "Ready after battle")}</div>
            </div>`}
        </div>`;
}

// text smileys -> WG's emoji icons (gui/maps/icons/emoji), like the Flash chat shows them
const SMILEYS = [
    [">:(", "mad"], [">:-(", "mad"], [":@", "madah"],
    [":-)", "happy"], [":)", "happy"], ["=)", "happy"], [":D", "happy"], [":-D", "happy"],
    [";-)", "wink"], [";)", "wink"],
    [":-(", "sad"], [":(", "sad"],
    [":-P", "tongue"], [":P", "tongue"], [":p", "tongue"],
    [":-O", "oh"], [":O", "oh"], [":o", "oh"],
    [":-*", "kiss"], [":*", "kiss"],
    [":-|", "norm"], [":|", "norm"],
    [":-/", "hmm"], [":/", "hmm"],
];
function smileys(text) {
    // only stand-alone smileys (start/space before, end/space after), so links like https:// stay
    return text.replace(/(^|\s|&nbsp;)(\S+)(?=$|\s|&nbsp;)/g, (all, pre, word) => {
        const w = word.replace(/&gt;/g, ">");
        const hit = SMILEYS.find((sm) => sm[0] === w);
        return hit ? `${pre}<img class="smiley" src="img://gui/maps/icons/emoji/smiley_${hit[1]}.png" />` : all;
    });
}

// WG's chat lines are Flash HTML: keep <font color> as coloured spans, drop every other tag
// (the user text inside is already escaped by WG). Gameface puts spans below each other unless
// the parent has the cohinline attribute (WG's own Gameface text components do the same).
// links in chat text (own extension, WG's chat shows them as plain text): click copies the link to
// the clipboard (nothing is opened). The text is already HTML-escaped by WG.
const LINK_RE = /((?:https?:\/\/|www\.|discord\.gg\/)[^\s<]+)/gi;
let copiedLink = "";
let copiedTimer = null;

function unescapeHtml(t) {
    return t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}

function linkify(text) {
    return text
        .split(LINK_RE)
        .map((piece, i) => {
            if (i % 2 === 0) return smileys(piece);
            const url = unescapeHtml(piece);
            const tip = `{HEADER}${url}{/HEADER}{BODY}${copiedLink === url ? L("Kopiert ✓", "Copied ✓") : L("Klick: Link kopieren", "Click: copy link")}{/BODY}`;
            return `<span class="clink" data-act="copyLink" data-url="${esc(url)}" data-tip="${esc(tip)}">${piece}</span>`;
        })
        .join("");
}

// Text direkt hinter einem <font ...>
function textAfter(line, tag) {
    const rest = String(line).slice(String(line).indexOf(tag) + tag.length);
    return rest.slice(0, (rest + "<").indexOf("<"));
}

function chatHtml(line) {
    let out = "";
    let open = 0;
    let first = true; // WG's first <font> is the author: right click opens WG's player menu (E5)
    String(line || "")
        .replace(/<br\s*\/?>/gi, " ")
        .split(/(<[^>]*>)/)
        .forEach((part) => {
            if (!part) return;
            if (part[0] !== "<") {
                out += linkify(part);
                return;
            }
            const m = /^<font\b[^>]*color\s*=\s*['"]?(#[0-9a-fA-F]{6})/i.exec(part);
            if (m && first) {
                first = false;
                const name = (/^<font\b[^>]*>([^<]*)<\/font>/i.exec(String(line).slice(String(line).indexOf(part))) || [])[1] || "";
                out += `<span class="cname" data-chatname="${esc(name.replace(/&nbsp;/g, " ").trim())}">`;
                open++;
            } else if (m) {
                // WGs Uhrzeit ist der Teil, der nur aus "(hh:mm:ss)" besteht
                out += /^\s*(?:&nbsp;)?\(?[\d:.\s]+\)?\s*$/.test(textAfter(line, part)) ? `<span class="ctime">` : "<span>";
                open++;
            } else if (/^<font\b/i.test(part)) {
                out += "<span>";
                open++;
            } else if (/^<\/font>/i.test(part) && open > 0) {
                out += "</span>";
                open--;
            }
        });
    while (open-- > 0) out += "</span>";
    return out;
}

// Zeilen, die schon umgewandelt sind (WG schickt immer alle Zeilen, neu ist meist nur eine)
let chatCache = {};
let chatCacheKey = "";

function renderChatLog() {
    const cacheKey = data.lang + copiedLink;
    const old = cacheKey === chatCacheKey ? chatCache : {};
    chatCacheKey = cacheKey;
    chatCache = {};
    const lines = ((data.chat || {}).lines || []).map((l) => (chatCache[l] = old[l] || `<p class="cline" cohinline="true">${chatHtml(l)}</p>`));
    return `<div class="chatlog" id="chatlog" data-scroll="40">${lines.join("")}</div>`;
}

function renderChatInput() {
    return `
        <div class="chatin">
            <input id="chatinput" type="text" maxlength="512" ${(data.chat || {}).joined ? "" : `placeholder="${esc(L("Nicht verbunden", "Not connected"))}"`} />
            <div class="sendbtn" data-act="chatSend"><div class="ret-v"></div><div class="ret-h"></div><div class="ret-tip"></div></div>
        </div>`;
}

function sendChat() {
    const input = document.getElementById("chatinput");
    if (!input) return;
    const text = (input.value || "").trim();
    if (!text) return;
    send({ action: "chatSend", text: text });
    input.value = "";
    chatStick = true;
}

// 10 x 10 grid with A-K / 1-0 labels like WG's lobby minimap, map image below it
const GRID_ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "J", "K"];
const GRID_COLS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
// commander markings (WG's MinimapGrid): data.grid.points in 0..1 of the map, still visible for
// "left" seconds; shown as WG's orange MinimapClick dot, steady (no pulsing), gone after ~5 s
function gridClickable() {
    return !!(data.grid && data.grid.clickEnabled) && !randomMap();
}

// random map: WG shows its dark back + dice over the grid and blocks clicks (FortClanBattleRoom:
// minimapGrid.back.visible = minimapGrid.dices.visible = !isMapEnabled)
function randomMap() {
    const room = data.room || {};
    return room.isMapEnabled === false;
}

// bases / spawns / control points of the current battle like WG's direction tooltip shows them
// (ToolTipRefSysDirects mapPoints, else what WG's room minimap got): x, y in 300 x 300 units around
// the centre, y up (MinimapPresentation: px = 150 + x, py = 150 - y); WG's MinimapEntry art
// (MinimapLobby.swf, teamPoint frames), 48 px on the 300 px map = 32 rem on our 200 rem map
function renderMapPoints() {
    if (randomMap()) return "";
    const points = (data.battleMap && data.battleMap.points) || data.minimapPoints || [];
    return points.map((p) => {
        const id = Math.max(1, parseInt(p.id, 10) || 1);
        let img = "";
        if (p.type === "base" && (p.color === "blue" || p.color === "red")) img = `base_${p.color}_${Math.min(id, 4)}`;
        else if (p.type === "spawn" && (p.color === "blue" || p.color === "red")) img = `spawn_${p.color}_${Math.min(id, 5)}`;
        else if (p.type === "control") img = p.color === "blue" || p.color === "red" ? `control_${p.color}` : `control_empty_${Math.min(id, 4)}`;
        if (!img) return "";
        const x = ((150 + Number(p.x)) * 200) / 300;
        const y = ((150 - Number(p.y)) * 200) / 300;
        return `<div class="mpoint" style="left:${Math.round(x - 16)}rem;top:${Math.round(y - 16)}rem;background-image:url(img://gui/maps/icons/ez_room/minimap/${img}.png)"></div>`;
    }).join("");
}

let gridTimer = null;
function renderGridPoints() {
    const now = Date.now();
    const points = ((data.grid || {}).points || []).filter((p) => p.until > now);
    if (gridTimer) clearTimeout(gridTimer);
    gridTimer = null;
    if (points.length) gridTimer = setTimeout(render, Math.min.apply(null, points.map((p) => p.until)) - now + 30);
    return points.map((p) => `<div class="gpoint" style="left:${Math.round(p.x * 200) - 20}rem;top:${Math.round(p.y * 200) - 20}rem"></div>`).join("");
}

function renderMapGrid() {
    const cols = GRID_COLS.map((c) => `<div class="gcol">${c}</div>`).join("");
    const rows = GRID_ROWS.map((r) => `<div class="grow-l">${r}</div>`).join("");
    // 10 fixed rows of 10 cells: nothing can wrap into an extra row if a pixel is missing
    let cells = "";
    for (let r = 0; r < 10; r++) {
        let row = "";
        for (let c = 0; c < 10; c++) row += `<div class="gcell"></div>`;
        cells += `<div class="grow-c">${row}</div>`;
    }
    return `
        <div class="mapgrid">
            <div class="gtop"><div class="gcorner"></div>${cols}</div>
            <div class="gmid">
                <div class="gleft">${rows}</div>
                <div class="gmap ${gridClickable() ? "clickable" : ""} ${randomMap() ? "random" : ""}" id="gmap" ${data.mapIcon && !randomMap() ? `style="background-image:url(${data.mapIcon})"` : ""} ${gridClickable() ? `data-tip="${esc(L("Klick: Stelle für alle markieren", "Click: mark a spot for everyone"))}"` : ""}>${cells}${randomMap() ? `<div class="gdice"></div>` : ""}${renderMapPoints()}${renderGridPoints()}</div>
            </div>
        </div>`;
}

function renderMap() {
    const room = data.room || {};
    // Scharmuetzel (isBattleType false) haben immer eine Zufallskarte: keine Minikarte, der Chat
    // bekommt die ganze Spalte; Vorstoesse behalten die Karte
    if (room.isBattleType === false) return "";
    return `
        <div class="panel map">
            <div class="ptitle">${esc(txt(room.mapName) || L("Karte", "Map"))}</div>
            ${renderMapGrid()}
        </div>`;
}

function renderFooter() {
    const comment = txt(data.comment);
    return `
        <div class="footer">
            ${comment ? `<div class="comment">${esc(comment)}</div>` : ""}
            <div class="grow"></div>
            <div class="muted small">EZ ROOM ${esc(data.version || "")}${data.dev ? " · DEV (F5)" : ""}</div>
        </div>`;
}

// covers over the room body, like WG's room window showed them over its content:
// maintenance (as_setInfoS + "retry"), enemy / legionnaire search (auto search form with its
// timer and "cancel"), WG's waiting animation ("loading data") and the leadership notice
// WG's text with its <xxxHighlight> tags and {placeholders} (react-intl format of the event page)
function wgshText(text, values) {
    let out = esc(text || "");
    out = out.replace(/\{lineBreak\}/g, "<br>");
    for (const k in values) out = out.split("{" + k + "}").join(esc(String(values[k])));
    return out.replace(/&lt;(\w+)Highlight&gt;/g, '<span class="hl $1">').replace(/&lt;\/\w+Highlight&gt;/g, "</span>");
}

function renderResetConfirm() {
    const er = data.eventReset;
    if (!ui.resetConfirm || !er) return "";
    const t = er.texts || {};
    const P = "reset_progress_overlay_content.";
    return `
        <div class="waitcover">
            <div class="waitbox resetbox">
                <div class="waittext">${esc(t[P + "title"] || "")}</div>
                <div class="waitbody" cohinline="true">${wgshText(t[P + "description_1"], { progressStage: er.stage, spareParts: er.spareParts })}</div>
                <div class="waitbody" cohinline="true">${wgshText(t[P + "description_2"], { spareParts: er.reward })}</div>
                <div class="resetbtns">
                    <div class="btn accent" data-act="eventResetCancel">${esc(t[P + "button_cancel"] || "")}</div>
                    <div class="btn accent${er.busy ? " disabled" : ""}" ${er.busy ? "" : `data-act="eventResetConfirm"`}>${esc(t[P + "button_confirm"] || "")}</div>
                </div>
            </div>
        </div>`;
}

function renderWaiting() {
    const reset = renderResetConfirm();
    if (reset) return reset;
    const m = data.maintenance;
    if (m) {
        return `
        <div class="waitcover">
            <div class="waitbox">
                <div class="alerticon"></div>
                <div class="waittext">${esc(txt(m.header))}</div>
                <div class="waitbody">${esc(txt(m.body))}</div>
                <div class="btn accent" data-act="maintenanceRefresh">${esc(txt(m.button))}</div>
            </div>
        </div>`;
    }
    const s = data.search;
    if (s) {
        return `
        <div class="waitcover">
            <div class="waitbox search">
                <div class="waittext">${esc(txt(s.label))}</div>
                <div class="stimer" id="stimer"></div>
                ${s.canCancel ? `<div class="btn accent" data-act="searchCancel">${L("Abbrechen", "Cancel")}</div>` : ""}
            </div>
        </div>`;
    }
    const text = data.waiting != null ? data.waiting : data.notice;
    if (text == null) return "";
    return `
        <div class="waitcover">
            <div class="waitbox">
                <div class="waittext">${esc(txt(text))}</div>
            </div>
        </div>`;
}

// search panel time: counts down (squad in the queue) or up (searching) from what Python sent
let searchBase = 0;
function searchText() {
    const s = data.search;
    if (!s) return "";
    const elapsed = Math.floor((Date.now() - searchBase) / 1000);
    const v = Math.max(0, (s.seconds || 0) + (s.dir > 0 ? elapsed : -elapsed));
    const m = Math.floor(v / 60);
    const sec = v % 60;
    return (m < 10 ? "0" : "") + m + ":" + (sec < 10 ? "0" : "") + sec;
}

function renderRaw() {
    const raw = data.raw || {};
    const names = Object.keys(raw.calls || {}).sort();
    const blocks = names.map((n) => `<div class="rawname">${esc(n)}</div><div class="rawval">${esc(JSON.stringify(raw.calls[n], null, 1))}</div>`);
    const slotNames = Object.keys(raw.slotCalls || {}).sort();
    slotNames.forEach((n) => blocks.push(`<div class="rawname">${esc(n)} (per slot)</div><div class="rawval">${esc(JSON.stringify(raw.slotCalls[n], null, 1))}</div>`));
    return `<div class="panel raw"><div class="plist" data-scroll="200">${blocks.join("")}</div></div>`;
}

// --- timer -----------------------------------------------------------------------

let timerBase = null; // {deltaTime, at}

function timerLeft() {
    const t = data.timer;
    if (!t || typeof t.deltaTime !== "number") return -1;
    const elapsed = timerBase ? (Date.now() - timerBase.at) / 1000 : 0;
    return Math.max(0, Math.round(t.deltaTime - (data.timerAge || 0) - elapsed));
}

function timerText() {
    const left = timerLeft();
    if (left < 0) return "--:--";
    const m = Math.floor(left / 60);
    const s = left % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

// letzte 10 s hervorgehoben, wie WGs AdvancedClanBattleTimer
const TIMER_ALERT_SEC = 10;

function setText(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
}

function updateTimers() {
    const el = document.getElementById("timer");
    if (el) {
        const left = timerLeft();
        const cls = "timer" + (left >= 0 && left <= TIMER_ALERT_SEC ? " alert" : "");
        if (el.className !== cls) el.className = cls;
        setText(el, timerText());
    }
    setText(document.getElementById("stimer"), searchText());
}

// Takt nur, solange eine Uhr zu sehen ist
let clock = 0;
function runClock() {
    const needed = !data.passive && ((!!data.timer && !!document.getElementById("timer")) || !!document.getElementById("stimer"));
    if (needed && !clock) clock = setInterval(updateTimers, 500);
    else if (!needed && clock) {
        clearInterval(clock);
        clock = 0;
    }
}

// --- window: size, position, drag, hit test ---------------------------------------------------

const PANEL_W = 1038; // rem, same size as WG's whole room window
const PANEL_H = 707;
// Groesse des Raums (Ecke unten rechts ziehen): alles wird als Ganzes skaliert
const ZOOM_MIN = 0.7;
const ZOOM_MAX = 2;
let zoomWish = 1; // gespeicherter Wunsch; zoom() begrenzt ihn auf den Bildschirm
let zdrag = null; // Groesse ziehen {mx, my, z}
function zoom() {
    if (POPOUT) return Math.min(window.innerWidth / PANEL_W, window.innerHeight / PANEL_H);
    const c = fullMode() ? clientRem() : null;
    const max = c ? Math.min(ZOOM_MAX, c.w / PANEL_W, c.h / PANEL_H) : ZOOM_MAX;
    return Math.max(ZOOM_MIN, Math.min(max, zoomWish));
}
// im eigenen Browserfenster (popout.js): der Raum fuellt das Fenster
const POPOUT = !!window.ezPopout;
const RESIZE_RETRY_MS = 50;
let appliedSize = "";
let resizeTimer = 0;
let pos = null; // panel position in rem (full mode: inside the screen-sized view; panel mode: window position)
let wdrag = null; // title bar drag {mx, my, x, y}
let moveFrame = 0;

function env(fn, fallback) {
    try {
        return fn();
    } catch (e) {
        return fallback; // browser preview: no viewEnv
    }
}
function pxToRem(v) {
    return env(() => viewEnv.pxToRem(v), v);
}
function remToPx(v) {
    return env(() => viewEnv.remToPx(v), v);
}
function fullMode() {
    return data.mode !== "panel";
}
function clientRem() {
    const s = env(() => viewEnv.getClientSizeRem(), null);
    return s && s.width ? { w: s.width, h: s.height } : { w: document.body.offsetWidth || 1920, h: document.body.offsetHeight || 1080 };
}

function viewSizeOk(w, h) {
    const size = env(() => viewEnv.getViewSizePx(), null);
    return !size || (Math.abs(size.width - w) <= 1 && Math.abs(size.height - h) <= 1);
}

// Gameface windows are sized from JS (viewEnv.resizeViewPx, like WG's OfferBannerWindow). The
// document gets the same size in px, so Gameface's own size calculation finds a fixed content size
// (0.8.0: "Size calculation timeout" reset the view to its default size about 2 s after opening and
// the room was gone). The size is checked for a few seconds and on every render, set again if lost.
const SIZE_WATCH_MS = 6000;
let sizeWatchUntil = 0;

function setDocSize(w, h) {
    [document.documentElement, document.body, document.getElementById("root")].forEach((el) => {
        if (!el) return;
        el.style.width = typeof w === "number" ? w + "px" : w;
        el.style.height = typeof h === "number" ? h + "px" : h;
    });
}

function watchSize(w, h) {
    resizeTimer = setTimeout(() => {
        resizeTimer = 0;
        if (appliedSize !== w + "x" + h) return;
        if (!viewSizeOk(w, h)) {
            env(() => viewEnv.resizeViewPx(w, h));
            send({ action: "log", msg: "view size lost, set again " + w + "x" + h });
        }
        if (Date.now() < sizeWatchUntil) watchSize(w, h);
    }, RESIZE_RETRY_MS * 2);
}

function wantedSize() {
    if (fullMode()) {
        const s = env(() => viewEnv.getClientSizePx(), null);
        return s && s.width ? [Math.round(s.width), Math.round(s.height)] : null;
    }
    return [Math.round(remToPx(PANEL_W * zoom())), Math.round(remToPx(PANEL_H * zoom()))];
}

function applyViewSize() {
    if (fullMode()) {
        // full mode: the game sizes the window (WINDOW_FULLSCREEN), the document fills it
        if (appliedSize !== "full") {
            appliedSize = "full";
            setDocSize("100%", "100%");
        }
        return;
    }
    const size = wantedSize();
    if (!size) return;
    const w = size[0];
    const h = size[1];
    const key = w + "x" + h;
    if (key === appliedSize) {
        if (!viewSizeOk(w, h)) env(() => viewEnv.resizeViewPx(w, h));
        return;
    }
    appliedSize = key;
    setDocSize(w, h);
    env(() => viewEnv.resizeViewPx(w, h));
    if (resizeTimer) clearTimeout(resizeTimer);
    sizeWatchUntil = Date.now() + SIZE_WATCH_MS;
    watchSize(w, h);
}

// keeps at least a part of the title bar on the screen
function clampPos(p) {
    if (POPOUT) return { x: Math.round((window.innerWidth - PANEL_W * zoom()) / 2), y: Math.round((window.innerHeight - PANEL_H * zoom()) / 2) };
    const c = clientRem();
    return { x: Math.round(Math.max(120 - PANEL_W * zoom(), Math.min(c.w - 120, p.x))), y: Math.round(Math.max(0, Math.min(c.h - 35, p.y))) };
}

function initPos() {
    if (pos) return;
    const saved = data.pos;
    zoomWish = Number((data.settings || {}).zoom) || 1;
    const c = clientRem();
    pos = clampPos(saved && saved.length === 2 ? { x: saved[0], y: saved[1] } : { x: (c.w - PANEL_W * zoom()) / 2, y: (c.h - PANEL_H * zoom()) / 2 });
}

function placePanel() {
    const panel = document.getElementById("panel");
    if (!panel || !pos) return;
    panel.style.left = "0rem";
    panel.style.top = "0rem";
    // full mode: moved with transform (no new layout of the room while dragging, 0.8.5)
    panel.style.transform = (fullMode() ? "translate(" + pos.x + "rem, " + pos.y + "rem) " : "") + "scale(" + zoom() + ")";
    updateInputArea();
}

function mouseRem() {
    const m = env(() => viewEnv.getMouseGlobalPositionRem(), null);
    return m ? { x: m.x, y: m.y } : null;
}

// Ecke unten rechts: ziehen = Groesse, Doppelklick = Originalgroesse
document.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || !closest(e.target, "data-grip")) return;
    e.preventDefault();
    zdrag = { mx: e.clientX, my: e.clientY, z: zoom() };
    env(() => viewEnv.setTrackMouseOnStage(true));
    updateInputArea();
});

document.addEventListener("mousemove", (e) => {
    if (!zdrag) return;
    const grow = (pxToRem(e.clientX - zdrag.mx) / PANEL_W + pxToRem(e.clientY - zdrag.my) / PANEL_H) / 2;
    zoomWish = Math.round((zdrag.z + grow) * 100) / 100;
    if (Math.abs(zoomWish - 1) <= 0.02) zoomWish = 1; // rastet bei der Originalgroesse ein
    zoomWish = zoom();
    // Panel-Modus: das kleine Fenster waechst erst beim Loslassen mit
    if (fullMode() && !moveFrame)
        moveFrame = requestAnimationFrame(() => {
            moveFrame = 0;
            placePanel();
        });
});

function saveZoom() {
    if (!fullMode()) applyViewSize();
    else {
        // ganz ins Bild schieben, sonst laege die Ecke zum Ziehen ausserhalb
        const c = clientRem();
        const old = pos;
        pos = { x: Math.max(0, Math.min(pos.x, Math.floor(c.w - PANEL_W * zoom()))), y: Math.max(0, Math.min(pos.y, Math.floor(c.h - PANEL_H * zoom()))) };
        if (pos.x !== old.x || pos.y !== old.y) send({ action: "savePos", x: pos.x, y: pos.y });
    }
    placePanel();
    send({ action: "saveZoom", zoom: zoomWish });
}

document.addEventListener("mouseup", (e) => {
    if (!zdrag || e.button !== 0) return;
    const moved = zoom() !== zdrag.z;
    zdrag = null;
    env(() => viewEnv.setTrackMouseOnStage(false));
    updateInputArea();
    if (moved) saveZoom();
});

document.addEventListener("dblclick", (e) => {
    if (!closest(e.target, "data-grip") || zoomWish === 1) return;
    zoomWish = 1;
    saveZoom();
});

document.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || !closest(e.target, "data-drag") || closest(e.target, "data-act")) return;
    e.preventDefault();
    initPos();
    if (fullMode()) wdrag = { mx: e.clientX, my: e.clientY, x: pos.x, y: pos.y };
    else {
        const m = mouseRem();
        if (!m) return;
        wdrag = { mx: m.x, my: m.y, x: pos.x, y: pos.y };
    }
    // keep getting mouse moves when the cursor leaves the view while dragging
    env(() => viewEnv.setTrackMouseOnStage(true));
    const panel = document.getElementById("panel");
    if (panel) panel.className += " dragging";
    const tip = document.getElementById("tip");
    if (tip) tip.style.display = "none";
    tipRaw = "";
    updateInputArea();
});

document.addEventListener("mousemove", (e) => {
    if (!wdrag) return;
    if (fullMode()) {
        pos = clampPos({ x: wdrag.x + pxToRem(e.clientX - wdrag.mx), y: wdrag.y + pxToRem(e.clientY - wdrag.my) });
        // one move per frame, however many mouse events come
        if (!moveFrame)
            moveFrame = requestAnimationFrame(() => {
                moveFrame = 0;
                placePanel();
            });
        return;
    }
    const m = mouseRem();
    if (!m) return;
    pos = clampPos({ x: wdrag.x + m.x - wdrag.mx, y: wdrag.y + m.y - wdrag.my });
    // one window move per frame
    if (!moveFrame)
        moveFrame = requestAnimationFrame(() => {
            moveFrame = 0;
            send({ action: "moveTo", x: pos.x, y: pos.y });
        });
});

document.addEventListener("mouseup", (e) => {
    if (!wdrag || e.button !== 0) return;
    wdrag = null;
    env(() => viewEnv.setTrackMouseOnStage(false));
    const panel = document.getElementById("panel");
    if (panel) panel.className = panel.className.replace(/\s*\bdragging\b/g, "");
    if (fullMode()) placePanel();
    send({ action: "savePos", x: pos.x, y: pos.y });
});

// The room's window is screen-sized: only the panel's rectangle takes the mouse, the rest goes
// to the garage. WG's normal Gameface views have no onHitTest (viewEnv.setHitTestEnabled is
// missing there); they use viewEnv.setInputArea(x, y, w, h) like WG's StyleBuyingPanel
// (x = pxToRem(px) * getScale()).
let inputAreaKey = "";
let inputAreaRetry = 0;
let inputAreaTries = 0;
const INPUT_AREA_TRIES = 300; // etwa 5 s
function updateInputArea() {
    if (POPOUT || !fullMode()) return;
    const panel = document.getElementById("panel");
    if (!panel) return;
    try {
        const s = viewEnv.getScale();
        let x = 0, y = 0, w = 1, h = 1; // passive (a WG window is up): nothing of ours takes the mouse
        if (wdrag || drag || zdrag) {
            // while dragging the whole screen is ours, else a fast mouse leaves the area and is lost
            const c = viewEnv.getClientSizePx();
            w = c.width; h = c.height;
        } else if (!data.passive) {
            // aus Position und fester Groesse statt aus getBoundingClientRect: nach einem Neubau ist
            // das Layout noch leer, und die Einheit waere bei UI-Skalierung ungleich 1 unklar
            if (!pos) return;
            x = pos.x * s; y = pos.y * s; w = PANEL_W * zoom() * s; h = PANEL_H * zoom() * s;
        }
        // Das Spiel hat beim ersten Oeffnen noch keine Bildschirmgroesse und lehnt die Flaeche dann ab
        // (Garage waere tot): im naechsten Frame noch einmal, aber nicht endlos
        const c = viewEnv.getClientSizePx();
        const tooSmall = !c || c.width < w || c.height < h;
        if (tooSmall && (inputAreaTries < INPUT_AREA_TRIES || !c || c.width < 1 || c.height < 1)) {
            inputAreaKey = "";
            if (inputAreaTries++ === 0) send({ action: "log", msg: "inputArea: view not ready (" + (c ? c.width + "x" + c.height : "none") + ")" });
            if (!inputAreaRetry)
                inputAreaRetry = requestAnimationFrame(() => {
                    inputAreaRetry = 0;
                    updateInputArea();
                });
            return;
        }
        inputAreaTries = 0;
        // Raum ragt ueber den Bildschirmrand: nur den sichtbaren Teil nehmen (frueher hing hier eine
        // Endlosschleife, und die Garage nahm keine Klicks mehr an)
        const right = Math.min(c.width, x + w);
        const bottom = Math.min(c.height, y + h);
        x = Math.max(0, x);
        y = Math.max(0, y);
        w = right - x;
        h = bottom - y;
        const key = [x, y, w, h].map(Math.round).join(",");
        if (key === inputAreaKey) return;
        inputAreaKey = key;
        viewEnv.setInputArea(x, y, w, h);
    } catch (e) {
        send({ action: "log", msg: "inputArea failed: " + e });
    }
}

// --- render ----------------------------------------------------------------------

let chatStick = true; // keep the chat scrolled to the newest line

// own title bar: drag = move the room, WG-Raum = WG's own room (fallback), minimize / X like
// WG's window buttons (Window.as minimizeBtn / closeBtnEx); X is off while a search runs (WG too)
function renderTitlebar() {
    return `
        <div class="titlebar" ${POPOUT ? "" : `data-drag="1"`}>
            <div class="ttext">${esc(data.title || "EZ ROOM")}</div>
            ${renderSession()}
            <div class="tbrand">EZ ROOM</div>
            <div class="tbtn" data-act="${POPOUT ? "popin" : "popout"}" data-tip="${esc(POPOUT ? L("Dieses Fenster schließen, der Raum ist wieder im Spiel", "Close this window, the room is back in the game") : L("Raum als eigenes Fenster im Browser öffnen, z. B. auf dem zweiten Bildschirm", "Open the room as its own window in the browser, e.g. on the second screen"))}">${POPOUT ? L("Zurück ins Spiel", "Back to the game") : L("Eigenes Fenster", "Own window")}</div>
            ${POPOUT ? "" : data.testRoom ? `<div class="tbtn" data-act="wgFake" data-tip="${esc(L("{HEADER}WG-Original (Nachbau){/HEADER}{BODY}Testraum: dieselben Daten im Layout von WGs Flash-Raum, nur zum Ansehen.{/BODY}", "{HEADER}WG original (replica){/HEADER}{BODY}Test room: the same data in the layout of WG's Flash room, view only.{/BODY}"))}">${L("WG-Raum", "WG room")}</div>` : `<div class="tbtn" data-act="wgRoom" data-tip="${esc(L("{HEADER}WG-Raum{/HEADER}{BODY}WGs eigenen Raum öffnen. WGs Raum minimieren und unten in der Chat-Leiste wieder anklicken = EZ ROOM (oder Mods-Liste).{/BODY}", "{HEADER}WG room{/HEADER}{BODY}Open WG's own room. Minimize it and click it in the chat bar again = EZ ROOM (or the mods list).{/BODY}"))}">${L("WG-Raum", "WG room")}</div>`}
            ${POPOUT ? "" : `<div class="wbtn wmin" data-act="minimize" data-tip="${esc(L("Minimieren", "Minimize"))}"></div>`}
            ${data.search ? "" : `<div class="wbtn wclose" data-act="close" data-tip="${esc(L("Schließen", "Close"))}"></div>`}
        </div>`;
}

// session counter in the title bar (skirmish rooms only): battles from this room, win rate,
// average and total battle time
function mmss(v) {
    if (v == null) return "–";
    const m = Math.floor(v / 60);
    const sec = v % 60;
    return m + ":" + (sec < 10 ? "0" : "") + sec;
}
function renderSession() {
    const s = data.session;
    if (!s) return "";
    const tip = `{HEADER}${L("Sitzung in diesem Raum", "Session in this room")}{/HEADER}{BODY}${L("Gefechte", "Battles")}: ${s.battles}\n${L("Siege", "Victories")}: ${s.wins}\n${L("Ø Gefechtsdauer", "Avg. battle time")}: ${mmss(s.avg)}\n${L("Gesamt", "Total")}: ${mmss(s.total)}{/BODY}`;
    return `
        <div class="tsession" data-tip="${esc(tip)}">
            <span class="sk">${L("Gefechte", "Battles")}</span><span class="sv">${s.battles}</span>
            <span class="sk">${L("Siege", "Wins")}</span><span class="sv">${s.winrate == null ? "–" : s.winrate + "%"}</span>
            <span class="sk">Ø</span><span class="sv">${mmss(s.avg)}</span>
            <span class="sk">Σ</span><span class="sv">${mmss(s.total)}</span>
        </div>`;
}

function color(c) {
    return typeof c === "number" ? "#" + ("000000" + c.toString(16)).slice(-6) : "";
}

// WGs Statuslampen fuer den Nachbau (Bilder aus guiControlsLobby.swf)
function wgLamp(slot) {
    const p = slot.player;
    if (!p) return "";
    const frame = slot.playerStatus === STATUS.BATTLE ? "inBattle" : slot.playerStatus === STATUS.LOCKED ? "locked" : slot.playerStatus === STATUS.READY || p.readyState ? "ready" : "normal";
    return `<div class="sicon" style="background-image:url(img://gui/maps/icons/ez_room/status/${frame}.png)"></div>`;
}

// --- dev test room: replica of WG's Flash room (fortClanBattleRoom.swf) -------------------
// View only, same data as the room. Positions in px from the SWF layout (FortClanBattleRoomUI,
// content 1013x653 at +12/+35 in WG's window), background = bitmap 146 + WG's shapes from the SWF.
const WGF_SLOT_Y = 175; // slot0 y, then every 26 px (ClanBattleSortieSlotUI)

function wgfLabel(html) {
    // WG's table header labels carry Flash <img> tags (legionnaire icon)
    return String(html || "")
        .split(/(<img[^>]*>)/i)
        .map((part) => {
            const m = /<img[^>]*src=['"]([^'"]+)['"]/i.exec(part);
            return m ? `<div class="wgf-ico" style="background-image:url(${esc(m[1])})"></div>` : esc(txt(part));
        })
        .join("");
}

function wgfSlot(slot, idx) {
    if (!slot || typeof slot !== "object") return "";
    const y = WGF_SLOT_Y + 26 * idx - 175;
    const p = slot.player;
    const v = slot.selectedVehicle;
    const own = !!(p && p.dbID === (data.me || {}).dbID);
    // locked slots (beyond the division size): WG's lockBackground over the row, nothing else
    if (slot.isLocked) return `<div class="wgf-slot locked" style="top:${y}rem"><div class="wgf-lock"></div></div>`;
    let name;
    if (p) {
        const c = own ? "#ffc864" : color((p.colors || [])[0]);
        name = `<div class="wgf-sname" ${c ? `style="color:${c}"` : ""}>${esc(p.userName || p.fullName)}${p.clanAbbrev ? ` [${esc(p.clanAbbrev)}]` : ""}</div>`;
    } else {
        name = `<div class="wgf-sname free">${esc(txt(slot.slotLabel) || (slot.isClosed ? L("Gesperrt", "Closed") : ""))}</div>`;
    }
    const veh = v
        ? `<div class="wgf-veh" cohinline="true">
               <div class="wgf-vicon" style="background-image:url(${esc(img(v.smallIconPath))})"></div>
               <div class="wgf-vlvl">${ROMAN[v.level] || ""}</div>
               <div class="wgf-vname">${esc(v.shortUserName || v.userName)}</div>
           </div>`
        : p ? `<div class="wgf-veh none">${L("Kein Panzer", "No vehicle")}</div>` : "";
    return `
        <div class="wgf-slot ${own ? "own" : ""}" style="top:${y}rem">
            ${own ? `<div class="wgf-self"></div>` : ""}
            <div class="wgf-status">${wgLamp(slot)}</div>
            ${p && p.isCommander ? `<div class="wgf-crown"></div>` : ""}
            <div class="wgf-no">${idx + 1}</div>
            ${name}
            <div class="wgf-rating">${p ? esc(slot.rating || "") : ""}</div>
            ${veh}
        </div>`;
}

function renderWgFake() {
    const room = data.room || {};
    const ready = data.readyStatus || [];
    const mine = txt(room.mineClanName);
    const enemy = txt(room.enemyClanName);
    const slots = data.slots || [];
    const heads = data.tableHeader || [];
    const ab = data.actionButton || {};
    const cands = (data.candidates || []).filter((p) => p.headerText || p.dbID);
    const opened = data.opened || [];
    const chatLines = ((data.chat || {}).lines || []).map((l) => `<div class="wgf-cline">${chatHtml(l)}</div>`).join("");
    let hx = 257;
    const headBar = heads
        .map((h) => {
            const w = h.buttonWidth || 100;
            const out = `<div class="wgf-th ${h.textAlign === "left" ? "left" : ""}" style="left:${hx - 257}rem;width:${w}rem" cohinline="true">${wgfLabel(h.label)}</div>`;
            hx += w;
            return out;
        })
        .join("");
    const lamp = (on) => `<div class="sicon" style="background-image:url(img://gui/maps/icons/ez_room/status/${on ? "ready" : "normal"}.png)"></div>`;
    const showVs = !!(mine || enemy);
    return `
        <div class="wgf-titlebar" data-drag="1">
            <div class="wgf-ttext">${esc(data.title || "")}</div>
            <div class="wgf-fake">${L("NACHBAU · nur Ansicht", "REPLICA · view only")}</div>
            <div class="tbtn" data-act="wgFake">EZ ROOM</div>
            <div class="wbtn wmin" data-act="minimize"></div>
            <div class="wbtn wclose" data-act="close"></div>
        </div>
        <div class="wgf-c">
            <div class="wgf-bg"></div>
            <div class="wgf-back" data-tip="${esc((data.back || {}).tip || "")}">${esc((data.back || {}).label || "")}</div>
            <div class="wgf-title">${esc(data.title || "")}</div>
            <div class="wgf-descr">${esc(txt(data.comment || ""))}</div>
            ${isCommander() ? `<div class="wgf-cfg"></div>` : ""}
            <div class="wgf-hdescr">${esc(txt(room.headerDescr))}</div>
            ${data.divisionTip ? `<div class="wgf-dinfo" data-tip="${esc(data.divisionTip)}"></div>` : ""}
            ${data.direction && data.direction[0] ? `<div class="wgf-dir" style="background-image:url(img://gui/maps/icons/ez_room/direction/${esc(data.direction[0])}.png)"></div>` : ""}
            ${showVs
                ? `<div class="wgf-mine">${esc(mine)}</div><div class="wgf-lamp" style="left:443rem">${lamp(ready[0])}</div>
                   <div class="wgf-timer">${esc(timerText())}</div>
                   <div class="wgf-lamp" style="left:536rem">${lamp(ready[1])}</div><div class="wgf-enemy">${esc(enemy)}</div>`
                : `<div class="wgf-wait">${esc(txt(room.waitForBattleDescr))}</div>`}
            ${(data.reserves || [])
                .map((r, i) => `<div class="wgf-res" style="left:${942 - 60 * i}rem"><div class="ricon" style="background-image:url(img://gui/maps/icons/reserveTypes/${esc(r.slotType)}.png)"></div></div>`)
                .join("")}

            <div class="wgf-h18" style="left:16rem;top:114rem">${esc(L("Freiwillige", "Volunteers"))}</div>
            ${rally().canInvite ? `<div class="wgf-btn" style="left:15rem;top:147rem;width:230rem">${L("Einladen", "Invite")}</div>` : ""}
            <div class="wgf-ch" style="left:15rem;top:180rem"><span>${L("Spieler", "Player")}</span><span>${L("Wertung", "Rating")}</span></div>
            <div class="wgf-cands">${cands
                .map((p) => (p.headerText ? `<div class="wgf-cgroup">${esc(txt(p.headerText))}</div>` : `<div class="wgf-cand"><div class="wgf-cname" ${color((p.colors || [])[0]) ? `style="color:${color((p.colors || [])[0])}"` : ""}>${esc(p.userName || p.fullName)}</div><div class="wgf-crating">${esc(p.rating || "")}</div></div>`))
                .join("")}</div>
            <div class="wgf-small" style="left:15rem;top:589rem;width:230rem">${esc(txt(opened[1]))}</div>
            ${isCommander() && opened[0] ? `<div class="wgf-btn" style="left:15rem;top:611rem;width:230rem">${esc(txt(opened[0]))}</div>` : ""}

            <div class="wgf-h18" style="left:272rem;top:114rem">${esc(txt(room.teamHeader))}</div>
            <div class="wgf-thead">${headBar}</div>
            <div class="wgf-slots">${slots.map((sl, i) => wgfSlot(sl, i)).join("")}</div>
            <div class="wgf-status-l" cohinline="true">${txt(ab.stateString) ? esc(txt(ab.stateString)) : ""}</div>
            <div class="wgf-btn ${ab.isReady ? "" : "red"} ${ab.isEnabled === false ? "off" : ""}" style="left:445rem;top:611rem;width:120rem">${esc(txt(ab.label))}</div>

            <div class="wgf-h18" style="left:769rem;top:114rem">${esc(txt(room.mapName) || L("Karte", "Map"))}</div>
            <div class="wgf-map">${data.mapIcon ? `<div class="wgf-mapimg" style="background-image:url(${esc(data.mapIcon)})"></div>` : ""}</div>
            <div class="wgf-h18" style="left:769rem;top:401rem">${L("Chat-Kanal", "Chat channel")}</div>
            <div class="wgf-chat">${chatLines}</div>
            <div class="wgf-input"></div>
            <div class="wgf-send"></div>
        </div>`;
}

let readySent = false;

// Der Raum besteht aus Teilen. Jeder Teil merkt sich sein letztes HTML und wird nur ersetzt, wenn
// es sich aendert: Klicks, Scrollstand, Chat-Eingabe und Mauszeiger der anderen bleiben unberuehrt.
const PARTS = {
    titlebar: renderTitlebar,
    header: renderHeader,
    dirrow: renderDirections,
    cands: renderCandidates,
    teamTitle: renderTeamTitle,
    teamCols: renderColumns,
    slots: () => `<div class="slots" data-scroll="60">${renderSlots()}</div>`,
    readybar: renderReadyBar,
    map: renderMap,
    chatTitle: () => `<div class="ptitle">${esc(L("Chat-Kanal", "Chat channel"))}</div>`,
    chatlog: renderChatLog,
    chatin: renderChatInput,
    raw: renderRaw,
    cover: () => (ui.raw ? "" : renderWaiting()),
    footer: renderFooter,
    popup: renderReservePopup,
};
const parts = {}; // name -> {html, el}
let layout = "";

function buildLayout() {
    const hole = (name) => `<div class="nopart" data-part="${name}"></div>`;
    const body = ui.raw
        ? hole("raw")
        : `${hole("cands")}
           <div class="panel team">${hole("teamTitle")}${hole("teamCols")}${hole("slots")}${hole("readybar")}</div>
           <div class="side">${hole("map")}
               <div class="panel chat">${hole("chatTitle")}<div class="pwrap">${hole("chatlog")}${scrollbar("chatlog")}</div>${hole("chatin")}</div>
           </div>`;
    const root = document.getElementById("root");
    root.innerHTML = `
        <div id="panel" class="win">
            ${hole("titlebar")}${hole("header")}${hole("dirrow")}<div class="body">${body}${hole("cover")}</div>${hole("footer")}${hole("popup")}
            <div class="grip" ${POPOUT ? `style="display:none"` : ""} data-grip="1" data-tip="${esc(L("Ziehen: Größe ändern · Doppelklick: Originalgröße", "Drag: resize · Double click: original size"))}"></div>
        </div>
        <div id="tip" class="tip"></div>`;
    Object.keys(parts).forEach((name) => delete parts[name]);
    root.querySelectorAll("[data-part]").forEach((el) => (parts[el.getAttribute("data-part")] = { html: null, el: el }));
}

function scrollers(el) {
    const list = Array.prototype.slice.call(el.querySelectorAll("[data-scroll]"));
    return el.getAttribute("data-scroll") ? [el].concat(list) : list;
}

// true = der Teil wurde ersetzt; late sammelt Scrollstaende fuer den naechsten Frame
function updatePart(name, late) {
    const part = parts[name];
    const html = PARTS[name]();
    if (part.html === html) return false;
    const box = document.createElement("div");
    box.innerHTML = html || `<div class="nopart"></div>`;
    const el = box.firstElementChild;
    const tops = scrollers(part.el).map((s) => s.scrollTop);
    part.el.parentNode.replaceChild(el, part.el);
    scrollers(el).forEach((s, i) => {
        if (!tops[i]) return;
        s.scrollTop = tops[i];
        late.push([s, tops[i]]);
    });
    part.html = html;
    part.el = el;
    return true;
}

function render() {
    applyViewSize();
    initPos();
    const root = document.getElementById("root");
    const bodyClass = fullMode() ? "full" : "panelmode";
    if (document.body.className !== bodyClass) document.body.className = bodyClass;
    if (ui.wgFake && data.testRoom) {
        layout = "";
        root.innerHTML = `<div id="panel" class="win wgf ${data.passive ? "passive" : ""}">${renderWgFake()}</div><div id="tip" class="tip"></div>`;
        placePanel();
        return;
    }
    const wanted = ui.raw ? "raw" : "room";
    // Entwurf im Chat ueberlebt einen Neubau des Eingabefelds (nur bei Verbindungswechsel noetig)
    const input = document.getElementById("chatinput");
    const draft = input ? input.value || "" : "";
    const focus = !!input && document.activeElement === input;
    if (layout !== wanted) {
        buildLayout();
        layout = wanted;
    }
    const panel = document.getElementById("panel");
    const cls = "win" + (data.passive ? " passive" : "") + (wdrag ? " dragging" : "");
    if (panel.className !== cls) panel.className = cls;
    const log = document.getElementById("chatlog");
    if (log) chatStick = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
    const late = [];
    const changed = Object.keys(parts).filter((name) => updatePart(name, late));
    placePanel();
    updateTimers();
    runClock();
    if (changed.length) {
        const newInput = document.getElementById("chatinput");
        if (newInput && newInput !== input) {
            newInput.value = draft;
            if (focus) newInput.focus();
        }
        markHover();
        const chatChanged = changed.indexOf("chatlog") >= 0;
        const toEnd = () => {
            const newLog = document.getElementById("chatlog");
            if (newLog && chatChanged && chatStick) newLog.scrollTop = newLog.scrollHeight;
            updateScrollbars();
        };
        toEnd();
        // Gameface berechnet neue Listen erst im naechsten Frame: dann noch einmal setzen
        requestAnimationFrame(() => {
            late.forEach(([el, top]) => {
                if (el.scrollTop !== top) el.scrollTop = top;
            });
            toEnd();
            updateInputArea();
        });
    }
    if (!readySent) {
        readySent = true;
        updateInputArea();
        // tells Python the UI works (else WG's room is opened after a few seconds)
        send({ action: "uiReady" });
    }
    return changed;
}

// own scrollbars for the volunteers list and the chat (Gameface draws none): thumb size/position
// from the list, updated after render and wheel; drag the thumb or click the track to scroll
const SBAR_MIN_THUMB = 20;
let sbarDrag = null; // {bar, y, top}

function scrollbar(listId) {
    return `<div class="sbar" data-sbar="${listId}"><div class="sthumb"></div></div>`;
}

function updateScrollbars() {
    document.querySelectorAll("[data-sbar]").forEach((bar) => {
        const list = document.getElementById(bar.getAttribute("data-sbar"));
        const thumb = bar.firstElementChild;
        if (!list || !thumb) return;
        const ch = list.clientHeight;
        const sh = list.scrollHeight;
        if (sh <= ch + 1) {
            bar.style.visibility = "hidden";
            return;
        }
        bar.style.visibility = "visible";
        const track = bar.clientHeight;
        const th = Math.max(SBAR_MIN_THUMB, Math.round((track * ch) / sh));
        thumb.style.height = th + "px";
        thumb.style.top = Math.round(((track - th) * list.scrollTop) / (sh - ch)) + "px";
    });
}

function scrollFromThumb(bar, top) {
    const list = document.getElementById(bar.getAttribute("data-sbar"));
    const thumb = bar.firstElementChild;
    if (!list || !thumb) return;
    const free = bar.clientHeight - thumb.clientHeight;
    const t = Math.max(0, Math.min(free, top));
    list.scrollTop = free > 0 ? ((list.scrollHeight - list.clientHeight) * t) / free : 0;
    updateScrollbars();
}

document.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    const bar = closest(e.target, "data-sbar");
    if (!bar) return;
    e.preventDefault();
    e.stopPropagation();
    const thumb = bar.firstElementChild;
    if (e.target !== thumb) scrollFromThumb(bar, (e.clientY - bar.getBoundingClientRect().top) / zoom() - thumb.clientHeight / 2);
    sbarDrag = { bar: bar, y: e.clientY, top: thumb.offsetTop };
});

document.addEventListener("mousemove", (e) => {
    if (sbarDrag) scrollFromThumb(sbarDrag.bar, sbarDrag.top + (e.clientY - sbarDrag.y) / zoom());
});

document.addEventListener("mouseup", () => {
    sbarDrag = null;
});

// Row buttons (Raus / kick) belong to the row under the mouse. Tracked here instead of CSS :hover:
// in Gameface the row lost :hover when the mouse reached its own button (flicker) and after every
// re-render until the mouse moved again.
function markHover() {
    const root = document.getElementById("root");
    if (!root) return;
    root.querySelectorAll(".hov").forEach((el) => {
        el.className = el.className.replace(/\s*\bhov\b/g, "");
    });
    if (!ui.hoverRow) return;
    root.querySelectorAll(`[data-user="${ui.hoverRow}"]`).forEach((el) => {
        el.className += " hov";
    });
}

document.addEventListener("mousemove", (e) => {
    if (wdrag || zdrag) return;
    const row = closest(e.target, "data-user");
    const id = row ? row.getAttribute("data-user") : "";
    if (id === ui.hoverRow) return;
    ui.hoverRow = id;
    markHover();
});

// Gameface has no Element.closest
function closest(el, attr) {
    while (el && el.getAttribute) {
        if (el.getAttribute(attr) !== null && el.getAttribute(attr) !== undefined) return el;
        el = el.parentElement;
    }
    return null;
}

document.addEventListener("click", (e) => {
    const el = closest(e.target, "data-act");
    // a click outside the reserve list closes it
    if (data.reserveOptions && !closest(e.target, "data-popup") && !(el && el.getAttribute("data-act") === "reserveOpen")) {
        data.reserveOptions = null;
        send({ action: "reserveOpen", slot: -1 });
        render();
    }
    if (!el) return;
    e.stopPropagation();
    const act = el.getAttribute("data-act");
    const id = Number(el.getAttribute("data-id"));
    const slot = Number(el.getAttribute("data-slot"));
    if (act === "popout" || act === "popin" || act === "minimize" || act === "close" || act === "wgRoom" || act === "searchCancel" || act === "maintenanceRefresh") send({ action: act });
    else if (act === "unfreeze") send({ action: "unfreeze", slot: slot });
    else if (act === "wgFake") {
        ui.wgFake = !ui.wgFake;
        tipRaw = "";
        render();
    } else if (act === "raw") {
        ui.raw = !ui.raw;
        // dev: Python only sends the raw data while this view is open
        send({ action: "rawView", open: ui.raw });
        render();
    } else if (act === "takeSlot") send({ action: "takeSlot", slot: slot });
    else if (act === "leaveSlot") send({ action: "leaveSlot", dbID: id });
    else if (act === "kick") send({ action: "kick", dbID: id });
    else if (act === "foldTank") {
        const k = el.getAttribute("data-tank");
        ui.foldTanks[k] = !ui.foldTanks[k];
        render();
    } else if (act === "role") send({ action: "role", dbID: id, kind: el.getAttribute("data-kind"), give: el.getAttribute("data-give") === "1" });
    else if (act === "reserveOpen") {
        const open = data.reserveOptions && data.reserveOptions.slot === slot;
        send({ action: "reserveOpen", slot: open ? -1 : slot });
    } else if (act === "reserveSelect") {
        send({ action: "reserveSelect", id: id, remove: el.getAttribute("data-remove") === "1" });
    } else if (act === "sort") {
        // two clicks (user 0.7.51): sorted in the column's own direction, then back to slot order
        const key = el.getAttribute("data-key");
        const cur = ui.sort || {};
        const dir = cur.key === key ? 0 : sortDir(key);
        ui.sort = dir ? { key: key, dir: dir } : null;
        send({ action: "sort", key: dir ? key : "", dir: dir });
        render();
    } else if (act === "candSort") {
        const key = el.getAttribute("data-key");
        const cur = ui.candSort || {};
        const dir = cur.key === key ? 0 : sortDir(key);
        ui.candSort = dir ? { key: key, dir: dir } : null;
        send({ action: "sort", target: "cand", key: dir ? key : "", dir: dir });
        render();
    } else if (act === "copyLink") {
        const url = el.getAttribute("data-url") || "";
        if (POPOUT) navigator.clipboard.writeText(url).catch(() => {});
        else send({ action: "copyLink", url: url });
        copiedLink = url;
        if (copiedTimer) clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => {
            copiedLink = "";
            render();
        }, 2000);
        render();
    } else if (act === "chatSend") sendChat();
    else if (act === "chooseVehicle") send({ action: "chooseVehicle", cd: Number(el.getAttribute("data-cd")) || 0 });
    else if (act === "ready" || act === "invite" || act === "toggleOpen" || act === "configure" || act === "back") send({ action: act });
    else if (act === "autoReady" || act === "testBack" || act === "testPrestige") send({ action: act });
    else if (act === "eventResetAsk" || act === "eventResetCancel" || act === "eventResetConfirm") {
        ui.resetConfirm = act === "eventResetAsk";
        if (act === "eventResetConfirm") send({ action: "eventReset" });
        render();
    }
});

// commander: click a volunteer = WG puts him into the next free allowed slot (Python picks it),
// drag him onto a green slot = exactly that slot; drag a team member onto the volunteers list =
// back to the volunteers (leaveSlot, like "Raus"). Mouse events only (Gameface has no HTML5 DnD).
const DRAG_START_PX = 6;
let drag = null; // {kind: "cand"|"member", id, x, y, started, name}

function dragGhost(show, e, name) {
    let g = document.getElementById("dragghost");
    if (!show) {
        if (g) g.parentNode.removeChild(g);
        return;
    }
    if (!g) {
        g = document.createElement("div");
        g.id = "dragghost";
        g.className = "dragghost";
        g.textContent = name || "";
        document.body.appendChild(g);
    }
    // beside the cursor, so the slot under the cursor gets the mouse events
    g.style.left = e.clientX + 14 + "px";
    g.style.top = e.clientY + 10 + "px";
    g.style.transform = `scale(${zoom()})`;
}

function endDrag() {
    drag = null;
    updateInputArea();
    dragGhost(false);
    if (ui.selCand || ui.dragOut) {
        ui.selCand = ui.dragOut = 0;
        render();
    }
}

document.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    if (closest(e.target, "data-act")) return; // kick / Raus buttons inside the row
    const cand = closest(e.target, "data-cand");
    const member = cand ? null : closest(e.target, "data-member");
    const el = cand || member;
    if (!el) return;
    e.preventDefault();
    const nameEl = el.querySelector(".name");
    drag = { kind: cand ? "cand" : "member", id: Number(el.getAttribute(cand ? "data-cand" : "data-member")), x: e.clientX, y: e.clientY, started: false, name: nameEl ? nameEl.textContent : "" };
    updateInputArea();
});

document.addEventListener("mousemove", (e) => {
    if (!drag) return;
    if (!drag.started) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < DRAG_START_PX) return;
        drag.started = true;
        if (drag.kind === "cand") {
            ui.selCand = drag.id;
            send({ action: "highlight", dbID: drag.id });
        } else ui.dragOut = drag.id;
        render();
    }
    dragGhost(true, e, drag.name);
});

document.addEventListener("mouseup", (e) => {
    if (!drag || e.button !== 0) return;
    const d = drag;
    if (!d.started) {
        drag = null;
        updateInputArea();
        if (d.kind === "cand") send({ action: "assignNext", dbID: d.id }); // a click on a member does nothing
        return;
    }
    if (d.kind === "cand") {
        const target = closest(e.target, "data-drop");
        if (target) send({ action: "assign", slot: Number(target.getAttribute("data-drop")), dbID: d.id });
    } else if (closest(e.target, "data-dropout")) send({ action: "leaveSlot", dbID: d.id });
    endDrag();
});

// tooltips: any element with data-tip; WG format "{HEADER}..{/HEADER}{BODY}..{/BODY}" or plain text
function tipHtml(raw) {
    const t = String(raw || "");
    const h = /\{HEADER\}([\s\S]*?)\{\/HEADER\}/.exec(t);
    const b = /\{BODY\}([\s\S]*?)\{\/BODY\}/.exec(t);
    if (!h && !b) return t.trim() ? `<div class="tbody">${esc(txt(t))}</div>` : "";
    return `${h ? `<div class="thead">${esc(txt(h[1]))}</div>` : ""}${b ? `<div class="tbody">${esc(txt(b[1])).replace(/\n/g, "<br/>")}</div>` : ""}`;
}
let tipRaw = ""; // text of the open tooltip (compared by text: a re-render replaces the elements)
let tipPos = ["0px", "0px"];
// data-wgtip: WG shows its own tooltip (Python, BackportTooltipWindow); "swords" or building index 0-5
let wgTipTarget = "";
document.addEventListener("mousemove", (e) => {
    if (wdrag || zdrag) return;
    const wg = closest(e.target, "data-wgtip");
    const v = wg ? wg.getAttribute("data-wgtip") : "";
    if (v !== wgTipTarget) {
        if (wgTipTarget) send({ action: "wgTipHide" });
        wgTipTarget = v;
        if (v) {
            send(v === "swords" ? { action: "wgTip", kind: "swords" } : { action: "wgTip", kind: "building", index: parseInt(v, 10) });
        }
    }
    const tip = document.getElementById("tip");
    if (!tip) return;
    const el = closest(e.target, "data-tip");
    const raw = el ? el.getAttribute("data-tip") || "" : "";
    if (raw !== tipRaw || (raw && tip.style.display !== "block")) {
        tipRaw = raw;
        const html = raw ? tipHtml(raw) : "";
        tip.innerHTML = html;
        tip.style.display = html ? "block" : "none";
        if (!html) tipRaw = "";
    }
    if (tipRaw) {
        const w = document.body.offsetWidth || 1013;
        const h = document.body.offsetHeight || 653;
        const tw = (tip.offsetWidth || 260) * zoom();
        const th = (tip.offsetHeight || 60) * zoom();
        tip.style.transform = `scale(${zoom()})`;
        tip.style.left = Math.min(e.clientX + 14, w - tw - 4) + "px";
        tip.style.top = (e.clientY + 18 + th > h ? e.clientY - th - 8 : e.clientY + 18) + "px";
        tipPos = [tip.style.left, tip.style.top];
    }
});

// commander: left click on the minimap = mark that spot for everyone (WG's MinimapGrid.setClick)
document.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || !gridClickable()) return;
    const map = document.getElementById("gmap");
    if (!map || !closest(e.target, "id") || closest(e.target, "id") !== map) return;
    const r = map.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    // Anteil statt fester 200 px, sonst falsche Stelle bei UI-Skalierung ungleich 1
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    e.preventDefault();
    send({ action: "gridClick", x: x, y: y });
});

// right click on an author name in the chat: WG's player menu for that name (Python finds the player)
document.addEventListener("mousedown", (e) => {
    if (e.button !== 2) return;
    const el = closest(e.target, "data-chatname");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const name = el.getAttribute("data-chatname");
    if (name) send({ action: "contextMenuName", name: name });
});

// right click on a player: WG's player context menu (opened by Python)
document.addEventListener("mousedown", (e) => {
    if (e.button !== 2) return;
    const el = closest(e.target, "data-user");
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    const id = Number(el.getAttribute("data-user"));
    if (id && id !== (data.me || {}).dbID) send({ action: "contextMenu", dbID: id });
});

document.addEventListener(
    "wheel",
    (e) => {
        let el = e.target;
        while (el && el.getAttribute && !el.getAttribute("data-scroll")) el = el.parentElement;
        if (!el || !el.getAttribute) return;
        e.preventDefault();
        e.stopPropagation();
        const step = Number(el.getAttribute("data-scroll")) || 60;
        el.scrollTop += e.deltaY > 0 ? -step : step; // Gameface: deltaY > 0 = wheel up
        updateScrollbars();
    },
    { capture: true, passive: false }
);

document.addEventListener("keydown", (e) => {
    const inChat = document.activeElement && document.activeElement.id === "chatinput";
    if (inChat) {
        if (e.keyCode === 13) {
            e.preventDefault();
            sendChat();
        } else if (e.keyCode === 27) document.activeElement.blur();
        return;
    }
    if (e.keyCode === 116 && data.dev) send({ action: "devReload" });
    else if (e.keyCode === 27) {
        if (data.reserveOptions) {
            data.reserveOptions = null;
            send({ action: "reserveOpen", slot: -1 });
            render();
        } else if (ui.selCand || ui.dragOut) {
            if (drag) endDrag();
            else {
                ui.selCand = 0;
                render();
            }
        }
    }
});

// --- model binding ---------------------------------------------------------------

let sortLoaded = false;

let lastData = null;

// dev: paths of the single values that changed (e.g. slots.3.player.isReady), at most 8
const DIFF_MAX = 8;
function diffPaths(a, b, path, out) {
    if (out.length >= DIFF_MAX || a === b) return;
    if (a && b && typeof a === "object" && typeof b === "object") {
        const keys = {};
        Object.keys(a).concat(Object.keys(b)).forEach((k) => (keys[k] = true));
        Object.keys(keys).forEach((k) => diffPaths(a[k], b[k], path + "." + k, out));
        return;
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${path}=${JSON.stringify(b)}`.slice(0, 80));
}

function readModel() {
    try {
        const raw = window.model && window.model.data;
        if (!raw) return;
        const next = JSON.parse(raw);
        // grid points: "left" seconds -> absolute end time; only their position counts for the key
        const points = (next.grid && next.grid.points) || [];
        points.forEach((p) => (p.until = Date.now() + p.left * 1000));
        data = next;
        timerBase = { at: Date.now() };
        searchBase = Date.now();
        setReadyCoolDown(data.readyCoolDown);
        // dev: which parts of the room data made it render again (finding needless re-renders)
        let devChanged = null;
        const devPaths = [];
        if (next.dev && lastData) {
            devChanged = Object.keys(next).filter((k) => k !== "timer" && k !== "timerAge" && k !== "raw" && JSON.stringify(next[k]) !== JSON.stringify(lastData[k]));
            devChanged.forEach((k) => diffPaths(lastData[k], next[k], k, devPaths));
        }
        const prevData = lastData;
        lastData = next;
        if (!sortLoaded) {
            sortLoaded = true;
            const saved = (data.settings || {}).sort;
            if (saved && saved.key && saved.dir) ui.sort = { key: saved.key, dir: sortDir(saved.key) };
            const savedCand = (data.settings || {}).candSort;
            if (savedCand && savedCand.key && savedCand.dir) ui.candSort = { key: savedCand.key, dir: sortDir(savedCand.key) };
        }
        if (ui.selCand && (!(data.candidates || []).some((c) => c.dbID === ui.selCand) || slotOf(ui.selCand) !== -1)) ui.selCand = 0;
        const t0 = Date.now();
        const parts_ = render() || [];
        const t1 = Date.now();
        if (devChanged && prevData) {
            // dev lag measuring: build = render() itself, frame = until Gameface drew the next frame (layout)
            requestAnimationFrame(() => {
                const paths = devPaths.length ? " | " + devPaths.join(" ") : "";
                send({ action: "log", msg: `render: ${devChanged.join(",")} -> ${parts_.join(",") || "-"} | ${t1 - t0} ms build, ${Date.now() - t1} ms frame${paths}` });
            });
        }
    } catch (e) {
        console.error("ez_room: bad model data", e);
        send({ action: "log", msg: "bad model data: " + e });
    }
}

engine.whenReady.then(() => {
    // size the view at once (before the first data), Gameface's size calculation waits for it
    try {
        const raw = window.model && window.model.data;
        if (raw) data = JSON.parse(raw);
    } catch (e) {}
    applyViewSize();
    engine.on("viewEnv.onDataChanged", readModel);
    // Aufloesung oder UI-Skalierung im Spiel geaendert: Raum im Bild halten, Mausflaeche neu setzen
    const onResize = () => {
        if (!pos) return;
        pos = clampPos(pos);
        inputAreaKey = "";
        placePanel();
    };
    engine.on("clientResized", onResize);
    engine.on("self.onScaleUpdated", onResize);
    viewEnv.addDataChangedCallback("model", 0, true);
    readModel();
});
