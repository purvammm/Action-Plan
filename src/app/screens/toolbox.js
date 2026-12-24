/* toolbox.js · #/toolbox, the Java toolbox: the sections of COURSE.reference.toolbox
 * ([{ id, title, html }]: the collections cost table, the pitfalls, fast I/O templates, harness
 * instructions) and the command groups of COURSE.reference.commands ([{ title, items: [{ cmd,
 * what }] }]), each command with a copy button. Until the toolbox is written, the commands for
 * running the course's harnesses (the same ones the problem page shows) are listed. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  const HARNESS = [{ title: "Running the harnesses", builtIn: true, items: [
    { cmd: "java -version", what: "Check that JDK 21 or newer is installed." },
    { cmd: "java --source 21 P0560.java", what: "Run a problem's single-file harness: visible, hidden and performance tests, then one RESULT line to paste into the problem page." },
    { cmd: "java -DlimitFactor=2 --source 21 P0560.java", what: "The same with doubled time limits, for a slow or busy machine." },
    { cmd: "java --source 21 StressP0560.java 7 400", what: "The stress test: your method against a brute force on 400 random inputs from seed 7. It prints the first failing input and its seed." },
    { cmd: "bash run-tests.sh", what: "Judge-style problems (unzip the package first) in WSL, macOS or Linux: compiles Main.java with --release 21 and runs every test with a time limit." },
    { cmd: "powershell -ExecutionPolicy Bypass -File run-tests.ps1", what: "The same judge-style runner in Windows PowerShell." }
  ] }];

  function render(root, args, ctx) {
    const ref = DSA.C.reference && !Array.isArray(DSA.C.reference) ? DSA.C.reference : {};
    const sections = (Array.isArray(ref.toolbox) ? ref.toolbox : []).filter(s => s && s.title);
    const authored = (Array.isArray(ref.commands) ? ref.commands : []).filter(g => g && g.title && (g.items || []).length);
    const groups = authored.length ? authored : HARNESS;
    const toc = sections.map((s, i) => ({ id: "tb-" + (s.id || i), label: s.title })).concat(groups.map((g, i) => ({ id: "tb-cmd-" + i, label: g.title })));
    root.innerHTML = String(html`<div class="tb-page" data-testid="toolbox">
      ${ui.pageHead({ crumbs: [{ label: "Reference", href: "#/reference" }, { label: "Java toolbox" }], title: "Java toolbox", lead: "The Java you need for DSA in one place: what each collection call costs, the traps, fast input and output, and how to run the harnesses." })}
      ${sections.length ? sections.map((s, i) => html`<section class="section tb-sec" id="tb-${s.id || i}" aria-labelledby="tb-${s.id || i}-h"><h2 id="tb-${s.id || i}-h" tabindex="-1">${s.title}</h2><div class="prose prose-wide">${raw(s.html || "")}</div></section>`)
        : ui.callout("info", html`<p class="mb-0">The toolbox sections (the collections cost table, the pitfalls and the fast I/O templates) are not in this build yet. The harness commands below work today.</p>`, { title: "Being written" })}
      ${groups.map((g, i) => html`<section class="section tb-sec" id="tb-cmd-${i}" aria-labelledby="tb-cmd-${i}-h"><h2 id="tb-cmd-${i}-h" tabindex="-1">${g.title}</h2>
        ${g.builtIn ? html`<p class="small muted">Replace <code>P0560</code> with the problem id shown on its page.</p>` : ""}
        <ul class="tb-cmds">${g.items.map(it => html`<li class="tb-cmd"><div class="tb-cmd-line"><code class="tb-cmd-text">${it.cmd}</code><button type="button" class="btn btn-ghost btn-sm" data-copy="${it.cmd}" aria-label="Copy the command: ${it.cmd}">${ui.icon("copy")}<span>Copy</span></button></div>${it.what ? html`<p class="tb-cmd-what">${L.rich(it.what)}</p>` : ""}</li>`)}</ul></section>`)}
    </div>`);
    DSA.shell.setToc(toc);
    ctx.title("Java toolbox");
  }
  DSA.router.register("toolbox", render, { nav: "reference", title: "Java toolbox" });
})();
