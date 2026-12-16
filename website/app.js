(function () {
  const ZH = window.KDEV_ZH || {};
  const EN = {
    "ui.copy": "Copy", "ui.copied": "Copied", "ver.name": "Name", "ver.value": "Version", "ver.kind": "Kind", "ver.reason": "Why",
    "ver.kind.platform": "Platform", "ver.kind.toolchain": "Toolchain", "ver.kind.build": "Build", "ver.kind.library": "Library", "ver.kind.test": "Test",
  };
  // English text is the page itself: remember it so we can switch back.
  document.querySelectorAll("[data-i18n]").forEach((el) => { EN[el.dataset.i18n] ??= el.innerHTML; });

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  let lang = store.get("kdev-lang") || (/^zh/i.test(navigator.language || "") ? "zh" : "en");
  const t = (key) => (lang === "zh" ? ZH[key] : EN[key]) ?? EN[key] ?? key;

  function applyLang() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = t(el.dataset.i18n);
      if (v != null) el.innerHTML = v;
    });
    document.querySelectorAll(".i18n-img").forEach((img) => { img.src = lang === "zh" ? img.dataset.srcZh : img.dataset.srcEn; });
    document.querySelectorAll("[data-href-zh]").forEach((a) => {
      a.dataset.hrefEn ??= a.getAttribute("href");
      a.setAttribute("href", lang === "zh" ? a.dataset.hrefZh : a.dataset.hrefEn);
    });
    document.getElementById("lang-toggle").textContent = lang === "zh" ? "EN" : "中文";
    renderVersions();
  }

  document.getElementById("lang-toggle").addEventListener("click", () => {
    lang = lang === "zh" ? "en" : "zh";
    store.set("kdev-lang", lang);
    applyLang();
  });

  // Theme: follows the system until the user picks one.
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const root = document.documentElement;
    const current = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    root.dataset.theme = current === "dark" ? "light" : "dark";
    store.set("kdev-theme", root.dataset.theme);
  });

  // Copy buttons.
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    navigator.clipboard?.writeText(btn.dataset.copy).then(() => {
      btn.textContent = t("ui.copied");
      btn.classList.add("done");
      setTimeout(() => { btn.textContent = t("ui.copy"); btn.classList.remove("done"); }, 1500);
    });
  });

  // Tabs.
  function wireTabs(root) {
    const tabs = root.querySelectorAll(":scope > .tablist [role=tab]");
    const panels = root.querySelectorAll(":scope > [data-panel], :scope > .versions-panels > [data-panel]");
    tabs.forEach((tab) => tab.addEventListener("click", () => {
      tabs.forEach((x) => x.setAttribute("aria-selected", String(x === tab)));
      panels.forEach((p) => { p.hidden = p.dataset.panel !== tab.dataset.tab; });
    }));
  }
  document.querySelectorAll("[data-tabs]:not(#versions-tabs)").forEach(wireTabs);

  // Global install vs. npx: swaps every MCP snippet at once.
  let variant = store.get("kdev-mcp-variant") || "global";
  function applyVariant() {
    document.querySelectorAll("[data-variant]").forEach((el) => { el.hidden = el.dataset.variant !== variant; });
    document.querySelectorAll("[data-variant-pick]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.variantPick === variant)));
  }
  document.querySelectorAll("[data-variant-pick]").forEach((b) => b.addEventListener("click", () => {
    variant = b.dataset.variantPick;
    store.set("kdev-mcp-variant", variant);
    applyVariant();
  }));
  applyVariant();

  // Versions, generated from templates/*/template.json at build time (versions.json).
  let versions = null;
  let selected = "android";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function renderVersions() {
    if (!versions) return;
    const root = document.getElementById("versions-tabs");
    const list = root.querySelector(".tablist");
    const panels = root.querySelector(".versions-panels");
    list.innerHTML = versions.map((p) => `<button role="tab" aria-selected="${p.platform === selected}" data-tab="${p.platform}">${esc(p.displayName)}</button>`).join("");
    panels.innerHTML = versions.map((p) => `
      <div data-panel="${p.platform}" ${p.platform === selected ? "" : "hidden"}>
        <p class="vt-pkg"><code>${esc(p.package)}@${esc(p.version)}</code></p>
        <div class="table-wrap"><table>
          <thead><tr><th>${t("ver.name")}</th><th>${t("ver.value")}</th><th>${t("ver.kind")}</th><th>${t("ver.reason")}</th></tr></thead>
          <tbody>${p.versions.map((v) => `<tr><td>${esc(v.name)}</td><td><code>${esc(v.value)}</code></td><td class="vt-kind">${t("ver.kind." + v.kind)}</td><td class="vt-reason">${esc(v.reason)}</td></tr>`).join("")}</tbody>
        </table></div>
      </div>`).join("");
    list.querySelectorAll("[role=tab]").forEach((tab) => tab.addEventListener("click", () => { selected = tab.dataset.tab; renderVersions(); }));
  }
  fetch("versions.json")
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((data) => {
      versions = data;
      document.getElementById("versions-fallback").hidden = true;
      renderVersions();
    })
    .catch(() => { /* keep the fallback link */ });

  applyLang();
})();
