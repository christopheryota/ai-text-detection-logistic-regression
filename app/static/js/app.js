const API_BASE = "";
const MAX_CHARS = 30000;
const FETCH_TIMEOUT_MS = 60000;

const els = {
  themeToggle: document.getElementById("themeToggle"),
  textInput: document.getElementById("textInput"),
  wordCount: document.getElementById("wordCount"),
  charCount: document.getElementById("charCount"),
  sampleButton: document.getElementById("sampleButton"),
  clearButton: document.getElementById("clearButton"),
  scanButton: document.getElementById("scanButton"),
  btnSpinner: document.getElementById("btnSpinner"),
  btnProgress: document.getElementById("btnProgress"),
  scanCard: document.querySelector(".input-card"),
  resultSection: document.getElementById("report"),
  emptyState: document.getElementById("emptyState"),
  document: document.getElementById("document"),
  popover: document.getElementById("popover"),
  popoverLabel: document.getElementById("popoverLabel"),
  popoverScore: document.getElementById("popoverScore"),
  popoverSummary: document.getElementById("popoverSummary"),
  popoverSignals: document.getElementById("popoverSignals"),
  popoverArrow: document.getElementById("popoverArrow"),
  leadStatement: document.getElementById("leadStatement"),
  leadConfidence: document.getElementById("leadConfidence"),
  spectrumMarker: document.getElementById("spectrumMarker"),
  markerPct: document.getElementById("markerPct"),
  spectrumRange: document.getElementById("spectrumRange"),
  passageStrip: document.getElementById("passageStrip"),
  metaWords: document.getElementById("metaWords"),
  metaPassages: document.getElementById("metaPassages"),
  evidenceBalance: document.getElementById("evidenceBalance"),
  evidenceAI: document.getElementById("evidenceAI"),
  evidenceHuman: document.getElementById("evidenceHuman"),
  evidenceSummary: document.getElementById("evidenceSummary"),
  reportTitle: document.getElementById("reportTitle"),
  reportDate: document.getElementById("reportDate"),
  reportWords: document.getElementById("reportWords"),
  reportReadTime: document.getElementById("reportReadTime"),
  reportPassages: document.getElementById("reportPassages"),
  scoreMixOverall: document.getElementById("scoreMixOverall"),
  scoreMixPassage: document.getElementById("scoreMixPassage"),
  scoreMixNote: document.getElementById("scoreMixNote"),
  flaggedPanel: document.getElementById("flaggedPanel"),
  flaggedList: document.getElementById("flaggedList"),
  flaggedSort: document.getElementById("flaggedSort"),
  shortcutsDialog: document.getElementById("shortcutsDialog"),
  shortcutsClose: document.getElementById("shortcutsClose"),
  writingProfileBlock: document.getElementById("writingProfileBlock"),
  writingProfileGrid: document.getElementById("writingProfileGrid"),
  howReachedBlock: document.getElementById("howReachedBlock"),
  howReachedSteps: document.getElementById("howReachedSteps"),
  deltaCard: document.getElementById("deltaCard"),
  deltaScore: document.getElementById("deltaScore"),
  deltaStrength: document.getElementById("deltaStrength"),
  deltaFlagged: document.getElementById("deltaFlagged"),
  reliabilityMeter: document.getElementById("reliabilityMeter"),
  reliabilityBar: document.getElementById("reliabilityBar"),
  reliabilityLabel: document.getElementById("reliabilityLabel"),
  reliabilityNote: document.getElementById("reliabilityNote"),
  sampleMenu: document.getElementById("sampleMenu"),
  historyDrawer: document.getElementById("historyDrawer"),
  historyList: document.getElementById("historyList"),
  historyClose: document.getElementById("historyClose"),
  historyClear: document.getElementById("historyClear"),
  historyCompare: document.getElementById("historyCompare"),
  historyCompareSection: document.getElementById("historyCompareSection"),
  historyComparePairs: document.getElementById("historyComparePairs"),
  historyCompareCancel: document.getElementById("historyCompareCancel"),
  exportDialog: document.getElementById("exportDialog"),
  exportHtml: document.getElementById("exportHtml"),
  exportData: document.getElementById("exportData"),
  exportCopy: document.getElementById("exportCopy"),
  exportPrint: document.getElementById("exportPrint"),
  exportClose: document.getElementById("exportClose"),
  observationsList: document.getElementById("observationsList"),
  rescanButton: document.getElementById("rescanButton"),
  copyButton: document.getElementById("copyButton"),
  printButton: document.getElementById("printButton"),
  downloadButton: document.getElementById("downloadButton"),
  recentList: document.getElementById("recentList"),
  recentSection: document.getElementById("recentSection"),
  recentClear: document.getElementById("recentClear"),
  techRawScore: document.getElementById("techRawScore"),
  techThreshHuman: document.getElementById("techThreshHuman"),
  techThreshMixed: document.getElementById("techThreshMixed"),
  techBaseline: document.getElementById("techBaseline"),
  techFeatures: document.getElementById("techFeatures"),
  techPassages: document.getElementById("techPassages"),
  toast: document.getElementById("toast"),
};

const SAMPLE_TEXT = `The quick brown fox jumps over the lazy dog. This is a simple sentence written by a person. Artificial intelligence can generate text that looks very similar to human writing. Machine learning models are trained on vast amounts of data to predict the next word in a sequence. However, detectors look for patterns in word choice and sentence structure that distinguish AI output from human prose. Not every long text was written by a machine, and not every short text was written by a person.`;

// ---------- Phase 2 state ----------
let currentFlaggedIndex = -1;
let pinnedMark = null;
let previousScan = null;
let compareSelection = [];

// ---------- Theme ----------
function initTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  els.themeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
  els.themeToggle.addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "light");
  });
}

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("verify-ai-theme", dark ? "dark" : "light");
  els.themeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
}

// ---------- Counts ----------
function updateCounts() {
  const text = els.textInput ? els.textInput.value : "";
  const words = text.trim() ? text.split(/\s+/).length : 0;
  if (els.wordCount) els.wordCount.textContent = words;
  if (els.charCount) els.charCount.textContent = text.length;
}

function initScan() {
  els.textInput.addEventListener("input", updateCounts);
  els.scanButton.addEventListener("click", () => scanText(els.textInput ? els.textInput.value : ""));
  els.rescanButton.addEventListener("click", () => {
    if (els.textInput) {
      els.textInput.value = window.__lastScan && window.__lastScan.text ? window.__lastScan.text : "";
    }
    updateCounts();
    if (els.resultSection) els.resultSection.hidden = true;
    if (els.emptyState) els.emptyState.hidden = false;
    hideDeltaCard();
    if (els.scanCard) els.scanCard.scrollIntoView({ behavior: "smooth" });
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      scanText(els.textInput ? els.textInput.value : "");
    }
  });
}

function initClear() {
  els.clearButton.addEventListener("click", () => {
    if (els.textInput) els.textInput.value = "";
    updateCounts();
  });
}

async function scanText(text) {
  if (!text.trim()) {
    showToast("Paste some text first.");
    return;
  }
  if (text.length > MAX_CHARS) {
    showToast(`Text is too long (max ${MAX_CHARS} characters).`);
    return;
  }

  setLoading(true);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Analysis failed");
    renderReport(data, text);
    addRecent(data, text);
  } catch (err) {
    els.emptyState.hidden = false;
    els.emptyState.style.opacity = "1";
    els.resultSection.hidden = true;
    if (err.name === "AbortError") {
      showToast("The scan took too long. Please try again.");
    } else {
      showToast(err.message || "Analysis failed.");
    }
  } finally {
    clearTimeout(timeoutId);
    setLoading(false);
  }
}

