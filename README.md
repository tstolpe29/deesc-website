# DEESC

Electronics and embedded-systems portfolio, hosted at https://deescproto.com.

## Pages

- `index.html`: the looping hardware tour, complete project notes, portfolio archive and studio information.
- `people.html`: Finch Voice Assistant and Haptic Reminder.
- `projects.html`: short explanations of smaller projects, followed by the Pickmin arcade link.
- `pickmin/`: Pickmin Goes to Iraq, a standalone mobile-friendly maze arcade game with touch and keyboard controls. It uses local static assets and needs no build step.
- `about.html`: engineering background, capabilities and contact links.
- `project.html?id=...`: project notes, documents and keyboard-accessible photo galleries.
- `agent-chat.html`: DEESC Agent Chat overview and entry to the existing private workspace. One message goes to selected agents; a combined answer and the original discussion stay in one conversation.
- `optional-tools.html`: the preserved browser brief builder, comparison canvas and earlier recorded review. These are optional, separate tools rather than the main chat workflow.

## Editing

GitHub Pages serves the checked-in static files. The home page renders the original drone, HITL and board models alongside the AERIS aircraft, handset and four PCB models with Three.js. The same project renderer powers both the inline notes and the individual project URLs. Its editable scene code lives in `flight-src/`. After editing it, run `npm ci` and `npm run build` in that directory to regenerate the browser bundles in `flight/`. The WebP stills provide corresponding desktop and mobile views for all twelve hardware scenes when WebGL is unavailable. Shared project records are in `projects-data.js`; the listing pages contain their own HTML for immediate loading. Update both when changing a project summary. Shared styling is in `styles.css`.

Keep `CNAME` unchanged to preserve the custom domain. Root-level `photo-*.webp` files are optimized portfolio photos. The original galleries and engineering documents remain in `assets/`.

Project states distinguish working hardware, active development and design targets. The lead photo uses a studio background treatment; the project galleries include original bench and design imagery.

## Local preview

Serve this folder with any static web server. For example: `python -m http.server 8765`.

Run the dependency-free public-page checks with `node --test tests/*.test.mjs`. They check the chat destination, navigation, CSP-compatible local assets and retained optional tools. The public landing does not run model calls or offer customer registration; the workspace requires its existing private access.

The gallery supports keyboard navigation with Left/Right and Escape. The mobile navigation, semantic headings, skip link and reduced-motion styles are included in the site.

## AERIS speed-drone study

The opening scene now includes the AERIS Rev B aircraft beside the existing drone and HITL board. Six additional scroll chapters show its airframe, flight controller, 4-in-1 ESC, assembled handset, remote mainboard and receiver carrier. The existing orbit, pause, reduced-motion, reading-rail and return-to-opening behavior applies to the expanded tour. The scene navigation scrolls horizontally on smaller displays.

The AERIS dossier is inline at `#aeris-notes` and available separately at `project.html?id=aeris-speed-platform`. It includes CAD views, the four PCB descriptions, original-source attribution and downloadable engineering files. These are engineering prototypes: physical testing, ESC firmware qualification and remaining FC/ESC review findings are outstanding; top speed is unverified.

`assets/downloads/AERIS5-RevB-electronics.zip` contains the four KiCad projects, libraries, firmware, BOMs and review notes. Redundant third-party vendor datasheet caches are omitted; source references and all project dependencies are retained. The mechanical ZIP contains the parametric source, STEP, printable STL, cutting DXF, assembly drawings and mechanical BOM. The BOM ZIP gathers the system, mechanical and four PCB lists. The two drawing/build PDFs also have direct links. These downloads are subsets of the frozen Rev B package, so its whole-package checksum manifest is not included.

Web models are display derivatives of the engineering CAD, not fabrication geometry. Propeller blade representations are illustrative; the engineering model's swept-volume reservations are omitted from the display. Source assets and export notes are in `flight/`; rebuild JavaScript with `npm ci` followed by `npm run build` in `flight-src/`.

## November 2, 2026 update

The drone and HITL project pages now include hardware architecture, signal paths, software flow and verification examples. The HITL page opens with the supplied 3D PCB render and uses the same image first in its gallery. `case-study.css` styles the added sections. The routing explorer is an illustration and does not connect to hardware.

The HITL page leads with alternating numbered bench-photo, AI motor-tuning and Ethernet sections. Its network evidence includes original Wireshark screenshots, a small packet-capture excerpt, a nine-profile CSV and a JSON summary. The final diagnostic matrix passed application checks; the page also records TCP connection resets/retries and distinguishes CPU/SPI clock speeds from Ethernet link rate. The capture excerpt includes board-related ARP/ICMP traffic from outside the final matrix; frame numbers differ from the original screenshots.

The AI-assisted motor section cites the completed 89-job tuning session and its lookup-table check, current trips and speed-ripple limitations. Its JSON summary describes the division between trial planning, Python checks and local ESC commutation. No physical hardware is controlled by this website.

The supplied PDB, FMU, motor-drive and encoder schematics were used only to explain the system. They are not included in this package. The new public document, `assets/docs/HITL-schematic-sheets.pdf`, contains the supplied eight-page HITL draft with personal author names removed. Existing documents for unrelated portfolio projects are retained.

When deploying, replace the site contents with this package while preserving any hosting configuration outside it. If applying an overlay to an existing checkout, also remove `assets/projects/modular-drone-platform/04.png`: this old circuit-diagram image has been removed from the updated site. Keep `CNAME` unchanged. This package does not itself update the live website.

## November 25, 2026 update

The HITL page's design documents now include the board's source files as downloads:
`assets/downloads/HITL-KiCad-source.zip` (a KiCad 10 project converted from the Altium design: seven schematic
sheets, the six-layer board with 3D models, symbol and footprint libraries, plots and conversion notes) and
`assets/downloads/HITL-Altium-source.zip` (the Altium project file, schematic sheets, board and library sources;
no history, logs or fabrication outputs). The project supervisor's name is removed from the cover sheet in both
packages; the designer's and checker's names remain. `project.js` renders a document entry that has
`"download": true` as a download link with its `kind` label; other entries stay PDF links.

## November 27, 2026 update

The whole site now uses the warm light look first made for the Agent Chat page: cream background, near-black text, pill navigation and buttons, rounded photos and cards. The four shared stylesheets (`styles.css`, `case-study.css`, `decision-base.css`, `decision-canvas.css`) were converted colour by colour according to use (text, surface, line); each ends with a short "Warm light theme" block that shapes the components. Areas drawn over photographs (the home page hero, photo captions, the photo viewer) stay dark on purpose so pictures and their labels remain readable. The name shown on the pages is DEESC, and the tab icon is `assets/brand/deesc-icon.png`.

## November 29, 2026 update

The email address now appears once on each page, in small type as the last line of the footer. The large contact blocks are removed: the home page's contact section, the "Get in touch" footer block on the other pages, and the email entry in the About page's contact panel. On the home page, the menu's "Get in touch" link and any `about.html#contact` link jump to that footer line (`id="contact"`).
