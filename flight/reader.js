(() => {
  const projects = window.DEESC_PROJECTS;
  const dialogTemplate = document.querySelector("#gallery-dialog");
  const archive = document.querySelector("#project-records");
  const byId = new Map(projects.map((project) => [project.id, project]));
  const anchors = {
    "modular-drone-platform": "airframe-notes",
    "hitl-test-platform": "field-notes",
    "aeris-speed-platform": "aeris-notes",
  };

  function render(host, project) {
    // Each dossier has local gallery controls and local fragment IDs.
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = "flight/dossier.css";
    const mount = document.createElement("div");
    mount.className = "mount";
    root.append(style, mount, dialogTemplate.content.cloneNode(true));
    window.DEESC_RENDER_CASE(project, mount, root);
    for (const link of mount.querySelectorAll("a[href]")) {
      const url = new URL(link.href);
      if (url.origin !== location.origin) continue;
      const name = url.pathname.split("/").pop();
      if (name === "project.html" && byId.has(url.searchParams.get("id"))) {
        const id = url.searchParams.get("id");
        link.href = "#" + (anchors[id] || id);
      } else if (name === "about.html") {
        link.href = url.hash === "#contact" ? "#contact" : "#studio";
      }
    }
    // Native fragment navigation cannot see IDs inside a shadow tree.
    root.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (
        !link ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const href = link.getAttribute("href");
      if (!href?.startsWith("#")) return;
      const section = root.getElementById(href.slice(1));
      if (!section) return;
      event.preventDefault();
      section.scrollIntoView({ block: "start" });
    });
  }

  document
    .querySelectorAll("[data-case]")
    .forEach((host) => render(host, byId.get(host.dataset.case)));
  const catalogue = projects
    .filter((p) => p.group !== "selected")
    .sort(
      (a, b) => (a.group === "people" ? 0 : 1) - (b.group === "people" ? 0 : 1),
    );
  const jump = document.createElement("select");
  jump.setAttribute("aria-label", "Jump to an archived project");
  jump.append(new Option("Jump to a project…", ""));
  document.querySelector(".archive-head").append(jump);
  for (const project of catalogue) {
    const host = document.createElement("article");
    host.id = project.id;
    host.className = "dossier compact";
    host.dataset.case = project.id;
    host.setAttribute("aria-label", project.title);
    archive.append(host);
    jump.append(new Option(project.title, project.id));
    render(host, project);
  }
  jump.addEventListener("change", () => {
    if (jump.value) location.hash = jump.value;
    jump.selectedIndex = 0;
  });
})();