function setLoading(loading) {
  if (loading) {
    if (els.scanButton) {
      els.scanButton.classList.add("scan-loading");
      els.scanButton.disabled = true;
    }
    if (els.btnProgress) els.btnProgress.style.width = "0%";
    let pct = 0;
    const iv = setInterval(() => {
      pct += Math.random() * 12;
      if (pct > 90) pct = 90;
      if (els.btnProgress) els.btnProgress.style.width = `${pct}%`;
    }, 100);
    if (els.scanButton) els.scanButton._iv = iv;

    // Show skeleton in result containers, hide empty state with crossfade
    els.resultSection.hidden = false;
    els.emptyState.style.opacity = "0";
    setTimeout(() => { els.emptyState.hidden = true; }, 300);

    // Skeleton: report header
    els.reportTitle.innerHTML = `<div class="skeleton-line skeleton-title"></div>`;
    els.reportDate.innerHTML = `<div class="skeleton-line skeleton-meta"></div>`;
    els.reportWords.innerHTML = `<div class="skeleton-line skeleton-meta"></div>`;
    els.reportReadTime.innerHTML = `<div class="skeleton-line skeleton-meta"></div>`;
    els.reportPassages.innerHTML = `<div class="skeleton-line skeleton-meta"></div>`;

    // Skeleton: lead statement
    els.leadStatement.innerHTML = `<div class="skeleton-line skeleton-statement"></div>`;
    els.leadConfidence.innerHTML = `<div class="skeleton-line skeleton-confidence"></div>`;

    // Skeleton: spectrum + strip
    els.spectrumRange.style.width = "0%";
    els.spectrumMarker.style.left = "0%";
    els.markerPct.textContent = "0%";
    els.passageStrip.innerHTML = "";
    for (let i = 0; i < 24; i++) {
      const b = document.createElement("div");
      b.className = "skeleton-block";
      els.passageStrip.appendChild(b);
    }

    // Skeleton: evidence cards
    els.evidenceAI.innerHTML = "";
    els.evidenceHuman.innerHTML = "";
    [els.evidenceAI, els.evidenceHuman].forEach((group) => {
      for (let i = 0; i < 3; i++) {
        const c = document.createElement("div");
        c.className = "skeleton-card";
        group.appendChild(c);
      }
    });

    // Skeleton: document viewer
    els.document.textContent = "";
    for (let i = 0; i < 10; i++) {
      const line = document.createElement("div");
      line.className = "skeleton-line viewer-line";
      line.style.height = "1.8em";
      els.document.appendChild(line);
    }
  } else {
    els.scanButton.classList.remove("scan-loading");
    els.scanButton.disabled = false;
    if (els.scanButton._iv) {
      clearInterval(els.scanButton._iv);
      els.scanButton._iv = null;
    }
    if (els.btnProgress) els.btnProgress.style.width = "100%";
    if (els.btnProgress) {
      setTimeout(() => { els.btnProgress.style.width = "0%"; }, 300);
    }
  }
}

// ---------- Helpers ----------
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function labelClass(label) {
  if (label === "Human-written") return "human";
  if (label === "Mixed / unclear") return "mixed";
  return "ai";
}

