import { getCropGuide } from "./crop-guides.js";
import { openGuide, closeGuide } from "./guide-panel.js";
import { t, cropLabel } from "./i18n.js";

let lang = localStorage.getItem("lang") || "ne";
function ui(key, fallback = "") { return t(key, lang) ?? fallback; }

function applyLang() {
  document.documentElement.lang = lang === "ne" ? "ne" : "en";
  const toggle = document.querySelector("#lang-toggle");
  if (toggle) {
    toggle.textContent = lang === "ne" ? "English" : "नेपाली";
    toggle.title = lang === "ne" ? "Switch to English" : "नेपालीमा बदल्नुहोस्";
    toggle.setAttribute("aria-label", toggle.title);
  }
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const v = t(el.dataset.i18n, lang);
    if (v != null) el.textContent = v;
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const v = t(el.dataset.i18nHtml, lang);
    if (v != null) el.innerHTML = v;
  });
  document.title = lang === "ne" ? "Sprout — बाली योजनाकार" : "Sprout — Crop planner";
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.content = lang === "ne"
    ? "हावापानी र माटो डेटाको आधारमा स्थानअनुसार बाली तुलना गर्नुहोस् र व्यावहारिक उब्जाउने मार्गदर्शन पढ्नुहोस्।"
    : "Compare crops for a location using climate and soil data, then read a practical growing guide.";
  const mapEl = document.querySelector("#map");
  if (mapEl) mapEl.setAttribute("aria-label", lang === "ne" ? "स्थान नक्सा" : "Location map");
  const close = document.querySelector("#close-guide");
  if (close) close.setAttribute("aria-label", lang === "ne" ? "मार्गदर्शन बन्द गर्नुहोस्" : "Close farming guide");
}

const form = document.querySelector("#location-form");
const latInput = document.querySelector("#lat");
const lonInput = document.querySelector("#lon");
const submit = document.querySelector("#submit");
const status = document.querySelector("#status");
const empty = document.querySelector("#empty-state");
const results = document.querySelector("#results");
const subtitle = document.querySelector("#result-subtitle");
let map;
let marker;
let activeRequest;
let revision = 0;
let resultContext;
const REQUEST_TIMEOUT_MS = 35000;

function message(text, error = false) {
  status.textContent = text;
  status.classList.toggle("error", error);
}

function setLoading(loading) {
  submit.disabled = loading;
  const label = submit.querySelector("[data-i18n='btn.compareLabel']");
  if (label) label.textContent = loading ? ui("status.checking") : ui("btn.compareLabel");
  document.querySelector(".results-panel").setAttribute("aria-busy", String(loading));
  empty.classList.toggle("loading", loading);
  document.querySelector("#empty-title").textContent = loading ? ui("status.checkingLocation") : ui("empty.title");
  const copy = document.querySelector("#empty-copy");
  if (loading) copy.textContent = ui("status.fetching");
  else copy.innerHTML = ui("empty.copy");
}

function resetResults() {
  closeGuide();
  resultContext = undefined;
  revision += 1;
  activeRequest?.abort();
  setLoading(false);
  empty.hidden = false;
  results.hidden = true;
  subtitle.textContent = ui("s2.copy");
  message(ui("status.updated"));
}

function coordinates() {
  if (!form.reportValidity()) return null;
  return [Number(latInput.value), Number(lonInput.value)];
}

function selectLocation(lat, lon, zoom = 9) {
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  latInput.value = lat.toFixed(5);
  lonInput.value = lon.toFixed(5);
  if (map) {
    marker.setLatLng([lat, lon]);
    map.setView([lat, lon], zoom);
  }
  resetResults();
}

if (window.L) {
  map = L.map("map", { scrollWheelZoom: false }).setView([27.6, 84.35], 8);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(map);
  marker = L.marker([27.6, 84.35], {
    draggable: true,
    icon: L.divIcon({ className: "map-pin", iconSize: [22, 22], iconAnchor: [11, 11] }),
  }).addTo(map);
  map.on("click", ({ latlng }) => selectLocation(latlng.lat, latlng.lng, map.getZoom()));
  marker.on("dragend", () => {
    const { lat, lng } = marker.getLatLng();
    selectLocation(lat, lng, map.getZoom());
  });
} else {
  document.querySelector("#map").textContent = ui("map.unavailable");
  const hint = document.querySelector(".map-hint");
  if (hint) hint.hidden = true;
}

