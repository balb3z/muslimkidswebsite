(() => {
  document.documentElement.dataset.staticSite = "ready";
  const emailAddress = "info@muslimskids.com";
  const loginUrl = "https://system.muslimskids.com/login";
  const quranBase = "/wp-content/plugins/quran-text-multilanguage/inc/quran/";
  const supportedLanguages = new Set([
    "albanian", "azerbaijani", "bengali", "bosnian", "bulgarian",
    "chinese", "czech", "dutch", "english", "francais", "german",
    "hindi", "indonesian", "italian", "kurdish", "malay", "norwegian",
    "persian", "portuguese", "romanian", "russian", "somali", "spanish",
    "swedish", "thai", "turkish", "urdu", "uzbek"
  ]);

  document.addEventListener("click", (event) => {
    const loginLink = event.target.closest(".menu-item-3725 > a");
    if (loginLink) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.assign(loginUrl);
      return;
    }

    const toggle = event.target.closest(".elementor-menu-toggle");
    if (!toggle) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    const widget = toggle.closest(".elementor-widget-nav-menu");
    const menu = widget?.querySelector("nav.elementor-nav-menu--dropdown.elementor-nav-menu__container");
    if (!menu) return;

    const willOpen = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(willOpen));
    menu.setAttribute("aria-hidden", String(!willOpen));
    menu.style.display = willOpen ? "block" : "none";
  }, true);

  document.addEventListener("submit", (event) => {
    const form = event.target.closest("form.wpforms-form");
    if (!form) return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const formId = form.dataset.formid || "contact";
    const subjects = {
      "538": "Website contact request",
      "790": "Newsletter signup request",
      "836": "Free trial request",
      "1275": "Tutor application"
    };
    const values = [];
    const seen = new Set();

    for (const field of form.querySelectorAll("input, select, textarea")) {
      if (field.disabled || ["hidden", "submit", "button"].includes(field.type)) continue;
      if (["checkbox", "radio"].includes(field.type) && !field.checked) continue;
      if (seen.has(field.name) && field.type === "radio") continue;
      seen.add(field.name);

      const wrapper = field.closest(".wpforms-field");
      const label = wrapper?.querySelector(".wpforms-field-label")?.textContent
        .replace("*", "").trim() || field.placeholder || field.name || "Field";
      const value = field.type === "file"
        ? Array.from(field.files || []).map((file) => file.name).join(", ")
        : field.value.trim();
      if (value) values.push(`${label}: ${value}`);
    }

    values.push(`Page: ${window.location.href}`);
    if (form.querySelector('input[type="file"]')) {
      values.push("Please attach the referenced file(s) to this email before sending.");
    }

    const subject = subjects[formId] || "Website enquiry";
    window.location.href = `mailto:${emailAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(values.join("\n\n"))}`;
  }, true);

  const initializeStaticSite = () => {
    for (const loginLink of document.querySelectorAll(".menu-item-3725 > a")) {
      loginLink.href = loginUrl;
    }

    for (const form of document.querySelectorAll("form.wpforms-form")) {
      initializeStaticForm(form);
      if (form.querySelector(".static-form-note")) continue;
      const note = document.createElement("p");
      note.className = "static-form-note";
      note.textContent = "Submitting opens your email app so you can send this information securely.";
      form.append(note);
    }

    initializeQuranReader();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeStaticSite, { once: true });
  } else {
    initializeStaticSite();
  }

  function initializeStaticForm(form) {
    const pages = Array.from(form.querySelectorAll(":scope .wpforms-page"));
    let currentPage = 0;

    const showPage = (pageIndex) => {
      currentPage = Math.max(0, Math.min(pageIndex, pages.length - 1));
      pages.forEach((page, index) => {
        page.style.display = index === currentPage ? "block" : "none";
      });

      const currentStep = form.querySelector(".wpforms-page-indicator-steps-current");
      if (currentStep) currentStep.textContent = String(currentPage + 1);
      const progress = form.querySelector(".wpforms-page-indicator-page-progress");
      if (progress) progress.style.width = `${((currentPage + 1) / pages.length) * 100}%`;
    };

    if (pages.length > 1) {
      showPage(0);
      form.addEventListener("click", (event) => {
        const next = event.target.closest(".wpforms-page-next");
        const previous = event.target.closest(".wpforms-page-prev");
        if (!next && !previous) return;
        event.preventDefault();

        if (next) {
          const invalidField = Array.from(pages[currentPage].querySelectorAll("input, select, textarea"))
            .find((field) => !field.disabled && !field.checkValidity());
          if (invalidField) {
            invalidField.reportValidity();
            return;
          }
          showPage(currentPage + 1);
        } else {
          showPage(currentPage - 1);
        }

        form.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    const uploader = form.querySelector(".wpforms-uploader");
    if (uploader) {
      const legacyInput = form.querySelector(".dropzone-input");
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.id = legacyInput?.id || `static-upload-${form.dataset.formid || "form"}`;
      fileInput.name = "attachment";
      fileInput.accept = ".pdf,.doc,.docx,.jpg,.jpeg,.png";
      fileInput.className = "static-file-input";
      uploader.replaceChildren(fileInput);
      legacyInput?.remove();
    }
  }

  async function initializeQuranReader() {
    const suraSelect = document.querySelector("#change_sura");
    const languageSelect = document.querySelector("#select_language");
    const result = document.querySelector("#result");
    if (!suraSelect || !languageSelect || !result) return;

    const cache = new Map();
    let metadata;
    let arabicLines;
    let currentSura = getSuraFromUrl() || 1;
    let currentLanguage = getLanguageFromUrl() || "english";

    suraSelect.value = Array.from(suraSelect.options)
      .find((option) => getSuraNumber(option.value) === currentSura)?.value || suraSelect.value;
    languageSelect.value = currentLanguage;

    suraSelect.addEventListener("change", () => {
      currentSura = getSuraNumber(suraSelect.value) || 1;
      renderQuran(true);
    });

    languageSelect.addEventListener("change", () => {
      currentLanguage = supportedLanguages.has(languageSelect.value)
        ? languageSelect.value
        : "english";
      renderQuran(true);
    });

    result.addEventListener("click", (event) => {
      const navigation = event.target.closest("[data-quran-navigation]");
      if (navigation) {
        const nextSura = currentSura + Number(navigation.dataset.quranNavigation);
        if (nextSura >= 1 && nextSura <= 114) {
          currentSura = nextSura;
          const option = Array.from(suraSelect.options)
            .find((item) => getSuraNumber(item.value) === currentSura);
          if (option) suraSelect.value = option.value;
          renderQuran(true);
        }
        return;
      }

      const audioLink = event.target.closest("[data-quran-audio]");
      if (audioLink) {
        event.preventDefault();
        const audio = result.querySelector("#static-quran-audio");
        if (audio) {
          audio.src = audioLink.href;
          audio.play().catch(() => {});
        }
      }
    });

    window.addEventListener("popstate", () => {
      currentSura = getSuraFromUrl() || 1;
      currentLanguage = getLanguageFromUrl() || "english";
      renderQuran(false);
    });

    await renderQuran(false);

    async function renderQuran(updateHistory) {
      result.setAttribute("aria-busy", "true");
      result.innerHTML = '<p class="static-quran-loading">Loading Quran text...</p>';

      try {
        if (!metadata || !arabicLines) {
          const [metadataResponse, arabicResponse] = await Promise.all([
            fetch(`${quranBase}data.xml`),
            fetch(`${quranBase}arabe.txt`)
          ]);
          if (!metadataResponse.ok || !arabicResponse.ok) throw new Error("Quran data is unavailable");

          const xml = new DOMParser().parseFromString(await metadataResponse.text(), "application/xml");
          metadata = Array.from(xml.querySelectorAll("suras > sura"));
          arabicLines = splitLines(await arabicResponse.text());
        }

        if (!cache.has(currentLanguage)) {
          const response = await fetch(`${quranBase}${currentLanguage}.txt`);
          if (!response.ok) throw new Error("Translation is unavailable");
          cache.set(currentLanguage, splitLines(await response.text()));
        }

        const sura = metadata[currentSura - 1];
        if (!sura) throw new Error("Sura is unavailable");
        const start = Number(sura.getAttribute("start"));
        const count = Number(sura.getAttribute("ayas"));
        const translationLines = cache.get(currentLanguage);
        const isRtlTranslation = ["kurdish", "persian", "urdu"].includes(currentLanguage);
        const verses = [];

        for (let index = 0; index < count; index += 1) {
          const verseNumber = index + 1;
          const audioUrl = `https://quran.s3.fr-par.scw.cloud/verset/ElGhamidi/${currentSura}/${verseNumber}.mp3`;
          const translation = (translationLines[start + index] || "")
            .replace(/^\uFEFF?\d+\|\d+\|/, "");
          verses.push(`
            <div class="aya vaya${verseNumber}" data-aya="${verseNumber}">
              <div class="quran reset_quran verset${verseNumber}">
                <a class="sm2_link" data-quran-audio href="${audioUrl}">
                  <span class="quranbadge quranbadge-info">${verseNumber}</span>
                </a>
                ${escapeHtml(arabicLines[start + index] || "")}
              </div>
              <div class="trans reset_trans trans${verseNumber}"${isRtlTranslation ? ' dir="rtl"' : ""}>
                ${escapeHtml(translation)}
              </div>
            </div>`);
        }

        result.innerHTML = `
          <div class="suraName">
            <div id="bloc_top_quran">
              <div id="bloc_name_sura" class="bloc_name_sura">
                <img class="PrevSourate" data-quran-navigation="-1" src="/wp-content/plugins/quran-text-multilanguage/inc/arrow_left.png" alt="Previous sura"${currentSura === 1 ? ' hidden' : ""}>
                <span id="sourateName">${escapeHtml(sura.getAttribute("tname") || "")}</span>
                <img class="NextSourate" data-quran-navigation="1" src="/wp-content/plugins/quran-text-multilanguage/inc/arrow_right.png" alt="Next sura"${currentSura === 114 ? ' hidden' : ""}>
              </div>
            </div>
            <div class="static-quran-audio"><audio id="static-quran-audio" controls preload="none"></audio></div>
          </div>
          ${verses.join("")}`;

        if (updateHistory) {
          const option = Array.from(suraSelect.options)
            .find((item) => getSuraNumber(item.value) === currentSura);
          const slug = option?.value.match(/sourate=([^&]+)/)?.[1] || currentSura;
          window.history.pushState({}, "", `?sourate=${encodeURIComponent(slug)}&lang=${encodeURIComponent(currentLanguage)}`);
        }
      } catch (error) {
        result.innerHTML = '<p class="static-quran-error">The Quran reader could not be loaded. Please refresh the page.</p>';
      } finally {
        result.removeAttribute("aria-busy");
      }
    }
  }

  function getSuraNumber(value) {
    return Number(value?.match(/(\d+)$/)?.[1]) || 0;
  }

  function getSuraFromUrl() {
    return getSuraNumber(new URLSearchParams(window.location.search).get("sourate"));
  }

  function getLanguageFromUrl() {
    const language = new URLSearchParams(window.location.search).get("lang");
    return supportedLanguages.has(language) ? language : "";
  }

  function splitLines(text) {
    return text.replace(/^\uFEFF/, "").split(/\r?\n/);
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }
})();
