import { getCropGuide } from "./crop-guides.js";
import { openGuide, closeGuide } from "./guide-panel.js";
import { t, cropLabel } from "./i18n.js";

let lang = localStorage.getItem("lang") || "ne";
function ui(key, fallback){ return t(key, lang) || fallback; }
function applyLang(){
  document.documentElement.lang = lang === "ne" ? "ne" : "en";
  const toggle = document.querySelector("#lang-toggle");
  if (toggle) {
    toggle.textContent = lang === "ne" ? "English" : "नेपाली";
    toggle.title = lang === "ne" ? "Switch to English" : "नेपालीमा बदल्नुहोस्";
  }
  document.querySelectorAll("[data-i18n]").forEach(el=>{ const v=t(el.dataset.i18n, lang); if(v) el.textContent=v; });
  document.querySelectorAll("[data-i18n-html]").forEach(el=>{ const v=t(el.dataset.i18nHtml, lang); if(v) el.innerHTML=v; });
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
  submit.firstElementChild.textContent = loading
    ? (lang==='ne'?"जाँच हुँदैछ…":"Checking conditions…")
    : (lang==='ne'?"बाली तुलना गर्नुहोस्":"Compare crops");
  document
    .querySelector(".results-panel")
    .setAttribute("aria-busy", String(loading));
  empty.classList.toggle("loading", loading);
  document.querySelector("#empty-title").textContent = loading
    ? (lang==='ne'?"यस स्थानको जाँच हुँदैछ…":"Checking this location…")
    : ui("empty.title", lang==='ne'?"तपाईंको नतिजा यहाँ देखिनेछ।":"Your results will appear here.");
  document.querySelector("#empty-copy").textContent = loading
    ? (lang==='ne'?"हावापानी र माटो डेटा ल्याइँदैछ। केही सेकेन्ड लाग्न सक्छ।":"Fetching climate and soil data. This usually takes a few seconds.")
    : ui("empty.copy", lang==='ne'?"स्थान छान्नुहोस् र बाली तुलना गर्नुहोस् थिच्नुहोस्।":"Choose a spot and select Compare crops.").replace(/<[^>]+>/g,'');
}

