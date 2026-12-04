const BACKEND_BASE =
  window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost"
    ? "http://127.0.0.1:8000"
    : "https://your-backend-service.onrender.com";
const API_URL = `${BACKEND_BASE}/transform`;
const XLSX_URL = `${BACKEND_BASE}/export-xlsx`;
const PRESETS_KEY = "databridge_presets_v1";

const SAMPLE_CSV = `customer_name,order_date,phone_no,total_paid,qty,state_code,payment_method,internal_debug_tag
"  Aarav   Sharma ",2026-11-14,9876543210,"₹ 3,450.00",2,wb,UPI,dbg_01
Meera   Nair,15/11/2026,+91 9811122334,"₹1,299.5",1,mh,Card,dbg_02
"Vikramaditya  Sen  ",16-Nov-2026,09830112233,"$45.00",3,wb,NetBanking,dbg_03
"  Priya  Das",18-11-2026,8765432109,"₹ 8,900",4,ka,UPI,dbg_04
Kabir  Verma,32/13/2026,99911,"₹ 2,150.75",1,dl,COD,dbg_05
"Neha   Kulkarni  ",22/11/2026,+91-70123-45678,"₹ 640.00",2,tn,UPI,dbg_06`;

let latestRows = [];
let latestHeaders = [];
let currentRulesMap = {};

const csvInput = document.getElementById("csvInput");
const csvFile = document.getElementById("csvFile");
const browseBtn = document.getElementById("browseBtn");
const sampleBtn = document.getElementById("sampleBtn");
const dropzone = document.getElementById("dropzone");
const mapperList = document.getElementById("mapperList");
const colCountBadge = document.getElementById("colCountBadge");
const colFilterInput = document.getElementById("colFilterInput");
const autoDetectBtn = document.getElementById("autoDetectBtn");
const skipAllBtn = document.getElementById("skipAllBtn");
const transformBtn = document.getElementById("transformBtn");
const downloadBtn = document.getElementById("downloadBtn");
const downloadXlsxBtn = document.getElementById("downloadXlsxBtn");
const dateFormatSelect = document.getElementById("dateFormat");
const delimiterSelect = document.getElementById("delimiterSelect");
const warningsBox = document.getElementById("warningsBox");
const statsStrip = document.getElementById("statsStrip");
const previewTableWrap = document.getElementById("previewTableWrap");

const presetSelect = document.getElementById("presetSelect");
const presetNameInput = document.getElementById("presetNameInput");
const savePresetBtn = document.getElementById("savePresetBtn");
const applyPresetBtn = document.getElementById("applyPresetBtn");
const deletePresetBtn = document.getElementById("deletePresetBtn");

function getDelimiter() {
  return delimiterSelect.value === "\\t" ? "\t" : delimiterSelect.value;
}

function parseCsvLine(line, delim = ",") {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function extractHeaders(text) {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0);
  if (!firstLine) return [];
  return parseCsvLine(firstLine, getDelimiter()).filter((h) => h.length > 0);
}

function guessRule(headerName) {
  const h = headerName.toLowerCase();
  if (h.includes("date") || h.includes("dt") || h.endsWith("_d")) return "date";
  if (h.includes("phone") || h.includes("mobile") || h.includes("tel") || h.includes("contact")) {
    return "phone_in";
  }
  if (
    h.includes("amount") ||
    h.includes("price") ||
    h.includes("total") ||
    h.includes("paid") ||
    h.includes("amt") ||
    h.includes("inr")
  ) {
    return "currency";
  }
  if (h.includes("qty") || h.includes("quantity") || h.includes("count") || h.includes("units")) {
    return "number";
  }
  if (h.includes("state") || h.includes("gst") || h.includes("code") || h.includes("pan")) {
    return "uppercase";
  }
  if (h.includes("name") || h.includes("customer") || h.includes("city")) return "title_case";
  return "text";
}

