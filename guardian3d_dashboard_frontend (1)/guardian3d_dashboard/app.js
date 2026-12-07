/*
  GUARDIAN 3D dashboard
  Demo mode is enabled by default.
  For live data, set DEMO_MODE = false and configure WS_URL.
  Expected WebSocket JSON example:
  {
    "cover_distance": 5,
    "cover_status": "CLOSED",
    "water_distance": 6.5,
    "water_level": 35,
    "temperature": 28,
    "humidity": 70,
    "gas_raw": 125
  }
*/
const DEMO_MODE = true;
const WS_URL = "ws://localhost:8080";

const $ = (id) => document.getElementById(id);
let socket = null;
let demoTimer = null;
let alerts = [];
let previousCover = null;

function setText(id, value) {
  const el = $(id);
  if (el && value !== undefined && value !== null) el.textContent = value;
}
function setTag(id, text, type) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.className = `tag ${type}`;
}
function addAlert(title, message, type = "warn") {
  const time = new Date().toLocaleTimeString();
  alerts.unshift({ title, message, type, time });
  alerts = alerts.slice(0, 8);
  $("alertList").innerHTML = alerts.map(a =>
    `<div class="alert-item ${a.type}"><strong>${escapeHtml(a.title)}</strong><p>${escapeHtml(a.message)}</p><time>${a.time}</time></div>`
  ).join("");
  setText("alertCount", alerts.length);
  setText("alertCountPanel", `${alerts.length} EVENTS`);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[ch]));
}

function updateDashboard(data) {
  // Accept either cover_status or derive status from cover_distance.
  const coverDistance = Number(data.cover_distance);
  let coverStatus = data.cover_status;
  if (!coverStatus && Number.isFinite(coverDistance)) {
    coverStatus = coverDistance > 10 ? "OPEN" : "CLOSED";
  }
  if (coverStatus) {
    coverStatus = String(coverStatus).toUpperCase();
    const isOpen = coverStatus === "OPEN";
    setText("coverStatus", coverStatus);
    $("coverStatus").classList.toggle("open", isOpen);
    setTag("coverTag", isOpen ? "OPEN ALERT" : "CLOSED", isOpen ? "danger" : "good");
    setText("coverNote", isOpen ? "Cover opening detected" : "Cover appears closed");
    if (previousCover !== null && previousCover !== coverStatus && isOpen) {
      addAlert("Manhole cover opened", "The cover sensor reported an OPEN state.", "danger");
    }
    previousCover = coverStatus;
  }
  if (Number.isFinite(coverDistance)) {
    setText("coverDistance", `${coverDistance.toFixed(1)} cm`);
    setText("tableCover", `${coverDistance.toFixed(1)} cm`);
  }

  const waterDistance = Number(data.water_distance);
  let waterLevel = Number(data.water_level);
  if (!Number.isFinite(waterLevel) && Number.isFinite(waterDistance) && Number.isFinite(Number(data.empty_distance))) {
    waterLevel = ((Number(data.empty_distance) - waterDistance) / Number(data.empty_distance)) * 100;
  }
  if (Number.isFinite(waterLevel)) {
    waterLevel = Math.max(0, Math.min(100, waterLevel));
    setText("waterLevel", `${Math.round(waterLevel)}%`);
    $("waterFill").style.width = `${waterLevel}%`;
    const high = waterLevel >= 80;
    setTag("waterTag", high ? "HIGH LEVEL" : "NORMAL", high ? "warn" : "good");
    setText("waterNote", high ? "Water level is high – check immediately" : "Water level within configured range");
  }
  if (Number.isFinite(waterDistance)) {
    setText("waterDistance", `${waterDistance.toFixed(1)} cm`);
    setText("tableWater", `${waterDistance.toFixed(1)} cm`);
  }

  const temperature = Number(data.temperature);
  if (Number.isFinite(temperature)) {
    setText("temperature", `${temperature.toFixed(1)}°`);
    setText("tableTemp", `${temperature.toFixed(1)} °C`);
    setTag("tempTag", "READING", "good");
  }
  const humidity = Number(data.humidity);
  if (Number.isFinite(humidity)) {
    setText("humidity", `${humidity.toFixed(0)}% humidity`);
    setText("tableHumidity", `${humidity.toFixed(0)}%`);
  }

  const gasRaw = Number(data.gas_raw);
  if (Number.isFinite(gasRaw)) {
    setText("gasRaw", Math.round(gasRaw));
    setText("tableGas", Math.round(gasRaw));
    // Display signal scale only; do not interpret this as gas concentration or safe/unsafe.
    const maxAdc = Number(data.gas_adc_max) || 4095;
    $("gasFill").style.width = `${Math.max(0, Math.min(100, gasRaw / maxAdc * 100))}%`;
    setText("gasVoltage", data.gas_voltage !== undefined ? `${Number(data.gas_voltage).toFixed(2)} V` : "Raw ADC signal");
    setTag("gasTag", "UN-CALIBRATED", "neutral");
    setText("gasNote", "Raw signal only – not a safety reading");
  }

  setText("lastUpdate", new Date().toLocaleTimeString());
}

function setConnection(connected, label) {
  $("connectionPill").classList.toggle("connected", connected);
  setText("connectionText", label);
  setText("sidebarConnection", connected ? "Live data connected" : label);
  setText("dataMode", connected ? "LIVE SENSOR DATA" : "DEMO DATA · NOT CONNECTED TO HARDWARE");
}

function connectWebSocket() {
  try {
    socket = new WebSocket(WS_URL);
    socket.onopen = () => {
      setConnection(true, "LIVE CONNECTED");
      addAlert("Dashboard connected", "WebSocket connection established.", "warn");
    };
    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        // If backend wraps data, accept {data:{...}} too.
        updateDashboard(payload.data || payload);
      } catch (err) {
        console.error("Invalid WebSocket JSON:", err);
      }
    };
    socket.onerror = () => setConnection(false, "CONNECTION ERROR");
    socket.onclose = () => {
      setConnection(false, "RECONNECTING");
      setTimeout(() => {
        if (!DEMO_MODE) connectWebSocket();
      }, 3000);
    };
  } catch (err) {
    console.error("WebSocket error:", err);
    setConnection(false, "OFFLINE");
  }
}

function startDemo() {
  setConnection(false, "DEMO MODE");
  let step = 0;
  const demo = () => {
    step++;
    const coverOpen = step % 9 === 0 || step % 9 === 1;
    const water = 34 + Math.round(8 * Math.sin(step / 3));
    updateDashboard({
      cover_distance: coverOpen ? 19.5 : 5.2,
      cover_status: coverOpen ? "OPEN" : "CLOSED",
      water_distance: 10 - water / 10,
      water_level: water,
      temperature: 27.5 + Math.sin(step / 4),
      humidity: 68 + Math.round(3 * Math.sin(step / 5)),
      gas_raw: 420 + Math.round(40 * Math.sin(step / 2)),
      gas_adc_max: 4095
    });
  };
  demo();
  demoTimer = setInterval(demo, 2500);
}

$("menuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));

if (DEMO_MODE) {
  startDemo();
} else {
  setConnection(false, "CONNECTING");
  connectWebSocket();
}