for (const input of [latInput, lonInput]) {
  input.addEventListener("input", resetResults);
  input.addEventListener("change", () => {
    const point = coordinates();
    if (point && map) {
      marker.setLatLng(point);
      map.setView(point, map.getZoom());
    }
  });
}
document.querySelector("#chitwan").addEventListener("click", () => selectLocation(27.6, 84.35));
const locateButton = document.querySelector("#locate");
locateButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    message(ui("status.nogeo"), true);
    return;
  }
  const locationRevision = revision;
  locateButton.disabled = true;
  message(ui("status.locating"));
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      locateButton.disabled = false;
      if (revision === locationRevision) selectLocation(coords.latitude, coords.longitude, 11);
    },
    () => {
      locateButton.disabled = false;
      if (revision === locationRevision) message(ui("status.locfail"), true);
    },
    { timeout: 10000, maximumAge: 60000 },
  );
});

function condition(label, value, unit) {
  const box = document.createElement("div");
  box.className = "condition";
  const title = document.createElement("span");
  title.textContent = label;
  const number = document.createElement("strong");
  number.textContent = Number.isFinite(value) ? Number(value).toFixed(1) : "—";
  const suffix = document.createElement("small");
  suffix.textContent = ` ${unit}`;
  number.append(suffix);
  box.append(title, number);
  return box;
}

function cropName(id) {
  return getCropGuide(id)?.name ?? id.replaceAll("_", " ");
}

function render(response, lat, lon, local = Boolean(response.region && !response.climateCrops?.length)) {
  const data = local ? { ...response, crops: response.districtCrops } : response;
  if (
    !["temperature", "humidity", "rainfall", "ph"].every((key) => Number.isFinite(data[key])) ||
    !Array.isArray(data.crops) ||
    (!data.crops.length && !data.warning) ||
    data.crops.some((crop) => typeof crop.crop !== "string" || (local ? !Number.isFinite(crop.hectares) : crop.score !== null && !Number.isFinite(crop.score)))
  ) {
    throw new Error(ui("err.unexpected"));
  }
  document.querySelector("#conditions").replaceChildren(
    condition(ui("cond.temp"), data.temperature, "°C"),
    condition(ui("cond.hum"), data.humidity, "%"),
    condition(ui("cond.rain"), data.rainfall, "mm"),
    condition(data.ph_is_default ? ui("cond.phd") : ui("cond.ph"), data.ph, ""),
  );
  const prevSelected = resultContext?.selectedCrop || null;
  resultContext = { data, lat, lon, response, local, selectedCrop: prevSelected };
  const list = document.querySelector("#crop-list");
  list.replaceChildren();
  const warning = document.querySelector("#range-warning");
  warning.hidden = !data.warning;
  warning.textContent = data.warning ?? "";

  const modes = document.querySelector("#rank-mode");
  modes.hidden = !response.region || !response.climateCrops?.length;
  modes.querySelectorAll("button").forEach((button, i) => {
    const isLocal = i === 0;
    button.setAttribute("aria-pressed", String(local === isLocal));
    button.textContent = isLocal ? ui("mode.district") : ui("mode.reco");
    button.onclick = () => { closeGuide(); render(response, lat, lon, isLocal); };
  });
  const area = document.querySelector("#district-summary");
  area.hidden = !local;
  if (local) {
    const nepal = data.region.country === "Nepal";
    area.querySelector("h3").textContent = data.region.name + ui("district.suffix");
    area.querySelector("p").textContent = nepal ? ui("district.noteNp") : ui("district.noteIntl");
    const link = area.querySelector("a");
    link.href = nepal
      ? "https://chitwan.ado.gov.np/sites/default/files/publication-file/URL%20Stat%20Book%20%202083%2003%2016%20_blzj7t6_0.pdf#page=21"
      : "https://ckandev.indiadataportal.com/dataset/area-production-yield-apy/resource/f980409d-49a2-42ae-9eb0-182365005c04";
    link.textContent = ui("district.view");
  }
  const heading = document.querySelector(".list-heading");
  heading.hidden = !data.crops.length;
  heading.firstElementChild.textContent = local ? ui("list.byArea") : ui("list.reco");
  heading.lastElementChild.textContent = local ? ui("list.areaUnit") : ui("list.score");
  const guideHint = document.querySelector(".guide-hint");
  guideHint.hidden = !data.crops.length;
  guideHint.textContent = ui("guide.hint");

  data.crops.slice(0, 5).forEach((crop, index) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "crop";
    button.setAttribute("aria-controls", "farming-guide");
    button.setAttribute("aria-expanded", "false");
    const cLabel = cropLabel(crop.crop, lang);
    button.setAttribute("aria-label", lang === "ne" ? `${cLabel.main} को उब्जाउने मार्गदर्शन हेर्नुहोस्` : `View farming guide for ${cropName(crop.crop)}`);
    button.addEventListener("click", () => { resultContext.selectedCrop = crop.crop; openGuide(crop.crop, button, resultContext); });
    const rank = document.createElement("span");
    rank.className = "crop-rank";
    rank.textContent = String(index + 1).padStart(2, "0");
    const name = document.createElement("span");
    name.className = "crop-name";
    const main = document.createElement("strong");
    main.textContent = cLabel.main;
    name.append(main);
    if (cLabel.sub) {
      const sub = document.createElement("small");
      sub.className = "crop-name-sub";
      sub.textContent = " " + cLabel.sub;
      name.append(sub);
    }
    const action = document.createElement("span");
    action.className = "crop-action";
    action.textContent = ui("guide.action");
    name.append(action);
    const value = document.createElement("span");
    value.className = "crop-score";
    value.textContent = local ? Number(crop.hectares).toLocaleString("en-US") : ((crop.score ?? 0) * 100).toFixed(1) + "%";
    button.append(rank, name, value);
    row.append(button);
    list.append(row);
  });
  const soilNote = document.querySelector("#soil-note");
  soilNote.hidden = !data.ph_is_default;
  soilNote.textContent = ui("soil.note");
  const place = data.place ?? {};
  subtitle.textContent = [
    place.nearbyCity && ui("place.near") + place.nearbyCity,
    place.district && place.district + ui("district.suffix"),
    place.country ?? place.nearbyCountry,
  ].filter(Boolean).join(", ") || (ui("result.for") + `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`);
  empty.hidden = true;
  results.hidden = false;
  if (resultContext.selectedCrop) {
    const btns = [...list.querySelectorAll('.crop')];
    const idx = data.crops.slice(0,5).findIndex(c => c.crop === resultContext.selectedCrop);
    if (idx >= 0 && btns[idx]) btns[idx].click();
    else resultContext.selectedCrop = null;
  }
}