function countUp(el, end, dur = 700) {
  const start = parseFloat(el.textContent.replace(/%|,/g, "")) || 0;
  const startTime = performance.now();
  function step(now) {
    const t = Math.min(1, (now - startTime) / dur);
    const val = start + (end - start) * easeOut(t);
    el.textContent = Math.round(val) + (el.textContent.includes("%") ? "%" : "");
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

// ---------- Render report ----------
function renderReport(data, fullText) {
  console.log("[Verify AI] renderReport called, segments=" + (data.segments || []).length + ", score=" + data.overall_score);
  // Reset pinned popover state so popovers work on the new render
  pinnedMark = null;
  const segments = data.segments || [];

  // Report header
  const firstWords = fullText.trim().split(/\s+/).slice(0, 12).join(" ");
  const reportTitle = firstWords + (fullText.trim().split(/\s+/).length > 12 ? "…" : "");
  els.reportTitle.textContent = reportTitle || "Untitled report";
  const ts = data.timestamp ? new Date(data.timestamp).toLocaleString() : "—";
  els.reportDate.textContent = ts;
  els.reportWords.textContent = `${data.word_count} words`;
  els.reportReadTime.textContent = `~${data.reading_time} min read`;
  els.reportPassages.textContent = `${segments.length} passage${segments.length !== 1 ? "s" : ""}`;

  // Build document with intensity-scaled highlights using DocumentFragment (single pass)
  const docFragment = document.createDocumentFragment();
  let cursor = 0;
  segments.forEach((seg, i) => {
    if (seg.start > cursor) {
      const span = document.createElement("span");
      span.className = "neutral";
      span.textContent = fullText.slice(cursor, seg.start);
      docFragment.appendChild(span);
    }
    const cls = labelClass(seg.label);
    const intensity = Math.abs(seg.score - 50) / 50;
    const alpha = (0.12 + intensity * 0.62).toFixed(2);
    const baseColor = getCssVar(`--${cls}`);
    const rgb = hexToRgb(baseColor);
    const mark = document.createElement("mark");
    mark.className = cls;
    mark.setAttribute("data-intensity", "");
    mark.setAttribute("tabindex", "0");
    mark.setAttribute("role", "button");
    mark.setAttribute("data-index", String(i));
    mark.setAttribute("data-start", String(seg.start));
    mark.setAttribute("data-end", String(seg.end));
    mark.setAttribute("data-score", String(seg.score));
    mark.setAttribute("data-label", seg.label);
    mark.setAttribute("data-summary", seg.summary);
    mark.setAttribute("data-signals", JSON.stringify(seg.signals));
    mark.style.setProperty("--mark-alpha", alpha);
    mark.style.background = `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
    mark.style.borderLeft = `3px solid ${baseColor}`;
    mark.style.borderBottom = `2px solid ${baseColor}`;
    mark.textContent = seg.text;
    docFragment.appendChild(mark);
    cursor = seg.end;
  });
  if (cursor < fullText.length) {
    const span = document.createElement("span");
    span.className = "neutral";
    span.textContent = fullText.slice(cursor);
    docFragment.appendChild(span);
  }
  els.document.textContent = "";
  els.document.appendChild(docFragment);

  // Lead statement + confidence
  els.leadStatement.textContent = data.lead_statement;
  els.leadConfidence.textContent = data.confidence_line;

  // Spectrum marker
  const markerLeft = (data.overall_score / 100) * 100;
  els.spectrumMarker.style.left = `0%`;
  els.markerPct.textContent = "0%";
  els.spectrumMarker.classList.remove("arrived");

  // Range band
  const scores = segments.map((s) => s.score);
  const minScore = scores.length ? Math.min(...scores) : data.overall_score;
  const maxScore = scores.length ? Math.max(...scores) : data.overall_score;
  const rangeLeft = (minScore / 100) * 100;
  const rangeWidth = ((maxScore - minScore) / 100) * 100;
  els.spectrumRange.style.left = `${rangeLeft}%`;
  els.spectrumRange.style.width = `${Math.max(rangeWidth, 4)}%`;

  // Border color by label
  const cls = labelClass(data.overall_label);
  if (cls === "human") els.spectrumMarker.style.borderColor = getCssVar("--human");
  else if (cls === "mixed") els.spectrumMarker.style.borderColor = getCssVar("--mixed");
  else els.spectrumMarker.style.borderColor = getCssVar("--accent");

  // Passage strip
  els.passageStrip.innerHTML = "";
  const stripFragment = document.createDocumentFragment();
  segments.forEach((seg, i) => {
    const block = document.createElement("div");
    block.className = `passage-block ${labelClass(seg.label)}`;
    block.setAttribute("tabindex", "0");
    block.setAttribute("role", "button");
    block.setAttribute("aria-label", `Passage ${i + 1}, ${seg.label}, ${seg.score}%`);
    block.title = `${seg.label} · ${seg.score}%`;
    block.style.left = `${(seg.score / 100) * 100}%`;
    block.dataset.index = i;
    stripFragment.appendChild(block);
  });
  els.passageStrip.appendChild(stripFragment);

  // Animate marker slide-in
  requestAnimationFrame(() => {
    els.markerPct.textContent = `${Math.round(data.overall_score)}%`;
    countUp(els.markerPct, data.overall_score, 800);
    els.spectrumMarker.style.left = `${markerLeft}%`;
    els.spectrumMarker.classList.add("arrived");
    setTimeout(() => els.spectrumMarker.classList.remove("arrived"), 1200);
  });

  // Score vs passage mix consistency
  const b = data.breakdown || {};
  const humanW = b["Human-written"] ?? 0;
  const mixedW = b["Mixed / unclear"] ?? 0;
  const aiW = b["AI-generated"] ?? 0;

  let mixLabel, mixScore;
  if (humanW >= mixedW && humanW >= aiW) { mixLabel = "Human-leaning"; mixScore = 15; }
  else if (aiW >= humanW && aiW >= mixedW) { mixLabel = "AI-leaning"; mixScore = 85; }
  else { mixLabel = "Mixed"; mixScore = 50; }

  els.scoreMixOverall.textContent = `${Math.round(data.overall_score)}%`;
  els.scoreMixPassage.textContent = `${mixLabel} (${Math.max(humanW, mixedW, aiW)}% dominant)`;

  const diff = Math.abs(data.overall_score - mixScore);
  if (diff > 15) {
    els.scoreMixNote.hidden = false;
    els.scoreMixNote.textContent = `The whole-text score weighs the document as a single unit, while the passage mix counts each passage separately, so they can differ.`;
  } else {
    els.scoreMixNote.hidden = true;
  }

  // Meta
  els.metaWords.textContent = data.word_count;
  countUp(els.metaWords, data.word_count, 700);
  const flagged = segments.filter((s) => s.label !== "Human-written").length;
  els.metaPassages.textContent = flagged;

  // Evidence
  renderEvidence(data.evidence);

  // Flagged passages panel
  renderFlaggedPassages(segments);

  // Writing profile (observations rendered here for now; Phase 3 expands)
  renderWritingProfile(data, fullText, segments);

  // How this result was reached (placeholder; Phase 3 expands)
  renderHowReached(data, segments);

  // Technical details
  renderTechnical(data.technical);

  // Show result + hide empty state with crossfade (no height jump - containers are bounded)
  els.emptyState.style.opacity = "0";
  setTimeout(() => {
    els.emptyState.hidden = true;
  }, 300);
  els.resultSection.hidden = false;
  els.resultSection.style.opacity = "0";
  // Force reflow then fade in
  requestAnimationFrame(() => {
    els.resultSection.style.opacity = "1";
    els.resultSection.classList.add("fade-up");
    setTimeout(() => {
      els.resultSection.classList.remove("fade-up");
    }, 600);
  });
  // Single scroll into view with scroll-margin-top for sticky header
  els.resultSection.scrollIntoView({ behavior: "smooth", block: "start" });

  setupPopovers();

  // Store last scan for export
  window.__lastScan = { data, text: fullText };

  // Delta card: compare with previous scan
  if (previousScan) {
    showDeltaCard(previousScan, data);
  } else {
    hideDeltaCard();
  }
  previousScan = data;

  // Add to history
  addToHistory(data, fullText);
}

function hexToRgb(hex) {
  const c = hex.replace("#", "");
  return {
    r: parseInt(c.slice(0, 2), 16),
    g: parseInt(c.slice(2, 4), 16),
    b: parseInt(c.slice(4, 6), 16),
  };
}

function getCssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#000000";
}

function renderWritingProfile(data, fullText, segments) {
  // Observations list
  if (els.observationsList) {
    els.observationsList.innerHTML = "";
    (data.observations || []).forEach((o) => {
      const li = document.createElement("li");
      li.innerHTML = `<strong>${escapeHtml(o.label)}:</strong> ${escapeHtml(o.value)}`;
      els.observationsList.appendChild(li);
    });
  }

  // Writing profile grid
  if (els.writingProfileGrid) {
    const words = fullText.split(/\s+/).filter(w => w.length > 0).length;
    const sentenceParts = fullText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const sentenceCount = sentenceParts.length;
    const lengths = sentenceParts.map(s => s.split(/\s+/).filter(w => w.length > 0).length);
    const avgLen = sentenceCount ? (words / sentenceCount).toFixed(1) : "0";
    const minLen = lengths.length ? Math.min(...lengths) : 0;
    const maxLen = lengths.length ? Math.max(...lengths) : 0;
    const variation = sentenceCount ? ((Math.max(...lengths) - Math.min(...lengths)) / Math.max(1, Math.max(...lengths)) * 100).toFixed(0) : "0";

    function countSyllables(word) {
      const w = word.toLowerCase().replace(/[^a-z]/g, "");
      if (!w) return 1;
      const matches = w.match(/[aeiouy]+/g);
      let syllables = matches ? matches.length : 1;
      if (w.endsWith("e") && syllables > 1) syllables--;
      return Math.max(1, syllables);
    }
    const totalSyllables = fullText.split(/\s+/).reduce((sum, w) => sum + countSyllables(w), 0);
    const flesch = sentenceCount && words
      ? Math.max(0, Math.min(100, 206.835 - 1.015 * (words / sentenceCount) - 84.6 * (totalSyllables / words))).toFixed(0)
      : "0";
    let fleschGrade = "Standard";
    if (flesch >= 90) fleschGrade = "Very easy";
    else if (flesch >= 80) fleschGrade = "Easy";
    else if (flesch >= 70) fleschGrade = "Fairly easy";
    else if (flesch >= 60) fleschGrade = "Standard";
    else if (flesch >= 50) fleschGrade = "Fairly difficult";
    else if (flesch >= 30) fleschGrade = "Difficult";
    else fleschGrade = "Very difficult";

    const uniqueWords = new Set(fullText.toLowerCase().split(/\s+/).filter(w => w.length > 0)).size;
    const variety = words ? (uniqueWords / words * 100).toFixed(0) : "0";

    const contractionMatches = fullText.match(/\b(n't|'re|'ve|'ll|'d|'s|'m)\b/gi) || [];
    const contractionRate = words ? (contractionMatches.length / words * 100).toFixed(1) : "0";
    const fpMatches = fullText.match(/\b(i|me|my|myself|mine|we|us|our|ours|ourselves)\b/gi) || [];
    const fpRate = words ? (fpMatches.length / words * 100).toFixed(1) : "0";

    const openers = [];
    sentenceParts.forEach(s => {
      const ws = s.split(/\s+/).filter(w => w.length > 0);
      if (ws.length >= 3) openers.push(ws.slice(0, 3).join(" ").toLowerCase());
    });
    const openerCounts = {};
    openers.forEach(o => { openerCounts[o] = (openerCounts[o] || 0) + 1; });
    const repeatedOpener = Object.entries(openerCounts).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1])[0];

    const sparklineBars = lengths.map(l => Math.round(l / Math.max(1, maxLen) * 100)).join(",");

    els.writingProfileGrid.innerHTML = `
      <div class="writing-profile-metric">
        <div class="metric-value">${avgLen}</div>
        <div class="metric-label">Avg sentence length (words)</div>
        <div class="metric-note">${minLen} to ${maxLen} words per sentence. ${variation}% variation.</div>
        <div class="sparkline" aria-hidden="true">${sparklineBars.split(",").map(p => `<div class="sparkline-bar" style="height:${p}%"></div>`).join("")}</div>
      </div>
      <div class="writing-profile-metric">
        <div class="metric-value">${flesch}</div>
        <div class="metric-label">Flesch reading ease</div>
        <div class="metric-note">${fleschGrade}. Higher = easier to read.</div>
      </div>
      <div class="writing-profile-metric">
        <div class="metric-value">${variety}%</div>
        <div class="metric-label">Vocabulary variety</div>
        <div class="metric-note">${uniqueWords} unique of ${words} words. Lower variety = more repetition.</div>
      </div>
      <div class="writing-profile-metric">
        <div class="metric-value">${contractionRate}%</div>
        <div class="metric-label">Contraction rate</div>
        <div class="metric-note">${contractionMatches.length} contraction(s). More common in casual writing.</div>
      </div>
      <div class="writing-profile-metric">
        <div class="metric-value">${fpRate}%</div>
        <div class="metric-label">First-person rate</div>
        <div class="metric-note">${fpMatches.length} first-person word(s). Suggests personal voice.</div>
      </div>
      <div class="writing-profile-metric">
        <div class="metric-value">${repeatedOpener ? `'${repeatedOpener[0]}'` : "—"}</div>
        <div class="metric-label">Most repeated opener</div>
        <div class="metric-note">${repeatedOpener ? `opens ${repeatedOpener[1]} sentence(s)` : "None detected"}. Varied openers feel more natural.</div>
      </div>
    `;
  }

  if (els.writingProfileBlock) els.writingProfileBlock.hidden = false;
}

function renderHowReached(data, segments) {
  if (!els.howReachedBlock || !els.howReachedSteps) return;
  const aiThemes = (data.evidence && data.evidence.themes) ? data.evidence.themes.filter(t => t.direction === "ai").length : 0;
  const humanThemes = (data.evidence && data.evidence.themes) ? data.evidence.themes.filter(t => t.direction === "human").length : 0;
  els.howReachedSteps.innerHTML = `
    <div class="how-reached-step">
      <div class="step-num"><strong>1</strong> Read</div>
      <div class="step-text">Read ${data.word_count} words of input text.</div>
    </div>
    <div class="how-reached-step">
      <div class="step-num"><strong>2</strong> Split</div>
      <div class="step-text">Split into ${segments.length} passage${segments.length !== 1 ? "s" : ""} for scoring.</div>
    </div>
    <div class="how-reached-step">
      <div class="step-num"><strong>3</strong> Weigh</div>
      <div class="step-text">${aiThemes} AI-leaning and ${humanThemes} human-leaning wording patterns detected.</div>
    </div>
    <div class="how-reached-step">
      <div class="step-num"><strong>4</strong> Combine</div>
      <div class="step-text">Combined into a ${Math.round(data.overall_score)}% AI likelihood result.</div>
    </div>
  `;
  els.howReachedBlock.hidden = false;
}

// ---------- Evidence ----------
function renderEvidence(evidence) {
  els.evidenceBalance.textContent = `AI-leaning signals account for about ${evidence.balance_pct}% of the total push.`;
  els.evidenceSummary.textContent = evidence.summary;

  els.evidenceAI.innerHTML = "";
  els.evidenceHuman.innerHTML = "";

  evidence.themes.forEach((t) => {
    const card = document.createElement("div");
    card.className = `evidence-card ${t.direction}`;
    const strength = t.strength || strengthLabel(t.total_push);
    const chips = t.features
      .slice(0, 4)
      .map((f) => {
        const word = f.feature || f.word || "";
        const dir = f.direction || t.direction;
        return `<span class="evidence-chip ${dir}">${escapeHtml(word)}</span>`;
      })
      .join("");

    let explanation = "";
    if (t.direction === "ai") {
      explanation = `${t.label.toLowerCase()} pushed toward AI: ${chips}`;
    } else {
      explanation = `${t.label.toLowerCase()} pushed toward human: ${chips}`;
    }

    card.innerHTML = `
      <div class="evidence-card-content">
        <div class="evidence-icon ${t.direction}" aria-hidden="true">${t.direction === "ai" ? "&#9889;" : "&#10004;"}</div>
        <div class="evidence-text">${explanation}</div>
        <span class="evidence-strength ${strength}">${strength.charAt(0).toUpperCase() + strength.slice(1)}</span>
      </div>
    `;

    if (t.direction === "ai") {
      els.evidenceAI.appendChild(card);
    } else {
      els.evidenceHuman.appendChild(card);
    }
  });

  if (els.evidenceAI.children.length === 0) {
    els.evidenceAI.innerHTML = `<p style="font-size:var(--text-xs);color:var(--text-muted);">No strong AI-leaning themes found.</p>`;
  }
  if (els.evidenceHuman.children.length === 0) {
    els.evidenceHuman.innerHTML = `<p style="font-size:var(--text-xs);color:var(--text-muted);">No strong human-leaning themes found.</p>`;
  }
}

function strengthLabel(val) {
  const a = Math.abs(val);
  if (a >= 6.0) return "strong";
  if (a >= 2.5) return "moderate";
  return "weak";
}

// ---------- Observations ----------
function renderObservations(observations) {
  els.observationsList.innerHTML = "";
  observations.forEach((o) => {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${escapeHtml(o.label)}:</strong> ${escapeHtml(o.value)}`;
    els.observationsList.appendChild(li);
  });
}

// ---------- Technical details ----------
function renderTechnical(tech) {
  els.techRawScore.textContent = tech.raw_score;
  els.techThreshHuman.textContent = tech.thresholds.human_below;
  els.techThreshMixed.textContent = tech.thresholds.mixed_up_to;
  els.techBaseline.textContent = tech.baseline_contribution;

  els.techFeatures.innerHTML = "";
  tech.top_features.forEach((f) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(f.feature)}</td>
      <td>${f.weight}</td>
      <td>${f.value}</td>
      <td>${f.contribution}</td>
      <td><span style="color:var(--${f.direction})">${f.direction}</span></td>
    `;
    els.techFeatures.appendChild(tr);
  });

  els.techPassages.innerHTML = "";
  tech.per_passage_scores.forEach((p) => {
    const div = document.createElement("div");
    div.className = "tech-passage";
    div.innerHTML = `<span>chars ${p.start}&ndash;${p.end}</span> <span style="color:var(--${labelClass(p.label)})">${p.label} ${p.score}%</span>`;
    els.techPassages.appendChild(div);
  });
}

// ---------- Popovers on highlights (event delegation on viewer) ----------
function setupPopovers() {
  if (!els.document || !els.popover || !els.popoverLabel || !els.popoverScore
      || !els.popoverSummary || !els.popoverSignals || !els.popoverArrow) return;
  const popover = els.popover;

  function open(e, mark) {
    if (pinnedMark && pinnedMark !== mark) return;
    const score = mark.dataset.score;
    const label = mark.dataset.label;
    const summary = mark.dataset.summary || "";
    const signals = JSON.parse(mark.dataset.signals || "[]");

    els.popoverLabel.textContent = label;
    els.popoverScore.textContent = `${score}%`;
    els.popoverScore.className = `popover-score ${labelClass(label)}`;
    els.popoverSummary.textContent = summary;

    els.popoverSignals.innerHTML = "";
    signals.slice(0, 3).forEach((s) => {
      const span = document.createElement("span");
      span.className = `popover-signal ${s.direction}`;
      span.textContent = escapeHtml(s.word);
      els.popoverSignals.appendChild(span);
    });

    popover.classList.add("visible");
    positionPopover(e, popover, mark);
  }

  function close() {
    if (!pinnedMark) {
      popover.classList.remove("visible");
    }
  }

  function move(e) {
    if (pinnedMark) return;
    if (!popover.classList.contains("visible")) return;
    const mark = e.target.closest("mark");
    if (!mark) return;
    positionPopover(e, popover, mark);
  }

  // Event delegation on the document viewer: one listener for all marks (bound once)
  if (!window.__popoverDelegationBound) {
    els.document.addEventListener("mouseover", (e) => {
      const mark = e.target.closest("mark");
      if (!mark || pinnedMark) return;
      open(e, mark);
    });
    els.document.addEventListener("mousemove", move);
    els.document.addEventListener("mouseout", (e) => {
      if (pinnedMark) return;
      const mark = e.target.closest("mark");
      if (!mark) close();
    });
    els.document.addEventListener("focusin", (e) => {
      const mark = e.target.closest("mark");
      if (!mark || pinnedMark) return;
      open(e, mark);
    });
    els.document.addEventListener("focusout", (e) => {
      if (pinnedMark) return;
      close();
    });
    els.document.addEventListener("click", (e) => {
      const mark = e.target.closest("mark");
      if (!mark) return;
      e.preventDefault();
      e.stopPropagation();
      if (pinnedMark === mark) {
        pinnedMark = null;
        close();
      } else {
        pinnedMark = mark;
        open(e, mark);
      }
    });
    window.__popoverDelegationBound = true;
  }

  // Click elsewhere closes popover (unless pinning) — bound once
  if (!window.__popoverGlobalBound) {
    document.addEventListener("click", (e) => {
      if (pinnedMark) return;
      if (!popover.contains(e.target) && !e.target.closest("mark")) close();
    });
    window.__popoverGlobalBound = true;
  }
}

function positionPopover(e, popover, mark) {
  const rect = mark ? mark.getBoundingClientRect() : { left: e.clientX, top: e.clientY, width: 0, height: 0 };
  const arrow = els.popoverArrow;

  // Default position above the mark
  let left = rect.left + rect.width / 2 - popover.offsetWidth / 2;
  let top = rect.top - popover.offsetHeight - 10;
  let arrowLeft = popover.offsetWidth / 2 - 6;

  // Clamp horizontally to viewport
  const pad = 10;
  if (left < pad) { left = pad; arrowLeft = rect.left + rect.width / 2 - pad - 6; }
  if (left + popover.offsetWidth > window.innerWidth - pad) {
    left = window.innerWidth - popover.offsetWidth - pad;
    arrowLeft = rect.left + rect.width / 2 - left - 6;
  }

  // If no space above, show below
  if (top < pad) {
    top = rect.bottom + 10;
    if (top + popover.offsetHeight > window.innerHeight - pad) {
      top = rect.top - popover.offsetHeight - 10;
    }
    arrow.style.top = "0";
    arrow.style.borderBottom = "none";
    arrow.style.borderTop = "1px solid var(--border)";
  } else {
    arrow.style.top = "100%";
    arrow.style.borderTop = "none";
    arrow.style.borderBottom = "1px solid var(--border)";
  }

  arrow.style.left = `${Math.max(6, Math.min(arrowLeft, popover.offsetWidth - 12))}px`;
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
}

// ---------- Recent scans ----------
function getRecent() {
  try {
    return JSON.parse(localStorage.getItem("verify-ai-recent") || "[]");
  } catch {
    return [];
  }
}

function setRecent(list) {
  localStorage.setItem("verify-ai-recent", JSON.stringify(list.slice(0, 5)));
  renderRecent();
}

function addRecent(data, text) {
  const list = getRecent();
  const entry = {
    id: Date.now(),
    text,
    score: data.overall_score,
    label: data.overall_label,
    preview: text.slice(0, 60),
    date: new Date().toISOString(),
  };
  const filtered = list.filter((e) => e.text !== text);
  setRecent([entry, ...filtered]);
}

function renderRecent() {
  if (!els.recentList || !els.recentSection) return;
  const list = getRecent();
  els.recentList.innerHTML = "";
  if (!list.length) {
    els.recentList.innerHTML = `<p class="recent-empty">No recent scans.</p>`;
    els.recentSection.hidden = true;
    return;
  }
  els.recentSection.hidden = false;
  list.forEach((entry) => {
    const card = document.createElement("div");
    card.className = "recent-card";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Recent scan: ${entry.label}, ${entry.score}%`);
    const labelCls = labelClass(entry.label);
    card.innerHTML = `
      <h4>${escapeHtml(entry.preview)}&hellip;</h4>
      <div class="recent-meta">${new Date(entry.date).toLocaleDateString()}</div>
      <div class="recent-score" style="color:var(--${labelCls})">${entry.score}%</div>
      <span class="recent-label" style="background:color-mix(in srgb, var(--${labelCls}) 18%);color:var(--${labelCls}-strong, var(--${labelCls}))">${escapeHtml(entry.label)}</span>
    `;
    card.addEventListener("click", () => {
      if (!els.textInput) return;
      els.textInput.value = entry.text;
      updateCounts();
      scanText(entry.text);
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!els.textInput) return;
        els.textInput.value = entry.text;
        updateCounts();
        scanText(entry.text);
      }
    });
    els.recentList.appendChild(card);
  });
}