function toTitleLabel(headerName) {
  return headerName
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function syncRulesForHeaders(headers, forceAutoDetect = false) {
  const nextMap = {};
  headers.forEach((col) => {
    if (!forceAutoDetect && currentRulesMap[col]) {
      nextMap[col] = { ...currentRulesMap[col] };
    } else {
      nextMap[col] = {
        target: toTitleLabel(col),
        rule: guessRule(col),
      };
    }
  });
  currentRulesMap = nextMap;
}

function renderMapperList() {
  const headers = Object.keys(currentRulesMap);
  const filterText = (colFilterInput.value || "").trim().toLowerCase();
  colCountBadge.textContent = `${headers.length} col${headers.length === 1 ? "" : "s"}`;

  if (!headers.length) {
    mapperList.innerHTML = `<p class="empty-state">No column headers detected yet.</p>`;
    transformBtn.disabled = true;
    return;
  }

  const visibleCols = filterText
    ? headers.filter((c) => c.toLowerCase().includes(filterText))
    : headers;

  if (!visibleCols.length) {
    mapperList.innerHTML = `<p class="empty-state">No columns match "${colFilterInput.value}".</p>`;
    transformBtn.disabled = false;
    return;
  }

  mapperList.innerHTML = visibleCols
    .map((col) => {
      const cfg = currentRulesMap[col];
      const rules = [
        ["text", "Text (Clean)"],
        ["title_case", "Title Case"],
        ["uppercase", "UPPERCASE"],
        ["date", "Date"],
        ["phone_in", "Phone (+91)"],
        ["currency", "Currency (.00)"],
        ["number", "Number"],
      ];
      const optionsHtml = rules
        .map(
          ([val, label]) =>
            `<option value="${val}" ${cfg.rule === val ? "selected" : ""}>${label}</option>`
        )
        .join("");

      return `
        <div class="mapper-row" data-col="${encodeURIComponent(col)}">
          <span class="src-col" title="${col}">${col}</span>
          <input type="text" class="target-input" value="${cfg.target.replace(/"/g, "&quot;")}" placeholder="Blank = skip column" />
          <select class="rule-select">${optionsHtml}</select>
        </div>
      `;
    })
    .join("");

  mapperList.querySelectorAll(".mapper-row").forEach((row) => {
    const col = decodeURIComponent(row.dataset.col);
    const targetEl = row.querySelector(".target-input");
    const ruleEl = row.querySelector(".rule-select");

    targetEl.addEventListener("input", () => {
      currentRulesMap[col].target = targetEl.value;
    });
    ruleEl.addEventListener("change", () => {
      currentRulesMap[col].rule = ruleEl.value;
    });
  });

  transformBtn.disabled = false;
}

function handleCsvTextChange(text, forceAutoDetect = false) {
  const headers = extractHeaders(text);
  syncRulesForHeaders(headers, forceAutoDetect);
  renderMapperList();
}

function loadPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function savePresetsStore(store) {
  try {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(store));
  } catch (err) {
    warningsBox.classList.remove("hidden");
    warningsBox.innerHTML = `<strong>Storage Error:</strong> Could not save preset (${err.message}).`;
  }
}

function refreshPresetDropdown(selectedName = "") {
  const store = loadPresets();
  const names = Object.keys(store).sort();
  presetSelect.innerHTML =
    `<option value="">-- Choose a preset --</option>` +
    names
      .map(
        (n) =>
          `<option value="${n.replace(/"/g, "&quot;")}" ${n === selectedName ? "selected" : ""}>${n}</option>`
      )
      .join("");
}

function applyPresetByName(name) {
  if (!name) return;
  const store = loadPresets();
  const preset = store[name];
  if (!preset) return;

  if (preset.delimiter) delimiterSelect.value = preset.delimiter;
  if (preset.date_format) dateFormatSelect.value = preset.date_format;

  if (typeof preset.csv_text === "string" && preset.csv_text.trim()) {
    csvInput.value = preset.csv_text;
  }

  const savedRules = JSON.parse(JSON.stringify(preset.rules || {}));
  const activeHeaders = extractHeaders(csvInput.value);

  if (activeHeaders.length) {
    const nextMap = {};
    activeHeaders.forEach((col) => {
      nextMap[col] = savedRules[col]
        ? { ...savedRules[col] }
        : { target: toTitleLabel(col), rule: guessRule(col) };
    });
    currentRulesMap = nextMap;
  } else {
    currentRulesMap = savedRules;
  }

  renderMapperList();
}

function renderStats(stats) {
  if (!stats) {
    statsStrip.classList.add("hidden");
    return;
  }
  statsStrip.classList.remove("hidden");
  statsStrip.innerHTML = `
    <div class="stat-pill">Input Rows: <strong>${stats.input_rows}</strong></div>
    <div class="stat-pill">Output Rows: <strong>${stats.output_rows}</strong></div>
    <div class="stat-pill">Mapped Columns: <strong>${stats.mapped_columns}</strong></div>
    <div class="stat-pill">Warnings: <strong>${stats.warning_count}</strong></div>
  `;
}

function renderWarnings(warnings) {
  if (!warnings || !warnings.length) {
    warningsBox.classList.add("hidden");
    warningsBox.innerHTML = "";
    return;
  }
  warningsBox.classList.remove("hidden");
  warningsBox.innerHTML = `
    <strong>Validation Warnings (${warnings.length}):</strong>
    <ul>${warnings.map((w) => `<li>${w}</li>`).join("")}</ul>
  `;
}

function setExportButtonsEnabled(enabled) {
  downloadBtn.disabled = !enabled;
  if (downloadXlsxBtn) {
    downloadXlsxBtn.disabled = !enabled;
  }
}

