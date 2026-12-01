/* ============================================================
   editor/blocks.js — визуальный конструктор блочных страниц
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;

  const BLOCK_LABELS = {
    hero: "обложка",
    cards: "карточки",
    links: "ссылки",
    text: "текст",
    gallery: "галерея",
    contacts: "контакты"
  };

  function makeBlock(type) {
    const id = type + "-" + Math.random().toString(36).slice(2, 6);
    if (type === "hero") {
      return {
        id: "hero",
        type: "hero",
        avatar: "",
        title: "привет, я дизайнер и разработчик",
        subtitle: "делаю аккуратные сайты, интерфейсы и пет-проекты.",
        buttons: [
          { label: "проекты", url: "#projects", primary: true },
          { label: "связаться", url: "#contacts", primary: false }
        ]
      };
    }
    if (type === "cards") {
      return {
        id: "projects",
        type: "cards",
        heading: "проекты",
        columns: 2,
        items: [
          { title: "проект 1", desc: "короткое описание проекта и результата", tag: "веб", image: "", url: "" },
          { title: "проект 2", desc: "ещё одна работа или кейс", tag: "дизайн", image: "", url: "" }
        ]
      };
    }
    if (type === "links") {
      return {
        id: "links",
        type: "links",
        heading: "полезные ссылки",
        items: [
          { label: "telegram-канал", hint: "заметки о работе и жизни", url: "https://t.me/" },
          { label: "github", hint: "открытый код и эксперименты", url: "https://github.com/" }
        ]
      };
    }
    if (type === "gallery") {
      return {
        id: "gallery",
        type: "gallery",
        heading: "галерея",
        items: [
          { src: "", caption: "работа 1" }
        ]
      };
    }
    if (type === "contacts") {
      return {
        id: "contacts",
        type: "contacts",
        heading: "контакты",
        items: [
          { label: "telegram", value: "@username", url: "https://t.me/" },
          { label: "почта", value: "hello@example.com", url: "mailto:hello@example.com" }
        ]
      };
    }
    return {
      id: id,
      type: "text",
      heading: "о себе",
      text: "расскажите о себе, опыте и том, над чем сейчас работаете.\n\nвторой абзац отделяется пустой строкой."
    };
  }

  function ensureBlocksStructure(page) {
    if (!page.nav || typeof page.nav !== "object") {
      page.nav = { enabled: false, brand: "", items: [] };
    }
    if (!Array.isArray(page.nav.items)) page.nav.items = [];
    if (!Array.isArray(page.blocks)) page.blocks = [];
    if (!page.maxWidth) page.maxWidth = 860;
  }

  function renderNavEditor(page, rerender) {
    const el = E.el;
    const box = el("div", "ed-block-subcard");

    const top = el("div", "ed-row");
    top.appendChild(el("span", "ed-label", "верхняя навигация"));
    top.appendChild(E.stateButton(page.nav.enabled === true, "включена", "выключена", function (on) {
      page.nav.enabled = on;
    }));
    box.appendChild(top);

    if (page.nav.enabled) {
      box.appendChild(E.field("бренд / имя в шапке", page.nav.brand || "", function (val) {
        page.nav.brand = val;
      }));

      const list = el("div", "ed-list");
      page.nav.items.forEach(function (item, idx) {
        const row = el("div", "ed-link-row");
        const lbl = el("input", "ed-input");
        lbl.type = "text";
        lbl.placeholder = "пункт меню";
        lbl.value = item.label || "";
        lbl.addEventListener("input", function () {
          item.label = lbl.value;
          E.queueSave();
        });

        const anchor = el("input", "ed-input");
        anchor.type = "text";
        anchor.placeholder = "id блока (напр. projects)";
        anchor.value = item.anchor || "";
        anchor.addEventListener("input", function () {
          item.anchor = anchor.value.replace(/^#/, "");
          E.queueSave();
        });

        const del = el("button", "ed-mini", "×");
        del.type = "button";
        del.title = "удалить пункт";
        del.addEventListener("click", function () {
          page.nav.items.splice(idx, 1);
          E.queueSave();
          rerender();
        });

        row.appendChild(lbl);
        row.appendChild(anchor);
        row.appendChild(del);
        list.appendChild(row);
      });
      box.appendChild(list);

      const addNav = el("button", "ed-add", "+ пункт меню");
      addNav.type = "button";
      addNav.addEventListener("click", function () {
        page.nav.items.push({ label: "раздел", anchor: "" });
        E.queueSave();
        rerender();
      });
      box.appendChild(addNav);
    }

    return box;
  }

  function renderSubItems(listTitle, addLabel, items, makeItem, renderFields, rerender) {
    const el = E.el;
    const wrap = el("div", "ed-field");
    wrap.appendChild(el("span", "ed-label", listTitle));

    const list = el("div", "ed-list");
    items.forEach(function (item, idx) {
      const card = el("div", "ed-block-item");
      const head = el("div", "ed-card-head");
      head.appendChild(el("span", "ed-label", "#" + (idx + 1)));
      head.appendChild(E.orderButtons(items, idx, rerender));

      const del = el("button", "ed-mini", "×");
      del.type = "button";
      del.title = "удалить элемент";
      del.addEventListener("click", function () {
        items.splice(idx, 1);
        E.queueSave();
        rerender();
      });
      head.appendChild(del);
      card.appendChild(head);

      renderFields(card, item);
      list.appendChild(card);
    });
    wrap.appendChild(list);

    const add = el("button", "ed-add", addLabel);
    add.type = "button";
    add.addEventListener("click", function () {
      items.push(makeItem());
      E.queueSave();
      rerender();
    });
    wrap.appendChild(add);

    return wrap;
  }

  function renderBlockFields(block, rerender) {
    const el = E.el;
    const body = el("div", "ed-block-fields");

    body.appendChild(E.field("id блока (якорь для меню)", block.id || "", function (val) {
      block.id = val.trim().replace(/^#/, "");
    }, { placeholder: "например: projects" }));

    if (block.type === "hero") {
      body.appendChild(E.field("аватар / фото", block.avatar || "", function (val) {
        block.avatar = val;
      }, {
        pick: {
          accept: "image/*",
          apply: function (val) { block.avatar = val; }
        }
      }));
      body.appendChild(E.field("главный заголовок", block.title || "", function (val) {
        block.title = val;
      }));
      body.appendChild(E.field("подзаголовок", block.subtitle || "", function (val) {
        block.subtitle = val;
      }, { multiline: true, rows: 2 }));

      if (!Array.isArray(block.buttons)) block.buttons = [];
      body.appendChild(renderSubItems("кнопки", "+ кнопка", block.buttons, function () {
        return { label: "кнопка", url: "#", primary: false };
      }, function (card, btnItem) {
        card.appendChild(E.field("подпись", btnItem.label || "", function (val) {
          btnItem.label = val;
        }));
        card.appendChild(E.field("ссылка или #якорь", btnItem.url || "", function (val) {
          btnItem.url = val;
        }));
        const styleRow = el("div", "ed-row");
        styleRow.appendChild(el("span", "ed-label", "акцентная кнопка"));
        styleRow.appendChild(E.stateButton(btnItem.primary === true, "да", "обычная", function (on) {
          btnItem.primary = on;
        }));
        card.appendChild(styleRow);
      }, rerender));
      return body;
    }

    body.appendChild(E.field("заголовок секции", block.heading || "", function (val) {
      block.heading = val;
    }));

    if (block.type === "text") {
      body.appendChild(E.field("текст", block.text || "", function (val) {
        block.text = val;
      }, { multiline: true, rows: 5, hint: "абзацы разделяются пустой строкой" }));
      return body;
    }

    if (block.type === "cards") {
      body.appendChild(E.selectField("колонок на ПК", String(block.columns || 2), [
        ["2", "2 колонки"],
        ["3", "3 колонки"]
      ], function (val) {
        block.columns = parseInt(val, 10) || 2;
      }));

      if (!Array.isArray(block.items)) block.items = [];
      body.appendChild(renderSubItems("карточки", "+ карточка", block.items, function () {
        return { title: "новая карточка", desc: "", tag: "", image: "", url: "" };
      }, function (card, item) {
        card.appendChild(E.field("заголовок", item.title || "", function (val) { item.title = val; }));
        card.appendChild(E.field("тег / метка", item.tag || "", function (val) { item.tag = val; }));
        card.appendChild(E.field("описание", item.desc || "", function (val) { item.desc = val; }, { multiline: true, rows: 2 }));
        card.appendChild(E.field("картинка", item.image || "", function (val) { item.image = val; }, {
          pick: { accept: "image/*", apply: function (val) { item.image = val; } }
        }));
        card.appendChild(E.field("ссылка", item.url || "", function (val) { item.url = val; }, { placeholder: "https://..." }));
      }, rerender));
      return body;
    }

    if (block.type === "links") {
      if (!Array.isArray(block.items)) block.items = [];
      body.appendChild(renderSubItems("список ссылок", "+ ссылка", block.items, function () {
        return { label: "ссылка", hint: "", url: "https://" };
      }, function (card, item) {
        card.appendChild(E.field("подпись", item.label || "", function (val) { item.label = val; }));
        card.appendChild(E.field("пояснение", item.hint || "", function (val) { item.hint = val; }));
        card.appendChild(E.field("адрес", item.url || "", function (val) { item.url = val; }));
      }, rerender));
      return body;
    }

    if (block.type === "gallery") {
      if (!Array.isArray(block.items)) block.items = [];
      body.appendChild(renderSubItems("изображения", "+ картинка", block.items, function () {
        return { src: "", caption: "" };
      }, function (card, item) {
        card.appendChild(E.field("картинка", item.src || "", function (val) { item.src = val; }, {
          pick: { accept: "image/*", apply: function (val) { item.src = val; } }
        }));
        card.appendChild(E.field("подпись", item.caption || "", function (val) { item.caption = val; }));
      }, rerender));
      return body;
    }

    if (block.type === "contacts") {
      if (!Array.isArray(block.items)) block.items = [];
      body.appendChild(renderSubItems("контакты", "+ контакт", block.items, function () {
        return { label: "канал", value: "", url: "" };
      }, function (card, item) {
        card.appendChild(E.field("название (напр. telegram)", item.label || "", function (val) { item.label = val; }));
        card.appendChild(E.field("текст (напр. @handle)", item.value || "", function (val) { item.value = val; }));
        card.appendChild(E.field("ссылка (необязательно)", item.url || "", function (val) { item.url = val; }));
      }, rerender));
    }

    return body;
  }

  function renderBlocksEditor(page, rerender) {
    const el = E.el;
    const refresh = rerender || function () {
      if (E.renderPanel) E.renderPanel();
    };

    ensureBlocksStructure(page);

    const wrap = el("div", "ed-blocks-editor");

    const widthWrap = el("div", "ed-field");
    widthWrap.appendChild(el("span", "ed-label", "ширина контента, px (520–1200)"));
    const widthInput = el("input", "ed-input");
    widthInput.type = "number";
    widthInput.min = "520";
    widthInput.max = "1200";
    widthInput.step = "20";
    widthInput.value = String(page.maxWidth || 860);
    widthInput.addEventListener("input", function () {
      const parsed = parseInt(widthInput.value, 10);
      page.maxWidth = parsed ? Math.min(1200, Math.max(520, parsed)) : 860;
      E.queueSave();
    });
    widthWrap.appendChild(widthInput);
    wrap.appendChild(widthWrap);

    wrap.appendChild(renderNavEditor(page, refresh));

    const blocksList = el("div", "ed-list");
    if (!page.blocks.length) {
      blocksList.appendChild(el("div", "ed-empty", "блоков пока нет — добавьте первый ниже"));
    }

    page.blocks.forEach(function (block, idx) {
      const card = el("div", "ed-block-subcard");
      const head = el("div", "ed-card-head");
      const title = (BLOCK_LABELS[block.type] || block.type) + (block.heading || block.title ? " · " + (block.heading || block.title) : "");
      head.appendChild(el("span", "ed-card-title", title));

      const tools = el("div", "ed-row");
      tools.style.display = "flex";
      tools.style.alignItems = "center";
      tools.style.gap = "4px";
      tools.appendChild(E.orderButtons(page.blocks, idx, refresh));

      const dup = el("button", "ed-btn", "дубль");
      dup.type = "button";
      dup.addEventListener("click", function () {
        const copy = E.clone(block);
        copy.id = (block.id || block.type) + "-copy";
        page.blocks.splice(idx + 1, 0, copy);
        E.queueSave();
        refresh();
      });
      tools.appendChild(dup);

      const del = el("button", "ed-btn ed-btn-danger", "×");
      del.type = "button";
      del.title = "удалить блок";
      del.addEventListener("click", function () {
        page.blocks.splice(idx, 1);
        E.queueSave();
        refresh();
      });
      tools.appendChild(del);

      head.appendChild(tools);
      card.appendChild(head);
      card.appendChild(renderBlockFields(block, refresh));
      blocksList.appendChild(card);
    });

    wrap.appendChild(blocksList);

    const addBar = el("div", "ed-block-add-bar");
    addBar.appendChild(el("span", "ed-label", "добавить блок:"));
    const addRow = el("div", "ed-tree-actions");
    Object.keys(BLOCK_LABELS).forEach(function (type) {
      const btn = el("button", "ed-add", "+ " + BLOCK_LABELS[type]);
      btn.type = "button";
      btn.addEventListener("click", function () {
        page.blocks.push(makeBlock(type));
        E.queueSave();
        refresh();
      });
      addRow.appendChild(btn);
    });
    addBar.appendChild(addRow);
    wrap.appendChild(addBar);

    return wrap;
  }

  E.makeBlock = makeBlock;
  E.renderBlocksEditor = renderBlocksEditor;
})();
