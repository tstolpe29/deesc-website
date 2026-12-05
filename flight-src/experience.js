const stage = document.querySelector(".stage");
const journey = document.querySelector(".journey");
const world = document.querySelector(".world");
const chapters = [...document.querySelectorAll(".chapter")];
const links = [...document.querySelectorAll(".sequence a")];
const sequenceNav = document.querySelector(".sequence nav");
const progressBar = document.querySelector(".progress i");
const motionButton = document.querySelector("#motion");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const orbit = document.querySelector(".orbit-area");
let paused = reducedMotion.matches;
let viewer;
let progress = 0;
let activeChapter = -1;
let withinExperience = true;
let scrollQueued = false;

const tail = document.querySelector(".loop-tail");
const readerStart = document.querySelector("#field-notes");
const airframeNotes = document.querySelector("#airframe-notes");
const archive = document.querySelector("#portfolio");
const lastChapter = chapters.length - 1;
let returning = false;
let previousY = window.scrollY;

function dossierChapter(section, cardPoses, fallback) {
  const cards =
    section.querySelector(".dossier")?.shadowRoot?.querySelectorAll(".hardware-card") || [];
  for (let i = 0; i < cards.length; i++) {
    const bounds = cards[i].getBoundingClientRect();
    if (bounds.top < innerHeight * 0.65 && bounds.bottom > innerHeight * 0.35)
      return cardPoses[i] ?? fallback;
  }
  return fallback;
}
function readingChapter() {
  if (airframeNotes.getBoundingClientRect().top > innerHeight * 0.35) {
    // The addon shares a grid row with storage, so prioritize it over that card.
    const addon = readerStart.querySelector(".dossier")?.shadowRoot
      ?.querySelectorAll(".hardware-card")[3];
    const bounds = addon?.getBoundingClientRect();
    if (bounds && bounds.top < innerHeight * 0.65 && bounds.bottom > innerHeight * 0.35)
      return 6;
    return dossierChapter(readerStart, [5, 5, 5, 6], 5);
  }
  return dossierChapter(airframeNotes, [3, 2, 4, 4], 1);
}
function revealActiveLink() {
  if (!sequenceNav.clientWidth || activeChapter < 0) return;
  const navBounds = sequenceNav.getBoundingClientRect();
  const linkBounds = links[activeChapter].getBoundingClientRect();
  let left = sequenceNav.scrollLeft;
  if (linkBounds.left < navBounds.left + 8)
    left += linkBounds.left - navBounds.left - 8;
  else if (linkBounds.right > navBounds.right - 8)
    left += linkBounds.right - navBounds.right + 8;
  else return;
  // Scroll only this horizontal strip; scrollIntoView would move the tour too.
  sequenceNav.scrollTo({
    left: Math.max(0, Math.min(left, sequenceNav.scrollWidth - sequenceNav.clientWidth)),
    top: sequenceNav.scrollTop,
    behavior: reducedMotion.matches ? "instant" : "smooth",
  });
}

