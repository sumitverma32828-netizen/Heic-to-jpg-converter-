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

  const optExif = document.getElementById("opt-exif");
  const optIcc = document.getElementById("opt-icc");
  const optSubsampling = document.getElementById("opt-subsampling");

  const dropZone = document.getElementById("drop-zone");
  const fileInput = document.getElementById("file-input");
  const browseBtn = document.getElementById("browse-btn");

  const actionBar = document.getElementById("action-bar");
  const queueCount = document.getElementById("queue-count");
  const queueStatus = document.getElementById("queue-status");
  const convertAllBtn = document.getElementById("convert-all-btn");
  const downloadZipBtn = document.getElementById("download-zip-btn");
  const clearAllBtn = document.getElementById("clear-all-btn");

  const resultsContainer = document.getElementById("results-container");
  const resultsList = document.getElementById("results-list");

  // State
  let currentMode = "target_size";
  let queuedFiles = [];
  let convertedResults = [];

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

  // 2. Preset Chips
  presetChips.forEach(chip => {
    chip.addEventListener("click", () => {
      presetChips.forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      targetValueInput.value = chip.dataset.val;
      targetUnitSelect.value = chip.dataset.unit;
    });
  });

  // 3. Drag and Drop Handling
  browseBtn.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("click", (e) => {
    if (e.target !== browseBtn) fileInput.click();
  });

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

  dropZone.addEventListener("drop", (e) => {
    const files = Array.from(e.dataTransfer.files).filter(isHeicFile);
    if (files.length > 0) {
      addFilesToQueue(files);
    } else {
      alert("Please drop valid HEIC / HEIF image files.");
    }
  });

  fileInput.addEventListener("change", () => {
    const files = Array.from(fileInput.files).filter(isHeicFile);
    if (files.length > 0) {
      addFilesToQueue(files);
    }
    fileInput.value = "";
  });

  function isHeicFile(file) {
    const ext = file.name.split(".").pop().toLowerCase();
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
      queueStatus.textContent = "Ready";
      queueStatus.style.background = "rgba(16, 185, 129, 0.15)";
      queueStatus.style.color = "var(--accent-green)";
    } else {
      actionBar.classList.add("hidden");
    }
  }

  clearAllBtn.addEventListener("click", () => {
    queuedFiles = [];
    convertedResults = [];
    updateActionBar();
    resultsList.innerHTML = "";
    resultsContainer.classList.add("hidden");
    downloadZipBtn.classList.add("hidden");
  });

  // 4. Batch and Single Conversion
  convertAllBtn.addEventListener("click", async () => {
    if (queuedFiles.length === 0) return;

    convertAllBtn.disabled = true;
    convertAllBtn.innerHTML = "<span>⏳ Processing...</span>";
    queueStatus.textContent = "Converting...";
    queueStatus.style.background = "rgba(99, 102, 241, 0.2)";
    queueStatus.style.color = "#a5b4fc";

    resultsContainer.classList.remove("hidden");

    for (let i = 0; i < queuedFiles.length; i++) {
      const file = queuedFiles[i];
      queueStatus.textContent = `Processing ${i + 1}/${queuedFiles.length}...`;
      await convertSingleFile(file);
    }

    queueStatus.textContent = "Complete!";
    queueStatus.style.background = "rgba(16, 185, 129, 0.2)";
    queueStatus.style.color = "var(--accent-green)";
    convertAllBtn.disabled = false;
    convertAllBtn.innerHTML = "<span>🚀 Convert All</span>";

    if (convertedResults.length > 1) {
      downloadZipBtn.classList.remove("hidden");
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

    const exactBadge = data.is_exact_match 
      ? `<span class="badge-exact">🎯 EXACT MATCH</span>` 
      : "";

    const paddedBadge = data.padded_bytes > 0
      ? `<span title="Standard JPEG COM padding added to match exact byte target without loss">+${data.padded_bytes.toLocaleString()} bytes non-destructive padding</span>`
      : "";

    card.innerHTML = `
      <div class="result-info">
        <div class="result-filename">${escapeHtml(data.filename)}</div>
        <div class="result-meta">
          <span class="badge-size">${formatBytes(data.original_bytes)} ➔ ${formatBytes(data.final_bytes)}</span>
          <span class="badge-quality">Quality: Q=${data.quality_used}</span>
          <span>${data.width} × ${data.height}</span>
          ${exactBadge}
          ${paddedBadge}
        </div>
      </div>
      <div>
        <a href="${data.download_url}" class="btn btn-secondary" download="${escapeHtml(data.filename)}">
          ⬇️ Download JPG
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

  // 5. Download All as ZIP
  downloadZipBtn.addEventListener("click", async () => {
    if (queuedFiles.length === 0) return;

    downloadZipBtn.innerHTML = "<span>⏳ Packing ZIP...</span>";
    downloadZipBtn.disabled = true;

    const formData = new FormData();
    queuedFiles.forEach(f => formData.append("files", f));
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
      const response = await fetch("/api/convert-batch", {
        method: "POST",
        body: formData
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "converted_heic_images.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download ZIP: " + err.message);
    } finally {
      downloadZipBtn.innerHTML = "<span>📦 Download All as ZIP</span>";
      downloadZipBtn.disabled = false;
    }
  });

  // Helpers
  function formatBytes(bytes) {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }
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
