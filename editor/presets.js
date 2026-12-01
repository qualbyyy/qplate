/* ============================================================
   editor/presets.js — готовые шаблоны (пресеты) сайта
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;

  function clearPresetWindowState() {
    [
      "desktop-window-positions-v1",
      "desktop-window-state-v1",
      "desktop-clock-pos-v1",
      "desktop-wallpaper-v1",
      "desktop-accent-v1",
      "desktop-accent-id-v1"
    ].forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) {}
    });
  }

  function presetLayout(spec) {
    if (!window.WindowManager || !window.WindowManager.place) return;
    if (window.innerWidth <= 768) return;
    if (document.body.dataset.style === "hypr") return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    Object.keys(spec).forEach(function (id) {
      const rect = spec[id];
      if (window.WindowManager.open) window.WindowManager.open(id);
      window.WindowManager.place(id, {
        left: Math.round(rect[0] * vw),
        top: Math.round(rect[1] * vh),
        width: Math.round(rect[2] * vw),
        height: Math.round(rect[3] * vh)
      });
    });
  }

  async function finishPreset(openIds, layoutSpec) {
    if (E.state.draft && Array.isArray(E.state.draft.windows)) {
      E.state.draft.windows.forEach(function (w) {
        if (w.type === "editor") return;
        w.open = openIds.indexOf(w.id) >= 0;
      });
    }
    const applied = await E.applyDraft(true);
    if (applied === false) return false;
    if (window.WindowManager) {
      if (window.WindowManager.close) {
        E.DATA.windows.forEach(function (w) {
          if (w.id !== "editor" && openIds.indexOf(w.id) < 0) {
            window.WindowManager.close(w.id);
          }
        });
      }
      if (window.WindowManager.open) {
        openIds.forEach(function (id) {
          window.WindowManager.open(id);
        });
        if (openIds.length && window.WindowManager.focus) {
          window.WindowManager.focus(openIds[0]);
        }
      }
      if (layoutSpec) {
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            presetLayout(layoutSpec);
          });
        });
      }
    }
    return true;
  }

  function presetsBlock() {
    const el = E.el;
    const box = el("div", "ed-card");
    box.appendChild(el("div", "ed-card-title", "готовые пресеты сайта"));
    box.appendChild(el("div", "ed-hint", "выберите стартовый шаблон: рабочий стол или полноценный одностраничный сайт."));

    const row = el("div", "ed-restore-list");
    row.style.display = "flex";
    row.style.flexWrap = "wrap";
    row.style.gap = "8px";
    row.style.marginTop = "8px";

    function setSettingVal(key, val) {
      const draft = E.state.draft;
      const item = (draft.settings || []).find(function (s) { return s.id === key; });
      if (item) item.value = val;
    }

    function ensureWindow(id) {
      const draft = E.state.draft;
      if (!draft.windows.some(function (w) { return w.id === id; })) {
        const orig = (E.ORIGINAL.windows || []).find(function (w) { return w.id === id; });
        if (orig) draft.windows.push(E.clone(orig));
      }
    }

    function resetPinnedFlags(keepPresetPageId) {
      const draft = E.state.draft;
      draft.windows = draft.windows.filter(function (w) {
        if (w.id === keepPresetPageId) return true;
        return w.id !== "site" && w.id !== "bio";
      });
      draft.windows.forEach(function (w) {
        w.pinned = false;
        delete w.frameless;
      });
    }

    function upsertPageWindow(spec) {
      const draft = E.state.draft;
      let win = draft.windows.find(function (w) { return w.id === spec.id; });
      if (!win) {
        win = {
          id: spec.id,
          type: "page",
          title: spec.title,
          label: spec.label,
          iconKey: spec.iconKey || "browser",
          width: spec.width || 860
        };
        const edIdx = draft.windows.findIndex(function (w) { return w.type === "editor"; });
        if (edIdx >= 0) draft.windows.splice(edIdx, 0, win);
        else draft.windows.push(win);
      }
      win.type = "page";
      win.title = spec.title;
      win.label = spec.label;
      win.width = spec.width || 860;
      win.pinned = spec.pinned === true;
      win.frameless = spec.frameless === true;
      win.open = true;
      win.page = spec.page;
      return win;
    }

    const presets = [
      {
        id: "site-portfolio",
        title: "сайт-портфолио (веб-страница)",
        desc: "полноценный одностраничный сайт без рамок окна: обложка, карточки проектов, текст и контакты",
        apply: async function () {
          const draft = E.state.draft;
          draft.meta.title = "алекс • продуктовый дизайнер";
          draft.meta.name = "алекс";
          draft.meta.footer = "интерфейсы, дизайн-системы и прототипы";
          setSettingVal("style", "material");
          setSettingVal("theme", "dark");
          setSettingVal("wallpaper", "grid");
          setSettingVal("clock", false);
          draft.theme.accent = "#8370aa";

          resetPinnedFlags("site");
          upsertPageWindow({
            id: "site",
            title: "главная",
            label: "сайт",
            iconKey: "browser",
            width: 880,
            pinned: true,
            frameless: true,
            page: {
              title: "главная",
              mode: "blocks",
              maxWidth: 880,
              nav: {
                enabled: true,
                brand: "алекс",
                items: [
                  { label: "проекты", anchor: "projects" },
                  { label: "обо мне", anchor: "about" },
                  { label: "контакты", anchor: "contacts" }
                ]
              },
              blocks: [
                {
                  id: "hero",
                  type: "hero",
                  avatar: "",
                  title: "проектирую интерфейсы, которые не мешают",
                  subtitle: "продуктовый дизайнер и фронтенд-разработчик. помогаю командам собирать ясные веб-продукты и дизайн-системы.",
                  buttons: [
                    { label: "смотреть проекты", url: "#projects", primary: true },
                    { label: "написать", url: "#contacts", primary: false }
                  ]
                },
                {
                  id: "projects",
                  type: "cards",
                  heading: "избранные проекты",
                  columns: 2,
                  items: [
                    { title: "pulse analytics", desc: "дашборд реального времени и единая библиотека компонентов для аналитической команды.", tag: "дизайн-система", image: "", url: "https://example.com" },
                    { title: "flow notes", desc: "минималистичный веб-блокнот с оффлайн-синхронизацией и быстрыми горячими клавишами.", tag: "продукт", image: "", url: "https://example.com" }
                  ]
                },
                {
                  id: "about",
                  type: "text",
                  heading: "обо мне",
                  text: "работаю на стыке проектирования и кода: от первых прототипов до готовой вёрстки без лишних зависимостей.\n\nоткрыт к новым проектам и консультациям."
                },
                {
                  id: "contacts",
                  type: "contacts",
                  heading: "связаться",
                  items: [
                    { label: "telegram", value: "@username", url: "https://t.me/" },
                    { label: "почта", value: "hello@example.com", url: "mailto:hello@example.com" },
                    { label: "github", value: "github.com/username", url: "https://github.com/" }
                  ]
                }
              ]
            }
          });

          await finishPreset(["site"], null);
        }
      },
      {
        id: "card",
        title: "визитка / био-ссылка",
        desc: "чистая минималистичная страница по центру без рамки окна: аватар, ссылки и контакты",
        apply: async function () {
          const draft = E.state.draft;
          draft.meta.title = "визитка • bio";
          draft.meta.name = "иван иванов";
          draft.meta.footer = "кратко обо мне, ссылки и способы связи";
          setSettingVal("style", "desktop");
          setSettingVal("theme", "dark");
          setSettingVal("wallpaper", "dots");
          setSettingVal("clock", false);
          draft.theme.accent = "#8a5580";

          resetPinnedFlags("bio");
          upsertPageWindow({
            id: "bio",
            title: "визитка",
            label: "визитка",
            iconKey: "notes",
            width: 640,
            pinned: true,
            frameless: true,
            page: {
              title: "визитка",
              mode: "blocks",
              maxWidth: 640,
              nav: { enabled: false, brand: "", items: [] },
              blocks: [
                {
                  id: "hero",
                  type: "hero",
                  avatar: "",
                  title: "привет, я иван",
                  subtitle: "дизайнер интерфейсов, типографика и аккуратные веб-сервисы.",
                  buttons: [
                    { label: "написать в telegram", url: "https://t.me/", primary: true }
                  ]
                },
                {
                  id: "links",
                  type: "links",
                  heading: "ссылки",
                  items: [
                    { label: "портфолио и кейсы", hint: "избранные работы за год", url: "https://example.com" },
                    { label: "github", hint: "пет-проекты и утилиты", url: "https://github.com/" },
                    { label: "канал в telegram", hint: "мысли про дизайн и веб", url: "https://t.me/" }
                  ]
                },
                {
                  id: "contacts",
                  type: "contacts",
                  heading: "почта и мессенджеры",
                  items: [
                    { label: "почта", value: "mail@example.com", url: "mailto:mail@example.com" }
                  ]
                }
              ]
            }
          });

          await finishPreset(["bio"], null);
        }
      },
      {
        id: "dev",
        title: "портфолио разработчика",
        desc: "стиль hyprland, тёмная тема, обои-сетка, терминал, проекты и стек технологий",
        apply: async function () {
          const draft = E.state.draft;
          draft.meta.title = "портфолио • developer";
          draft.meta.name = "алексей • software engineer";
          draft.meta.footer = "typescript • node.js • go • linux • web architecture";
          setSettingVal("style", "hypr");
          setSettingVal("theme", "dark");
          setSettingVal("wallpaper", "grid");
          setSettingVal("clock", true);
          setSettingVal("hints", true);
          draft.theme.accent = "#6f8b52";

          ["term", "files", "browser", "notes", "settings"].forEach(ensureWindow);
          resetPinnedFlags();
          const order = ["term", "files", "browser", "notes", "settings", "editor"];
          draft.windows.sort(function (a, b) {
            const ia = order.indexOf(a.id);
            const ib = order.indexOf(b.id);
            if (ia >= 0 && ib >= 0) return ia - ib;
            if (ia >= 0) return -1;
            if (ib >= 0) return 1;
            return 0;
          });

          draft.notes = [
            E.contentEntry({
              title: "стек и технологии",
              mode: "html",
              html: "<p><b>языки:</b> typescript, javascript, go, python, sql</p><p><b>технологии:</b> react, node.js, docker, postgresql, tailwind</p><blockquote>фокусируюсь на быстродействии, чистой архитектуре и zero-dependency решениях.</blockquote>",
              links: []
            }, false),
            E.contentEntry({
              title: "принципы разработки",
              mode: "html",
              html: "<p>• понятный и тестируемый код превыше оверинжиниринга<br>• local-first и приватность пользовательских данных<br>• надёжные ci/cd пайплайны и автоматизация</p>",
              links: []
            }, false)
          ];
          draft.notes[0].date = E.today();
          draft.notes[1].date = E.today();

          draft.browser.tabs = [
            (function () {
              const tab = E.contentEntry({
                title: "проекты",
                mode: "html",
                html: "<h3>1. qplate desktop</h3><p>легковесный рабочий стол в браузере без сборщиков и сторонних библиотек.</p><p><a href=\"#\">github</a> · <a href=\"#\">демо</a></p><hr style=\"border:0;border-top:1px solid var(--border);margin:12px 0;\"><h3>2. micro-api engine</h3><p>микросервисный шлюз на go с минимальным временем отклика.</p><p><a href=\"#\">документация</a></p>",
                links: []
              }, true);
              tab.id = "projects-tab";
              tab.url = "https://github.com/developer";
              tab.heading = "избранные open source работы";
              return tab;
            })()
          ];

          await finishPreset(["term", "browser"], {
            term: [0.04, 0.08, 0.45, 0.62],
            browser: [0.51, 0.08, 0.44, 0.62]
          });
        }
      },
      {
        id: "writer",
        title: "блог и заметки",
        desc: "классический десктоп, текстура бумаги, эссе и статьи",
        apply: async function () {
          const draft = E.state.draft;
          draft.meta.title = "блог и эссе • записки";
          draft.meta.name = "анна • автор и редактор";
          draft.meta.footer = "мысли о книгах, дизайне и тихой жизни в сети";
          setSettingVal("style", "desktop");
          setSettingVal("theme", "light");
          setSettingVal("wallpaper", "paper");
          setSettingVal("clock", true);
          draft.theme.accent = "#a07844";

          ["pdf", "notes", "browser", "photos", "settings"].forEach(ensureWindow);
          resetPinnedFlags();
          const order = ["pdf", "notes", "browser", "photos", "settings", "editor"];
          draft.windows.sort(function (a, b) {
            const ia = order.indexOf(a.id);
            const ib = order.indexOf(b.id);
            if (ia >= 0 && ib >= 0) return ia - ib;
            if (ia >= 0) return -1;
            if (ib >= 0) return 1;
            return 0;
          });

          draft.pdf.title = "сборник эссе";
          draft.pdf.pages = [
            E.contentEntry({
              title: "манифест простоты",
              mode: "html",
              html: "<h3>о цифровом шуме</h3><p>современный интернет перегружен баннерами и сложными интерфейсами. но настоящее удовольствие от текста возвращается там, где остаётся только суть: буква, поля и воздух.</p><blockquote>простота — это не нехватка чего-то, а отсутствие лишнего.</blockquote><p>когда мы убираем лишнее, остаётся пространство для глубокого чтения и ясных мыслей.</p>",
              links: []
            }, true),
            E.contentEntry({
              title: "книжная полка",
              mode: "html",
              html: "<h3>что я читаю сейчас</h3><p>список книг, которые повлияли на моё видение дизайна и типографики:</p><ul><li>«облик книги» — ян чихольд</li><li>«дизайн привычных вещей» — дон норман</li><li>«тихий свет» — сборник очерков</li></ul>",
              links: []
            }, true)
          ];

          draft.notes = [
            E.contentEntry({
              title: "наблюдения за неделю",
              mode: "text",
              text: "заметила, как сильно меняется восприятие дня, если утро начинается без бесконечной ленты соцсетей.\n\nза чашкой кофе приходят самые ценные идеи для новых глав.",
              links: []
            }, false)
          ];
          draft.notes[0].date = E.today();

          await finishPreset(["pdf"], null);
        }
      },
      {
        id: "music",
        title: "музыка и медиа",
        desc: "стиль liquid glass, волны, плеер, треки и фото",
        apply: async function () {
          const draft = E.state.draft;
          draft.meta.title = "soundwave studio • beats & ambient";
          draft.meta.name = "soundwave audio";
          draft.meta.footer = "lo-fi beats, ambient soundscapes & modular synth sessions";
          setSettingVal("style", "glass");
          setSettingVal("theme", "dark");
          setSettingVal("wallpaper", "waves");
          setSettingVal("clock", true);
          draft.theme.accent = "#8370aa";

          ["music", "photos", "notes", "files", "settings"].forEach(ensureWindow);
          resetPinnedFlags();
          const order = ["music", "photos", "notes", "files", "settings", "editor"];
          draft.windows.sort(function (a, b) {
            const ia = order.indexOf(a.id);
            const ib = order.indexOf(b.id);
            if (ia >= 0 && ib >= 0) return ia - ib;
            if (ia >= 0) return -1;
            if (ib >= 0) return 1;
            return 0;
          });

          draft.music.note = "слушайте на всех стриминговых платформах";
          draft.music.tracks = [
            { title: "01. midnight rain", artist: "soundwave", seconds: 194 },
            { title: "02. neon boulevard", artist: "soundwave", seconds: 218 },
            { title: "03. analog nostalgia", artist: "soundwave", seconds: 165 }
          ];

          draft.notes = [
            E.contentEntry({
              title: "стриминг и релизы",
              mode: "html",
              html: "<h3>слушать онлайн</h3><p>новый мини-альбом доступен на площадках:</p><ul><li><a href=\"#\">spotify</a></li><li><a href=\"#\">apple music</a></li><li><a href=\"#\">bandcamp</a></li><li><a href=\"#\">soundcloud</a></li></ul><blockquote>спасибо за прослушивание и поддержку независимой музыки!</blockquote>",
              links: []
            }, false)
          ];
          draft.notes[0].date = E.today();

          await finishPreset(["music"], null);
        }
      },
      {
        id: "default",
        title: "по умолчанию",
        desc: "вернуть тему, стиль, обои, окна и содержимое к стандартным",
        apply: async function () {
          E.state.draft = E.normalizeDraft(E.draftFromData(E.ORIGINAL));
          clearPresetWindowState();
          await E.applyDraft(true);
          E.restoreDefaultLayout();
        }
      }
    ];

    presets.forEach(function (p) {
      const btn = el("button", "ed-btn", p.title);
      btn.type = "button";
      btn.title = p.desc;
      btn.addEventListener("click", async function () {
        const sure = await E.edConfirm("применить пресет «" + p.title + "»? текущее содержимое и раскладка окон будут заменены.", {
          title: "пресет сайта",
          ok: "применить",
          danger: false
        });
        if (!sure) return;
        E.state.noticeActive = true;
        let failed = null;
        let ok = true;
        try {
          clearPresetWindowState();
          const res = await p.apply();
          if (res === false) ok = false;
        } catch (err) {
          failed = err;
          E.state.noticeActive = false;
        }
        await E.saveDraft();
        if (E.renderPanel) E.renderPanel();
        if (failed) {
          E.setStatus("пресет «" + p.title + "» применился с ошибкой: " + failed.message, "err");
        } else if (!ok) {
          E.state.noticeActive = false;
        } else {
          E.showPresetNotice(p.title);
        }
      });
      row.appendChild(btn);
    });

    box.appendChild(row);
    return box;
  }

  E.clearPresetWindowState = clearPresetWindowState;
  E.presetLayout = presetLayout;
  E.presetsBlock = presetsBlock;
})();
