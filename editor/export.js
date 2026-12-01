/* ============================================================
   editor/export.js — экспорт сайта (папка / site.zip) и импорт проекта
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;

  function exportData() {
    const out = E.clone(E.DATA);
    out.windows = (out.windows || []).filter(function (win) {
      return win.type !== "editor";
    });
    return out;
  }

  function buildDataFile() {
    return "/* данные сайта, собраны конструктором */\nwindow.DATA = " + JSON.stringify(exportData(), null, 2) + ";\n";
  }

  /* Картинка превью должна быть полным адресом, иначе мессенджеры её не увидят. */
  function absoluteUrl(value) {
    const text = String(value || "").trim();
    if (!text || text.indexOf("data:") === 0) return "";
    if (/^https?:\/\//i.test(text)) return text;
    const base = String((E.DATA.meta && E.DATA.meta.preview && E.DATA.meta.preview.url) || "").trim();
    if (/^https?:\/\//i.test(base)) {
      try {
        const parsed = new URL(base);
        const host = parsed.hostname.toLowerCase();
        if (host !== "localhost" && host !== "127.0.0.1" && host !== "0.0.0.0") {
          return new URL(text, parsed.href).href;
        }
      } catch (err) {
        return text;
      }
    }
    return text;
  }

  function buildIndexHtml(previewImageOverride) {
    const DATA = E.DATA;
    const esc = E.esc;
    const title = (DATA.meta && DATA.meta.title) || "рабочий стол";
    const preview = (DATA.meta && DATA.meta.preview) || {};
    const ogTitle = preview.title || title;
    const ogText = preview.description || "";
    const rawPreviewImg = previewImageOverride !== undefined ? previewImageOverride : preview.image;
    const ogImage = absoluteUrl(rawPreviewImg);
    const ogUrl = absoluteUrl(preview.url);
    const themeSetting = (Array.isArray(DATA.settings) ? DATA.settings : []).filter(function (s) {
      return s && s.id === "theme";
    })[0];
    const themeVal = themeSetting ? themeSetting.value : "dark";
    const colorScheme = themeVal === "dark" ? "dark" : themeVal === "auto" ? "light dark" : "light";
    const head = [];

    if (ogText) head.push('  <meta name="description" content="' + esc(ogText) + '">');
    head.push('  <meta property="og:type" content="website">');
    head.push('  <meta property="og:site_name" content="' + esc(title) + '">');
    head.push('  <meta property="og:title" content="' + esc(ogTitle) + '">');
    if (ogText) head.push('  <meta property="og:description" content="' + esc(ogText) + '">');
    if (ogImage) head.push('  <meta property="og:image" content="' + esc(ogImage) + '">');
    if (ogUrl) head.push('  <meta property="og:url" content="' + esc(ogUrl) + '">');
    head.push('  <meta name="twitter:card" content="' + (ogImage ? "summary_large_image" : "summary") + '">');
    head.push('  <meta name="twitter:title" content="' + esc(ogTitle) + '">');
    if (ogText) head.push('  <meta name="twitter:description" content="' + esc(ogText) + '">');
    if (ogImage) head.push('  <meta name="twitter:image" content="' + esc(ogImage) + '">');

    return [
      "<!DOCTYPE html>",
      '<html lang="ru">',
      "<head>",
      '  <meta charset="UTF-8">',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">',
      '  <meta name="color-scheme" content="' + colorScheme + '">',
      "  <title>" + esc(title) + "</title>"
    ].concat(head, [
      '  <link rel="preconnect" href="https://fonts.googleapis.com">',
      '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400..900&display=swap">',
      '  <link rel="stylesheet" href="shell.css">',
      '  <link rel="stylesheet" href="apps.css">',
      "</head>",
      "<body>",
      '  <main class="desktop" id="desktop" aria-label="рабочий стол"></main>',
      '  <nav class="side-dock" id="dock" aria-label="приложения"></nav>',
      '  <script src="data.js"></script>',
      '  <script src="apps.js"></script>',
      '  <script src="shell.js"></script>',
      "</body>",
      "</html>",
      ""
    ]).join("\n");
  }

  function buildReadme() {
    const title = (E.DATA.meta && E.DATA.meta.title) || "мой сайт";
    return [
      "# " + title,
      "",
      "Сайт собран конструктором. Открывай index.html или запусти сервер:",
      "",
      "    python3 -m http.server 6767",
      "",
      "и зайди на http://localhost:6767.",
      "",
      "## Файлы",
      "",
      "- data.js — весь текст, заметки, вкладки, команды и список окон;",
      "- shell.js / shell.css — окна, док, тема;",
      "- apps.js / apps.css — содержимое окон;",
      "- index.html — точка входа;",
      "- .github/workflows/deploy.yml — автоматический деплой на GitHub Pages.",
      "",
      "## Публикация на GitHub Pages",
      "",
      "1. Создай репозиторий на GitHub и загрузи эти файлы.",
      "2. В настройках репозитория (Settings -> Pages -> Build and deployment) выбери «GitHub Actions».",
      "3. При каждом коммите сайт автоматически публикуется.",
      "",
      "Правь data.js вручную или снова открой проект в конструкторе",
      "(project.json лежит рядом).",
      ""
    ].join("\n");
  }

  function buildProjectFile() {
    return JSON.stringify({
      format: "desktop-project",
      version: 1,
      savedAt: new Date().toISOString(),
      data: exportData()
    }, null, 2);
  }

  function buildDeployWorkflow() {
    return [
      "name: Deploy site to GitHub Pages",
      "",
      "on:",
      "  push:",
      "    branches: [main, master]",
      "  workflow_dispatch:",
      "",
      "permissions:",
      "  contents: read",
      "  pages: write",
      "  id-token: write",
      "",
      "concurrency:",
      "  group: 'pages'",
      "  cancel-in-progress: false",
      "",
      "jobs:",
      "  deploy:",
      "    environment:",
      "      name: github-pages",
      "      url: ${{ steps.deployment.outputs.page_url }}",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - name: Checkout",
      "        uses: actions/checkout@v4",
      "      - name: Setup Pages",
      "        uses: actions/configure-pages@v4",
      "      - name: Upload artifact",
      "        uses: actions/upload-pages-artifact@v3",
      "        with:",
      "          path: '.'",
      "      - name: Deploy to GitHub Pages",
      "        id: deployment",
      "        uses: actions/deploy-pages@v4",
      ""
    ].join("\n");
  }

  async function writeFile(dir, name, text) {
    const handle = await dir.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    await writable.write(text);
    await writable.close();
  }

  const crcTable = (function () {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let code = i;
      for (let k = 0; k < 8; k += 1) code = code & 1 ? 0xedb88320 ^ (code >>> 1) : code >>> 1;
      table[i] = code >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let code = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      code = crcTable[(code ^ bytes[i]) & 0xff] ^ (code >>> 8);
    }
    return (code ^ 0xffffffff) >>> 0;
  }

  function zipDate(now) {
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    return { time: time & 0xffff, date: date & 0xffff };
  }

  async function buildZip(files) {
    const encoder = new TextEncoder();
    const stamp = zipDate(new Date());
    const parts = [];
    const central = [];
    let offset = 0;

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const nameBytes = encoder.encode(file[0]);
      const data = file[1] instanceof Blob
        ? new Uint8Array(await file[1].arrayBuffer())
        : encoder.encode(file[1]);
      const crc = crc32(data);

      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, stamp.time, true);
      lv.setUint16(12, stamp.date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      local.set(nameBytes, 30);

      const cd = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, stamp.time, true);
      cv.setUint16(14, stamp.date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      cd.set(nameBytes, 46);

      parts.push(local, data);
      central.push(cd);
      offset += local.length + data.length;
    }

    const centralSize = central.reduce(function (sum, part) { return sum + part.length; }, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(parts.concat(central, [end]), { type: "application/zip" });
  }

  function downloadBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function dataUrlToAsset(dataUrl, baseName) {
    const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || "").trim());
    if (!m) return null;
    const rawExt = m[1].toLowerCase();
    const ext = rawExt === "jpeg" ? "jpg" : rawExt;
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return {
      path: "assets/" + baseName + "." + ext,
      blob: new Blob([bytes], { type: "image/" + (ext === "jpg" ? "jpeg" : ext) })
    };
  }

  async function collectLocalAssets(exportedData) {
    const out = { files: [], previewImage: undefined };
    const seen = new Set();
    const paths = [];

    function addPath(val) {
      const p = String(val || "").trim();
      if (!p || p.indexOf("..") >= 0) return;
      if (!/^assets\/[^/\\]+\.(png|jpe?g|webp|gif|svg|mp3|ogg|wav|m4a|pdf)$/i.test(p)) return;
      if (seen.has(p)) return;
      seen.add(p);
      paths.push(p);
    }

    const d = exportedData || {};
    const previewImg = d.meta && d.meta.preview && d.meta.preview.image;
    if (previewImg && /^data:image\//i.test(previewImg)) {
      const converted = dataUrlToAsset(previewImg, "preview");
      if (converted) {
        out.files.push([converted.path, converted.blob]);
        out.previewImage = converted.path;
      } else {
        out.previewImage = "";
      }
    } else {
      addPath(previewImg);
    }

    (Array.isArray(d.photos) ? d.photos : []).forEach(function (p) {
      if (p && p.src) addPath(p.src);
    });
    const tracks = d.music && Array.isArray(d.music.tracks) ? d.music.tracks : [];
    tracks.forEach(function (t) {
      if (t && t.cover) addPath(t.cover);
      if (t && t.src) addPath(t.src);
    });
    function walkFiles(node) {
      if (!node || typeof node !== "object") return;
      if (node.src) addPath(node.src);
      if (Array.isArray(node.children)) node.children.forEach(walkFiles);
    }
    if (d.files && d.files.root) walkFiles(d.files.root);

    (Array.isArray(d.windows) ? d.windows : []).forEach(function (win) {
      const blocks = win && win.page && Array.isArray(win.page.blocks) ? win.page.blocks : [];
      blocks.forEach(function (block) {
        if (!block || typeof block !== "object") return;
        if (block.avatar) addPath(block.avatar);
        if (Array.isArray(block.items)) {
          block.items.forEach(function (item) {
            if (!item || typeof item !== "object") return;
            if (item.image) addPath(item.image);
            if (item.src) addPath(item.src);
          });
        }
      });
    });

    for (let i = 0; i < paths.length; i += 1) {
      try {
        const response = await fetch(paths[i] + "?v=" + Date.now(), { cache: "no-store" });
        if (response.ok) out.files.push([paths[i], await response.blob()]);
      } catch (err) {
        /* недоступный ассет пропускаем */
      }
    }

    return out;
  }

  async function downloadFiles() {
    E.commit();
    await E.saveDraft();

    try {
      const exported = exportData();
      const assetPack = await collectLocalAssets(exported);
      const files = [
        ["index.html", buildIndexHtml(assetPack.previewImage)],
        ["data.js", buildDataFile()]
      ];

      const sources = ["shell.css", "apps.css", "shell.js", "apps.js"];
      const missing = [];

      for (let i = 0; i < sources.length; i += 1) {
        try {
          const response = await fetch(sources[i] + "?v=" + Date.now(), { cache: "no-store" });
          if (!response.ok) throw new Error("нет файла");
          files.push([sources[i], await response.text()]);
        } catch (err) {
          missing.push(sources[i]);
        }
      }

      files.push(["README.md", buildReadme()]);
      files.push(["project.json", buildProjectFile()]);
      files.push([".github/workflows/deploy.yml", buildDeployWorkflow()]);

      assetPack.files.forEach(function (entry) {
        files.push(entry);
      });

      if (missing.length) {
        E.setStatus("не читаются " + missing.join(", ") + ": открой сайт через сервер и повтори", "err");
        return;
      }

      downloadBlob("site.zip", await buildZip(files));
      E.setStatus("скачан site.zip: распакуй и открой index.html", "ok");
    } catch (err) {
      E.setStatus("не получилось собрать архив: " + (err && err.message ? err.message : String(err)), "err");
    }
  }

  async function saveToFolder() {
    E.commit();
    await E.saveDraft();

    if (!window.showDirectoryPicker) {
      await downloadFiles();
      return;
    }

    try {
      if (!E.state.folderHandle) {
        E.state.folderHandle = await window.showDirectoryPicker({ id: "desktop-site", mode: "readwrite" });
      }
      const handle = E.state.folderHandle;

      let exists = false;
      try {
        await handle.getFileHandle("index.html");
        exists = true;
      } catch (err) {
        exists = false;
      }

      if (exists) {
        const sure = await E.edConfirm("в папке уже есть index.html. заменить файлы сайта?", {
          title: "сохранение сайта",
          ok: "заменить",
          danger: false
        });
        if (!sure) return;
      }

      const sources = ["shell.css", "apps.css", "shell.js", "apps.js"];
      const texts = {};

      for (let i = 0; i < sources.length; i += 1) {
        const response = await fetch(sources[i] + "?v=" + Date.now(), { cache: "no-store" });
        if (!response.ok) throw new Error("не читается " + sources[i]);
        texts[sources[i]] = await response.text();
      }

      const exported = exportData();
      const assetPack = await collectLocalAssets(exported);

      await writeFile(handle, "index.html", buildIndexHtml(assetPack.previewImage));
      await writeFile(handle, "data.js", buildDataFile());

      for (let i = 0; i < sources.length; i += 1) {
        await writeFile(handle, sources[i], texts[sources[i]]);
      }

      await writeFile(handle, "README.md", buildReadme());
      await writeFile(handle, "project.json", buildProjectFile());

      try {
        const ghDir = await handle.getDirectoryHandle(".github", { create: true });
        const wfDir = await ghDir.getDirectoryHandle("workflows", { create: true });
        await writeFile(wfDir, "deploy.yml", buildDeployWorkflow());
      } catch (err) {
        /* создание папки workflows не блокирует сохранение */
      }

      try {
        await handle.getDirectoryHandle("assets", { create: true });
      } catch (err) {
        /* папка для картинок необязательна */
      }

      if (assetPack.files.length) {
        const assetsDir = await handle.getDirectoryHandle("assets", { create: true });
        for (let i = 0; i < assetPack.files.length; i += 1) {
          const name = assetPack.files[i][0].replace(/^assets\//, "");
          const fileHandle = await assetsDir.getFileHandle(name, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(assetPack.files[i][1]);
          await writable.close();
        }
      }

      E.setStatus("сайт сохранён в папку «" + handle.name + "»", "ok");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      E.setStatus("не получилось сохранить: " + (err && err.message ? err.message : String(err)), "err");
    }
  }

  function openProject() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";

    input.addEventListener("change", function () {
      const file = input.files && input.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onerror = function () {
        E.setStatus("не получилось прочитать файл проекта", "err");
      };
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result));
          const data = parsed && parsed.data ? parsed.data : parsed;
          if (!data || !Array.isArray(data.windows)) throw new Error("нет списка окон");
          const nextDraft = E.normalizeDraft(E.draftFromData(data));
          if (data.icons && typeof data.icons === "object") {
            if (!E.DATA.icons || typeof E.DATA.icons !== "object") E.DATA.icons = {};
            Object.keys(data.icons).forEach(function (k) {
              const raw = data.icons[k];
              if (typeof raw !== "string") return;
              const clean = E.sanitizeSvgSafe(raw);
              if (clean) E.DATA.icons[k] = clean;
            });
          }
          E.state.draft = nextDraft;
          E.state.activeTab = "project";
          E.commit();
          E.saveDraft();
          if (window.WindowManager && WindowManager.sync) WindowManager.sync();
          if (E.renderPanel) E.renderPanel();
          E.setStatus("проект открыт: «" + file.name + "»", "ok");
        } catch (err) {
          E.setStatus("файл не похож на проект", "err");
        }
      };
      reader.readAsText(file);
    });

    input.click();
  }

  E.exportData = exportData;
  E.buildIndexHtml = buildIndexHtml;
  E.downloadFiles = downloadFiles;
  E.saveToFolder = saveToFolder;
  E.openProject = openProject;
})();