// ---------- Phase 2: Flagged passages and navigation ----------
function getFlaggedSegments(segments) {
  return segments.filter((s) => s.score >= 70 || s.score <= 30);
}

function sortFlagged(segments, by) {
  return [...segments].sort((a, b) => {
    if (by === "position") return a.start - b.start;
    const aStrength = Math.abs(a.score - 50);
    const bStrength = Math.abs(b.score - 50);
    return bStrength - aStrength;
  });
}

function renderFlaggedPassages(segments) {
  if (!els.flaggedPanel || !els.flaggedList) return;
  const flagged = getFlaggedSegments(segments);
  if (!flagged.length) {
    els.flaggedPanel.hidden = true;
    return;
  }
  els.flaggedPanel.hidden = false;
  const by = els.flaggedSort ? els.flaggedSort.value : "strength";
  const sorted = sortFlagged(flagged, by);

  els.flaggedList.innerHTML = "";
  sorted.forEach((seg, idx) => {
    const cls = labelClass(seg.label);
    const item = document.createElement("div");
    item.className = `flagged-item ${cls}`;
    item.setAttribute("tabindex", "0");
    item.setAttribute("role", "button");
    item.setAttribute("aria-label", `Passage ${cls}, score ${seg.score}%`);
    const excerpt = seg.text.trim().slice(0, 90) + (seg.text.trim().length > 90 ? "…" : "");
    item.innerHTML = `
      <div class="flagged-excerpt">${escapeHtml(excerpt)}</div>
      <div class="flagged-meta">
        <div class="flagged-score ${cls}">${seg.score}%</div>
        <div class="flagged-summary">${escapeHtml(seg.summary)}</div>
      </div>
    `;
    item.addEventListener("click", () => {
      navigateFlaggedTo(seg);
    });
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        navigateFlaggedTo(seg);
      }
    });
    els.flaggedList.appendChild(item);
  });
}

