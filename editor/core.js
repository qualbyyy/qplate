/* ============================================================
   editor/core.js — общее состояние, утилиты и базовые поля конструктора
   ============================================================ */

(function () {
  "use strict";

  const DATA = window.DATA || {};
  const STORE = "desktop-project-v1";
  const E = window.QPLATE_EDITOR || (window.QPLATE_EDITOR = {});

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  const ORIGINAL = clone(DATA);

  const state = {
    draft: null,
    bodyRef: null,
    panelRef: null,
    folderHandle: null,
    statusTimer: null,
    saveTimer: null,
    noticeActive: false,
    glassWarned: false,
    glassNotice: null,
    glassPrevFocus: null,
    revertGlass: null,
    glassAfterAccept: null,
    glassAfterDismiss: null,
    activeTab: "project",
    activeEntry: { note: 0, page: 0, tab: 0 },
    loadNode: null,
    loadCloseTimer: null
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeSvgSafe(raw) {
    if (window.WindowManager && typeof WindowManager.sanitizeSvg === "function") {
      return WindowManager.sanitizeSvg(raw);
    }
    const text = String(raw || "").trim();
    if (!text) return "";
    try {
      const doc = new DOMParser().parseFromString(text, "image/svg+xml");
      if (doc.querySelector("parsererror")) return "";
      const root = doc.documentElement;
      if (!root || root.localName.toLowerCase() !== "svg") return "";
      const blocked = { script: 1, foreignobject: 1, iframe: 1, object: 1, embed: 1, style: 1 };
      [root].concat(Array.from(root.querySelectorAll("*"))).forEach(function (node) {
        if (!node.parentNode && node !== root) return;
        if (node !== root && blocked[node.localName.toLowerCase()]) {
          node.remove();
          return;
        }
        Array.from(node.attributes).forEach(function (attr) {
          const name = attr.name.toLowerCase();
          if (name.indexOf("on") === 0) {
            node.removeAttribute(attr.name);
            return;
          }
          if (name === "href" || name === "xlink:href") {
            const val = String(attr.value || "").trim();
            if (!/^(#|data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+)$/i.test(val)) {
              node.removeAttribute(attr.name);
            }
          }
        });
      });
      return new XMLSerializer().serializeToString(root);
    } catch (err) {
      return "";
    }
  }

  function normalizeTerminalPaths(paths) {
    if (!paths || typeof paths !== "object") return {};
    Object.keys(paths).forEach(function (key) {
      const cmd = paths[key];
      if (!cmd || typeof cmd !== "object") return;
      if (cmd.mode !== "text" && cmd.mode !== "html") {
        cmd.mode = cmd.html && cmd.text === undefined ? "html" : "text";
      }
    });
    return paths;
  }

  function today() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "." + month + "." + day;
  }

  function setStatus(text, kind) {
    if (!state.bodyRef) return;
    const node = state.bodyRef.querySelector(".ed-status");
    if (!node) return;
    if (state.noticeActive && kind !== "err") return;
    if (state.noticeActive) state.noticeActive = false;

    node.textContent = text;
    node.className = "ed-status show " + (kind || "");
    node.style.display = "";
    window.clearTimeout(state.statusTimer);
    state.statusTimer = window.setTimeout(function () {
      node.className = "ed-status";
      node.textContent = "";
    }, 5000);
  }

  function queueSave() {
    window.clearTimeout(state.saveTimer);
    state.saveTimer = window.setTimeout(saveDraft, 250);
  }

  function saveDraft() {
    window.clearTimeout(state.saveTimer);
    state.saveTimer = null;
    if (!state.draft) return Promise.resolve(false);
    if (E.storage && typeof E.storage.save === "function") {
      return E.storage.save(state.draft);
    }
    try {
      localStorage.setItem(STORE, JSON.stringify(state.draft));
      return Promise.resolve(true);
    } catch (err) {
      setStatus("не удалось сохранить черновик в браузере", "err");
      return Promise.resolve(false);
    }
  }

  function flushSave() {
    return state.saveTimer ? saveDraft() : Promise.resolve(true);
  }

  window.addEventListener("pagehide", flushSave);

  function showPresetNotice(presetName) {
    if (!state.bodyRef) return;
    const node = state.bodyRef.querySelector(".ed-status");
    if (!node) return;

    node.innerHTML = "";
    node.className = "ed-status show ok";
    state.noticeActive = true;
    node.style.display = "flex";
    node.style.alignItems = "center";
    node.style.justifyContent = "space-between";
    node.style.gap = "10px";

    const textSpan = el("span", null, "применён пресет «" + presetName + "»! ");
    const rightBox = el("div", "ed-row");
    rightBox.style.display = "flex";
    rightBox.style.alignItems = "center";
    rightBox.style.gap = "6px";

    if (typeof E.openPreview === "function") {
      const prevBtn = el("button", "ed-btn ed-btn-main", "предпросмотр");
      prevBtn.type = "button";
      prevBtn.style.padding = "2px 8px";
      prevBtn.style.fontSize = "11px";
      prevBtn.addEventListener("click", function () {
        E.openPreview();
      });
      rightBox.appendChild(prevBtn);
    }

    const reloadBtn = el("button", "ed-btn", "перезагрузить сайт");
    reloadBtn.type = "button";
    reloadBtn.style.padding = "2px 8px";
    reloadBtn.style.fontSize = "11px";
    reloadBtn.addEventListener("click", function () {
      Promise.resolve(flushSave()).finally(function () {
        window.location.reload();
      });
    });

    const closeBtn = el("button", "ed-mini", "×");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", function () {
      state.noticeActive = false;
      window.clearTimeout(state.statusTimer);
      node.className = "ed-status";
      node.textContent = "";
      node.style.display = "";
    });

    rightBox.appendChild(reloadBtn);
    rightBox.appendChild(closeBtn);
    node.appendChild(textSpan);
    node.appendChild(rightBox);

    window.clearTimeout(state.statusTimer);
    state.statusTimer = window.setTimeout(function () {
      state.noticeActive = false;
      node.className = "ed-status";
      node.textContent = "";
      node.style.display = "";
    }, 15000);
  }

  function edConfirm(message, opts) {
    const options = opts || {};
    const prevFocus = document.activeElement;
    return new Promise(function (resolve) {
      const overlay = el("div", "ed-dialog");
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-labelledby", "ed-dialog-title");

      const card = el("div", "ed-dialog-card");
      const titleEl = el("div", "ed-dialog-title", options.title || "подтверждение");
      titleEl.id = "ed-dialog-title";
      card.appendChild(titleEl);
      card.appendChild(el("div", "ed-dialog-text", message));

      const row = el("div", "ed-dialog-actions");
      const cancel = el("button", "ed-btn", options.cancel || "отмена");
      cancel.type = "button";

      const ok = el("button", "ed-btn " + (options.danger === false ? "ed-btn-main" : "ed-btn-danger"), options.ok || "подтвердить");
      ok.type = "button";

      let done = false;
      function finish(result) {
        if (done) return;
        done = true;
        document.removeEventListener("keydown", onKey, true);
        overlay.remove();
        if (prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
          prevFocus.focus();
        }
        resolve(result);
      }

      function onKey(ev) {
        if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          finish(false);
        } else if (ev.key === "Tab") {
          ev.preventDefault();
          (document.activeElement === ok ? cancel : ok).focus();
        }
      }

      cancel.addEventListener("click", function () { finish(false); });
      ok.addEventListener("click", function () { finish(true); });
      overlay.addEventListener("mousedown", function (ev) {
        if (ev.target === overlay) finish(false);
      });
      document.addEventListener("keydown", onKey, true);

      row.appendChild(cancel);
      row.appendChild(ok);
      card.appendChild(row);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      window.requestAnimationFrame(function () { overlay.classList.add("is-on"); });
      ok.focus();
    });
  }

  /* ---------- Данные черновика ---------- */

  function contentEntry(item, htmlByDefault) {
    const source = item || {};
    let mode = source.mode;

    if (mode !== "text" && mode !== "html" && mode !== "blocks") {
      mode = htmlByDefault && source.html && !source.body ? "html" : "text";
    }

    const out = {
      title: source.title || "",
      mode: mode,
      text: source.text !== undefined ? source.text : (source.body || ""),
      html: source.html || "",
      links: Array.isArray(source.links) ? source.links.map(function (link) {
        return { label: (link && link.label) || "", url: (link && link.url) || "" };
      }) : []
    };

    if (source.maxWidth !== undefined) out.maxWidth = source.maxWidth;
    if (source.nav && typeof source.nav === "object") out.nav = clone(source.nav);
    if (Array.isArray(source.blocks)) out.blocks = clone(source.blocks);
    return out;
  }

  function normalizePageData(page, fallbackTitle) {
    const p = page && typeof page === "object" ? page : {};
    if (p.mode === "blocks") {
      if (!p.nav || typeof p.nav !== "object") {
        p.nav = { enabled: false, brand: "", items: [] };
      }
      if (!Array.isArray(p.nav.items)) p.nav.items = [];
      if (!Array.isArray(p.blocks)) p.blocks = [];
      if (!p.maxWidth) p.maxWidth = 860;
      return p;
    }
    return contentEntry(p, true);
  }

  function draftFromData(source) {
    const s = source || {};
    const pdf = s.pdf || {};
    const browser = s.browser || {};
    const terminal = s.terminal || {};

    return {
      meta: {
        title: (s.meta && s.meta.title) || "мой рабочий стол",
        user: (s.meta && s.meta.user) || "you",
        name: (s.meta && s.meta.name) || "",
        footer: (s.meta && s.meta.footer) || "",
        preview: {
          title: (s.meta && s.meta.preview && s.meta.preview.title) || "",
          description: (s.meta && s.meta.preview && s.meta.preview.description) || "",
          image: (s.meta && s.meta.preview && s.meta.preview.image) || "assets/preview.png",
          url: (s.meta && s.meta.preview && s.meta.preview.url) || ""
        }
      },
      notes: (Array.isArray(s.notes) ? s.notes : []).map(function (note) {
        const entry = contentEntry(note, false);
        entry.date = note.date || "";
        return entry;
      }),
      pdf: {
        title: pdf.title || "документ",
        pages: (Array.isArray(pdf.pages) ? pdf.pages : []).map(function (page) {
          return contentEntry(page, true);
        })
      },
      browser: {
        tabs: (Array.isArray(browser.tabs) ? browser.tabs : []).map(function (tab, index) {
          const entry = contentEntry(tab, true);
          entry.id = tab.id || "tab" + (index + 1);
          entry.url = tab.url || "";
          entry.heading = tab.heading || "";
          return entry;
        })
      },
      terminal: {
        paths: normalizeTerminalPaths(clone(terminal.paths || {})),
        fastfetch: {
          ascii: terminal.ascii || "",
          fetchTitle: terminal.fetchTitle || "",
          rows: clone(Array.isArray(terminal.rows) ? terminal.rows : [])
        }
      },
      windows: clone(Array.isArray(s.windows) ? s.windows : []),
      settings: clone(Array.isArray(s.settings) ? s.settings : []),
      theme: clone(s.theme || {}),
      photos: clone(Array.isArray(s.photos) ? s.photos : []),
      files: clone((s.files && s.files.root) ? s.files : {
        root: { name: "~", type: "folder", children: [] }
      }),
      music: {
        note: (s.music && s.music.note) || "",
        tracks: clone((s.music && Array.isArray(s.music.tracks)) ? s.music.tracks : [])
      }
    };
  }

  function normalizeDraft(value) {
    const d = value || {};

    if (!d.meta) d.meta = { title: "мой рабочий стол", user: "you", name: "", footer: "" };
    if (!d.meta.preview) d.meta.preview = clone((DATA.meta && DATA.meta.preview) || {
      title: "", description: "", image: "assets/preview.png", url: ""
    });
    if (!Array.isArray(d.notes)) d.notes = [];
    if (!d.pdf) d.pdf = { title: "документ", pages: [] };
    if (!Array.isArray(d.pdf.pages)) d.pdf.pages = [];
    if (!d.browser) d.browser = { tabs: [] };
    if (!Array.isArray(d.browser.tabs)) d.browser.tabs = [];
    if (!d.terminal) d.terminal = { paths: {} };
    if (!d.terminal.paths || typeof d.terminal.paths !== "object") d.terminal.paths = {};
    normalizeTerminalPaths(d.terminal.paths);
    if (!d.terminal.fastfetch) {
      const source = DATA.terminal || {};
      d.terminal.fastfetch = {
        ascii: source.ascii || "",
        fetchTitle: source.fetchTitle || "",
        rows: clone(Array.isArray(source.rows) ? source.rows : [])
      };
    }
    if (!Array.isArray(d.terminal.fastfetch.rows)) d.terminal.fastfetch.rows = [];
    if (!Array.isArray(d.windows)) d.windows = clone(DATA.windows || []);
    d.windows = d.windows.filter(function (w) { return w && typeof w === "object"; });
    d.windows.forEach(function (w) {
      if (w.type === "page") {
        w.page = normalizePageData(w.page, w.title);
      }
      if (!w.pinned) delete w.frameless;
    });
    if (!d.windows.some(function (w) { return w.type === "editor"; })) {
      const origEditor = (ORIGINAL.windows || []).filter(function (w) { return w && w.type === "editor"; })[0];
      d.windows.push(clone(origEditor || { id: "editor", type: "editor", title: "конструктор", label: "конструктор", iconKey: "editor", width: 860 }));
    }
    if (!Array.isArray(d.settings)) d.settings = clone(DATA.settings || []);
    const oldStage = d.settings.find(function (s) { return s && s.id === "stage" && s.type === "select"; });
    if (oldStage) {
      const prevVal = String(oldStage.value || "left");
      oldStage.type = "toggle";
      oldStage.group = "док";
      oldStage.value = prevVal !== "off";
      delete oldStage.options;
      delete oldStage.locked;
      if (!d.settings.some(function (s) { return s && s.id === "stageplace"; })) {
        const idx = d.settings.indexOf(oldStage);
        d.settings.splice(idx + 1, 0, {
          id: "stageplace",
          type: "select",
          group: "док",
          label: "сторона stage manager",
          hint: "у какого края показывать свёрнутые окна",
          value: prevVal === "right" ? "right" : "left",
          options: [["left", "слева"], ["right", "справа"]]
        });
      }
    }
    (DATA.settings || []).forEach(function (item) {
      if (!d.settings.some(function (s) { return s && s.id === item.id; })) d.settings.push(clone(item));
    });
    if (!d.theme) d.theme = clone(DATA.theme || {});
    if (!Array.isArray(d.theme.presets)) d.theme.presets = clone((DATA.theme && DATA.theme.presets) || []);
    if (!Array.isArray(d.theme.locked)) d.theme.locked = [];
    if (!Array.isArray(d.photos)) d.photos = clone(DATA.photos || []);
    if (!d.files || !d.files.root) {
      d.files = clone(DATA.files || {});
      if (!d.files.root) d.files.root = { name: "~", type: "folder", children: [] };
    }
    if (!Array.isArray(d.files.root.children)) d.files.root.children = [];
    if (!d.music) d.music = clone(DATA.music || {});
    if (!Array.isArray(d.music.tracks)) d.music.tracks = [];

    return d;
  }

  function loadDraftSync() {
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return draftFromData(DATA);
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.windows) || !parsed.terminal) {
        return normalizeDraft(draftFromData(DATA));
      }
      return normalizeDraft(parsed);
    } catch (err) {
      return normalizeDraft(draftFromData(DATA));
    }
  }

  function commit() {
    const d = state.draft;
    if (!d) return;
    DATA.meta = Object.assign({}, DATA.meta, d.meta);
    DATA.notes = clone(d.notes);
    DATA.pdf = Object.assign({}, DATA.pdf, {
      title: d.pdf.title,
      pages: clone(d.pdf.pages)
    });
    DATA.browser = Object.assign({}, DATA.browser, { tabs: clone(d.browser.tabs) });
    DATA.terminal = Object.assign({}, DATA.terminal, {
      paths: clone(d.terminal.paths),
      ascii: d.terminal.fastfetch.ascii,
      fetchTitle: d.terminal.fastfetch.fetchTitle,
      rows: clone(d.terminal.fastfetch.rows)
    });
    DATA.windows = clone(d.windows);
    if (!DATA.icons || typeof DATA.icons !== "object") DATA.icons = {};
    d.windows.forEach(function (win) {
      if (win && win.iconSvg && win.iconKey) {
        const clean = sanitizeSvgSafe(win.iconSvg);
        if (clean) DATA.icons[win.iconKey] = clean;
      }
    });
    DATA.photos = clone(d.photos);
    DATA.files = clone(d.files);
    DATA.music = clone(d.music);
    DATA.settings = clone(d.settings);
    DATA.theme = Object.assign({}, DATA.theme, d.theme);
  }

  function applyDraft(force) {
    if (!force && glassSelected() && !isGlassLive() && !isGlassConfirmed()) {
      return new Promise(function (resolve) {
        const previous = currentStyleValue();
        state.revertGlass = function () {
          const list = (state.draft.settings || []).concat((DATA.settings || []).filter(function (live) {
            return live && live.id === "style";
          }));
          const seen = [];
          list.forEach(function (item) {
            if (!item || item.id !== "style" || seen.indexOf(item) >= 0) return;
            seen.push(item);
            item.value = previous;
          });
          saveDraft();
        };
        state.glassAfterAccept = function () {
          applyDraft(false).then(resolve);
        };
        state.glassAfterDismiss = function () {
          resolve(false);
        };
        showGlassWarning();
      });
    }

    commit();
    return saveDraft().then(function (saved) {
      if (window.WindowManager && WindowManager.sync) WindowManager.sync(force);
      if (saved) setStatus("применено: сайт обновился", "ok");
      return true;
    });
  }

  function restoreDefaultLayout() {
    if (!window.WindowManager) return;
    DATA.windows.forEach(function (w) {
      if (!w || w.type === "editor") return;
      if (w.open === true) {
        if (window.WindowManager.open) window.WindowManager.open(w.id);
      } else if (window.WindowManager.close) {
        window.WindowManager.close(w.id);
      }
    });
  }

  async function resetAll() {
    const sure = await edConfirm("сбросить все изменения? сайт вернётся к исходным данным, черновик будет удалён.", {
      title: "сбросить всё",
      ok: "сбросить"
    });
    if (!sure) return;

    if (E.storage && typeof E.storage.clear === "function") {
      await E.storage.clear();
    }

    try {
      localStorage.removeItem(STORE);
      localStorage.removeItem("desktop-settings-v1");
      localStorage.removeItem("desktop-accent-v1");
      localStorage.removeItem("desktop-accent-id-v1");
      localStorage.removeItem("desktop-wallpaper-v1");
      localStorage.removeItem("desktop-window-positions-v1");
      localStorage.removeItem("desktop-window-state-v1");
      localStorage.removeItem("desktop-clock-pos-v1");
      localStorage.removeItem("desktop-glass-warning-v1");
    } catch (err) {
      /* хранилище может быть недоступно */
    }

    state.draft = normalizeDraft(draftFromData(ORIGINAL));
    commit();
    if (window.WindowManager && WindowManager.sync) WindowManager.sync();
    restoreDefaultLayout();
    window.location.reload();
  }

  /* ---------- Предупреждение о liquid glass ---------- */

  const GLASS_TEXT = "стиль liquid glass — самый тяжёлый в конструкторе: " +
    "размытие и преломление света пересчитываются на видеокарте при каждом движении. " +
    "на ноутбуках и слабых компьютерах рабочий стол может лагать. " +
    "если станет тяжело, верните стиль «по умолчанию» или «aero».";

  function isGlassLive() {
    return document.body.dataset.style === "glass";
  }

  function glassSelected() {
    return (state.draft && state.draft.settings || []).some(function (item) {
      return item && item.id === "style" && item.value === "glass";
    });
  }

  function isGlassConfirmed() {
    return state.glassWarned || (window.WindowManager && window.WindowManager.isGlassAllowed && window.WindowManager.isGlassAllowed());
  }

  function onGlassKey(ev) {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      dismissGlassWarning();
    }
  }

  function showGlassWarning() {
    if (!state.glassNotice) buildGlassNotice();
    state.glassPrevFocus = document.activeElement;
    state.glassNotice.classList.add("is-on");
    state.glassNotice.setAttribute("aria-hidden", "false");
    document.addEventListener("keydown", onGlassKey, true);
    const ok = state.glassNotice.querySelector(".ed-glass-notice-yes");
    if (ok) ok.focus();
  }

  function dismissGlassWarning() {
    document.removeEventListener("keydown", onGlassKey, true);
    if (state.glassNotice) {
      state.glassNotice.classList.remove("is-on");
      state.glassNotice.setAttribute("aria-hidden", "true");
    }
    const prev = state.glassPrevFocus;
    state.glassPrevFocus = null;
    const undo = state.revertGlass;
    const after = state.glassAfterDismiss;
    state.revertGlass = null;
    state.glassAfterAccept = null;
    state.glassAfterDismiss = null;
    if (typeof undo === "function") undo();
    renderSettingsTab();
    if (prev && typeof prev.focus === "function" && prev.isConnected) prev.focus();
    if (typeof after === "function") after();
  }

  function acceptGlass() {
    document.removeEventListener("keydown", onGlassKey, true);
    state.glassWarned = true;
    state.revertGlass = null;
    state.glassAfterDismiss = null;
    const prev = state.glassPrevFocus;
    state.glassPrevFocus = null;
    const next = state.glassAfterAccept;
    state.glassAfterAccept = null;
    if (window.WindowManager && window.WindowManager.allowGlass) window.WindowManager.allowGlass();
    if (state.glassNotice) {
      state.glassNotice.classList.remove("is-on");
      state.glassNotice.setAttribute("aria-hidden", "true");
    }
    renderSettingsTab();
    if (prev && typeof prev.focus === "function" && prev.isConnected) prev.focus();
    if (typeof next === "function") {
      next();
    } else {
      setStatus("стиль liquid glass выбран: нажмите «применить»", "ok");
    }
  }

  function currentStyleValue() {
    const live = document.body.dataset.style;
    if (live && live !== "glass") return live;
    if (window.WindowManager && window.WindowManager.getSettings) {
      const shown = window.WindowManager.getSettings().style;
      if (shown && shown !== "glass") return shown;
    }
    const saved = ((state.draft && state.draft.settings) || []).filter(function (item) {
      return item && item.id === "style";
    })[0];
    return (saved && saved.value) || "desktop";
  }

  function renderSettingsTab() {
    if (state.activeTab === "settings" && E.renderPanel) E.renderPanel();
  }

  function buildGlassNotice() {
    if (state.glassNotice) return state.glassNotice;

    const overlay = el("div", "ed-dialog ed-glass-notice");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("aria-labelledby", "ed-glass-notice-title");

    const card = el("div", "ed-dialog-card");

    const head = el("div", "ed-card-head");
    const title = el("div", "ed-dialog-title", "внимание: liquid glass");
    title.id = "ed-glass-notice-title";
    head.appendChild(title);
    const close = el("button", "ed-mini", "×");
    close.type = "button";
    close.setAttribute("aria-label", "закрыть");
    close.title = "закрыть";
    close.addEventListener("click", dismissGlassWarning);
    head.appendChild(close);
    card.appendChild(head);

    card.appendChild(el("div", "ed-dialog-text ed-glass-notice-text", GLASS_TEXT));

    const actions = el("div", "ed-dialog-actions ed-glass-notice-actions");
    const cancel = el("button", "ed-btn", "оставить прежний стиль");
    cancel.type = "button";
    cancel.addEventListener("click", dismissGlassWarning);

    const ok = el("button", "ed-btn ed-btn-main ed-glass-notice-yes", "включить стекло");
    ok.type = "button";
    ok.addEventListener("click", acceptGlass);

    actions.appendChild(cancel);
    actions.appendChild(ok);
    card.appendChild(actions);

    overlay.addEventListener("mousedown", function (ev) {
      if (ev.target === overlay) dismissGlassWarning();
    });

    overlay.appendChild(card);
    document.body.appendChild(overlay);
    state.glassNotice = overlay;
    return overlay;
  }

  /* ---------- Загрузка и сжатие файлов ---------- */

  function shrinkImage(file, dataUrl, done) {
    const mime = String((file && file.type) || "").toLowerCase();
    if (mime === "image/svg+xml" || mime === "image/gif" || /^data:image\/(svg\+xml|gif)/i.test(dataUrl)) {
      done(dataUrl);
      return;
    }

    if (file.size < 350 * 1024) {
      done(dataUrl);
      return;
    }

    const img = new Image();
    img.onload = function () {
      try {
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const canvasCtx = canvas.getContext("2d");
        if (!canvasCtx || !img.width || !img.height) {
          done(dataUrl);
          return;
        }
        canvasCtx.drawImage(img, 0, 0, canvas.width, canvas.height);
        done(canvas.toDataURL("image/jpeg", 0.85));
      } catch (err) {
        done(dataUrl);
      }
    };
    img.onerror = function () {
      done(dataUrl);
    };
    img.src = dataUrl;
  }

  function closeLoader() {
    window.clearTimeout(state.loadCloseTimer);
    const node = state.loadNode;
    state.loadNode = null;
    if (!node) return;

    node.classList.add("is-out");
    window.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 220);
  }

  function showLoader(fileName) {
    closeLoader();

    const wrap = el("div", "ed-load");
    const card = el("div", "ed-load-card");
    const ring = el("div", "ed-load-ring");
    const title = el("div", "ed-load-title", "загрузка файла");
    const name = el("div", "ed-load-file", fileName || "");
    const bar = el("div", "ed-load-bar");
    const fill = el("span", "ed-load-fill");
    const row = el("div", "ed-load-row");
    const note = el("span", "ed-load-note", "читаем данные");
    const pct = el("span", "ed-load-pct", "0%");

    if (fileName) name.title = fileName;

    bar.appendChild(fill);
    row.appendChild(note);
    row.appendChild(pct);
    card.appendChild(ring);
    card.appendChild(title);
    card.appendChild(name);
    card.appendChild(bar);
    card.appendChild(row);
    wrap.appendChild(card);
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");

    document.body.appendChild(wrap);
    window.requestAnimationFrame(function () {
      wrap.classList.add("is-on");
    });

    const started = Date.now();
    state.loadNode = wrap;

    return {
      set: function (percent, text) {
        const safe = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
        fill.style.width = safe + "%";
        pct.textContent = safe + "%";
        if (text) note.textContent = text;
      },
      done: function (text) {
        this.set(100, text || "готово");
        window.clearTimeout(state.loadCloseTimer);
        state.loadCloseTimer = window.setTimeout(closeLoader, Math.max(0, 750 - (Date.now() - started)));
      },
      fail: function (text) {
        note.textContent = text || "не удалось прочитать файл";
        pct.textContent = "—";
        window.clearTimeout(state.loadCloseTimer);
        state.loadCloseTimer = window.setTimeout(closeLoader, 1100);
      }
    };
  }

  function pickButton(accept, onResult) {
    const btn = el("button", "ed-btn ed-btn-main", "из файла");
    btn.type = "button";
    btn.style.flex = "none";

    btn.addEventListener("click", function () {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;

      input.addEventListener("change", function () {
        const file = input.files && input.files[0];
        if (!file) return;

        const isImage = accept.indexOf("image") === 0;
        const isAudio = accept.indexOf("audio") === 0;
        const isBinary = isImage || isAudio || accept.indexOf("pdf") >= 0 || accept.indexOf("application/octet-stream") >= 0;
        const load = showLoader(file.name);
        const reader = new FileReader();

        if (file.size > 15 * 1024 * 1024 && !isImage) {
          setStatus("файл больше 15 МБ — готовый сайт будет весить много", "err");
        }

        reader.onprogress = function (e) {
          if (e && e.lengthComputable && e.total) {
            load.set((e.loaded / e.total) * 100, "читаем данные");
          }
        };

        reader.onload = function () {
          const result = String(reader.result || "");

          if (!isImage) {
            onResult(result, file);
            queueSave();
            if (E.renderPanel) E.renderPanel();
            load.done("файл загружен");
            return;
          }

          shrinkImage(file, result, function (value) {
            onResult(value, file);
            queueSave();
            if (E.renderPanel) E.renderPanel();
            load.done("файл загружен");
          });
        };

        reader.onerror = function () {
          setStatus("не удалось прочитать файл", "err");
          load.fail("не удалось прочитать файл");
        };

        reader.onabort = function () {
          load.fail("чтение файла отменено");
        };

        if (isBinary) reader.readAsDataURL(file);
        else reader.readAsText(file);
      });

      input.click();
    });

    return btn;
  }

  /* ---------- Поля формы и контролы ---------- */

  function field(labelText, value, onChange, opts) {
    const options = opts || {};
    const wrap = el("div", "ed-field");
    wrap.appendChild(el("span", "ed-label", labelText));

    let input;
    if (options.multiline) {
      input = el("textarea", "ed-textarea" + (options.code ? " ed-code" : ""));
      input.value = value || "";
      if (options.rows) input.rows = options.rows;
    } else {
      input = el("input", "ed-input");
      input.type = "text";
      input.value = value || "";
      if (options.placeholder) input.placeholder = options.placeholder;
    }

    input.addEventListener("input", function () {
      onChange(input.value);
      queueSave();
    });

    if (options.pick) {
      const row = el("div", "ed-row");
      row.appendChild(input);
      row.appendChild(pickButton(options.pick.accept, options.pick.apply));
      wrap.appendChild(row);
    } else {
      wrap.appendChild(input);
    }

    if (options.hint) wrap.appendChild(el("div", "ed-hint", options.hint));
    return wrap;
  }

  function selectField(labelText, value, options, onChange) {
    const wrap = el("div", "ed-field");
    wrap.appendChild(el("span", "ed-label", labelText));

    const select = el("select", "ed-select");
    options.forEach(function (pair) {
      const option = el("option", null, pair[1]);
      option.value = pair[0];
      if (pair[0] === value) option.selected = true;
      select.appendChild(option);
    });

    select.addEventListener("change", function () {
      onChange(select.value);
      queueSave();
    });

    wrap.appendChild(select);
    return wrap;
  }

  function modeControl(item) {
    const wrap = el("div", "ed-seg");
    [["text", "текст"], ["html", "html"]].forEach(function (pair) {
      const btn = el("button", item.mode === pair[0] ? "active" : "", pair[1]);
      btn.type = "button";
      btn.addEventListener("click", function () {
        item.mode = pair[0];
        queueSave();
        if (E.renderPanel) E.renderPanel();
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function contentEditor(item) {
    const wrap = el("div", "ed-card");
    wrap.style.background = "transparent";
    wrap.style.border = "0";
    wrap.style.padding = "0";
    wrap.style.gap = "8px";

    const top = el("div", "ed-row");
    top.appendChild(modeControl(item));
    top.appendChild(el("span", "ed-hint", item.mode === "html" ? "можно вставлять свой html-код" : "обычный текст, абзацы через пустую строку"));
    wrap.appendChild(top);

    const isHtml = item.mode === "html";
    let showPreview = false;

    const editorBox = el("div", "ed-field");

    const labelRow = el("div", "ed-row");
    labelRow.style.justifyContent = "space-between";
    labelRow.style.alignItems = "center";
    labelRow.style.marginBottom = "6px";

    const label = el("span", "ed-label", isHtml ? "html-код" : "текст");
    labelRow.appendChild(label);

    const labelActions = el("div", "ed-row");
    labelActions.style.display = "flex";
    labelActions.style.alignItems = "center";
    labelActions.style.gap = "6px";

    if (isHtml) {
      const pick = pickButton(".html,.htm,text/html", function (val) {
        item.html = val;
        textarea.value = val;
        queueSave();
      });
      pick.className = "ed-fmt-btn";
      pick.style.height = "auto";
      pick.style.padding = "3px 8px";
      labelActions.appendChild(pick);
    }

    const previewBtn = el("button", "ed-fmt-btn", "предпросмотр");
    previewBtn.type = "button";
    labelActions.appendChild(previewBtn);
    labelRow.appendChild(labelActions);
    editorBox.appendChild(labelRow);

    let fmtBar = null;
    const textarea = el("textarea", "ed-textarea" + (isHtml ? " ed-code" : ""));
    textarea.value = (isHtml ? item.html : item.text) || "";
    textarea.rows = 9;

    const previewArea = el("div", "ed-preview-box");
    previewArea.style.display = "none";

    function updatePreview() {
      if (!isHtml) {
        previewArea.innerHTML = "";
        const val = String(item.text || "").trim();
        if (!val) {
          previewArea.innerHTML = '<span style="color:var(--text-dim);font-style:italic;">текст пуст</span>';
        } else {
          val.split(/\n{2,}/).forEach(function (part) {
            const p = el("p", "content-text", part.trim());
            p.style.margin = "0 0 8px 0";
            previewArea.appendChild(p);
          });
        }
      } else {
        previewArea.innerHTML = item.html || '<span style="color:var(--text-dim);font-style:italic;">код пуст</span>';
      }
    }

    function wrapSelection(before, after) {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      const val = textarea.value;
      const selected = val.substring(start, end) || "текст";
      const replacement = before + selected + after;
      textarea.value = val.substring(0, start) + replacement + val.substring(end);
      textarea.focus();
      textarea.selectionStart = start + before.length;
      textarea.selectionEnd = start + before.length + selected.length;
      if (isHtml) item.html = textarea.value;
      else item.text = textarea.value;
      queueSave();
    }

    if (isHtml) {
      fmtBar = el("div", "ed-fmt-bar");
      const tools = [
        ["Ж", "<b>", "</b>", "жирный"],
        ["К", "<i>", "</i>", "курсив"],
        ["Код", "<code>", "</code>", "код"],
        ["Ссылка", '<a href="https://">', "</a>", "ссылка"],
        ["Цитата", "<blockquote>", "</blockquote>", "цитата"],
        ["Список", "<ul>\n  <li>", "</li>\n</ul>", "список"],
        ["Заголовок", "<h3>", "</h3>", "подзаголовок"]
      ];

      tools.forEach(function (t) {
        const btn = el("button", "ed-fmt-btn", t[0]);
        btn.type = "button";
        btn.title = t[3];
        btn.addEventListener("click", function () {
          wrapSelection(t[1], t[2]);
        });
        fmtBar.appendChild(btn);
      });
      editorBox.appendChild(fmtBar);
    }

    previewBtn.addEventListener("click", function () {
      showPreview = !showPreview;
      previewBtn.classList.toggle("active", showPreview);
      previewBtn.textContent = showPreview ? "редактор" : "предпросмотр";
      textarea.style.display = showPreview ? "none" : "";
      if (fmtBar) fmtBar.style.display = showPreview ? "none" : "flex";
      previewArea.style.display = showPreview ? "block" : "none";
      if (showPreview) updatePreview();
    });

    textarea.addEventListener("input", function () {
      if (isHtml) item.html = textarea.value;
      else item.text = textarea.value;
      queueSave();
    });

    editorBox.appendChild(textarea);
    editorBox.appendChild(previewArea);
    wrap.appendChild(editorBox);

    return wrap;
  }

  function linksEditor(item) {
    const wrap = el("div", "ed-field");
    wrap.appendChild(el("span", "ed-label", "ссылки (работают в режиме текста)"));

    if (!Array.isArray(item.links)) item.links = [];

    const list = el("div", "ed-list");

    item.links.forEach(function (link, index) {
      const row = el("div", "ed-link-row");

      const label = el("input", "ed-input");
      label.type = "text";
      label.placeholder = "подпись";
      label.value = link.label || "";
      label.addEventListener("input", function () {
        link.label = label.value;
        queueSave();
      });

      const url = el("input", "ed-input");
      url.type = "text";
      url.placeholder = "https://...";
      url.value = link.url || "";
      url.addEventListener("input", function () {
        link.url = url.value;
        queueSave();
      });

      const del = el("button", "ed-mini", "×");
      del.type = "button";
      del.title = "удалить ссылку";
      del.addEventListener("click", function () {
        item.links.splice(index, 1);
        queueSave();
        if (E.renderPanel) E.renderPanel();
      });

      row.appendChild(label);
      row.appendChild(url);
      row.appendChild(del);
      list.appendChild(row);
    });

    wrap.appendChild(list);

    const add = el("button", "ed-add", "+ ссылка");
    add.type = "button";
    add.addEventListener("click", function () {
      item.links.push({ label: "", url: "" });
      queueSave();
      if (E.renderPanel) E.renderPanel();
    });
    wrap.appendChild(add);

    return wrap;
  }

  function orderButtons(items, index, renderFn) {
    const wrap = el("div", "ed-row");
    wrap.style.display = "flex";
    wrap.style.alignItems = "center";
    wrap.style.gap = "4px";

    const up = el("button", "ed-btn", "▲");
    up.type = "button";
    up.title = "переместить выше";
    up.disabled = index === 0;
    up.addEventListener("click", function () {
      if (index > 0) {
        const temp = items[index];
        items[index] = items[index - 1];
        items[index - 1] = temp;
        queueSave();
        if (renderFn) renderFn();
        else if (E.renderPanel) E.renderPanel();
      }
    });
    wrap.appendChild(up);

    const down = el("button", "ed-btn", "▼");
    down.type = "button";
    down.title = "переместить ниже";
    down.disabled = index >= items.length - 1;
    down.addEventListener("click", function () {
      if (index < items.length - 1) {
        const temp = items[index];
        items[index] = items[index + 1];
        items[index + 1] = temp;
        queueSave();
        if (renderFn) renderFn();
        else if (E.renderPanel) E.renderPanel();
      }
    });
    wrap.appendChild(down);

    return wrap;
  }

  function entryCard(item, kind, onDelete, items, index) {
    const card = el("div", "ed-card");

    const head = el("div", "ed-card-head");
    head.appendChild(el("span", "ed-card-title", kind === "note" ? "заметка" : kind === "page" ? "страница документа" : "вкладка браузера"));

    if (items && typeof index === "number") {
      head.appendChild(orderButtons(items, index));
    }

    const del = el("button", "ed-btn ed-btn-danger", "удалить");
    del.type = "button";
    del.addEventListener("click", function () {
      onDelete();
      queueSave();
      if (E.renderPanel) E.renderPanel();
    });
    head.appendChild(del);
    card.appendChild(head);

    card.appendChild(field("заголовок", item.title, function (value) {
      item.title = value;
    }));

    if (kind === "note") {
      card.appendChild(field("дата", item.date, function (value) {
        item.date = value;
      }));
    }

    if (kind === "tab") {
      card.appendChild(field("адрес в строке", item.url, function (value) {
        item.url = value;
      }));
      card.appendChild(field("подзаголовок (необязательно)", item.heading, function (value) {
        item.heading = value;
      }));
    }

    card.appendChild(contentEditor(item));
    card.appendChild(linksEditor(item));

    return card;
  }

  function collectionTab(items, kind, addLabel, makeItem) {
    const wrap = el("div", "ed-split");

    if (!items.length) {
      const emptyBox = el("div", "ed-card ed-span-all");
      emptyBox.appendChild(el("div", "ed-empty", "пока пусто — добавь первую запись"));
      const addEmpty = el("button", "ed-add", addLabel);
      addEmpty.type = "button";
      addEmpty.addEventListener("click", function () {
        items.push(makeItem());
        state.activeEntry[kind] = items.length - 1;
        queueSave();
        if (E.renderPanel) E.renderPanel();
      });
      emptyBox.appendChild(addEmpty);
      wrap.appendChild(emptyBox);
      return wrap;
    }

    let idx = state.activeEntry[kind] || 0;
    if (idx < 0) idx = 0;
    if (idx >= items.length) idx = items.length - 1;
    state.activeEntry[kind] = idx;

    const master = el("div", "ed-master");
    const list = el("div", "ed-master-list");

    items.forEach(function (item, index) {
      const btn = el("button", "ed-master-item" + (index === idx ? " active" : ""));
      btn.type = "button";
      const titleText = item.title || (kind === "note" ? "без названия" : kind === "page" ? "страница " + (index + 1) : "вкладка " + (index + 1));
      btn.appendChild(el("span", null, titleText));
      const subText = kind === "note" ? (item.date || "") : kind === "tab" ? (item.url || "") : ("стр. " + (index + 1));
      if (subText) btn.appendChild(el("span", "ed-master-sub", subText));
      btn.addEventListener("click", function () {
        state.activeEntry[kind] = index;
        if (E.renderPanel) E.renderPanel();
      });
      list.appendChild(btn);
    });

    master.appendChild(list);

    const add = el("button", "ed-add", addLabel);
    add.type = "button";
    add.style.width = "100%";
    add.style.textAlign = "center";
    add.addEventListener("click", function () {
      items.push(makeItem());
      state.activeEntry[kind] = items.length - 1;
      queueSave();
      if (E.renderPanel) E.renderPanel();
    });
    master.appendChild(add);

    const detail = el("div", "ed-detail");
    detail.appendChild(entryCard(items[idx], kind, function () {
      items.splice(idx, 1);
      if (state.activeEntry[kind] >= items.length) state.activeEntry[kind] = Math.max(0, items.length - 1);
    }, items, idx));

    wrap.appendChild(master);
    wrap.appendChild(detail);
    return wrap;
  }

  function stateButton(on, onText, offText, onChange) {
    const btn = el("button", "ed-btn" + (on ? " ed-btn-main" : ""), on ? onText : offText);
    btn.type = "button";
    btn.addEventListener("click", function () {
      onChange(!on);
      queueSave();
      if (E.renderPanel) E.renderPanel();
    });
    return btn;
  }

  Object.assign(E, {
    DATA: DATA,
    ORIGINAL: ORIGINAL,
    STORE: STORE,
    state: state,
    clone: clone,
    el: el,
    esc: esc,
    sanitizeSvgSafe: sanitizeSvgSafe,
    normalizeTerminalPaths: normalizeTerminalPaths,
    today: today,
    setStatus: setStatus,
    queueSave: queueSave,
    saveDraft: saveDraft,
    flushSave: flushSave,
    showPresetNotice: showPresetNotice,
    edConfirm: edConfirm,
    contentEntry: contentEntry,
    normalizePageData: normalizePageData,
    draftFromData: draftFromData,
    normalizeDraft: normalizeDraft,
    loadDraftSync: loadDraftSync,
    commit: commit,
    applyDraft: applyDraft,
    restoreDefaultLayout: restoreDefaultLayout,
    resetAll: resetAll,
    isGlassLive: isGlassLive,
    glassSelected: glassSelected,
    isGlassConfirmed: isGlassConfirmed,
    showGlassWarning: showGlassWarning,
    dismissGlassWarning: dismissGlassWarning,
    acceptGlass: acceptGlass,
    currentStyleValue: currentStyleValue,
    buildGlassNotice: buildGlassNotice,
    shrinkImage: shrinkImage,
    showLoader: showLoader,
    closeLoader: closeLoader,
    pickButton: pickButton,
    field: field,
    selectField: selectField,
    modeControl: modeControl,
    contentEditor: contentEditor,
    linksEditor: linksEditor,
    orderButtons: orderButtons,
    entryCard: entryCard,
    collectionTab: collectionTab,
    stateButton: stateButton
  });
})();
