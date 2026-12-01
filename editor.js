/* ============================================================
   editor.js — точка входа конструктора сайта
   Модули лежат в editor/ (в готовый сайт не попадают).
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;
  const registry = window.APP_RENDERERS || (window.APP_RENDERERS = {});

  function syncDraftIcons() {
    const DATA = E.DATA;
    const draft = E.state.draft;
    if (!draft) return;
    if (!DATA.icons || typeof DATA.icons !== "object") DATA.icons = {};
    (draft.windows || []).forEach(function (win) {
      if (win && win.iconSvg && win.iconKey) {
        const clean = E.sanitizeSvgSafe(win.iconSvg);
        if (clean) DATA.icons[win.iconKey] = clean;
      }
    });
  }

  function renderEditor(body) {
    const el = E.el;
    E.state.bodyRef = body;

    if (!E.state.draft) E.state.draft = E.loadDraftSync();
    syncDraftIcons();

    const app = el("div", "app-editor");

    const top = el("div", "ed-top");
    top.appendChild(el("div", "ed-brand", "конструктор"));

    const actions = el("div", "ed-actions");

    const apply = el("button", "ed-btn ed-btn-main", "применить");
    apply.type = "button";
    apply.addEventListener("click", function () {
      E.applyDraft();
    });

    const previewBtn = el("button", "ed-btn", "предпросмотр");
    previewBtn.type = "button";
    previewBtn.title = "открыть готовый сайт как посетитель (ПК и телефон 390px)";
    previewBtn.addEventListener("click", function () {
      if (typeof E.openPreview === "function") E.openPreview();
    });

    const saveMenu = el("details", "ed-save-menu");
    const saveToggle = el("summary", "ed-btn ed-btn-save", "сохранить сайт");
    saveToggle.title = window.showDirectoryPicker
      ? "выбери способ: записать файлы прямо в папку или скачать zip-архив"
      : "браузер не умеет писать в папку — останется скачать zip-архив";
    saveMenu.appendChild(saveToggle);

    const saveList = el("div", "ed-save-list");

    const folderItem = el("button", "ed-save-item", "в папку на диске");
    folderItem.type = "button";
    if (window.showDirectoryPicker) {
      folderItem.title = "выбрать папку и записать index.html, data.js и остальные файлы";
    } else {
      folderItem.disabled = true;
      folderItem.textContent = "в папку на диске";
      folderItem.title = "этот браузер не поддерживает запись в папку";
    }
    folderItem.addEventListener("click", function () {
      saveMenu.removeAttribute("open");
      E.saveToFolder();
    });

    const zipItem = el("button", "ed-save-item", "скачать zip-архив");
    zipItem.type = "button";
    zipItem.title = "работает везде: распакуй site.zip и открой index.html";
    zipItem.addEventListener("click", function () {
      saveMenu.removeAttribute("open");
      E.downloadFiles();
    });

    saveList.appendChild(folderItem);
    saveList.appendChild(zipItem);
    saveMenu.appendChild(saveList);

    function onOutsideClick(ev) {
      if (!saveMenu.contains(ev.target)) saveMenu.removeAttribute("open");
    }
    document.addEventListener("click", onOutsideClick);
    saveMenu.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        saveMenu.removeAttribute("open");
        saveToggle.focus();
      }
    });

    const open = el("button", "ed-btn", "открыть проект");
    open.type = "button";
    open.addEventListener("click", E.openProject);

    const reloadBtn = el("button", "ed-btn", "перезагрузить сайт");
    reloadBtn.type = "button";
    reloadBtn.title = "перезагрузить страницу сайта в браузере";
    reloadBtn.addEventListener("click", function () {
      Promise.resolve(E.flushSave()).finally(function () {
        window.location.reload();
      });
    });

    actions.appendChild(apply);
    actions.appendChild(previewBtn);
    actions.appendChild(saveMenu);
    actions.appendChild(open);
    actions.appendChild(reloadBtn);
    top.appendChild(actions);

    const status = el("div", "ed-status");
    status.setAttribute("role", "status");

    const middle = el("div", "ed-body");
    const nav = el("nav", "ed-nav");
    nav.setAttribute("aria-label", "разделы конструктора");

    (E.TABS || []).forEach(function (tab) {
      nav.appendChild(E.tabNode(tab));
    });

    const panel = el("div", "ed-panel");
    E.state.panelRef = panel;

    middle.appendChild(nav);
    middle.appendChild(panel);

    app.appendChild(top);
    app.appendChild(status);
    app.appendChild(middle);
    body.appendChild(app);

    if (E.renderPanel) E.renderPanel();

    return {
      onDestroy: function () {
        document.removeEventListener("click", onOutsideClick);
        if (typeof E.closePreview === "function") E.closePreview();
      }
    };
  }

  registry.editor = { render: renderEditor };

  /* Быстрый синхронный старт из legacy localStorage (если он ещё есть),
     затем асинхронная гидратация и миграция в IndexedDB. */
  try {
    const raw = localStorage.getItem(E.STORE);
    if (raw) {
      E.state.draft = E.loadDraftSync();
      E.commit();
    }
  } catch (err) {
    /* localStorage может быть недоступен */
  }

  if (E.storage && typeof E.storage.load === "function") {
    E.storage.load().then(function (loaded) {
      if (!loaded || !Array.isArray(loaded.windows) || !loaded.terminal) return;
      E.state.draft = E.normalizeDraft(loaded);
      syncDraftIcons();
      E.commit();
      if (window.WindowManager && window.WindowManager.sync) {
        window.WindowManager.sync(false);
      }
      if (E.state.panelRef && E.renderPanel) {
        E.renderPanel();
      }
    });
  }
})();
