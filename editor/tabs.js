/* ============================================================
   editor/tabs.js — все вкладки конструктора
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;

  function previewBlock() {
    const el = E.el;
    const draft = E.state.draft;
    const box = el("div", "ed-card");
    box.appendChild(el("div", "ed-card-title", "превью для ссылок"));
    box.appendChild(el("div", "ed-hint", "заголовок, описание и картинка в мессенджерах и соцсетях"));

    box.appendChild(E.field("заголовок превью", draft.meta.preview.title, function (value) {
      draft.meta.preview.title = value;
    }, { placeholder: "если пусто — название сайта" }));

    box.appendChild(E.field("описание", draft.meta.preview.description, function (value) {
      draft.meta.preview.description = value;
    }, { multiline: true, rows: 2, hint: "одна-две строки, что это за сайт" }));

    box.appendChild(E.field("адрес сайта (для превью)", draft.meta.preview.url, function (value) {
      draft.meta.preview.url = value;
    }, { placeholder: "https://username.github.io/site/", hint: "нужен мессенджерам, чтобы показывать картинку превью" }));

    box.appendChild(E.field("картинка (адрес)", draft.meta.preview.image, function (value) {
      draft.meta.preview.image = value;
    }, {
      pick: {
        accept: "image/*",
        apply: function (value) { draft.meta.preview.image = value; }
      },
      hint: "по умолчанию assets/preview.png, ширину делай около 1200 px"
    }));

    const image = document.createElement("img");
    image.className = "ed-preview-img";
    image.alt = "превью ссылки";
    image.src = draft.meta.preview.image || "assets/preview.png";
    image.addEventListener("error", function () {
      image.style.display = "none";
    });
    image.addEventListener("load", function () {
      image.style.display = "";
    });
    box.appendChild(image);

    return box;
  }

  function projectTab() {
    const el = E.el;
    const draft = E.state.draft;
    const grid = el("div", "ed-grid-2");

    const presets = E.presetsBlock();
    presets.classList.add("ed-span-all");
    grid.appendChild(presets);

    const metaCard = el("div", "ed-card");
    metaCard.appendChild(el("div", "ed-card-title", "о сайте"));

    metaCard.appendChild(E.field("название сайта", draft.meta.title, function (value) {
      draft.meta.title = value;
    }, { hint: "показывается во вкладке браузера" }));

    metaCard.appendChild(E.field("имя пользователя", draft.meta.user, function (value) {
      draft.meta.user = value;
    }, { hint: "используется в приглашении терминала" }));

    metaCard.appendChild(E.field("имя", draft.meta.name, function (value) {
      draft.meta.name = value;
    }));

    metaCard.appendChild(E.field("подпись внизу", draft.meta.footer, function (value) {
      draft.meta.footer = value;
    }, { multiline: true, rows: 2 }));

    metaCard.appendChild(el("div", "ed-hint", "изменения видны сразу после кнопки «применить». черновик сохраняется сам в IndexedDB браузера."));

    const reset = el("button", "ed-btn ed-btn-danger", "сбросить всё");
    reset.type = "button";
    reset.title = "вернуть исходные данные сайта и удалить черновик";
    reset.addEventListener("click", E.resetAll);
    metaCard.appendChild(reset);

    grid.appendChild(metaCard);
    grid.appendChild(previewBlock());
    return grid;
  }

  function notesTab() {
    return E.collectionTab(E.state.draft.notes, "note", "+ заметка", function () {
      const note = E.contentEntry({ title: "новая заметка" }, false);
      note.date = E.today();
      return note;
    });
  }

  function pdfTab() {
    const el = E.el;
    const draft = E.state.draft;
    const box = el("div", "ed-card");
    box.appendChild(el("div", "ed-card-title", "документ"));
    box.appendChild(E.field("название файла", draft.pdf.title, function (value) {
      draft.pdf.title = value;
    }, { hint: "кнопка скачивания возьмёт это имя" }));

    const pages = E.collectionTab(draft.pdf.pages, "page", "+ страница", function () {
      return E.contentEntry({ title: "новая страница" }, false);
    });
    box.appendChild(pages);

    return box;
  }

  function browserTab() {
    const draft = E.state.draft;
    return E.collectionTab(draft.browser.tabs, "tab", "+ вкладка", function () {
      const entry = E.contentEntry({ title: "новая вкладка" }, false);
      entry.id = "tab" + (draft.browser.tabs.length + 1) + "-" + Date.now();
      entry.url = "https://";
      entry.heading = "";
      return entry;
    });
  }

  function fileKind(node) {
    if (node.kind) return node.kind;
    const name = String(node.name || "");
    const dot = name.lastIndexOf(".");
    const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
    if (["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp"].indexOf(ext) >= 0) return "image";
    if (["mp3", "wav", "ogg", "m4a", "aac", "flac"].indexOf(ext) >= 0) return "audio";
    if (ext === "pdf") return "pdf";
    if (["txt", "md", "js", "css", "html", "json", "csv", "log", "xml", "yml", "yaml", "ts", "jsx", "tsx"].indexOf(ext) >= 0) return "text";
    return "unknown";
  }

  function filesTab() {
    const el = E.el;
    const draft = E.state.draft;
    if (!draft.files || !draft.files.root) {
      draft.files = E.clone((E.DATA.files && E.DATA.files.root) ? E.DATA.files : {
        root: { name: "~", type: "folder", children: [] }
      });
    }
    if (!draft.files.root) draft.files.root = { name: "~", type: "folder", children: [] };
    if (!Array.isArray(draft.files.root.children)) draft.files.root.children = [];

    const wrap = el("div", "ed-tree");
    wrap.appendChild(el("div", "ed-hint", "папки и файлы окна «файлы». текст открывается как текст, картинки, аудио и pdf — во встроенном просмотрщике."));

    function addNode(parent, kind) {
      if (!Array.isArray(parent.children)) parent.children = [];

      if (kind === "folder") {
        parent.children.push({ name: "новая папка", type: "folder", children: [] });
      } else if (kind === "text") {
        parent.children.push({ name: "новый файл.txt", type: "file", kind: "text", content: "" });
      } else if (kind === "image") {
        parent.children.push({ name: "картинка.png", type: "file", kind: "image", src: "" });
      } else if (kind === "audio") {
        parent.children.push({ name: "аудио.mp3", type: "file", kind: "audio", src: "" });
      } else {
        parent.children.push({ name: "документ.pdf", type: "file", kind: "pdf", src: "" });
      }

      E.queueSave();
      renderPanel();
    }

    function importNode(parent) {
      const input = document.createElement("input");
      input.type = "file";

      input.addEventListener("change", function () {
        const file = input.files && input.files[0];
        if (!file) return;

        const kind = fileKind({ name: file.name });
        if (file.size > 15 * 1024 * 1024) {
          E.setStatus("файл больше 15 МБ — готовый сайт будет весить много", "err");
        }

        const reader = new FileReader();

        reader.onload = function () {
          const value = String(reader.result || "");
          const node = { name: file.name, type: "file", kind: kind };

          function commitNode(srcOrContent) {
            if (kind === "text") node.content = srcOrContent;
            else node.src = srcOrContent;

            if (!Array.isArray(parent.children)) parent.children = [];
            parent.children.push(node);
            E.queueSave();
            renderPanel();
            E.setStatus("файл «" + file.name + "» добавлен");
          }

          if (kind === "image") {
            E.shrinkImage(file, value, commitNode);
          } else {
            commitNode(value);
          }
        };

        reader.onerror = function () {
          E.setStatus("не удалось прочитать файл", "err");
        };

        if (kind === "text") reader.readAsText(file);
        else reader.readAsDataURL(file);
      });

      input.click();
    }

    function actionRow(parent) {
      const row = el("div", "ed-tree-actions");

      [["folder", "+ папка"], ["text", "+ текст"], ["image", "+ картинка"], ["audio", "+ аудио"], ["pdf", "+ pdf"]].forEach(function (pair) {
        const btn = el("button", "ed-btn", pair[1]);
        btn.type = "button";
        btn.addEventListener("click", function () {
          addNode(parent, pair[0]);
        });
        row.appendChild(btn);
      });

      const imp = el("button", "ed-btn", "импортировать свой");
      imp.type = "button";
      imp.addEventListener("click", function () {
        importNode(parent);
      });
      row.appendChild(imp);

      return row;
    }

    function nodeCard(node, parent) {
      const card = el("div", "ed-card ed-tree-node");

      const head = el("div", "ed-card-head");
      head.appendChild(el("span", "ed-card-title", node.type === "folder" ? "папка" : "файл"));

      const del = el("button", "ed-btn ed-btn-danger", "удалить");
      del.type = "button";
      del.addEventListener("click", async function () {
        if (node.type === "folder" && Array.isArray(node.children) && node.children.length) {
          const sure = await E.edConfirm("удалить папку «" + (node.name || "без имени") + "» вместе с содержимым?", {
            title: "удалить папку",
            ok: "удалить"
          });
          if (!sure) return;
        }

        const index = Array.isArray(parent.children) ? parent.children.indexOf(node) : -1;
        if (index >= 0) parent.children.splice(index, 1);

        E.queueSave();
        renderPanel();
      });
      head.appendChild(del);
      card.appendChild(head);

      card.appendChild(E.field("название", node.name || "", function (value) {
        node.name = value;
      }));

      if (node.type === "folder") {
        if (!Array.isArray(node.children)) node.children = [];

        const children = el("div", "ed-tree-children");
        node.children.forEach(function (child) {
          children.appendChild(nodeCard(child, node));
        });

        if (!node.children.length) {
          children.appendChild(el("div", "ed-empty", "папка пустая"));
        }

        card.appendChild(children);
        card.appendChild(actionRow(node));
      } else {
        const kind = fileKind(node);
        node.kind = kind;

        if (kind === "text" || kind === "unknown") {
          card.appendChild(E.field("содержимое", node.content || "", function (value) {
            node.content = value;
          }, { multiline: true, rows: 6, code: true }));
        }

        if (kind === "image" || kind === "audio" || kind === "pdf") {
          const accept = kind === "image" ? "image/*" : kind === "audio" ? "audio/*" : ".pdf,application/pdf";
          card.appendChild(E.field("адрес файла", node.src || "", function (value) {
            node.src = value;
          }, {
            hint: "путь из assets или выбранный файл.",
            pick: {
              accept: accept,
              apply: function (value) {
                node.src = value;
              }
            }
          }));
        } else if (kind === "unknown") {
          card.appendChild(E.field("адрес файла", node.src || "", function (value) {
            node.src = value;
          }, { hint: "неизвестный формат: в окне файлов появится сообщение и кнопка «скачать»." }));
        }
      }

      return card;
    }

    const rootCard = el("div", "ed-card");
    const rootHead = el("div", "ed-card-head");
    rootHead.appendChild(el("span", "ed-card-title", "корень · " + (draft.files.root.name || "~")));
    rootCard.appendChild(rootHead);

    const rootChildren = el("div", "ed-tree-children ed-tree-root");
    draft.files.root.children.forEach(function (child) {
      rootChildren.appendChild(nodeCard(child, draft.files.root));
    });

    if (!draft.files.root.children.length) {
      rootChildren.appendChild(el("div", "ed-empty", "файлов пока нет"));
    }

    rootCard.appendChild(rootChildren);
    rootCard.appendChild(actionRow(draft.files.root));
    wrap.appendChild(rootCard);

    return wrap;
  }

  function photosTab() {
    const el = E.el;
    const draft = E.state.draft;
    const wrap = el("div", "ed-card");
    wrap.appendChild(el("div", "ed-card-title", "фотографии"));
    wrap.appendChild(el("div", "ed-hint", "картинки положи в папку assets рядом с сайтом и пиши адрес так: assets/имя.svg"));

    const grid = el("div", "ed-cards-grid");
    if (!draft.photos.length) grid.appendChild(el("div", "ed-empty ed-span-all", "фотографий нет"));

    draft.photos.forEach(function (photo, index) {
      const card = el("div", "ed-card");

      const head = el("div", "ed-card-head");
      head.appendChild(el("span", "ed-card-title", "фото " + (index + 1)));
      head.appendChild(E.orderButtons(draft.photos, index));
      const del = el("button", "ed-btn ed-btn-danger", "удалить");
      del.type = "button";
      del.addEventListener("click", function () {
        draft.photos.splice(index, 1);
        E.queueSave();
        renderPanel();
      });
      head.appendChild(del);
      card.appendChild(head);

      card.appendChild(E.field("адрес картинки", photo.src, function (value) {
        photo.src = value;
      }, {
        hint: "можно любую ссылку, файл в assets или выбрать с устройства",
        pick: {
          accept: "image/*",
          apply: function (value) {
            photo.src = value;
          }
        }
      }));

      card.appendChild(E.field("название", photo.title, function (value) {
        photo.title = value;
      }));

      card.appendChild(E.field("подпись", photo.note, function (value) {
        photo.note = value;
      }));

      grid.appendChild(card);
    });

    wrap.appendChild(grid);

    const add = el("button", "ed-add", "+ фото");
    add.type = "button";
    add.addEventListener("click", function () {
      draft.photos.push({ src: "assets/", title: "новое фото", note: "" });
      E.queueSave();
      renderPanel();
    });
    wrap.appendChild(add);

    return wrap;
  }

  function musicTab() {
    const el = E.el;
    const draft = E.state.draft;
    const wrap = el("div", "ed-card");
    wrap.appendChild(el("div", "ed-card-title", "музыка"));

    wrap.appendChild(E.field("подпись внизу", draft.music.note, function (value) {
      draft.music.note = value;
    }, {
      hint: "строка под плеером"
    }));

    const grid = el("div", "ed-cards-grid");

    draft.music.tracks.forEach(function (track, index) {
      const card = el("div", "ed-card");

      const head = el("div", "ed-card-head");
      head.appendChild(el("span", "ed-card-title", "трек " + (index + 1)));
      head.appendChild(E.orderButtons(draft.music.tracks, index));
      const del = el("button", "ed-btn ed-btn-danger", "удалить");
      del.type = "button";
      del.addEventListener("click", function () {
        draft.music.tracks.splice(index, 1);
        E.queueSave();
        renderPanel();
      });
      head.appendChild(del);
      card.appendChild(head);

      card.appendChild(E.field("название", track.title, function (value) {
        track.title = value;
      }));

      card.appendChild(E.field("исполнитель", track.artist, function (value) {
        track.artist = value;
      }));

      card.appendChild(E.field("обложка трека", track.cover || "", function (value) {
        track.cover = value;
      }, {
        hint: "адрес картинки, файл в assets или выбрать с устройства",
        pick: {
          accept: "image/*",
          apply: function (value) {
            track.cover = value;
          }
        }
      }));

      card.appendChild(E.field("длительность, секунд", String(track.seconds || 0), function (value) {
        track.seconds = Math.max(1, parseInt(value, 10) || 1);
      }));

      const embedded = (track.src || "").indexOf("data:") === 0;

      card.appendChild(E.field("файл трека", embedded ? "" : (track.src || ""), function (value) {
        track.src = value;
        if (!value) delete track.srcName;
      }, {
        placeholder: embedded ? "файл выбран: " + (track.srcName || "встроенный файл") : "адрес mp3",
        hint: "адрес mp3 или выбрать файл с устройства; файл встраивается в сайт",
        pick: {
          accept: "audio/*",
          apply: function (value, file) {
            track.src = value;
            if (file) track.srcName = file.name;
          }
        }
      }));

      grid.appendChild(card);
    });

    wrap.appendChild(grid);

    const add = el("button", "ed-add", "+ трек");
    add.type = "button";
    add.addEventListener("click", function () {
      draft.music.tracks.push({ title: "новый трек", artist: draft.meta.user || "you", seconds: 180, cover: "" });
      E.queueSave();
      renderPanel();
    });
    wrap.appendChild(add);

    return wrap;
  }

  function commandCard(id, command) {
    const el = E.el;
    const draft = E.state.draft;
    const card = el("div", "ed-card");

    const head = el("div", "ed-card-head");
    head.appendChild(el("span", "ed-card-title", "команда: " + id));
    const del = el("button", "ed-btn ed-btn-danger", "удалить");
    del.type = "button";
    del.addEventListener("click", function () {
      delete draft.terminal.paths[id];
      E.queueSave();
      renderPanel();
    });
    head.appendChild(del);
    card.appendChild(head);

    if (command.id === undefined) command.id = id;

    card.appendChild(E.field("подпись на кнопке", command.label || id, function (value) {
      command.label = value;
    }));

    card.appendChild(E.field("описание для help", command.desc || "", function (value) {
      command.desc = value;
    }, { hint: "показывается в списке команд" }));

    const action = command.action || (command.code ? "code" : command.url ? "link" : command.target ? "open" : "text");

    card.appendChild(E.selectField("что делает", action, [
      ["text", "показывает текст"],
      ["open", "открывает окно"],
      ["link", "открывает ссылку"],
      ["code", "свой javascript-код"]
    ], function (value) {
      command.action = value;
      renderPanel();
    }));

    if (action === "open") {
      const options = draft.windows.filter(function (win) {
        return win.id !== "editor";
      }).map(function (win) {
        return [win.id, win.label || win.title || win.id];
      });
      card.appendChild(E.selectField("какое окно открыть", command.target || (options[0] && options[0][0]) || "", options, function (value) {
        command.target = value;
      }));
      if (!command.target && options[0]) command.target = options[0][0];
    } else if (action === "link") {
      card.appendChild(E.field("адрес ссылки", command.url || "https://", function (value) {
        command.url = value;
      }));
    } else if (action === "code") {
      card.appendChild(E.field("твой код", command.code || "", function (value) {
        command.code = value;
      }, {
        multiline: true,
        code: true,
        rows: 10,
        hint: "доступно: print(значение), open(\"id окна\"), close(\"id окна\"), link(\"адрес\"), data — все данные сайта."
      }));
    } else {
      card.appendChild(E.contentEditor(command));
      card.appendChild(E.linksEditor(command));
    }

    return card;
  }

  function fastfetchCard() {
    const el = E.el;
    const ff = E.state.draft.terminal.fastfetch;
    const card = el("div", "ed-card");
    card.appendChild(el("div", "ed-card-title", "fastfetch в терминале"));
    card.appendChild(el("div", "ed-hint", "картинка слева, строки справа. видно по команде fastfetch и all."));

    card.appendChild(E.field("заголовок", ff.fetchTitle, function (value) {
      ff.fetchTitle = value;
    }));

    card.appendChild(E.field("картинка (ascii)", ff.ascii, function (value) {
      ff.ascii = value;
    }, {
      multiline: true,
      rows: 6,
      code: true,
      hint: "пробелы сохраняются. можно загрузить txt-файл.",
      pick: { accept: ".txt,text/plain", apply: function (value) { ff.ascii = value; } }
    }));

    const rowsWrap = el("div", "ed-field");
    rowsWrap.appendChild(el("span", "ed-label", "строки"));
    const list = el("div", "ed-list");

    ff.rows.forEach(function (row, index) {
      const line = el("div", "ed-link-row");

      const key = el("input", "ed-input");
      key.type = "text";
      key.placeholder = "ключ";
      key.value = row[0] || "";
      key.addEventListener("input", function () {
        row[0] = key.value;
        E.queueSave();
      });

      const val = el("input", "ed-input");
      val.type = "text";
      val.placeholder = "значение";
      val.value = row[1] || "";
      val.addEventListener("input", function () {
        row[1] = val.value;
        E.queueSave();
      });

      const del = el("button", "ed-mini", "×");
      del.type = "button";
      del.title = "удалить строку";
      del.addEventListener("click", function () {
        ff.rows.splice(index, 1);
        E.queueSave();
        renderPanel();
      });

      line.appendChild(key);
      line.appendChild(val);
      line.appendChild(del);
      list.appendChild(line);
    });

    rowsWrap.appendChild(list);

    const add = el("button", "ed-add", "+ строка");
    add.type = "button";
    add.addEventListener("click", function () {
      ff.rows.push(["ключ", "значение"]);
      E.queueSave();
      renderPanel();
    });
    rowsWrap.appendChild(add);
    card.appendChild(rowsWrap);

    return card;
  }

  function terminalTab() {
    const el = E.el;
    const draft = E.state.draft;
    const wrap = el("div", "ed-card");
    wrap.style.background = "transparent";
    wrap.style.border = "0";
    wrap.style.padding = "0";

    wrap.appendChild(el("div", "ed-hint", "каждая команда — кнопка в терминале и строка в help. «свой javascript-код» даёт полноценную мини-функцию."));

    const grid = el("div", "ed-cards-grid");
    const ff = fastfetchCard();
    ff.classList.add("ed-span-all");
    grid.appendChild(ff);

    const paths = draft.terminal.paths || (draft.terminal.paths = {});
    const ids = Object.keys(paths);

    if (!ids.length) grid.appendChild(el("div", "ed-empty ed-span-all", "команд нет"));

    ids.forEach(function (id) {
      grid.appendChild(commandCard(id, paths[id]));
    });

    wrap.appendChild(grid);

    const add = el("button", "ed-add", "+ команда");
    add.type = "button";
    add.addEventListener("click", function () {
      const base = "cmd";
      let index = 1;
      while (paths[base + index]) index += 1;
      paths[base + index] = { label: "новая команда", action: "text", mode: "text", text: "" };
      E.queueSave();
      renderPanel();
    });
    wrap.appendChild(add);

    return wrap;
  }

  function pageModeControl(page) {
    const el = E.el;
    const wrap = el("div", "ed-seg");
    [["blocks", "блоки"], ["text", "текст"], ["html", "html"]].forEach(function (pair) {
      const btn = el("button", page.mode === pair[0] ? "active" : "", pair[1]);
      btn.type = "button";
      btn.addEventListener("click", function () {
        page.mode = pair[0];
        if (pair[0] === "blocks" && !Array.isArray(page.blocks)) {
          page.blocks = E.makeBlock ? [E.makeBlock("hero")] : [];
          page.nav = page.nav || { enabled: false, brand: "", items: [] };
          page.maxWidth = page.maxWidth || 860;
        }
        E.queueSave();
        renderPanel();
      });
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function insertWindowBeforeEditor(winObj) {
    const draft = E.state.draft;
    const editorIdx = draft.windows.findIndex(function (w) { return w.type === "editor"; });
    if (editorIdx >= 0) draft.windows.splice(editorIdx, 0, winObj);
    else draft.windows.push(winObj);
  }

  function appsTab() {
    const el = E.el;
    const draft = E.state.draft;
    const DATA = E.DATA;
    const wrap = el("div", "ed-apps ed-cards-grid");
    const head = el("div", "ed-card ed-span-all");
    head.appendChild(el("div", "ed-card-title", "приложения на рабочем столе"));
    head.appendChild(el("div", "ed-hint", "каждое приложение — отдельная карточка: порядок в доке, название, размер, иконка и содержимое. окно «своё приложение» можно превратить в полноценный одностраничный сайт."));
    wrap.appendChild(head);

    draft.windows.forEach(function (win, index) {
      const appCard = el("div", "ed-card ed-app-card");
      const row = el("div", "ed-app-row" + (win.type === "editor" ? " is-fixed" : ""));

      const icon = el("div", "ed-app-icon");
      icon.innerHTML = E.sanitizeSvgSafe((DATA.icons || {})[win.iconKey] || "");
      row.appendChild(icon);

      const info = el("div", "ed-app-info");
      info.appendChild(el("div", "ed-app-name", win.label || win.id));
      info.appendChild(el("div", "ed-app-type", "тип: " + (win.type || "неизвестно")));
      row.appendChild(info);

      if (win.type !== "editor") {
        const actions = el("div", "ed-row");
        actions.style.marginLeft = "auto";
        actions.style.display = "flex";
        actions.style.alignItems = "center";
        actions.style.gap = "4px";

        const up = el("button", "ed-btn", "▲");
        up.type = "button";
        up.title = "переместить левее в доке";
        up.disabled = index === 0;
        up.addEventListener("click", function () {
          if (index > 0) {
            const temp = draft.windows[index];
            draft.windows[index] = draft.windows[index - 1];
            draft.windows[index - 1] = temp;
            E.queueSave();
            renderPanel();
          }
        });
        actions.appendChild(up);

        const down = el("button", "ed-btn", "▼");
        down.type = "button";
        down.title = "переместить правее в доке";
        const nextIsEditor = index < draft.windows.length - 1 && draft.windows[index + 1].type === "editor";
        down.disabled = index >= draft.windows.length - 1 || nextIsEditor;
        down.addEventListener("click", function () {
          if (index < draft.windows.length - 1 && !nextIsEditor) {
            const temp = draft.windows[index];
            draft.windows[index] = draft.windows[index + 1];
            draft.windows[index + 1] = temp;
            E.queueSave();
            renderPanel();
          }
        });
        actions.appendChild(down);

        const del = el("button", "ed-btn ed-btn-danger", "удалить");
        del.type = "button";
        del.addEventListener("click", function () {
          draft.windows.splice(index, 1);
          E.queueSave();
          renderPanel();
        });
        actions.appendChild(del);

        row.appendChild(actions);
      }

      const fields = el("div", "ed-app-fields");
      fields.style.flex = "1 1 100%";
      fields.style.display = "grid";
      fields.style.gap = "6px";
      fields.style.marginTop = "6px";
      fields.style.minWidth = "0";

      const nameInput = el("input", "ed-input");
      nameInput.type = "text";
      nameInput.placeholder = "название в доке";
      nameInput.value = win.label || "";
      nameInput.addEventListener("input", function () {
        win.label = nameInput.value;
        E.queueSave();
      });
      fields.appendChild(nameInput);

      const titleInput = el("input", "ed-input");
      titleInput.type = "text";
      titleInput.placeholder = "заголовок окна";
      titleInput.value = win.title || "";
      titleInput.addEventListener("input", function () {
        win.title = titleInput.value;
        E.queueSave();
      });
      fields.appendChild(titleInput);

      const sizeRow = el("div", "ed-row");

      const widthBox = el("div", "ed-field");
      widthBox.appendChild(el("span", "ed-label", "ширина, точек"));
      const widthInput = el("input", "ed-input");
      widthInput.type = "number";
      widthInput.min = "280";
      widthInput.step = "20";
      widthInput.value = String(win.width || 620);
      widthInput.addEventListener("input", function () {
        win.width = Math.max(280, parseInt(widthInput.value, 10) || 620);
        E.queueSave();
      });
      widthBox.appendChild(widthInput);

      const heightBox = el("div", "ed-field");
      heightBox.appendChild(el("span", "ed-label", "высота, точек"));
      const heightInput = el("input", "ed-input");
      heightInput.type = "number";
      heightInput.min = "180";
      heightInput.step = "20";
      heightInput.placeholder = "по содержимому";
      heightInput.value = win.height ? String(win.height) : "";
      heightInput.addEventListener("input", function () {
        const value = parseInt(heightInput.value, 10);
        win.height = value ? Math.max(180, value) : 0;
        E.queueSave();
      });
      heightBox.appendChild(heightInput);

      sizeRow.appendChild(widthBox);
      sizeRow.appendChild(heightBox);
      fields.appendChild(sizeRow);

      if (win.type !== "editor") {
        const pinRow = el("div", "ed-row");
        pinRow.appendChild(el("span", "ed-label", "главное окно сайта"));
        pinRow.appendChild(E.stateButton(win.pinned === true, "включено", "выключено", function (on) {
          draft.windows.forEach(function (other) {
            other.pinned = other === win && on;
            if (!other.pinned) delete other.frameless;
          });
        }));
        fields.appendChild(pinRow);

        if (win.pinned === true) {
          const framelessRow = el("div", "ed-row");
          framelessRow.appendChild(el("span", "ed-label", "без рамки окна (веб-страница)"));
          framelessRow.appendChild(E.stateButton(win.frameless === true, "включено", "выключено", function (on) {
            win.frameless = on;
          }));
          fields.appendChild(framelessRow);
          fields.appendChild(el("div", "ed-hint", "в готовом сайте и предпросмотре скрывает шапку и рамку окна — остаётся чистая полноэкранная страница поверх обоев."));
        } else {
          fields.appendChild(el("div", "ed-hint", "в готовом сайте останется только это окно — без дока, кнопок и перетаскивания. в конструкторе оно остаётся редактируемым."));
        }
      }

      const iconKeys = Object.keys(DATA.icons || {});
      if (iconKeys.indexOf(win.iconKey) < 0) iconKeys.unshift(win.iconKey || "");
      const iconSelect = el("select", "ed-select");
      iconKeys.forEach(function (key) {
        const option = el("option", null, key || "без иконки");
        option.value = key || "";
        iconSelect.appendChild(option);
      });
      iconSelect.value = win.iconKey || "";
      iconSelect.addEventListener("change", function () {
        win.iconKey = iconSelect.value;
        E.queueSave();
        renderPanel();
      });
      fields.appendChild(iconSelect);

      const ownBtn = el("button", "ed-btn ed-btn-main", "свой файл иконки");
      ownBtn.type = "button";
      ownBtn.style.flex = "none";
      ownBtn.addEventListener("click", function () {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".svg,image/svg+xml,image/png,image/jpeg,image/webp";

        input.addEventListener("change", function () {
          const file = input.files && input.files[0];
          if (!file) return;

          const reader = new FileReader();
          reader.onload = function () {
            let svg = String(reader.result || "");
            const isSvgText = file.name.toLowerCase().endsWith(".svg") || svg.indexOf("<svg") >= 0;

            if (isSvgText) {
              svg = E.sanitizeSvgSafe(svg);
              if (!svg) {
                E.setStatus("файл svg не прошёл проверку", "err");
                return;
              }
            } else {
              if (!/^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(svg)) {
                E.setStatus("неподдерживаемый формат иконки", "err");
                return;
              }
              svg = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><image href="' +
                svg + '" width="24" height="24" preserveAspectRatio="xMidYMid meet"/></svg>';
            }

            if (!DATA.icons || typeof DATA.icons !== "object") DATA.icons = {};
            const key = (win.id || "app") + "-own";
            DATA.icons[key] = svg;
            win.iconKey = key;
            win.iconSvg = svg;
            E.queueSave();
            renderPanel();
          };
          reader.onloadend = function () {
            if (reader.error) E.setStatus("не получилось прочитать файл иконки", "err");
          };

          if (file.name.toLowerCase().endsWith(".svg")) reader.readAsText(file);
          else reader.readAsDataURL(file);
        });

        input.click();
      });
      fields.appendChild(ownBtn);

      if (win.type === "page") {
        win.page = E.normalizePageData(win.page, win.title || "своё приложение");
        const pageCard = el("div", "ed-field");
        pageCard.style.marginTop = "8px";
        pageCard.style.paddingTop = "8px";
        pageCard.style.borderTop = "1px dashed var(--border)";

        const modeRow = el("div", "ed-row");
        modeRow.appendChild(el("span", "ed-label", "формат страницы"));
        modeRow.appendChild(pageModeControl(win.page));
        pageCard.appendChild(modeRow);

        if (win.page.mode === "blocks" && typeof E.renderBlocksEditor === "function") {
          pageCard.appendChild(E.renderBlocksEditor(win.page, renderPanel));
        } else {
          pageCard.appendChild(E.field("заголовок страницы", win.page.title, function (value) {
            win.page.title = value;
          }));
          pageCard.appendChild(el("span", "ed-label", "текст и содержимое приложения:"));
          pageCard.appendChild(E.contentEditor(win.page));
        }
        fields.appendChild(pageCard);
      }

      row.appendChild(fields);
      row.style.flexWrap = "wrap";
      row.style.alignItems = "flex-start";

      appCard.appendChild(row);
      wrap.appendChild(appCard);
    });

    const addCard = el("div", "ed-card ed-span-all");
    addCard.appendChild(el("div", "ed-card-title", "добавить приложение или страницу"));
    addCard.appendChild(el("div", "ed-hint", "обычное приложение откроется окном из дока; сайт-страница даёт готовые секции и работает как полноценный сайт при включённом «главном окне»."));

    const addRow = el("div", "ed-restore-list");
    addRow.style.display = "flex";
    addRow.style.flexWrap = "wrap";
    addRow.style.gap = "8px";

    const addBlocksPage = el("button", "ed-add", "+ сайт-страница (блоки)");
    addBlocksPage.type = "button";
    addBlocksPage.style.alignSelf = "auto";
    addBlocksPage.addEventListener("click", function () {
      let index = 1;
      while (draft.windows.some(function (win) { return win.id === "site" + index; })) index += 1;
      insertWindowBeforeEditor({
        id: "site" + index,
        type: "page",
        title: "главная",
        label: "сайт " + index,
        iconKey: "browser",
        width: 860,
        page: {
          title: "главная",
          mode: "blocks",
          maxWidth: 860,
          nav: { enabled: false, brand: "", items: [] },
          blocks: E.makeBlock ? [E.makeBlock("hero"), E.makeBlock("cards"), E.makeBlock("contacts")] : []
        }
      });
      E.queueSave();
      renderPanel();
    });
    addRow.appendChild(addBlocksPage);

    const addPage = el("button", "ed-add", "+ своё приложение");
    addPage.type = "button";
    addPage.style.alignSelf = "auto";
    addPage.addEventListener("click", function () {
      let index = 1;
      while (draft.windows.some(function (win) { return win.id === "page" + index; })) index += 1;
      insertWindowBeforeEditor({
        id: "page" + index,
        type: "page",
        title: "своё приложение",
        label: "приложение " + index,
        iconKey: "pdf",
        width: 620,
        page: E.contentEntry({ title: "своё приложение" }, false)
      });
      E.queueSave();
      renderPanel();
    });
    addRow.appendChild(addPage);
    addCard.appendChild(addRow);
    wrap.appendChild(addCard);

    const missingBuiltins = (E.ORIGINAL.windows || []).filter(function (orig) {
      if (orig.type === "editor") return false;
      return !draft.windows.some(function (w) { return w.id === orig.id; });
    });

    if (missingBuiltins.length > 0) {
      const restoreCard = el("div", "ed-card");
      restoreCard.style.marginTop = "14px";
      restoreCard.appendChild(el("div", "ed-card-title", "удалённые встроенные приложения"));
      restoreCard.appendChild(el("div", "ed-hint", "вы можете вернуть удалённые стандартные окна обратно на рабочий стол:"));

      const list = el("div", "ed-restore-list");
      list.style.display = "flex";
      list.style.flexWrap = "wrap";
      list.style.gap = "8px";
      list.style.marginTop = "10px";

      missingBuiltins.forEach(function (orig) {
        const btn = el("button", "ed-btn", "+ вернуть " + (orig.label || orig.title || orig.id));
        btn.type = "button";
        btn.title = "вернуть окно «" + (orig.title || orig.id) + "» в док";
        btn.addEventListener("click", function () {
          insertWindowBeforeEditor(E.clone(orig));
          E.queueSave();
          renderPanel();
          E.setStatus("приложение «" + (orig.label || orig.id) + "» возвращено", "ok");
        });
        list.appendChild(btn);
      });

      if (missingBuiltins.length > 1) {
        const allBtn = el("button", "ed-btn ed-btn-main", "вернуть все");
        allBtn.type = "button";
        allBtn.title = "вернуть все удалённые встроенные окна";
        allBtn.addEventListener("click", function () {
          missingBuiltins.forEach(function (orig) {
            insertWindowBeforeEditor(E.clone(orig));
          });
          E.queueSave();
          renderPanel();
          E.setStatus("все встроенные приложения возвращены", "ok");
        });
        list.appendChild(allBtn);
      }

      restoreCard.appendChild(list);
      wrap.appendChild(restoreCard);
    }

    return wrap;
  }

  function settingsItemCard(item) {
    const el = E.el;
    const card = el("div", "ed-card");
    card.appendChild(el("div", "ed-card-title", (item.group ? item.group + " · " : "") + (item.label || item.id)));

    const valueRow = el("div", "ed-row");
    valueRow.appendChild(el("span", "ed-label", "значение"));

    if (item.type === "toggle") {
      const seg = el("div", "ed-seg");
      [[true, "включено"], [false, "выключено"]].forEach(function (pair) {
        const btn = el("button", item.value === pair[0] ? "active" : "", pair[1]);
        btn.type = "button";
        btn.addEventListener("click", function () {
          item.value = pair[0];
          E.queueSave();
          renderPanel();
        });
        seg.appendChild(btn);
      });
      valueRow.appendChild(seg);
    } else if (item.type === "number") {
      const input = el("input", "ed-input");
      input.type = "number";
      input.step = "1";
      if (item.min !== undefined) input.min = String(item.min);
      if (item.max !== undefined) input.max = String(item.max);
      input.value = String(item.value !== undefined ? item.value : "");
      input.addEventListener("input", function () {
        const parsed = parseInt(input.value, 10);
        item.value = Number.isFinite(parsed) ? parsed : 0;
        E.queueSave();
      });
      valueRow.appendChild(input);
    } else {
      const select = el("select", "ed-select");
      (item.options || []).forEach(function (pair) {
        const option = el("option", null, pair[1]);
        option.value = pair[0];
        if (item.value === pair[0]) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener("change", function () {
        item.value = select.value;
        E.queueSave();
        if (item.id === "style" && select.value === "glass" && !E.isGlassConfirmed() && !E.isGlassLive()) {
          const previous = E.currentStyleValue();
          E.state.revertGlass = function () {
            item.value = previous;
            E.saveDraft();
          };
          E.state.glassAfterAccept = null;
          E.state.glassAfterDismiss = null;
          E.showGlassWarning();
        }
      });
      valueRow.appendChild(select);
    }
    card.appendChild(valueRow);

    if (item.id === "style") {
      card.appendChild(el("div", "ed-hint ed-glass-note", "liquid glass — самый тяжёлый стиль: на слабых компьютерах может лагать. при выборе покажем предупреждение."));
    }

    if (item.type !== "toggle" && Array.isArray(item.options)) {
      if (!Array.isArray(item.locked)) item.locked = [];
      item.options.forEach(function (pair) {
        const row = el("div", "ed-row");
        row.appendChild(el("span", "ed-label", pair[1]));
        row.appendChild(E.stateButton(item.locked.indexOf(pair[0]) >= 0, "заблокирован", "разрешён", function (on) {
          const at = item.locked.indexOf(pair[0]);
          if (on && at < 0) item.locked.push(pair[0]);
          if (!on && at >= 0) item.locked.splice(at, 1);
        }));
        card.appendChild(row);
      });
    }

    const onlyRow = el("div", "ed-row");
    onlyRow.appendChild(el("span", "ed-label", "показывать только при стиле"));
    const onlySelect = el("select", "ed-select");
    onlySelect.setAttribute("aria-label", "показывать только при стиле");
    [["", "всегда"], ["hypr", "только hyprland"], ["glass", "только liquid glass"]].forEach(function (pair) {
      const opt = el("option", null, pair[1]);
      opt.value = pair[0];
      if ((item.only || "") === pair[0]) opt.selected = true;
      onlySelect.appendChild(opt);
    });
    onlySelect.addEventListener("change", function () {
      if (onlySelect.value) item.only = onlySelect.value;
      else delete item.only;
      E.queueSave();
    });
    onlyRow.appendChild(onlySelect);
    card.appendChild(onlyRow);

    const hideRow = el("div", "ed-row");
    hideRow.appendChild(el("span", "ed-label", "пункт в настройках"));
    hideRow.appendChild(E.stateButton(item.hidden === true, "скрыт", "показан", function (on) {
      item.hidden = on;
    }));
    card.appendChild(hideRow);

    return card;
  }

  function settingsTab() {
    const el = E.el;
    const draft = E.state.draft;
    const box = el("div", "ed-card");
    box.style.background = "transparent";
    box.style.border = "0";
    box.style.padding = "0";

    const topBar = el("div", "ed-row");
    topBar.style.marginBottom = "12px";
    topBar.style.display = "flex";
    topBar.style.alignItems = "center";
    topBar.style.gap = "10px";

    const openSettingsBtn = el("button", "ed-btn ed-btn-main", "открыть окно настроек");
    openSettingsBtn.type = "button";
    openSettingsBtn.title = "применит текущие параметры и откроет окно настроек на рабочем столе";
    openSettingsBtn.addEventListener("click", function () {
      const hasSettings = draft.windows.some(function (w) { return w.id === "settings"; });
      if (!hasSettings) {
        E.setStatus("окно «настройки» удалено из списка приложений — восстановите его во вкладке «приложения»", "err");
        return;
      }
      E.commit();
      E.saveDraft();
      if (window.WindowManager && window.WindowManager.sync) WindowManager.sync();
      if (window.WindowManager && window.WindowManager.open) {
        window.WindowManager.open("settings");
        if (window.WindowManager.focus) window.WindowManager.focus("settings");
      }
    });

    const clearSettingsBtn = el("button", "ed-btn ed-btn-danger", "очистить сохранённые настройки");
    clearSettingsBtn.type = "button";
    clearSettingsBtn.title = "удалить сохранённые стили, тему и цвет из localStorage браузера";
    clearSettingsBtn.addEventListener("click", async function () {
      const sure = await E.edConfirm("удалить сохранённые тему, стиль, цвет и позиции окон? проект в конструкторе не пострадает.", {
        title: "очистка настроек",
        ok: "очистить",
        danger: true
      });
      if (!sure) return;
      [
        "desktop-settings-v1",
        "desktop-accent-v1",
        "desktop-accent-id-v1",
        "desktop-wallpaper-v1",
        "desktop-window-positions-v1",
        "desktop-window-state-v1",
        "desktop-clock-pos-v1",
        "desktop-glass-warning-v1"
      ].forEach(function (k) {
        try { localStorage.removeItem(k); } catch (e) {}
      });
      window.location.reload();
    });

    topBar.appendChild(openSettingsBtn);
    topBar.appendChild(clearSettingsBtn);
    box.appendChild(topBar);

    if (!E.state.glassNotice) E.buildGlassNotice();

    box.appendChild(el("div", "ed-hint", "значения станут начальными для готового сайта. заблокированное нельзя будет выбрать, скрытое исчезнет из окна настроек. новые пункты — док, сторона дока, подсказки hypr и их размер — правятся здесь же."));

    const grid = el("div", "ed-cards-grid");

    if (!Array.isArray(draft.theme.locked)) draft.theme.locked = [];

    const colors = el("div", "ed-card");
    colors.appendChild(el("div", "ed-card-title", "цвета"));

    (draft.theme.presets || []).forEach(function (preset) {
      const row = el("div", "ed-row");
      row.appendChild(el("span", "ed-label", (preset.label || preset.id) + " · " + (preset.color || "")));
      row.appendChild(E.stateButton(draft.theme.locked.indexOf(preset.id) >= 0, "заблокирован", "разрешён", function (on) {
        const at = draft.theme.locked.indexOf(preset.id);
        if (on && at < 0) draft.theme.locked.push(preset.id);
        if (!on && at >= 0) draft.theme.locked.splice(at, 1);
      }));
      colors.appendChild(row);
    });

    const custom = el("div", "ed-row");
    custom.appendChild(el("span", "ed-label", "свой цвет (пипетка)"));
    custom.appendChild(E.stateButton(draft.theme.lockedCustom === true, "заблокирована", "разрешена", function (on) {
      draft.theme.lockedCustom = on;
    }));
    colors.appendChild(custom);
    grid.appendChild(colors);

    const glassCard = el("div", "ed-card");
    glassCard.appendChild(el("div", "ed-card-title", "liquid glass"));
    glassCard.appendChild(el("div", "ed-hint", "посмотреть предупреждение о тяжёлом стиле ещё раз. согласие помнится до очистки настроек."));
    const glassBtn = el("button", "ed-btn", "показать предупреждение");
    glassBtn.type = "button";
    glassBtn.addEventListener("click", function () {
      const styleItem = (draft.settings || []).filter(function (item) {
        return item && item.id === "style";
      })[0];
      if (styleItem) {
        const previous = styleItem.value;
        E.state.revertGlass = function () { styleItem.value = previous; };
      } else {
        E.state.revertGlass = null;
      }
      E.state.glassAfterAccept = null;
      E.state.glassAfterDismiss = null;
      E.showGlassWarning();
    });
    glassCard.appendChild(glassBtn);
    grid.appendChild(glassCard);

    draft.settings.forEach(function (item) {
      grid.appendChild(settingsItemCard(item));
    });

    box.appendChild(grid);
    return box;
  }

  function guideTab() {
    const el = E.el;
    const wrap = el("div", "ed-guide ed-cards-grid");

    function card(title, html) {
      const node = el("div", "ed-card");
      node.appendChild(el("div", "ed-card-title", title));
      if (html) {
        const body = el("div", "ed-guide-body");
        body.innerHTML = html;
        node.appendChild(body);
      }
      return node;
    }

    function code(text) {
      return el("pre", "ed-guide-code", text);
    }

    const intro = card("гайд: своё приложение в стиле qplate",
      '<p class="ed-guide-p">этот гайд — про сам qplate, а не общий учебник по вёрстке. ниже — минимум, чтобы новое окно выглядело своим.</p>' +
      '<p class="ed-guide-p">приложение — это запись окна в <code>data.js</code> и функция отрисовки в <code>apps.js</code>. для обычного сайта без рамок используйте тип <code>page</code> с режимом <code>blocks</code>, <code>pinned: true</code> и <code>frameless: true</code>.</p>');
    intro.classList.add("ed-span-all");
    wrap.appendChild(intro);

    const steps = card("как добавить своё окно",
      '<ol class="ed-guide-list">' +
      '<li>добавь иконку в <code>DATA.icons</code>, если нужна своя;</li>' +
      '<li>добавь запись в <code>DATA.windows</code>;</li>' +
      '<li>напиши функцию <code>render</code> в <code>apps.js</code>;</li>' +
      '<li>зарегистрируй тип в реестре отрисовщиков.</li>' +
      '</ol>' +
      '<p class="ed-guide-p">запись окна:</p>');
    steps.appendChild(code('{ id: "guestbook", type: "guestbook", title: "гостевая",\n  label: "гостевая", iconKey: "notes", width: 480, height: 420 }'));
    steps.appendChild(el("p", "ed-guide-p", "функция отрисовки:"));
    steps.appendChild(code('function renderGuestbook(body, cfg, ctx) {\n  const app = document.createElement("div");\n  app.className = "app-page";\n  app.textContent = "здесь будет гостевая.";\n  body.appendChild(app);\n}\n\nrenderers.guestbook = { render: renderGuestbook };'));
    wrap.appendChild(steps);

    wrap.appendChild(card("правила qplate",
      '<ul class="ed-guide-list">' +
      '<li><b>цвета</b> — только <code>var(--accent)</code>, <code>var(--text)</code>, <code>var(--surface-*)</code>, <code>var(--border*)</code>, <code>var(--dock-*)</code>. свои hex-цвета не вписываем;</li>' +
      '<li><b>шрифт</b> — наследуется от оболочки, новые шрифты не подключаем;</li>' +
      '<li><b>форма</b> — окно 8 px, карточки 8–10 px, кнопки 6–8 px;</li>' +
      '<li><b>отступы</b> — 12, 16, 20 или 24 px; корень приложения — <code>class="app-page"</code>;</li>' +
      '<li><b>кнопки</b> — существующие классы, состояния hover, focus-visible и disabled;</li>' +
      '<li><b>анимации</b> — 0.15–0.3 с, при <code>body.no-motion</code> не анимируем;</li>' +
      '<li><b>телефон</b> — проверяем на 390 px, прокрутка через <code>.window-body</code>;</li>' +
      '<li><b>тёмная тема</b> — не хардкодим белый и чёрный фон, проверяем <code>body.theme-dark</code>.</li>' +
      '</ul>'));

    wrap.appendChild(card("готовые классы",
      '<ul class="ed-guide-list">' +
      '<li><code>.app-page</code> — корень приложения с отступами;</li>' +
      '<li><code>.content-heading</code> — заголовок внутри окна;</li>' +
      '<li><code>.empty-note</code> — спокойная надпись «пусто»;</li>' +
      '<li><code>.icon-btn</code> — кнопка-иконка;</li>' +
      '<li><code>.window-body</code> — прокручиваемая часть окна;</li>' +
      '<li><code>.setting-row</code>, <code>.file-row</code> — готовые строки настроек и файлов.</li>' +
      '</ul>' +
      '<p class="ed-guide-p">классы <code>.ed-*</code> — только для конструктора, в готовом сайте их нет.</p>'));

    wrap.appendChild(card("чего избегать",
      '<ul class="ed-guide-list">' +
      '<li>библиотек, фреймворков и сборки;</li>' +
      '<li>глобальных селекторов вроде <code>div { ... }</code>;</li>' +
      '<li><code>z-index</code> выше 900 — окна и док живут ниже;</li>' +
      '<li>инлайновых стилей вместо классов;</li>' +
      '<li>новых ключей <code>localStorage</code> без префикса;</li>' +
      '<li>заглушек и надписей «потом доделаю».</li>' +
      '</ul>'));

    wrap.appendChild(card("проверка перед сдачей",
      '<ul class="ed-guide-list">' +
      '<li>окно открывается из дока и не ломает другие;</li>' +
      '<li>на 390 px ничего не обрезано (проверить кнопкой предпросмотра);</li>' +
      '<li>тёмная тема и крупный текст читаются;</li>' +
      '<li>при выключенных анимациях всё работает;</li>' +
      '<li>экспорт сайта сохраняет новое окно;</li>' +
      '<li>в консоли нет ошибок.</li>' +
      '</ul>'));

    return wrap;
  }

  const TABS = [
    { id: "project", label: "проект" },
    { id: "notes", label: "заметки" },
    { id: "pdf", label: "документы" },
    { id: "browser", label: "браузер" },
    { id: "files", label: "файлы" },
    { id: "photos", label: "фото" },
    { id: "music", label: "музыка" },
    { id: "settings", label: "настройки" },
    { id: "terminal", label: "терминал" },
    { id: "apps", label: "приложения" },
    { id: "guide", label: "гайд" }
  ];

  function tabNode(tab) {
    const btn = E.el("button", "ed-tab" + (E.state.activeTab === tab.id ? " active" : ""), tab.label);
    btn.type = "button";
    btn.addEventListener("click", function () {
      E.state.activeTab = tab.id;
      if (E.state.bodyRef) {
        E.state.bodyRef.querySelectorAll(".ed-tab").forEach(function (node) {
          node.classList.toggle("active", node === btn);
        });
      }
      renderPanel();
    });
    return btn;
  }

  function renderPanel() {
    const panel = E.state.panelRef;
    if (!panel) return;

    const scroll = panel.scrollTop || 0;
    panel.innerHTML = "";

    const tab = E.state.activeTab;
    if (tab === "notes") panel.appendChild(notesTab());
    else if (tab === "pdf") panel.appendChild(pdfTab());
    else if (tab === "browser") panel.appendChild(browserTab());
    else if (tab === "files") panel.appendChild(filesTab());
    else if (tab === "photos") panel.appendChild(photosTab());
    else if (tab === "music") panel.appendChild(musicTab());
    else if (tab === "settings") panel.appendChild(settingsTab());
    else if (tab === "terminal") panel.appendChild(terminalTab());
    else if (tab === "apps") panel.appendChild(appsTab());
    else if (tab === "guide") panel.appendChild(guideTab());
    else panel.appendChild(projectTab());

    panel.scrollTop = scroll;
  }

  E.TABS = TABS;
  E.tabNode = tabNode;
  E.renderPanel = renderPanel;
})();
