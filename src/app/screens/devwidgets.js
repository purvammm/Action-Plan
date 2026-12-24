/* devwidgets.js · #/dev/widgets: every visualiser engine with its example input, for testing
 * and screenshots. Not linked from navigation (like #/dev/ui).
 *   #/dev/widgets                          the first built engine, in Predict mode
 *   #/dev/widgets?e=array/prefix-count     one engine; &mode=explore starts in Explore mode
 *   #/dev/widgets?e=…&input={"nums":[1,2]} one engine with a custom input (JSON or loose JSON)
 *   #/dev/widgets?all=1                    every built engine on one page
 * Below the widget: the event log (what onEvent receives) and a table of the whole catalogue,
 * built and not built. Reference: docs/WIDGETS.md §10. */
(function () {
  "use strict";
  const DSA = window.DSA;
  if (!DSA || !DSA.router || typeof DSA.router.register !== "function") return;   // no app shell: the harness covers this case
  const U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;

  function catalogue() {
    const W = DSA.widgets;
    const list = (W && W.catalogue && W.catalogue()) || (DSA.C && DSA.C.widgets) || [];
    const rows = [];
    for (const w of list) for (const e of w.engines || []) rows.push({ family: w, engine: e, key: w.id + "/" + e.id, built: !!(W && W.engines && W.engines[w.id + "/" + e.id]) });
    if (W && W.engines) for (const key of Object.keys(W.engines)) if (!rows.some(r => r.key === key)) {
      const [wid, eid] = key.split("/");
      rows.push({ family: { id: wid, name: wid }, engine: { id: eid, input: W.engines[key].spec.format || "", desc: W.engines[key].spec.title }, key, built: true });
    }
    return rows;
  }
  const short = v => { const t = JSON.stringify(v); return t && t.length > 90 ? t.slice(0, 88) + "…" : t || ""; };

  function render(root, args, ctx) {
    const W = DSA.widgets;
    const head = ui.pageHead({
      crumbs: [{ label: "Component gallery", href: "#/dev/ui" }, { label: "Visualisers" }],
      eyebrow: "Development build",
      title: "Visualiser gallery",
      lead: html`Every visualiser engine with its example input. Each engine mirrors a Java method in <code>practice/widgets/</code>, and <code>node tools/verify-widgets.mjs</code> checks that both record the same steps.`
    });
    if (!W || !W.mount) {
      root.innerHTML = String(html`${head}${ui.empty({ icon: "alert", level: 2, title: "The widget framework is not in this build", msg: "src/app/widgets/_framework.js did not load." })}`);
      return;
    }
    const rows = catalogue();
    const built = rows.filter(r => r.built);
    const params = ctx.params || {};
    const all = params.all === "1";
    const key = built.some(r => r.key === params.e) ? params.e : built.length ? built[0].key : null;
    const mode = params.mode === "explore" ? "explore" : "predict";
    let input;
    let inputError = null;
    if (params.input) {
      const r = W.parseLoose(params.input);
      if (r.ok) input = r.value; else inputError = r.error;
    }
    const families = [];
    for (const r of rows) if (!families.some(f => f.id === r.family.id)) families.push(r.family);
    const options = families.map(f => {
      const items = built.filter(r => r.family.id === f.id);
      return items.length ? `<optgroup label="${U.esc(f.name)}">${items.map(r => `<option value="${U.esc(r.key)}"${r.key === key ? " selected" : ""}>${U.esc(r.key)}</option>`).join("")}</optgroup>` : "";
    }).join("");
    const steps = r => { try { const t = W.trace(r.key, W.engines[r.key].spec.example); return t.ok ? t.steps.length : "invalid example"; } catch (e) { return "error"; } };
    const table = ui.table({
      caption: "Built engines with their example inputs",
      compact: true,
      maxHeight: "none",
      columns: [
        { key: "key", label: "Engine", rowHeader: true, render: r => html`<a class="nowrap" href="#/dev/widgets?e=${r.key}">${r.key}</a>` },
        { key: "desc", label: "What it shows", render: r => r.engine.desc || "" },
        { key: "input", label: "Input format", render: r => html`<code>${r.engine.input || ""}</code>` },
        { key: "example", label: "Example input", render: r => html`<code>${short(W.engines[r.key].spec.example)}</code>` },
        { key: "steps", label: "Steps", num: true, render: r => String(steps(r)) }
      ],
      rows: built
    });
    const pending = families.map(f => ({ f, ids: rows.filter(r => r.family.id === f.id && !r.built).map(r => r.engine.id) })).filter(x => x.ids.length);
    root.innerHTML = String(html`${head}
      <section class="dw-pick" aria-label="Choose a visualiser">
        <div class="dw-controls">
          <div class="field dw-field"><label class="label" for="dw-engine">Engine</label><div class="select-wrap"><select class="select" id="dw-engine" data-testid="devwidgets-select">${raw(options)}</select>${ui.icon("chevron")}</div></div>
          ${ui.segmented({ name: "dw-mode", legend: "Start in", options: [{ value: "predict", label: "Predict" }, { value: "explore", label: "Explore" }], value: mode, size: "sm" })}
          <p class="dw-links">${all ? html`<a href="#/dev/widgets?e=${key || ""}">Show one engine</a>` : html`<a href="#/dev/widgets?all=1" data-testid="devwidgets-all">Show every engine</a>`} · ${built.length} of ${rows.length} engines built</p>
        </div>
        ${inputError ? ui.callout("warn", html`<p>The <code>input</code> parameter is not valid: ${inputError}. The example input is used instead.</p>`) : ""}
      </section>
      <div class="dw-mounts" data-testid="devwidgets-mount"></div>
      <section class="section" aria-labelledby="dw-events-h">
        <h2 class="section-title" id="dw-events-h">Events</h2>
        <p class="muted small">What a host receives from <code>onEvent</code>, newest first. Lessons count predictions in <code>widgetLog</code> and send misses to the retry queue.</p>
        <ol class="dw-events" data-testid="devwidgets-events" aria-live="off"></ol>
      </section>
      <section class="section" aria-labelledby="dw-cat-h">
        <h2 class="section-title" id="dw-cat-h">The catalogue</h2>
        ${table}
        ${pending.length ? html`<h3 class="dw-pending-h">Not built yet (${rows.length - built.length})</h3><ul class="dw-pending">${pending.map(x => html`<li><b>${x.f.name}</b> (<code>${x.f.id}</code>): ${x.ids.join(", ")}</li>`)}</ul>` : ""}
      </section>`);
    const mounts = root.querySelector(".dw-mounts");
    const log = root.querySelector(".dw-events");
    const handles = [];
    window.__dwEvents = [];
    const onEvent = e => {
      window.__dwEvents.push(e);
      const li = document.createElement("li");
      li.textContent = `${e.key} · ${e.type}${e.type === "prediction" ? ` · step ${e.step + 1} · ${e.correct ? "right" : "wrong"} (gave ${JSON.stringify(e.given)}, expected ${JSON.stringify(e.answer)})` : e.type === "complete" ? ` · ${e.right} of ${e.total} right` : e.type === "mode" ? ` · ${e.mode}` : ""}`;
      log.insertBefore(li, log.firstChild);
      while (log.children.length > 60) log.removeChild(log.lastChild);
    };
    const mountOne = (k, opts) => {
      const box = document.createElement("div");
      box.className = "dw-mount";
      box.setAttribute("data-engine", k);
      mounts.appendChild(box);
      const [widget, engine] = k.split("/");
      handles.push(W.mount(box, Object.assign({ widget, engine, mode, onEvent }, opts)));
    };
    if (all) {
      for (const f of families) {
        const items = built.filter(r => r.family.id === f.id);
        if (!items.length) continue;
        const h = document.createElement("h2");
        h.className = "section-title dw-family";
        h.textContent = f.name;
        mounts.appendChild(h);
        for (const r of items) mountOne(r.key, { headingLevel: 3 });
      }
    } else if (key) mountOne(key, { headingLevel: 2, input });
    else mounts.innerHTML = String(ui.empty({ icon: "code", level: 2, title: "No engines yet", msg: "Register one with DSA.widgets.engine(…)." }));
    window.__dwHandles = handles;

    U.on(root, "change", "#dw-engine", (e, sel) => DSA.router.go(`#/dev/widgets?e=${sel.value}&mode=${root.querySelector('input[name="dw-mode"]:checked').value}`), { signal: ctx.signal });
    U.on(root, "change", 'input[name="dw-mode"]', (e, r) => {
      if (all) { for (const h of handles) h.setMode(r.value); return; }
      DSA.router.go(`#/dev/widgets?e=${key}&mode=${r.value}`);
    }, { signal: ctx.signal });
    return () => { for (const h of handles) h.destroy(); window.__dwHandles = null; };
  }

  DSA.router.register("dev/widgets", render, { title: "Visualiser gallery", nav: null });
})();