function navigateFlaggedTo(seg) {
  const mark = els.document.querySelector(`mark[data-start='${seg.start}'][data-end='${seg.end}']`);
  if (mark) {
    mark.scrollIntoView({ behavior: "smooth", block: "center" });
    flashMark(mark);
    mark.focus();
  }
}

function flashMark(mark) {
  mark.classList.add("mark-flashed");
  setTimeout(() => mark.classList.remove("mark-flashed"), 1200);
}

function navigateFlagged(direction) {
  const segments = Array.from(els.document.querySelectorAll("mark")).map((m) => ({
    start: parseInt(m.dataset.start, 10),
    end: parseInt(m.dataset.end, 10),
    score: parseFloat(m.dataset.score),
    label: m.dataset.label,
  }));
  const flagged = getFlaggedSegments(segments);
  if (!flagged.length) return;

  let nextIndex;
  if (direction === 1) {
    nextIndex = currentFlaggedIndex < flagged.length - 1 ? currentFlaggedIndex + 1 : 0;
  } else {
    nextIndex = currentFlaggedIndex > 0 ? currentFlaggedIndex - 1 : flagged.length - 1;
  }
  currentFlaggedIndex = nextIndex;
  navigateFlaggedTo(flagged[nextIndex]);
}

function openShortcutsDialog() {
  if (!els.shortcutsDialog) return;
  els.shortcutsDialog.hidden = false;
  els.shortcutsClose.focus();
}