function resetResults() {
  closeGuide();
  resultContext = undefined;
  revision += 1;
  activeRequest?.abort();
  setLoading(false);
  empty.hidden = false;
  results.hidden = true;
  subtitle.textContent = ui("s2.copy", lang==='ne'?"हावापानी र माटोका आधारमा।":"Based on climate and soil.");
  message(ui("status.updated", lang==='ne'?"स्थान अद्यावधिक भयो। नयाँ नतिजाका लागि बाली तुलना गर्नुहोस् थिच्नुहोस्।":"Location updated. Select Compare crops to get new results."));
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
    icon: L.divIcon({
      className: "map-pin",
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    }),
  }).addTo(map);
  map.on("click", ({ latlng }) =>
    selectLocation(latlng.lat, latlng.lng, map.getZoom()),
  );
  marker.on("dragend", () => {
    const { lat, lng } = marker.getLatLng();
    selectLocation(lat, lng, map.getZoom());
  });
} else {
  document.querySelector("#map").textContent = "नक्सा उपलब्ध भएन। तल निर्देशांक लेख्नुहोस्।";
  document.querySelector(".map-hint").hidden = true;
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
document
  .querySelector("#chitwan")
  .addEventListener("click", () => selectLocation(27.6, 84.35));
const locateButton = document.querySelector("#locate");
locateButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    message(ui("status.nogeo","यहाँ स्थान समर्थन छैन। नक्सा वा निर्देशांक प्रयोग गर्नुहोस्।"), true);
    return;
  }

  const locationRevision = revision;
  locateButton.disabled = true;
  message(ui("status.locating","तपाईंको स्थान खोजिँदै…"));
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      locateButton.disabled = false;
      if (revision === locationRevision)
        selectLocation(coords.latitude, coords.longitude, 11);
    },
    () => {
      locateButton.disabled = false;
      if (revision === locationRevision) {
        message(ui("status.locfail","स्थान पहुँच भएन। नक्सा वा निर्देशांक प्रयोग गर्न सक्नुहुन्छ।"), true);
      }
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

function sourceLink(source, label) {
  const link = document.createElement("a");
  link.href = source.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = label + " ↗";
  return link;
}

function cropName(id) {
  return getCropGuide(id)?.name ?? id.replaceAll("_", " ");
}



function render(response, lat, lon, local = Boolean(response.region && !response.climateCrops?.length)) {
  const data = local ? { ...response, crops: response.districtCrops } : response;
  if (
    !["temperature", "humidity", "rainfall", "ph"].every((key) =>
      Number.isFinite(data[key]),
    ) ||
    !Array.isArray(data.crops) ||
    (!data.crops.length && !data.warning) ||
    data.crops.some(
      (crop) => typeof crop.crop !== "string" || (local ? !Number.isFinite(crop.hectares) : crop.score !== null && !Number.isFinite(crop.score)),
    )
  ) {
    throw new Error("सिफारिस सेवाबाट अप्रत्याशित प्रतिक्रिया आयो। फेरि प्रयास गर्नुहोस्।");
  }
  document.querySelector("#conditions").replaceChildren(
    condition(ui("cond.temp","तापक्रम"), data.temperature, "°C"),
    condition(ui("cond.hum","सापेक्षिक आर्द्रता"), data.humidity, "%"),
    condition(ui("cond.rain","वर्षा · मासिक अनुमान"), data.rainfall, "mm"),
    condition(data.ph_is_default ? ui("cond.phd","माटो pH · पूर्वनिर्धारित") : ui("cond.ph","माटो pH"), data.ph, ""),
  );
  resultContext = { data, lat, lon };
  const list = document.querySelector("#crop-list");
  list.replaceChildren();
  const warning = document.querySelector("#range-warning");
  warning.hidden = !data.warning;
  warning.textContent = data.warning ?? "";

  const modes = document.querySelector("#rank-mode");
  modes.hidden = !response.region || !response.climateCrops?.length;
  modes.querySelectorAll("button").forEach((button, i) => {
    button.setAttribute("aria-pressed", String(local === (i === 0)));
    button.onclick = () => { closeGuide(); render(response, lat, lon, i === 0); };
  });
  const area = document.querySelector("#district-summary");
  area.hidden = !local;
  if (local) {
    const nepal = data.region.country === "Nepal";
    area.querySelector("h3").textContent = data.region.name + (lang==='ne'?" जिल्ला":" district");
    area.querySelector("p").textContent = nepal
      ? (lang==='ne'?"२०२४/२५ मा छ प्रमुख अन्नबालीको रोपिएको क्षेत्रफल। सबै मौसम समेटिएको। आफ्नो खेतको माटो, पानी र उचाइ जाँच गर्नुहोस्।":"Planted area among six cereals in 2024/25. All seasons combined. Check soil, water and elevation at your field.")
      : (lang==='ne'?"२०२०–२२ को औसत वार्षिक रोपिएको क्षेत्रफल (१७ बाली)। सबै मौसम समेटिएको। आफ्नो खेतको माटो, पानी र उचाइ जाँच गर्नुहोस्।":"Average annual planted area among 17 tracked crops, 2020–22. All seasons combined. Check soil, water and elevation at your field.");
    area.querySelector("a").href = nepal
      ? "https://chitwan.ado.gov.np/sites/default/files/publication-file/URL%20Stat%20Book%20%202083%2003%2016%20_blzj7t6_0.pdf#page=21"
      : "https://ckandev.indiadataportal.com/dataset/area-production-yield-apy/resource/f980409d-49a2-42ae-9eb0-182365005c04";
  }
  const heading = document.querySelector(".list-heading");
  heading.hidden = !data.crops.length;
  heading.firstElementChild.textContent = local ? (lang==='ne'?"रोपिएको क्षेत्रफल अनुसार":"By planted area") : ui("list.reco","सिफारिस गरिएका बाली");
  heading.lastElementChild.textContent = local ? (lang==='ne'?"हेक्टर":"HECTARES") : ui("list.score","स्कोर");
  document.querySelector(".guide-hint").hidden = !data.crops.length;

  data.crops.slice(0, 5).forEach((crop, index) => {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "crop";
    button.setAttribute("aria-controls", "farming-guide");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", `View farming guide for ${crop.crop}`);
    button.addEventListener("click", () => openGuide(crop.crop, button, resultContext));
    const rank = document.createElement("span");
    rank.className = "crop-rank";
    rank.textContent = String(index + 1).padStart(2, "0");
    const name = document.createElement("span");
    name.className = "crop-name";
    const label = cropLabel(crop.crop, lang);
    const main = document.createElement("strong");
    main.textContent = label.main;
    name.append(main);
    if (label.sub) {
      const sub = document.createElement("small");
      sub.className = "crop-name-sub";
      sub.textContent = " " + label.sub;
      name.append(sub);
    }
    const action = document.createElement("span");
    action.className = "crop-action";
    action.textContent = lang==='ne' ? "उब्जाउने मार्गदर्शन →" : "Growing guide →";
    name.append(action);
    const value = document.createElement("span");
    value.className = "crop-score";
    value.textContent = local ? crop.hectares.toLocaleString("en-US") : ((crop.score ?? 0) * 100).toFixed(1) + "%";
    button.append(rank, name, value);
    row.append(button);
    list.append(row);
  });
  document.querySelector("#soil-note").hidden = !data.ph_is_default;
  const place = data.place ?? {};
  subtitle.textContent = [
    place.nearbyCity && (lang==='ne'?"नजिकै ":"Near ") + place.nearbyCity,
    place.district && place.district + (lang==='ne'?" जिल्ला":" district"),
    place.country ?? place.nearbyCountry,
  ].filter(Boolean).join(", ") || (lang==='ne'?`नतिजा: ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`:`Results for ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`);
  empty.hidden = true;
  results.hidden = false;
}

document.querySelector("#lang-toggle")?.addEventListener("click", () => {
  lang = lang === "ne" ? "en" : "ne";
  localStorage.setItem("lang", lang);
  applyLang();
  // rerender dynamic texts
  if (resultContext) render(resultContext.data, resultContext.lat, resultContext.lon);
  else resetResults();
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

  message(ui("status.loading","स्थानीय अवस्था जाँचीँदै। केही सेकेन्ड लाग्न सक्छ।"));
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
      const detail = typeof data.detail === "string" ? data.detail : "निर्देशांक जाँच गरेर फेरि प्रयास गर्नुहोस्।";
      throw new Error(detail);
    }
    render(data, lat, lon);
    message(data.crops.length || data.districtCrops?.length ? ui("status.ready","नतिजा तयार। मार्गदर्शन पढ्न बाली छान्नुहोस्।") : ui("status.none","यस स्थानका लागि भरपर्दो हावापानी क्रम छैन।"));
  } catch (error) {
    if (currentRevision !== revision) return;
    message(
      error.name === "AbortError"
        ? ui("status.timeout","अनुरोध धेरै समय लाग्यो। फेरि प्रयास गर्नुहोस्।")
        : error instanceof TypeError || error instanceof SyntaxError
          ? ui("status.net","सिफारिस सेवा पुग्न सकेन। केही बेरपछि प्रयास गर्नुहोस्।")
          : error.message,
      true,
    );
  } finally {
    clearTimeout(timeout);
    if (currentRevision === revision) {
      setLoading(false);
    }
  }
});
