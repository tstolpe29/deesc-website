const stage = document.querySelector(".stage");
const journey = document.querySelector(".journey");
const world = document.querySelector(".world");
const chapters = [...document.querySelectorAll(".chapter")];
const links = [...document.querySelectorAll(".sequence a")];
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

function updateScroll() {
  scrollQueued = false;
  const height = stage.clientHeight;
  const scroll = -journey.getBoundingClientRect().top;
  progress = Math.max(
    0,
    Math.min(2, (scroll / (journey.offsetHeight - height)) * 2),
  );
  const index = Math.round(progress);
  if (index !== activeChapter) {
    activeChapter = index;
    stage.dataset.chapter = index;
    chapters.forEach((chapter, i) => {
      chapter.classList.toggle("active", i === index);
      chapter.inert = i !== index;
      chapter.setAttribute("aria-hidden", String(i !== index));
      if (i === index) links[i].setAttribute("aria-current", "step");
      else links[i].removeAttribute("aria-current");
    });
  }
  progressBar.style.transform = "scaleX(" + (1 + progress) + ")";
  withinExperience = scroll < journey.offsetHeight;
  document.body.classList.toggle(
    "past-stage",
    scroll > journey.offsetHeight - height + 10,
  );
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
window.addEventListener("resize", queueScroll);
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
