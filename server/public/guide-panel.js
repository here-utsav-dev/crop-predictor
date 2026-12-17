import { getCropGuide, fieldTips, plantingMethods } from "./crop-guides.js";
import { cropLabel } from "./i18n.js";
import { systemNe, stepTextNe, methodNe, fieldTipNe } from "./guide-ne.js";

const guidePanel = document.querySelector("#farming-guide");
function lang(){ return localStorage.getItem("lang") || "ne"; }
const stepNe = {
  "Plan the site and season":"ठाउँ र मौसमको योजना",
  "Prepare and plant":"तयारी र रोपाइँ",
  "Manage water":"पानी व्यवस्थापन",
  "Care for the crop":"बाली हेरचाह",
  "Harvest":"कटानी"
};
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
  const label = cropLabel(crop, lang());
  title.textContent = lang()==='ne' ? `${label.main} कसरी उब्जाउने` : `How to grow ${guide.name.toLowerCase()}`;
  const sys = (lang()==='ne' && systemNe[guide.system]) ? systemNe[guide.system] : guide.system;
  document.querySelector("#guide-system").textContent = label.sub ? `${label.sub} · ${sys}` : sys;
  const { data, lat, lon } = context;
  const choice = data.crops.find(item => item.crop === crop);

  const tip = (lang()==='ne' && fieldTipNe[crop]) ? fieldTipNe[crop] : fieldTips[crop];
  document.querySelector("#field-tip").textContent = tip;
  renderRain(data.months);
  const ne = lang()==='ne';
  document.querySelector("#guide-location").textContent = [
    [lat, lon].map(n => n.toFixed(4) + "°").join(", "),
    Number.isFinite(data.elevation) ? Math.round(data.elevation) + (ne?" मि उचाइ":" m elevation") : "",
    data.temperature.toFixed(1) + (ne?" °C वार्षिक औसत":" °C annual mean"),
    Math.round(data.humidity) + (ne?"% आर्द्रता":"% humidity"),
    data.ph_is_default ? (ne?"माटो pH अज्ञात":"Soil pH unknown") : (ne?"माटो pH ":"Soil pH ") + data.ph.toFixed(1),
  ].filter(Boolean).join("  ·  ");
  document.querySelector("#guide-steps").replaceChildren(
    ...guide.steps.map((step, index) => {
      const item = document.createElement("li");
      const number = document.createElement("span");
      number.className = "guide-step-number";
      number.textContent = String(index + 1).padStart(2, "0");
      const content = document.createElement("div");
      const heading = document.createElement("h3");
      const ne = stepNe[step.title];
      if (lang()==='ne' && ne) {
        heading.textContent = ne;
        const sub = document.createElement("div");
        sub.className = "step-sub";
        sub.textContent = step.title;
        content.append(heading, sub);
      } else {
        heading.textContent = step.title;
        if (ne) { const sub = document.createElement("div"); sub.className="step-sub"; sub.textContent = ne; content.append(heading, sub); }
        else content.append(heading);
      }
      const text = document.createElement("p");
      const neText = (stepTextNe[crop] || [])[index];
      text.textContent = (lang()==='ne' && neText) ? neText : step.text;
      content.append(text);
      if (index === 1) {
        const technique = document.createElement("p");
        const method = plantingMethods[crop];
        technique.textContent = (lang()==='ne' && methodNe[crop]) ? methodNe[crop] : method;
        content.append(technique);
      }
      item.append(number, content);
      return item;
    }),
  );
  const source = document.querySelector("#guide-source");
  source.href = guide.source.url;
  source.textContent = `${guide.source.title} ↗`;
  let exa = document.querySelector("#guide-exa");
  if (!exa) {
    exa = document.createElement("a");
    exa.id = "guide-exa";
    exa.target = "_blank";
    exa.rel = "noopener noreferrer";
    source.insertAdjacentElement("afterend", exa);
  }
  const q = encodeURIComponent(`${guide.name} farming procedure step by step local climate atmosphere temperature ${Math.round(data.temperature)}C humidity ${Math.round(data.humidity)}% soil pH ${data.ph.toFixed(1)} Nepal site:.org OR site:.edu OR Nepal`);
  exa.href = `https://www.google.com/search?q=${q}`;
  exa.textContent = neMode ? "विस्तृत प्रक्रिया वेबमा खोज्नुहोस् ↗" : "Search detailed procedure on web ↗";
  const h3s = guidePanel.querySelectorAll("h3[data-i18n]");
  // keep static labels handled by applyLang on page, but also update guide-specific headings
  const neMode = lang()==='ne';
  const hmap = neMode
    ? {"Local conditions":"स्थानीय अवस्था","Rain pattern":"वर्षा ढाँचा","Planting method":"रोपाइँ/छर्ने विधि","Field note":"खेत नोट","Rain through the year":"वर्षभरि वर्षा","खेत टिप":"खेत टिप","वर्षभरि वर्षा":"वर्षभरि वर्षा"}
    : {"स्थानीय अवस्था":"Local conditions","वर्षा ढाँचा":"Rain pattern","रोपाइँ/छर्ने विधि":"Planting method","खेत नोट":"Field note","Rain through the year":"Rain through the year","खेत टिप":"Field note","वर्षभरि वर्षा":"Rain through the year"};
  guidePanel.querySelectorAll('h3').forEach(h=>{ if(hmap[h.textContent]) h.textContent = hmap[h.textContent]; });
  const footer = guidePanel.querySelector('.guide-footer p');
  if (footer) footer.textContent = neMode
    ? 'यो यस बालीको सामान्य मार्गदर्शन हो। रोपाइँ मिति, जात, दूरी र इनपुट दर स्थानीय कृषि कार्यालयसँग पुष्टि गर्नुहोस्। यी नोट तपाईंको खेतको विशेष योजना होइनन्।'
    : 'This is general crop guidance. Confirm planting dates, varieties, spacing, and input rates with local agricultural extension. These notes are not a field-specific plan.';
  const close = document.querySelector('#close-guide');
  if (close) close.textContent = neMode ? 'बन्द ×' : 'Close ×';
  const rainSmall = document.querySelector('#rain-profile small');
  if (rainSmall) rainSmall.textContent = neMode ? 'NASA POWER · महिनाको औसत दैनिक वर्षा' : 'NASA POWER · average daily rainfall by month';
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
  const ne = (localStorage.getItem("lang")||"ne")==='ne';
  summary.textContent = peak ? (ne?"अधिकतम वर्षा · ":"Peak rainfall · ") + peak.toFixed(1) + (ne?" मिमी/दिन":" mm/day") : (ne?"वर्षा रेकर्ड छैन":"No recorded rainfall");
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