function closeShortcutsDialog() {
  if (!els.shortcutsDialog) return;
  els.shortcutsDialog.hidden = true;
}

// ---------- FAQ accordion ----------
function initFaq() {
  document.querySelectorAll(".accordion-button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      const panel = document.getElementById(btn.getAttribute("aria-controls"));
      // Close all other accordion items
      document.querySelectorAll(".accordion-button").forEach((other) => {
        other.setAttribute("aria-expanded", "false");
        const p = document.getElementById(other.getAttribute("aria-controls"));
        if (p) p.classList.add("hidden");
      });
      if (!expanded && panel) {
        btn.setAttribute("aria-expanded", "true");
        panel.classList.remove("hidden");
      }
    });
  });
}

function addToHistory(data, text) {
  try {
    const list = getHistory();
    const entry = {
      id: Date.now(),
      text,
      score: data.overall_score,
      label: data.overall_label,
      title: text.trim().split(/\s+/).slice(0, 8).join(" ") + (text.trim().split(/\s+/).length > 8 ? "…" : ""),
      date: new Date().toISOString(),
      evidence: data.evidence,
      segments: data.segments,
    };
    const filtered = list.filter((e) => e.id !== entry.id);
    setHistory([entry, ...filtered]);
  } catch (e) {
    // localStorage unavailable or full — ignore gracefully
  }
}

function showDeltaCard(prev, current) {
  if (!els.deltaCard) return;
  const scoreDiff = Math.round(current.overall_score - prev.overall_score);
  const scoreDiffStr = scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff < 0 ? `${scoreDiff}` : "0";
  const prevStrength = (prev.evidence && prev.evidence.themes && prev.evidence.themes.length)
    ? prev.evidence.themes.reduce((a, b) => Math.abs(b.total_push) > Math.abs(a.total_push) ? b : a).strength
    : "weak";
  const currStrength = (current.evidence && current.evidence.themes && current.evidence.themes.length)
    ? current.evidence.themes.reduce((a, b) => Math.abs(b.total_push) > Math.abs(a.total_push) ? b : a).strength
    : "weak";
  const prevFlagged = (prev.segments || []).filter(s => s.score >= 70 || s.score <= 30).length;
  const currFlagged = (current.segments || []).filter(s => s.score >= 70 || s.score <= 30).length;

  els.deltaScore.textContent = `${scoreDiffStr} (${Math.round(current.overall_score)}% vs ${Math.round(prev.overall_score)}%)`;
  els.deltaStrength.textContent = `${currStrength.charAt(0).toUpperCase() + currStrength.slice(1)} (was ${prevStrength})`;
  els.deltaFlagged.textContent = `${currFlagged - prevFlagged >= 0 ? "+" : ""}${currFlagged - prevFlagged} (${currFlagged} vs ${prevFlagged})`;
  els.deltaCard.hidden = false;
}

function hideDeltaCard() {
  if (els.deltaCard) els.deltaCard.hidden = true;
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem("verify-ai-history") || "[]");
  } catch {
    return [];
  }
}

function setHistory(list) {
  try {
    localStorage.setItem("verify-ai-history", JSON.stringify(list.slice(0, 20)));
    renderHistory();
  } catch {
    // localStorage unavailable or full — ignore gracefully
  }
}

function renderHistory() {
  if (!els.historyList || !els.historyDrawer) return;
  const list = getHistory();
  els.historyList.innerHTML = "";
  if (!list.length) {
    els.historyList.innerHTML = `<p style="font-size:var(--text-xs);color:var(--text-muted);">No scan history.</p>`;
    return;
  }
  list.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "history-item";
    item.setAttribute("tabindex", "0");
    item.setAttribute("role", "button");
    item.setAttribute("aria-label", `History scan: ${entry.label}, ${entry.score}%`);
    const labelCls = labelClass(entry.label);
    const date = new Date(entry.date).toLocaleString();
    const strength = (entry.evidence && entry.evidence.themes && entry.evidence.themes.length)
      ? entry.evidence.themes.reduce((a, b) => Math.abs(b.total_push) > Math.abs(a.total_push) ? b : a).strength
      : "weak";
    item.innerHTML = `
      <div class="history-info">
        <div class="history-title">${escapeHtml(entry.title)}</div>
        <div class="history-meta">
          <span>${date}</span>
          <span class="${labelCls}">${entry.label}</span>
          <span>Strength: ${strength}</span>
        </div>
      </div>
      <button class="history-delete-btn" aria-label="Delete scan ${entry.id}">Delete</button>
    `;
    item.querySelector(".history-delete-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      removeFromHistory(entry.id);
    });
    item.addEventListener("click", () => {
      if (!els.textInput) return;
      els.textInput.value = entry.text;
      updateCounts();
      scanText(entry.text);
      closeHistoryDrawer();
    });
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!els.textInput) return;
        els.textInput.value = entry.text;
        updateCounts();
        scanText(entry.text);
        closeHistoryDrawer();
      }
    });
    els.historyList.appendChild(item);
  });
}

function removeFromHistory(id) {
  try {
    const list = getHistory().filter((e) => e.id !== id);
    setHistory(list);
    showToast("History entry removed.");
  } catch {
    // ignore
  }
}

function clearHistory() {
  try {
    localStorage.removeItem("verify-ai-history");
    renderHistory();
    showToast("History cleared.");
  } catch {
    // ignore
  }
}

function renderComparePairs() {
  if (!els.historyComparePairs) return;
  const list = getHistory();
  els.historyComparePairs.innerHTML = "";
  if (list.length < 2) {
    els.historyComparePairs.innerHTML = `<p style="font-size:var(--text-xs);color:var(--text-muted);">Need at least 2 history entries to compare.</p>`;
    return;
  }
  list.forEach((entry, i) => {
    const item = document.createElement("div");
    item.className = "history-compare-item";
    item.setAttribute("tabindex", "0");
    item.setAttribute("role", "button");
    item.setAttribute("aria-label", `Select ${entry.title} for comparison`);
    const labelCls = labelClass(entry.label);
    const strength = (entry.evidence && entry.evidence.themes && entry.evidence.themes.length)
      ? entry.evidence.themes.reduce((a, b) => Math.abs(b.total_push) > Math.abs(a.total_push) ? b : a).strength
      : "weak";
    item.innerHTML = `
      <div class="history-compare-info">
        <div class="history-compare-title">${escapeHtml(entry.title)}</div>
        <div class="history-compare-meta">
          <span class="${labelCls}">${entry.label} ${entry.score}%</span>
          <span>Strength: ${strength}</span>
        </div>
      </div>
      <button class="history-compare-select" data-id="${entry.id}">Select</button>
    `;
    item.querySelector(".history-compare-select").addEventListener("click", (e) => {
      e.stopPropagation();
      selectForCompare(entry.id);
    });
    els.historyComparePairs.appendChild(item);
  });
}

function selectForCompare(id) {
  if (compareSelection.includes(id)) return;
  compareSelection.push(id);
  if (compareSelection.length > 2) compareSelection = compareSelection.slice(1);
  renderComparePairs();
  if (compareSelection.length === 2) {
    showCompareResult();
  }
}