function rerender() {
  applyLang();
  if (resultContext?.response) {
    const selectedCrop = resultContext.selectedCrop;
    render(resultContext.response, resultContext.lat, resultContext.lon, resultContext.local);
    // render() reopens selected crop if present
    if (!selectedCrop) closeGuide();
  } else {
    resetResults();
    message(ui("status.default"));
  }
}

document.querySelector("#lang-toggle")?.addEventListener("click", () => {
  lang = lang === "ne" ? "en" : "ne";
  localStorage.setItem("lang", lang);
  rerender();
});

applyLang();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const point = coordinates();
  if (!point) return;
  const [lat, lon] = point;
  closeGuide();
  resultContext = undefined;
  activeRequest?.abort();
  const controller = new AbortController();
  activeRequest = controller;
  const currentRevision = ++revision;
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  setLoading(true);
  results.hidden = true;
  empty.hidden = false;

  message(ui("status.loading"));
  try {
    const response = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lon }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (currentRevision !== revision) return;
    if (!response.ok) {
      const detail = typeof data.detail === "string" ? data.detail : ui("err.coords");
      throw new Error(detail);
    }
    render(data, lat, lon);
    message(data.crops.length || data.districtCrops?.length ? ui("status.ready") : ui("status.none"));
  } catch (error) {
    if (currentRevision !== revision) return;
    message(
      error.name === "AbortError"
        ? ui("status.timeout")
        : error instanceof TypeError || error instanceof SyntaxError
          ? ui("status.net")
          : error.message,
      true,
    );
  } finally {
    clearTimeout(timeout);
    if (currentRevision === revision) setLoading(false);
  }
});