function renderPreview(rows) {
  latestRows = rows || [];
  if (!latestRows.length) {
    previewTableWrap.innerHTML = `<p class="empty-state">No rows returned (check if all columns were skipped).</p>`;
    setExportButtonsEnabled(false);
    return;
  }

  latestHeaders = Object.keys(latestRows[0]);
  const thead = `<tr>${latestHeaders.map((h) => `<th>${h}</th>`).join("")}</tr>`;
  const tbody = latestRows
    .map(
      (r) =>
        `<tr>${latestHeaders.map((h) => `<td>${r[h] ?? ""}</td>`).join("")}</tr>`
    )
    .join("");

  previewTableWrap.innerHTML = `<table><thead>${thead}</thead><tbody>${tbody}</tbody></table>`;
  setExportButtonsEnabled(true);
}

function rowsToCsv(headers, rows) {
  const delim = getDelimiter();
  const escapeCell = (val) => {
    const s = String(val ?? "");
    const needsQuote = s.includes('"') || s.includes("\n") || s.includes(delim);
    return needsQuote ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.map(escapeCell).join(delim),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(delim)),
  ];
  return lines.join("\n");
}

function buildTransformPayload() {
  return {
    csv_text: csvInput.value,
    column_rules: currentRulesMap,
    date_format: dateFormatSelect.value,
    delimiter: delimiterSelect.value,
  };
}

async function runTransform() {
  transformBtn.disabled = true;
  transformBtn.textContent = "Transforming...";

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildTransformPayload()),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Transform request failed");
    }
    renderStats(data.stats);
    renderWarnings(data.warnings);
    renderPreview(data.rows);
  } catch (err) {
    warningsBox.classList.remove("hidden");
    warningsBox.innerHTML = `<strong>Error:</strong> ${err.message} (Make sure FastAPI is running on port 8000.)`;
  } finally {
    transformBtn.disabled = false;
    transformBtn.textContent = "Transform CSV";
  }
}

async function runXlsxExport() {
  if (!latestRows.length || !downloadXlsxBtn) return;

  setExportButtonsEnabled(false);
  downloadXlsxBtn.textContent = "Exporting...";

  try {
    const res = await fetch(XLSX_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildTransformPayload()),
    });
    if (!res.ok) {
      throw new Error("XLSX export failed");
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cleaned_output.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    warningsBox.classList.remove("hidden");
    warningsBox.innerHTML = `<strong>Error:</strong> ${err.message}`;
  } finally {
    setExportButtonsEnabled(latestRows.length > 0);
    downloadXlsxBtn.textContent = "Download .XLSX";
  }
}

browseBtn.addEventListener("click", () => csvFile.click());

csvFile.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    csvInput.value = txt;
    handleCsvTextChange(txt, true);
  });
});

sampleBtn.addEventListener("click", () => {
  csvInput.value = SAMPLE_CSV;
  handleCsvTextChange(SAMPLE_CSV, true);
});

csvInput.addEventListener("input", () => handleCsvTextChange(csvInput.value, false));
delimiterSelect.addEventListener("change", () => handleCsvTextChange(csvInput.value, true));
colFilterInput.addEventListener("input", renderMapperList);

autoDetectBtn.addEventListener("click", () => {
  handleCsvTextChange(csvInput.value, true);
});

skipAllBtn.addEventListener("click", () => {
  Object.keys(currentRulesMap).forEach((col) => {
    currentRulesMap[col].target = "";
  });
  renderMapperList();
});

savePresetBtn.addEventListener("click", () => {
  const name = (presetNameInput.value || "").trim();
  if (!name) return;

  const store = loadPresets();
  store[name] = {
    date_format: dateFormatSelect.value,
    delimiter: delimiterSelect.value,
    csv_text: csvInput.value,
    rules: JSON.parse(JSON.stringify(currentRulesMap)),
  };

  savePresetsStore(store);
  refreshPresetDropdown(name);
  presetNameInput.value = "";
});

applyPresetBtn.addEventListener("click", () => {
  applyPresetByName(presetSelect.value);
});

presetSelect.addEventListener("change", () => {
  if (presetSelect.value) {
    applyPresetByName(presetSelect.value);
  }
});

deletePresetBtn.addEventListener("click", () => {
  const name = presetSelect.value;
  if (!name) return;
  const store = loadPresets();
  delete store[name];
  savePresetsStore(store);
  refreshPresetDropdown("");
});

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("is-dragover");
});

dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));

dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("is-dragover");
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    csvInput.value = txt;
    handleCsvTextChange(txt, true);
  });
});

transformBtn.addEventListener("click", runTransform);

downloadBtn.addEventListener("click", () => {
  if (!latestRows.length) return;
  const csvContent = "\uFEFF" + rowsToCsv(latestHeaders, latestRows);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cleaned_output.csv";
  a.click();
  URL.revokeObjectURL(url);
});

if (downloadXlsxBtn) {
  downloadXlsxBtn.addEventListener("click", runXlsxExport);
}

refreshPresetDropdown();