function showCompareResult() {
  const list = getHistory();
  const a = list.find((e) => e.id === compareSelection[0]);
  const b = list.find((e) => e.id === compareSelection[1]);
  if (!a || !b || !els.historyComparePairs) return;
  const scoreDiff = Math.round(b.score - a.score);
  const scoreDiffStr = scoreDiff > 0 ? `+${scoreDiff}` : scoreDiff < 0 ? `${scoreDiff}` : "0";
  const aFlagged = (a.segments || []).filter(s => s.score >= 70 || s.score <= 30).length;
  const bFlagged = (b.segments || []).filter(s => s.score >= 70 || s.score <= 30).length;
  const flaggedDiff = bFlagged - aFlagged;
  const flaggedDiffStr = flaggedDiff > 0 ? `+${flaggedDiff}` : flaggedDiff < 0 ? `${flaggedDiff}` : "0";
  els.historyComparePairs.innerHTML = `
    <div class="compare-result">
      <div class="compare-column">
        <div class="compare-title">${escapeHtml(a.title)}</div>
        <div class="compare-score ${labelClass(a.label)}">${Math.round(a.score)}%</div>
        <div class="compare-flagged">${aFlagged} flagged</div>
        <div class="compare-date">${new Date(a.date).toLocaleDateString()}</div>
      </div>
      <div class="compare-column">
        <div class="compare-title">${escapeHtml(b.title)}</div>
        <div class="compare-score ${labelClass(b.label)}">${Math.round(b.score)}%</div>
        <div class="compare-flagged">${bFlagged} flagged</div>
        <div class="compare-date">${new Date(b.date).toLocaleDateString()}</div>
      </div>
      <div class="compare-column compare-delta">
        <div class="compare-title">Delta</div>
        <div class="compare-score">${scoreDiffStr}</div>
        <div class="compare-flagged">${flaggedDiffStr} flagged</div>
        <div class="compare-date"></div>
      </div>
      <button class="button ghost" id="historyCompareReset">Reset selection</button>
    </div>
  `;
  document.getElementById("historyCompareReset")?.addEventListener("click", () => {
    compareSelection = [];
    renderComparePairs();
  });
}

function openHistoryDrawer() {
  if (!els.historyDrawer) return;
  renderHistory();
  els.historyDrawer.hidden = false;
  els.historyClose.focus();
}

function closeHistoryDrawer() {
  if (!els.historyDrawer) return;
  els.historyDrawer.hidden = true;
}

function openExportDialog() {
  if (!els.exportDialog) return;
  els.exportDialog.hidden = false;
  els.exportClose.focus();
}

function closeExportDialog() {
  if (!els.exportDialog) return;
  els.exportDialog.hidden = true;
}

function exportHtmlReport(data, fullText) {
  const css = Array.from(document.styleSheets)
    .filter((s) => {
      try { return s.href && s.href.includes("style.css"); } catch { return false; }
    })
    .map((s) => {
      try { return Array.from(s.cssRules).map((r) => r.cssText).join("\n"); } catch { return ""; }
    })
    .join("\n");

  const segments = data.segments || [];
  let docHtml = "";
  let cursor = 0;
  segments.forEach((seg, i) => {
    if (seg.start > cursor) {
      docHtml += `<span>${escapeHtml(fullText.slice(cursor, seg.start))}</span>`;
    }
    const cls = labelClass(seg.label);
    const intensity = Math.abs(seg.score - 50) / 50;
    const alpha = (0.12 + intensity * 0.62).toFixed(2);
    const baseColor = getCssVar(`--${cls}`);
    const rgb = hexToRgb(baseColor);
    docHtml += `<mark class="${cls}" style="--mark-alpha: ${alpha}; background: rgba(${rgb.r},${rgb.g},${rgb.b},${alpha}); border-left: 3px solid ${baseColor}; border-bottom: 2px solid ${baseColor}">${escapeHtml(seg.text)}</mark>`;
    cursor = seg.end;
  });
  if (cursor < fullText.length) {
    docHtml += `<span>${escapeHtml(fullText.slice(cursor))}</span>`;
  }

  const aiThemes = (data.evidence && data.evidence.themes) ? data.evidence.themes.filter(t => t.direction === "ai").length : 0;
  const humanThemes = (data.evidence && data.evidence.themes) ? data.evidence.themes.filter(t => t.direction === "human").length : 0;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Verify AI Report</title>
<style>
[hidden]{display:none !important}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: var(--font-sans); background: var(--canvas); color: var(--text); line-height: 1.5; padding: 2rem; }
${css}
.report-container { max-width: 800px; margin: 0 auto; }
.report-header { border-bottom: 1px solid var(--border); padding-bottom: 1rem; margin-bottom: 1.5rem; }
.report-title { font-size: 1.5rem; font-weight: 700; color: var(--text); margin: 0 0 0.5rem; }
.report-meta { font-size: 0.875rem; color: var(--text-soft); }
.spectrum { height: 32px; border-radius: 16px; border: 1px solid var(--border); position: relative; overflow: hidden; background: linear-gradient(90deg, var(--human-soft) 0%, var(--human-soft) 30%, var(--mixed-soft) 30%, var(--mixed-soft) 70%, var(--ai-soft) 70%, var(--ai-soft) 100%); margin: 1rem 0; }
.spectrum-range { position: absolute; top: 4px; bottom: 4px; border-radius: 12px; background: color-mix(in srgb, var(--accent) 35%); opacity: 0.55; }
.spectrum-marker { position: absolute; top: 50%; width: 32px; height: 32px; border-radius: 50%; background: var(--surface); border: 3px solid var(--border); transform: translate(-50%, -50%); }
.document { font-family: ui-monospace, monospace; font-size: 0.875rem; line-height: 1.8; white-space: pre-wrap; }
.document mark { border-radius: 6px; padding: 0 0.25rem; margin: 0 -1px; text-decoration: none; }
.limits-note { font-size: 0.75rem; color: var(--text-muted); margin-top: 1rem; border-top: 1px solid var(--border); padding-top: 1rem; }
.pipeline-note { font-size: 0.75rem; color: var(--text-muted); margin-top: 1rem; text-align: center; }
</style>
</head>
<body>
<div class="report-container">
  <div class="report-header">
    <h1 class="report-title">${escapeHtml(data.report_title || "Report")}</h1>
    <div class="report-meta">
      <span>${escapeHtml(new Date(data.timestamp).toLocaleString())}</span> &middot;
      <span>${data.word_count} words</span> &middot;
      <span>~${data.reading_time} min read</span>
    </div>
  </div>
  <h2>${escapeHtml(data.lead_statement)}</h2>
  <p>${escapeHtml(data.confidence_line)}</p>
  <div class="spectrum" id="exportSpectrum">
    <div class="spectrum-range" style="left: ${(Math.min(...segments.map(s=>s.score), data.overall_score)/100)*100}%; width: ${Math.max((Math.max(...segments.map(s=>s.score), data.overall_score) - Math.min(...segments.map(s=>s.score), data.overall_score))/100*100, 4)}%"></div>
    <div class="spectrum-marker" style="left: ${(data.overall_score/100)*100}%"></div>
  </div>
  <h3>Why the model leaned this way</h3>
  <p>${escapeHtml(data.evidence.summary)}</p>
  <h3>Document</h3>
  <div class="document">${docHtml}</div>
  <p class="limits-note">This is an estimate, not proof. Detectors can flag human writing as AI and miss AI writing. Use it as one signal among many.</p>
  <p class="pipeline-note">Verify AI is powered by logistic regression and a TF-IDF text-analysis pipeline.</p>
</div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `verify-ai-report-${new Date(data.timestamp).toISOString().slice(0,13).replace(/:/g,"-")}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("HTML report downloaded.");
}

function exportDataJson(data, fullText) {
  const payload = {
    timestamp: data.timestamp,
    overall_score: data.overall_score,
    overall_label: data.overall_label,
    lead_statement: data.lead_statement,
    confidence_line: data.confidence_line,
    word_count: data.word_count,
    reading_time: data.reading_time,
    segments: data.segments,
    evidence: data.evidence,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `verify-ai-data-${new Date(data.timestamp).toISOString().slice(0,13).replace(/:/g,"-")}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Data downloaded.");
}

