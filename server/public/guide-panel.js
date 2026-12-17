import { getCropGuide, fieldTips, plantingMethods } from "./crop-guides.js";

const guidePanel = document.querySelector("#farming-guide");
let selectedCropButton;

export function closeGuide(restoreFocus = false) {
  guidePanel.hidden = true;
  selectedCropButton?.setAttribute("aria-expanded", "false");
  if (restoreFocus && selectedCropButton?.isConnected)
    selectedCropButton.focus();
  selectedCropButton = undefined;
}

document
  .querySelector("#close-guide")
  .addEventListener("click", () => closeGuide(true));
guidePanel.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeGuide(true);
});

export function openGuide(crop, button, context) {
  const guide = getCropGuide(crop);
  if (!guide) {
    return;
  }
  closeGuide();
  selectedCropButton = button;
  button.setAttribute("aria-expanded", "true");
  const title = document.querySelector("#guide-title");
  title.textContent = `How to grow ${guide.name.toLowerCase()}`;
  document.querySelector("#guide-system").textContent = guide.system;
  const { data, lat, lon } = context;
  const choice = data.crops.find(item => item.crop === crop);

  document.querySelector("#field-tip").textContent = fieldTips[crop];
  renderRain(data.months);
  document.querySelector("#guide-location").textContent = [
    [lat, lon].map(n => n.toFixed(4) + "°").join(", "),
    Number.isFinite(data.elevation) ? Math.round(data.elevation) + " m elevation" : "",
    data.temperature.toFixed(1) + " °C annual mean",
    Math.round(data.humidity) + "% humidity",
    data.ph_is_default ? "Soil pH unknown" : "Soil pH " + data.ph.toFixed(1),
  ].filter(Boolean).join("  ·  ");
  document.querySelector("#guide-steps").replaceChildren(
    ...guide.steps.map((step, index) => {
      const item = document.createElement("li");
      const number = document.createElement("span");
      number.className = "guide-step-number";
      number.textContent = String(index + 1).padStart(2, "0");
      const content = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = step.title;
      const text = document.createElement("p");
      text.textContent = step.text;
      content.append(heading, text);
      if (index === 1) {
        const technique = document.createElement("p");
        technique.textContent = plantingMethods[crop];
        content.append(technique);
      }
      item.append(number, content);
      return item;
    }),
  );
  const source = document.querySelector("#guide-source");
  source.href = guide.source.url;
  source.textContent = `${guide.source.title} ↗`;
  guidePanel.hidden = false;
  guidePanel.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
  title.focus({ preventScroll: true });
}

function renderRain(months) {
  const profile = document.querySelector("#rain-profile");
  profile.hidden = months?.length !== 12;
  if (profile.hidden) return;
  const peak = Math.max(...months.map(m => m.dailyRainMm));
  const bars = document.querySelector("#rain-bars");
  bars.replaceChildren();
  const summary = document.querySelector("#rain-summary");
  summary.textContent = peak ? "Peak rainfall · " + peak.toFixed(1) + " mm/day" : "No recorded rainfall";
  for (const {month, dailyRainMm} of months) {
    const bar = document.createElement("span");
    const label = month + " · " + dailyRainMm.toFixed(1) + " mm/day";
    bar.textContent = month[0];
    bar.title = label;
    bar.tabIndex = 0;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", label);
    bar.style.setProperty("--height", (peak ? 64 * dailyRainMm / peak : 0) + "px");
    if (dailyRainMm === peak && peak) {
      bar.className = "peak";
      summary.textContent = label;
    }
    for (const event of ["focus", "pointerenter", "click"])
      bar.addEventListener(event, () => { summary.textContent = label; });
    bars.append(bar);
  }
}
