document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const tabs = document.querySelectorAll(".tab-btn");
  const targetSizeSection = document.getElementById("target-size-section");
  const losslessSection = document.getElementById("lossless-section");
  const matchOriginalSection = document.getElementById("match-original-section");

  const targetValueInput = document.getElementById("target-value");
  const targetUnitSelect = document.getElementById("target-unit");
  const exactByteMatchCheck = document.getElementById("exact-byte-match");
  const presetChips = document.querySelectorAll(".chip");

  const optConcurrency = document.getElementById("opt-concurrency");
  const concurrencyVal = document.getElementById("concurrency-val");
  const optExif = document.getElementById("opt-exif");
  const optIcc = document.getElementById("opt-icc");
  const optSubsampling = document.getElementById("opt-subsampling");

  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("file-input");
  const folderInput = document.getElementById("folder-input");
  const browseBtn = document.getElementById("browse-btn");
  const browseFolderBtn = document.getElementById("browse-folder-btn");

  const batchProgressCard = document.getElementById("batch-progress-card");
  const batchStatusText = document.getElementById("batch-status-text");
  const batchSpeedText = document.getElementById("batch-speed-text");
  const batchCounter = document.getElementById("batch-counter");
  const progressBarFill = document.getElementById("progress-bar-fill");
  const batchPercent = document.getElementById("batch-percent");
  const batchEta = document.getElementById("batch-eta");

  const actionBar = document.getElementById("action-bar");
  const queueCount = document.getElementById("queue-count");
  const queueStatus = document.getElementById("queue-status");
  const autoDownloadCheck = document.getElementById("auto-download-check");
  const convertAllBtn = document.getElementById("convert-all-btn");
  const downloadZipBtn = document.getElementById("download-zip-btn");
  const zipCount = document.getElementById("zip-count");
  const clearAllBtn = document.getElementById("clear-all-btn");

  const resultsContainer = document.getElementById("results-container");
  const resultsList = document.getElementById("results-list");
  const convertedCountBadge = document.getElementById("converted-count-badge");
  const searchInput = document.getElementById("search-input");

  // State
  let currentMode = "target_size";
  let queuedFiles = [];
  let convertedResults = [];
  let isConverting = false;

  // 1. Tab Mode Switcher
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      currentMode = tab.dataset.mode;

      targetSizeSection.classList.add("hidden");
      losslessSection.classList.add("hidden");
      matchOriginalSection.classList.add("hidden");

      if (currentMode === "target_size") {
        targetSizeSection.classList.remove("hidden");
      } else if (currentMode === "lossless") {
        losslessSection.classList.remove("hidden");
      } else if (currentMode === "match_original") {
        matchOriginalSection.classList.remove("hidden");
      }
    });
  });

  // 2. Preset Chips & Concurrency Slider
  presetChips.forEach(chip => {
    chip.addEventListener("click", () => {
      presetChips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      targetValueInput.value = chip.dataset.val;
      targetUnitSelect.value = chip.dataset.unit;
    });
  });

  if (optConcurrency) {
    optConcurrency.addEventListener("input", () => {
      concurrencyVal.textContent = optConcurrency.value;
    });
  }

  // 3. File & Folder Picker Events
  browseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  browseFolderBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    folderInput.click();
  });

  fileInput.addEventListener("change", () => {
    const files = Array.from(fileInput.files).filter(isHeicFile);
    if (files.length > 0) addFilesToQueue(files);
    fileInput.value = "";
  });

  folderInput.addEventListener("change", () => {
    const files = Array.from(folderInput.files).filter(isHeicFile);
    if (files.length > 0) addFilesToQueue(files);
    folderInput.value = "";
  });

  // 4. Drag and Drop with Recursive Folder Scanning
  ["dragenter", "dragover"].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.classList.remove("drag-over");
    });
  });

  dropZone.addEventListener("drop", async (e) => {
    const items = e.dataTransfer.items;
    if (!items || items.length === 0) {
      const files = Array.from(e.dataTransfer.files).filter(isHeicFile);
      if (files.length > 0) addFilesToQueue(files);
      return;
    }

    const collectedFiles = [];
    const queue = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.webkitGetAsEntry) {
        const entry = item.webkitGetAsEntry();
        if (entry) queue.push(entry);
      } else if (item.kind === "file") {
        const f = item.getAsFile();
        if (f && isHeicFile(f)) collectedFiles.push(f);
      }
    }

    // Traverse directory tree
    while (queue.length > 0) {
      const entry = queue.shift();
      if (entry.isFile) {
        const file = await getFileFromEntry(entry);
        if (file && isHeicFile(file)) collectedFiles.push(file);
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const entries = await readAllDirectoryEntries(reader);
        queue.push(...entries);
      }
    }

    if (collectedFiles.length > 0) {
      addFilesToQueue(collectedFiles);
    } else {
      alert("No HEIC / HEIF images were found in the dropped items.");
    }
  });

  function getFileFromEntry(entry) {
    return new Promise(resolve => {
      entry.file(f => resolve(f), () => resolve(null));
    });
  }

  function readAllDirectoryEntries(reader) {
    return new Promise(resolve => {
      const allEntries = [];
      function readBatch() {
        reader.readEntries(entries => {
          if (entries.length === 0) {
            resolve(allEntries);
          } else {
            allEntries.push(...entries);
            readBatch();
          }
        }, () => resolve(allEntries));
      }
      readBatch();
    });
  }

  function isHeicFile(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    return ext === "heic" || ext === "heif";
  }

  function addFilesToQueue(files) {
    queuedFiles.push(...files);
    updateActionBar();
  }

  function updateActionBar() {
    if (queuedFiles.length > 0) {
      actionBar.classList.remove("hidden");
      queueCount.textContent = `${queuedFiles.length} file${queuedFiles.length > 1 ? "s" : ""} queued`;
      queueStatus.textContent = "Ready to convert";
      queueStatus.style.background = "rgba(16, 185, 129, 0.15)";
      queueStatus.style.color = "var(--accent-green)";
    } else {
      actionBar.classList.add("hidden");
    }
  }

  clearAllBtn.addEventListener("click", () => {
    if (isConverting) return;
    queuedFiles = [];
    convertedResults = [];
    updateActionBar();
    resultsList.innerHTML = "";
    resultsContainer.classList.add("hidden");
    batchProgressCard.classList.add("hidden");
    downloadZipBtn.classList.add("hidden");
  });

  // 5. Parallel Batch Execution Pool
  convertAllBtn.addEventListener("click", async () => {
    if (queuedFiles.length === 0 || isConverting) return;

    isConverting = true;
    convertAllBtn.disabled = true;
    clearAllBtn.disabled = true;
    convertAllBtn.innerHTML = "<span>⏳ Converting...</span>";

    batchProgressCard.classList.remove("hidden");
    resultsContainer.classList.remove("hidden");

    const total = queuedFiles.length;
    let completed = 0;
    const startTime = Date.now();
    const concurrency = parseInt(optConcurrency ? optConcurrency.value : 12, 10) || 12;

    let index = 0;

    async function worker() {
      while (index < total) {
        const fileIdx = index++;
        const file = queuedFiles[fileIdx];

        await convertSingleFile(file);
        completed++;

        // Update progress UI
        const percent = Math.round((completed / total) * 100);
        progressBarFill.style.width = `${percent}%`;
        batchPercent.textContent = `${percent}% completed`;
        batchCounter.textContent = `${completed} / ${total}`;

        const elapsedSec = (Date.now() - startTime) / 1000;
        const speed = elapsedSec > 0 ? (completed / elapsedSec).toFixed(1) : "0.0";
        batchSpeedText.textContent = `${speed} files/s`;

        const remaining = total - completed;
        const etaSec = speed > 0 ? Math.ceil(remaining / parseFloat(speed)) : 0;
        batchEta.textContent = `Estimated remaining: ~${etaSec}s`;
      }
    }

    // Launch concurrent worker pool
    const workers = [];
    for (let i = 0; i < Math.min(concurrency, total); i++) {
      workers.push(worker());
    }
    await Promise.all(workers);

    // Finalize
    isConverting = false;
    convertAllBtn.disabled = false;
    clearAllBtn.disabled = false;
    convertAllBtn.innerHTML = "<span>⚡ 1-Click Convert & Download All</span>";
    batchStatusText.textContent = "Batch Complete!";
    document.getElementById("batch-status-icon").className = "";
    document.getElementById("batch-status-icon").textContent = "✅";
    batchEta.textContent = "Finished!";

    if (convertedResults.length > 0) {
      downloadZipBtn.classList.remove("hidden");
      zipCount.textContent = convertedResults.length;

      // 1-Click Auto Download All if enabled
      if (autoDownloadCheck && autoDownloadCheck.checked) {
        batchStatusText.textContent = "Batch Complete! Auto-downloading...";
        await triggerBatchDownload();
      }
    }
  });

  async function convertSingleFile(file) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("mode", currentMode);

    if (currentMode === "target_size") {
      const val = parseFloat(targetValueInput.value) || 2.0;
      if (targetUnitSelect.value === "MB") {
        formData.append("target_mb", val);
      } else {
        formData.append("target_kb", val);
      }
      formData.append("exact_bytes", exactByteMatchCheck.checked);
    }

    formData.append("preserve_exif", optExif.checked);
    formData.append("preserve_icc", optIcc.checked);
    formData.append("chroma_subsampling", parseInt(optSubsampling.value, 10));

    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        convertedResults.push(data);
        convertedCountBadge.textContent = convertedResults.length;
        renderResultCard(data);
      } else {
        renderErrorCard(file.name, data.error);
      }
    } catch (err) {
      renderErrorCard(file.name, err.message);
    }
  }

  function renderResultCard(data) {
    const card = document.createElement("div");
    card.className = "result-card";
    card.dataset.filename = data.filename.toLowerCase();

    const exactBadge = data.is_exact_match 
      ? `<span class="badge-exact">🎯 EXACT MATCH</span>` 
      : "";

    const paddedBadge = data.padded_bytes > 0
      ? `<span title="Non-destructive JPEG COM metadata padding">+${data.padded_bytes.toLocaleString()} bytes padding</span>`
      : "";

    card.innerHTML = `
      <div class="result-info">
        <div class="result-filename">${escapeHtml(data.filename)}</div>
        <div class="result-meta">
          <span class="badge-size">${formatBytes(data.original_bytes)} ➔ ${formatBytes(data.final_bytes)}</span>
          <span class="badge-quality">Q=${data.quality_used}</span>
          <span>${data.width} × ${data.height}</span>
          ${exactBadge}
          ${paddedBadge}
        </div>
      </div>
      <div>
        <a href="${data.download_url}" class="btn btn-secondary" download="${escapeHtml(data.filename)}">
          ⬇️ Download
        </a>
      </div>
    `;
    resultsList.prepend(card);
  }

  function renderErrorCard(fileName, errorMsg) {
    const card = document.createElement("div");
    card.className = "result-card";
    card.style.borderColor = "rgba(239, 68, 68, 0.4)";
    card.innerHTML = `
      <div class="result-info">
        <div class="result-filename" style="color: #f87171;">⚠️ ${escapeHtml(fileName)}</div>
        <div class="result-meta" style="color: #fca5a5;">${escapeHtml(errorMsg)}</div>
      </div>
    `;
    resultsList.prepend(card);
  }

  // 6. One-Click Download All Function (Handles Single JPG or Consolidated ZIP)
  async function triggerBatchDownload() {
    if (convertedResults.length === 0) return;

    // If only 1 file was converted, download that single JPG directly
    if (convertedResults.length === 1) {
      const item = convertedResults[0];
      const a = document.createElement("a");
      a.href = item.download_url;
      a.download = item.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    // For multiple files, bundle into instant ZIP
    downloadZipBtn.innerHTML = "<span>⏳ Packaging ZIP...</span>";
    downloadZipBtn.disabled = true;

    try {
      const fileIds = convertedResults.map(r => r.file_id);
      const res = await fetch("/api/download-all-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file_ids: fileIds })
      });

      if (!res.ok) throw new Error("ZIP creation failed");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `converted_${convertedResults.length}_photos.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download ZIP: " + err.message);
    } finally {
      downloadZipBtn.innerHTML = `<span>📦 Download ZIP (${convertedResults.length})</span>`;
      downloadZipBtn.disabled = false;
    }
  }

  downloadZipBtn.addEventListener("click", triggerBatchDownload);

  // 7. Search Filter in Converted Results
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      const term = searchInput.value.trim().toLowerCase();
      const cards = resultsList.querySelectorAll(".result-card");
      cards.forEach(card => {
        const name = card.dataset.filename || "";
        card.style.display = name.includes(term) ? "flex" : "none";
      });
    });
  }

  // Helpers
  function formatBytes(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    return (bytes / 1024).toFixed(1) + " KB";
  }

  function escapeHtml(str) {
    return (str || "").replace(/[&<>"']/g, function(m) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      }[m];
    });
  }
});