function updateScroll() {
  scrollQueued = false;
  const y = window.scrollY;
  const viewHeight = document.documentElement.clientHeight;
  const tailTop = tail.getBoundingClientRect().top;
  const viewAtEnd = tailTop < viewHeight;
  const atBottom =
    y > 0 && y + viewHeight >= document.documentElement.scrollHeight - 2;
  if (viewAtEnd && atBottom && y > previousY && !returning) {
    // The tail is the same live scene as the opening. Swap scroll coordinates
    // while the camera and the user's orbit angle stay in that scene.
    returning = true;
    history.replaceState(
      history.state,
      "",
      location.pathname + location.search + "#system",
    );
    window.scrollTo({ top: 0, behavior: "instant" });
    if (document.activeElement !== document.body) {
      document.querySelector(".wordmark").focus({ preventScroll: true });
    }
    previousY = 0;
    updateScroll();
    returning = false;
    return;
  }
  previousY = y;
  const reading =
    innerWidth >= 1050 &&
    readerStart.getBoundingClientRect().top <= 8 &&
    archive.getBoundingClientRect().top > viewHeight * 0.84;
  const scroll = -journey.getBoundingClientRect().top;
  progress = viewAtEnd
    ? 0
    : reading
      ? readingChapter()
      : Math.max(
          0,
          Math.min(
            lastChapter,
            scroll / (journey.offsetHeight / chapters.length),
          ),
        );
  const index = Math.round(progress);
  stage.classList.toggle("reading-stage", reading);
  stage.classList.toggle("return-stage", viewAtEnd);
  if (viewAtEnd)
    stage.style.setProperty("--tail-top", Math.max(0, tailTop) + "px");
  document.body.classList.toggle(
    "past-stage",
    !viewAtEnd && scroll > journey.offsetHeight - viewHeight + 10,
  );
  if (index !== activeChapter) {
    activeChapter = index;
    stage.dataset.chapter = index;
    stage.dataset.shot = links[index].hash.slice(1);
    chapters.forEach((chapter, i) => {
      chapter.classList.toggle("active", i === index);
      chapter.inert = i !== index;
      chapter.setAttribute("aria-hidden", String(i !== index));
      if (i === index) links[i].setAttribute("aria-current", "step");
      else links[i].removeAttribute("aria-current");
    });
    revealActiveLink();
  }
  progressBar.style.transform = "scaleX(" + (1 + progress) + ")";
  withinExperience = viewAtEnd || reading || scroll < journey.offsetHeight;
  stage.inert = !withinExperience;
  viewer?.setProgress(reducedMotion.matches ? index : progress);
  viewer?.setVisible(withinExperience && !document.hidden);
}
function queueScroll() {
  if (!scrollQueued) requestAnimationFrame(updateScroll);
  scrollQueued = true;
}
function setMotion(value) {
  paused = value;
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.setAttribute(
    "aria-label",
    paused ? "Resume rotation" : "Pause rotation",
  );
  motionButton.querySelector(".motion-text").textContent = paused
    ? "Resume"
    : "Pause";
  viewer?.setPaused(paused);
}
setMotion(paused);
motionButton.addEventListener("click", () => setMotion(!paused));
reducedMotion.addEventListener("change", () => {
  setMotion(reducedMotion.matches);
  updateScroll();
});
window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("resize", () => {
  queueScroll();
  revealActiveLink();
});
window.addEventListener("pageshow", queueScroll);
document.addEventListener("visibilitychange", () =>
  viewer?.setVisible(withinExperience && !document.hidden),
);
updateScroll();

function posterMode() {
  world.classList.remove("ready");
  stage.classList.add("poster-mode");
  motionButton.hidden = true;
  orbit.hidden = true;
  orbit.tabIndex = -1;
}

try {
  const { createViewer } = await import("./viewer.js");
  viewer = await createViewer(document.querySelector("#scene"), stage);
  viewer.setPaused(paused);
  updateScroll();
  world.classList.add("ready");
  stage.addEventListener("viewer-lost", posterMode, { once: true });
} catch (error) {
  console.warn("Showing still views of the hardware.", error);
  posterMode();
}

let drag;
orbit.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  orbit.setPointerCapture(event.pointerId);
});
orbit.addEventListener("pointermove", (event) => {
  if (!drag || drag.id !== event.pointerId) return;
  viewer?.orbit(
    (event.clientX - drag.x) * 0.009,
    (event.clientY - drag.y) * 0.004,
  );
  drag.x = event.clientX;
  drag.y = event.clientY;
});
orbit.addEventListener("lostpointercapture", () => {
  drag = null;
});
orbit.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  viewer?.orbit(event.key === "ArrowLeft" ? -0.24 : 0.24, 0);
});
const studioMenu = document.querySelector(".studio-menu");
document.addEventListener("pointerdown", (event) => {
  if (studioMenu.open && !studioMenu.contains(event.target))
    studioMenu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && studioMenu.open) {
    studioMenu.open = false;
    studioMenu.querySelector("summary").focus();
  }
});

studioMenu.addEventListener("click", (event) => {
  if (event.target.closest("a")) studioMenu.open = false;
});
