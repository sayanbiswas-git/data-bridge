const API_URL = "http://127.0.0.1:8000/transform";

const SAMPLE_CSV = `customer_name,order_date,phone_no,total_paid
  Rohan   Das ,2026-12-01,9876543210,"₹ 2,450.00"
Priya Sen,01/12/2026,+91-91234-56789,"$1,100.50"
Ananya Roy,32/13/2026,12345,"₹ 800"`;

let latestRows = [];
let latestHeaders = [];

const csvInput = document.getElementById("csvInput");
const csvFile = document.getElementById("csvFile");
const browseBtn = document.getElementById("browseBtn");
const sampleBtn = document.getElementById("sampleBtn");
const dropzone = document.getElementById("dropzone");
const mapperList = document.getElementById("mapperList");
const transformBtn = document.getElementById("transformBtn");
const downloadBtn = document.getElementById("downloadBtn");
const dateFormatSelect = document.getElementById("dateFormat");
const warningsBox = document.getElementById("warningsBox");
const previewTableWrap = document.getElementById("previewTableWrap");

function extractHeaders(text) {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0);
  if (!firstLine) return [];
  // Simple header split for initial column detection
  return firstLine.split(",").map((h) => h.replace(/^"|"$/g, "").trim());
}

function guessRule(headerName) {
  const h = headerName.toLowerCase();
  if (h.includes("date") || h.includes("dt")) return "date";
  if (h.includes("phone") || h.includes("mobile") || h.includes("tel")) return "phone_in";
  if (h.includes("amount") || h.includes("price") || h.includes("total") || h.includes("paid")) {
    return "currency";
  }
  return "text";
}

function toTitleLabel(headerName) {
  return headerName
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function rebuildMapper(text) {
  const headers = extractHeaders(text).filter(Boolean);
  if (!headers.length) {
    mapperList.innerHTML = `<p class="empty-state">No column headers detected yet.</p>`;
    transformBtn.disabled = true;
    return;
  }

  mapperList.innerHTML = headers
    .map((col, idx) => {
      const rule = guessRule(col);
      const target = toTitleLabel(col);
      return `
        <div class="mapper-row" data-index="${idx}">
          <span class="src-col" title="${col}">${col}</span>
          <input type="text" class="target-input" value="${target}" placeholder="Target column (blank = skip)" />
          <select class="rule-select">
            <option value="text" ${rule === "text" ? "selected" : ""}>Text</option>
            <option value="date" ${rule === "date" ? "selected" : ""}>Date</option>
            <option value="phone_in" ${rule === "phone_in" ? "selected" : ""}>Phone (+91)</option>
            <option value="currency" ${rule === "currency" ? "selected" : ""}>Currency</option>
          </select>
        </div>
      `;
    })
    .join("");

  transformBtn.disabled = false;
}

function collectColumnRules() {
  const rules = {};
  document.querySelectorAll(".mapper-row").forEach((row) => {
    const srcCol = row.querySelector(".src-col").textContent.trim();
    const target = row.querySelector(".target-input").value.trim();
    const rule = row.querySelector(".rule-select").value;
    rules[srcCol] = { target, rule };
  });
  return rules;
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

function renderPreview(rows) {
  latestRows = rows || [];
  if (!latestRows.length) {
    previewTableWrap.innerHTML = `<p class="empty-state">No rows returned.</p>`;
    downloadBtn.disabled = true;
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
  downloadBtn.disabled = false;
}

function rowsToCsv(headers, rows) {
  const escapeCell = (val) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(",")),
  ];
  return lines.join("\n");
}

async function runTransform() {
  const payload = {
    csv_text: csvInput.value,
    column_rules: collectColumnRules(),
    date_format: dateFormatSelect.value,
  };

  transformBtn.disabled = true;
  transformBtn.textContent = "Transforming...";

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Transform request failed");
    }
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

browseBtn.addEventListener("click", () => csvFile.click());

csvFile.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  file.text().then((txt) => {
    csvInput.value = txt;
    rebuildMapper(txt);
  });
});

sampleBtn.addEventListener("click", () => {
  csvInput.value = SAMPLE_CSV;
  rebuildMapper(SAMPLE_CSV);
});

csvInput.addEventListener("input", () => rebuildMapper(csvInput.value));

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
    rebuildMapper(txt);
  });
});

transformBtn.addEventListener("click", runTransform);

downloadBtn.addEventListener("click", () => {
  if (!latestRows.length) return;
  const csvContent = rowsToCsv(latestHeaders, latestRows);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cleaned_output.csv";
  a.click();
  URL.revokeObjectURL(url);
});