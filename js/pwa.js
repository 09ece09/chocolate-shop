/* PWA registration and cross-platform Install App prompt (Android & iPhone). */
(function () {
  var deferredPrompt = null;

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }

  function isIOS() {
    var ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isMobile() {
    return isIOS() || /Android|Mobile/i.test(navigator.userAgent || "");
  }

  function setInstallButtonsVisible(visible) {
    document.querySelectorAll("[data-install-app]").forEach(function (btn) {
      btn.hidden = !visible;
    });
  }

  function closeInstallGuide() {
    var modal = document.getElementById("pwa-install-modal");
    if (modal) modal.remove();
    document.body.classList.remove("lock");
  }

  function openInstallGuide() {
    closeInstallGuide();
    var ios = isIOS();
    var stepsHtml = ios
      ? '<ol class="pwa-steps">' +
        '<li>Tap the <strong>Share</strong> button <span aria-hidden="true">⬆️</span> at the bottom of Safari.</li>' +
        '<li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>' +
        '<li>Tap <strong>Add</strong> — the <strong>MH Chocolate</strong> icon will appear on your iPhone home screen.</li>' +
        '</ol>'
      : '<ol class="pwa-steps">' +
        '<li>Tap the browser menu button (<strong>⋮</strong>) at the top-right corner.</li>' +
        '<li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>' +
        '<li>Tap <strong>Install</strong> to place the <strong>MH Chocolate</strong> icon on your home screen.</li>' +
        '</ol>';

    var wrap = document.createElement("div");
    wrap.id = "pwa-install-modal";
    wrap.className = "modal";
    wrap.innerHTML =
      '<div class="sheet pwa-sheet" role="dialog" aria-modal="true" aria-labelledby="pwa-install-title">' +
      '  <button type="button" class="close" data-pwa-close aria-label="Close">×</button>' +
      '  <div class="pwa-sheet-head">' +
      '    <img src="assets/images/icon-192.png" alt="M.H Chocolate Shop app icon" width="56" height="56" class="pwa-sheet-icon">' +
      '    <div>' +
      '      <p class="eyebrow">INSTALL APP</p>' +
      '      <h2 id="pwa-install-title">Add to Home Screen</h2>' +
      '    </div>' +
      '  </div>' +
      '  <p class="sheet-lead">Open M.H Chocolate Shop directly from your phone home screen with one tap — no need to type the URL again.</p>' +
      stepsHtml +
      '  <button type="button" class="btn full" data-pwa-close>Got it</button>' +
      '</div>';

    wrap.addEventListener("click", function (event) {
      if (event.target === wrap || event.target.closest("[data-pwa-close]")) {
        closeInstallGuide();
      }
    });

    document.body.appendChild(wrap);
    document.body.classList.add("lock");
  }

  function handleInstallClick() {
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      promptEvent.prompt();
      promptEvent.userChoice.then(function (choice) {
        if (choice && choice.outcome === "accepted") {
          setInstallButtonsVisible(false);
        }
      }).catch(function () {});
      return;
    }
    openInstallGuide();
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").then(function (reg) {
        if (reg && typeof reg.update === "function") {
          reg.update().catch(function () {});
          document.addEventListener("visibilitychange", function () {
            if (document.visibilityState === "visible") {
              reg.update().catch(function () {});
            }
          });
        }
      }).catch(function () {});
    });
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    if (!isStandalone()) setInstallButtonsVisible(true);
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    setInstallButtonsVisible(false);
    closeInstallGuide();
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (!isStandalone() && (isIOS() || isMobile())) {
      setInstallButtonsVisible(true);
    }
    document.body.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-install-app]");
      if (trigger) handleInstallClick();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && document.getElementById("pwa-install-modal")) {
        closeInstallGuide();
      }
    });
  });
})();
