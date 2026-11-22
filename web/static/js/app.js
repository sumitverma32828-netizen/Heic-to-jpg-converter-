'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const dropZone        = document.getElementById('drop-zone');
  const fileInput       = document.getElementById('file-input');
  const folderInput     = document.getElementById('folder-input');
  const btnFiles        = document.getElementById('btn-files');
  const btnFolder       = document.getElementById('btn-folder');
  const settingsBar     = document.getElementById('settings-bar');
  const targetValue     = document.getElementById('target-value');
  const targetUnit      = document.getElementById('target-unit');
  const chkExact        = document.getElementById('chk-exact');
  const presets         = document.querySelectorAll('.preset');
  const actionRow       = document.getElementById('action-row');
  const queueLabel      = document.getElementById('queue-label');
  const btnClear        = document.getElementById('btn-clear');
  const btnConvert      = document.getElementById('btn-convert');
  const btnConvertLabel = document.getElementById('btn-convert-label');
  const progressWrap    = document.getElementById('progress-wrap');
  const progressFill    = document.getElementById('progress-fill');
  const progressText    = document.getElementById('progress-text');
  const progressCounter = document.getElementById('progress-counter');
  const resultsEl       = document.getElementById('results');
  const resultsLabel    = document.getElementById('results-label');
  const resultsList     = document.getElementById('results-list');
  const btnDownloadZip  = document.getElementById('btn-download-zip');

  // State
  let files = [];
  let converted = [];
  let busy = false;

  // ── File Pickers ──────────────────────────────
  btnFiles.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  btnFolder.addEventListener('click', e => { e.stopPropagation(); folderInput.click(); });
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { addFiles(Array.from(fileInput.files)); fileInput.value = ''; });
  folderInput.addEventListener('change', () => { addFiles(Array.from(folderInput.files)); folderInput.value = ''; });

  // ── Drag & Drop (including folders) ──────────
  ['dragenter','dragover'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.add('drag-over'); }));
  ['dragleave','drop'].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.remove('drag-over'); }));

  dropZone.addEventListener('drop', async ev => {
    const collected = [];
    const q = [];
    for (const item of ev.dataTransfer.items) {
      if (item.webkitGetAsEntry) {
        const entry = item.webkitGetAsEntry();
        if (entry) q.push(entry);
      } else if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f && isHeic(f)) collected.push(f);
      }
    }
    while (q.length) {
      const entry = q.shift();
      if (entry.isFile) {
        const f = await fileFromEntry(entry);
        if (f && isHeic(f)) collected.push(f);
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        q.push(...await readDir(reader));
      }
    }
    if (collected.length) addFiles(collected);
  });

  function fileFromEntry(entry) {
    return new Promise(resolve => entry.file(f => resolve(f), () => resolve(null)));
  }
  function readDir(reader) {
    return new Promise(resolve => {
      const all = [];
      function batch() { reader.readEntries(entries => { if (!entries.length) return resolve(all); all.push(...entries); batch(); }, () => resolve(all)); }
      batch();
    });
  }

  // ── Presets ───────────────────────────────────
  presets.forEach(btn => {
    btn.addEventListener('click', () => {
      presets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const v = btn.dataset.v;
      if (v === '0') {
        targetValue.value = '';
        targetValue.placeholder = 'max';
        targetUnit.value = 'MB';
      } else {
        targetValue.value = v;
        targetValue.placeholder = '';
        targetUnit.value = btn.dataset.u;
      }
    });
  });

  targetValue.addEventListener('input', () => presets.forEach(b => b.classList.remove('active')));

  // ── File Queue ────────────────────────────────
  function isHeic(f) { return /\.(heic|heif)$/i.test(f.name); }
  function addFiles(newFiles) {
    const heic = newFiles.filter(isHeic);
    files.push(...heic);
    updateUI();
  }

  function updateUI() {
    if (files.length === 0) {
      settingsBar.classList.add('hidden');
      actionRow.classList.add('hidden');
      return;
    }
    settingsBar.classList.remove('hidden');
    actionRow.classList.remove('hidden');
    queueLabel.textContent = `${files.length} photo${files.length !== 1 ? 's' : ''} ready`;
  }

  btnClear.addEventListener('click', () => {
    if (busy) return;
    files = []; converted = [];
    resultsList.innerHTML = '';
    progressWrap.classList.add('hidden');
    resultsEl.classList.add('hidden');
    btnDownloadZip.classList.add('hidden');
    updateUI();
  });

  // ── Conversion ────────────────────────────────
  btnConvert.addEventListener('click', async () => {
    if (!files.length || busy) return;
    busy = true;
    btnConvert.disabled = true;
    btnConvertLabel.textContent = '⏳ Converting…';

    converted = [];
    resultsList.innerHTML = '';
    resultsEl.classList.remove('hidden');
    progressWrap.classList.remove('hidden');
    progressFill.style.width = '0%';
    progressText.textContent = 'Starting…';

    const total = files.length;
    let done = 0;
    const startTime = Date.now();

    // Resolve target
    const rawV = parseFloat(targetValue.value);
    let targetMb = isNaN(rawV) || rawV === 0 ? null : (targetUnit.value === 'KB' ? rawV / 1024 : rawV);

    // Dispatch up to 12 concurrent requests
    let idx = 0;
    async function worker() {
      while (idx < total) {
        const i = idx++;
        await convertOne(files[i], targetMb);
        done++;
        const pct = Math.round((done / total) * 100);
        progressFill.style.width = pct + '%';
        progressCounter.textContent = `${done} / ${total}`;
        const sec = (Date.now() - startTime) / 1000;
        const fps = sec > 0 ? (done / sec).toFixed(1) : '—';
        progressText.textContent = done < total ? `Converting… (${fps} photos/sec)` : `Done! ${fps} photos/sec`;
      }
    }

    const workers = Array.from({ length: Math.min(12, total) }, () => worker());
    await Promise.all(workers);

    busy = false;
    btnConvert.disabled = false;
    btnConvertLabel.textContent = '⚡ Convert & Download All';
    resultsLabel.textContent = `${converted.length} converted`;

    if (converted.length > 0) {
      btnDownloadZip.classList.remove('hidden');
      // Auto-download
      if (converted.length === 1) {
        triggerDirectDownload(converted[0].download_url, converted[0].filename);
      } else {
        await downloadZip();
      }
    }
  });

  async function convertOne(file, targetMb) {
    const fd = new FormData();
    fd.append('file', file);
    if (targetMb !== null) {
      fd.append('mode', 'target_size');
      fd.append('target_mb', targetMb);
      fd.append('exact_bytes', chkExact.checked);
    } else {
      fd.append('mode', 'lossless');
    }
    fd.append('preserve_exif', true);
    fd.append('preserve_icc', true);
    fd.append('chroma_subsampling', 0);

    try {
      const res = await fetch('/api/convert', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.success) {
        converted.push(data);
        addResultCard(data);
      } else {
        addErrorCard(file.name, data.error || 'Conversion failed');
      }
    } catch (e) {
      addErrorCard(file.name, e.message);
    }
  }

  // ── Result Cards ─────────────────────────────
  function addResultCard(d) {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.innerHTML = `
      <div class="result-info">
        <div class="result-name">${esc(d.filename)}</div>
        <div class="result-meta">
          <span>${fmt(d.original_bytes)} → <strong>${fmt(d.final_bytes)}</strong></span>
          <span class="badge-q">Q=${d.quality_used}</span>
          ${d.is_exact_match ? '<span class="badge-exact">Exact ✓</span>' : ''}
        </div>
      </div>
      <a href="${d.download_url}" class="btn-dl" download="${esc(d.filename)}">↓ Download</a>
    `;
    resultsList.prepend(card);
  }

  function addErrorCard(name, msg) {
    const card = document.createElement('div');
    card.className = 'result-card error';
    card.innerHTML = `<div class="result-info"><div class="result-name">⚠ ${esc(name)}</div><div class="result-meta">${esc(msg)}</div></div>`;
    resultsList.prepend(card);
  }

  // ── ZIP Download ──────────────────────────────
  btnDownloadZip.addEventListener('click', downloadZip);

  async function downloadZip() {
    if (!converted.length) return;
    btnDownloadZip.textContent = '⏳ Packaging…';
    btnDownloadZip.disabled = true;
    try {
      const res = await fetch('/api/download-all-zip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_ids: converted.map(c => c.file_id) })
      });
      if (!res.ok) throw new Error('ZIP failed');
      const blob = await res.blob();
      triggerDirectDownload(URL.createObjectURL(blob), `converted_${converted.length}_photos.zip`);
    } catch (e) {
      alert('ZIP download failed: ' + e.message);
    } finally {
      btnDownloadZip.textContent = `📦 Download All as ZIP`;
      btnDownloadZip.disabled = false;
    }
  }

  function triggerDirectDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click(); a.remove();
  }

  // ── Helpers ───────────────────────────────────
  function fmt(bytes) {
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + ' MB' : (bytes / 1024).toFixed(0) + ' KB';
  }
  function esc(s) {
    return (s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }
});
