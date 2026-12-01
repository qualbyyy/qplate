/* ============================================================
   editor/preview.js — полноэкранный предпросмотр готового сайта
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;

  let activeOverlay = null;

  function buildPreviewHtml() {
    E.commit();
    const exported = E.exportData();
    const baseHref = new URL("./", window.location.href).href;
    const baseTag = '  <base href="' + E.esc(baseHref) + '">';

    const safeJson = JSON.stringify(exported)
      .replace(/<\//g, "<\\/")
      .replace(/<!--/g, "<\\!--");

    const dataScript = "<script>window.__QPLATE_PREVIEW__ = true; window.DATA = " + safeJson + ";</" + "script>";

    let html = E.buildIndexHtml();
    html = html.replace("<head>", function () { return "<head>\n" + baseTag; });
    html = html.replace('<script src="data.js"></script>', function () { return dataScript; });
    return html;
  }

  function closePreview() {
    if (!activeOverlay) return;
    if (activeOverlay._onKey) {
      document.removeEventListener("keydown", activeOverlay._onKey, true);
    }
    const prevFocus = activeOverlay._prevFocus;
    activeOverlay.remove();
    activeOverlay = null;
    if (prevFocus && typeof prevFocus.focus === "function" && prevFocus.isConnected) {
      prevFocus.focus();
    }
  }

  function openPreview() {
    closePreview();

    const el = E.el;
    const prevFocus = document.activeElement;
    let mode = "desktop";

    const overlay = el("div", "ed-preview-overlay");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "предпросмотр сайта");
    overlay._prevFocus = prevFocus;

    const bar = el("div", "ed-preview-bar");
    bar.appendChild(el("span", "ed-preview-title", "предпросмотр готового сайта"));

    const seg = el("div", "ed-seg");
    const desktopBtn = el("button", "active", "пк");
    desktopBtn.type = "button";
    const mobileBtn = el("button", "", "телефон · 390px");
    mobileBtn.type = "button";
    seg.appendChild(desktopBtn);
    seg.appendChild(mobileBtn);

    const right = el("div", "ed-preview-actions");
    const refreshBtn = el("button", "ed-btn", "обновить");
    refreshBtn.type = "button";
    const closeBtn = el("button", "ed-btn ed-btn-danger", "закрыть");
    closeBtn.type = "button";

    right.appendChild(seg);
    right.appendChild(refreshBtn);
    right.appendChild(closeBtn);
    bar.appendChild(right);

    const stage = el("div", "ed-preview-stage");
    const frame = document.createElement("iframe");
    frame.className = "ed-preview-frame";
    frame.title = "предпросмотр сайта";
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-downloads");
    frame.srcdoc = buildPreviewHtml();

    stage.appendChild(frame);
    overlay.appendChild(bar);
    overlay.appendChild(stage);

    function setMode(next) {
      mode = next;
      desktopBtn.classList.toggle("active", mode === "desktop");
      mobileBtn.classList.toggle("active", mode === "mobile");
      frame.classList.toggle("is-mobile", mode === "mobile");
      stage.classList.toggle("is-mobile", mode === "mobile");
    }

    desktopBtn.addEventListener("click", function () { setMode("desktop"); });
    mobileBtn.addEventListener("click", function () { setMode("mobile"); });
    refreshBtn.addEventListener("click", function () {
      frame.srcdoc = buildPreviewHtml();
    });
    closeBtn.addEventListener("click", closePreview);

    stage.addEventListener("mousedown", function (ev) {
      if (ev.target === stage) closePreview();
    });

    function onKey(ev) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closePreview();
      }
    }
    overlay._onKey = onKey;
    document.addEventListener("keydown", onKey, true);

    document.body.appendChild(overlay);
    activeOverlay = overlay;
    closeBtn.focus();
  }

  E.openPreview = openPreview;
  E.closePreview = closePreview;
})();