function copySummaryText(data) {
  const summary = `Verify AI Report\nOverall: ${data.overall_label} (${Math.round(data.overall_score)}%)\nWords: ${data.word_count}\n${data.confidence_line}\n${data.evidence.summary}`;
  navigator.clipboard.writeText(summary).then(() => showToast("Summary copied."));
}

// ---------- Phase 5: Input experience ----------
const SAMPLES = {
  ai: "In recent years, the landscape of artificial intelligence has fostered a comprehensive ecosystem of innovative solutions. It is crucial to leverage these transformative technologies to navigate the multifaceted challenges of the modern paradigm. Ultimately, the robust and seamless integration of cutting-edge systems remains paramount for success.",
  casual: "honestly i don't really know what to say about this. like, it's just kinda whatever. you know? i guess i could try to explain it but it's pretty basic stuff. totally not a big deal.",
  formal: "The committee hereby resolves to implement the aforementioned policy effective immediately. Notwithstanding any prior deliberations, the board shall convene quarterly to review the implementation thereof.",
};

function initSamples() {
  if (!els.sampleButton || !els.sampleMenu || !els.textInput) return;
  els.sampleButton.addEventListener("click", (e) => {
    e.preventDefault();
    els.sampleMenu.hidden = !els.sampleMenu.hidden;
  });
  els.sampleMenu.querySelectorAll(".sample-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sample = SAMPLES[btn.dataset.sample];
      if (sample) {
        els.textInput.value = sample;
        updateCounts();
        els.sampleMenu.hidden = true;
      }
    });
  });
  // Click outside to close
  document.addEventListener("click", (e) => {
    if (els.sampleMenu && !els.sampleMenu.hidden && !els.sampleButton.contains(e.target) && !els.sampleMenu.contains(e.target)) {
      els.sampleMenu.hidden = true;
    }
  });
}

function initReliabilityMeter() {
  if (!els.reliabilityMeter || !els.textInput || !els.reliabilityBar
      || !els.reliabilityLabel || !els.reliabilityNote) return;
  els.textInput.addEventListener("input", () => {
    const words = els.textInput.value.trim() ? els.textInput.value.split(/\s+/).length : 0;
    const bar = els.reliabilityBar;
    const label = els.reliabilityLabel;
    const note = els.reliabilityNote;
    els.reliabilityMeter.hidden = false;
    if (words < 80) {
      bar.style.width = `${Math.max(0, (words / 80) * 40)}%`;
      bar.style.background = getCssVar("--accent");
      label.textContent = "Too short for a dependable read";
      note.textContent = "Under 80 words there is not enough signal for a dependable read.";
    } else if (words < 300) {
      bar.style.width = `${40 + ((words - 80) / 220) * 30}%`;
      bar.style.background = getCssVar("--mixed");
      label.textContent = "Fair";
      note.textContent = "Between 80 and 300 words, results are reasonably reliable but not definitive.";
    } else {
      bar.style.width = "100%";
      bar.style.background = getCssVar("--human");
      label.textContent = "Better evidence";
      note.textContent = "300+ words gives the model more signal to work with, making results more dependable.";
    }
  });
  // Initial state for pre-filled input
  const initialWords = els.textInput.value.trim() ? els.textInput.value.split(/\s+/).length : 0;
  if (initialWords > 0) {
    els.textInput.dispatchEvent(new Event("input"));
  }
}

// ---------- Retry on scan failure ----------
function setScanError(message) {
  const btn = els.scanButton;
  btn.classList.remove("scan-loading");
  btn.disabled = false;
  els.btnSpinner.style.display = "none";
  els.btnProgress.style.width = "0%";
  showToast(message || "Scan failed. Try again.");
}

function initHistory() {
  renderRecent();
  els.recentClear.addEventListener("click", (e) => {
    e.preventDefault();
    localStorage.removeItem("verify-ai-recent");
    renderRecent();
    showToast("History cleared.");
  });
  els.historyClose.addEventListener("click", closeHistoryDrawer);
  els.historyClear.addEventListener("click", clearHistory);
  els.historyCompareCancel.addEventListener("click", closeHistoryDrawer);
  els.historyCompare.addEventListener("click", () => {
    if (!els.historyCompareSection) return;
    els.historyCompareSection.hidden = false;
    renderComparePairs();
  });
}

function initExport() {
  els.copyButton.addEventListener("click", () => {
    const summary = `Verify AI Report\nOverall: ${els.leadStatement ? els.leadStatement.textContent : "—"}\nWords: ${els.metaWords ? els.metaWords.textContent : "0"}\nPassages flagged: ${els.metaPassages ? els.metaPassages.textContent : "0"}`;
    navigator.clipboard.writeText(summary).then(() => showToast("Summary copied"));
  });
  els.printButton.addEventListener("click", () => window.print());
  els.downloadButton.addEventListener("click", openExportDialog);
  els.exportClose.addEventListener("click", closeExportDialog);
  els.exportHtml.addEventListener("click", () => {
    closeExportDialog();
    if (window.__lastScan) exportHtmlReport(window.__lastScan.data, window.__lastScan.text);
  });
  els.exportData.addEventListener("click", () => {
    closeExportDialog();
    if (window.__lastScan) exportDataJson(window.__lastScan.data, window.__lastScan.text);
  });
  els.exportCopy.addEventListener("click", () => {
    closeExportDialog();
    if (window.__lastScan) copySummaryText(window.__lastScan.data);
  });
  els.exportPrint.addEventListener("click", () => {
    closeExportDialog();
    window.print();
  });
}

function initViewer() {
  setupPopovers();
  els.flaggedSort.addEventListener("change", () => {
    if (!els.document) return;
    const marks = els.document.querySelectorAll("mark");
    const segments = Array.from(marks).map((m) => ({
      start: parseInt(m.dataset.start, 10),
      end: parseInt(m.dataset.end, 10),
      score: parseFloat(m.dataset.score),
      label: m.dataset.label,
      text: m.textContent,
      summary: m.dataset.summary || "",
    }));
    renderFlaggedPassages(segments);
  });
}

function initShortcuts() {
  els.shortcutsClose.addEventListener("click", closeShortcutsDialog);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      pinnedMark = null;
      if (els.popover) els.popover.classList.remove("visible");
      closeShortcutsDialog();
    }
    if (els.resultSection && !els.resultSection.hidden) {
      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        navigateFlagged(1);
      }
      if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        navigateFlagged(-1);
      }
    }
    if (e.key === "?") {
      e.preventDefault();
      if (els.shortcutsDialog && !els.shortcutsDialog.hidden) {
        closeShortcutsDialog();
      } else {
        openShortcutsDialog();
      }
    }
  });
}

// ---------- Feature initialization ----------
try { initTheme(); } catch (e) { console.error("[Verify AI] theme setup error:", e); }
try { initScan(); } catch (e) { console.error("[Verify AI] scan setup error:", e); }
try { initClear(); } catch (e) { console.error("[Verify AI] clear setup error:", e); }
try { initSamples(); } catch (e) { console.error("[Verify AI] samples setup error:", e); }
try { initHistory(); } catch (e) { console.error("[Verify AI] history setup error:", e); }
try { initExport(); } catch (e) { console.error("[Verify AI] export setup error:", e); }
try { initViewer(); } catch (e) { console.error("[Verify AI] viewer setup error:", e); }
try { initShortcuts(); } catch (e) { console.error("[Verify AI] shortcuts setup error:", e); }
try { initReliabilityMeter(); } catch (e) { console.error("[Verify AI] reliability setup error:", e); }
try { initFaq(); } catch (e) { console.error("[Verify AI] FAQ setup error:", e); }

// ---------- Toast ----------
function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add("show");
  setTimeout(() => els.toast.classList.remove("show"), 2500);
}

