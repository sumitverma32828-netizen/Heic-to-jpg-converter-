'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // ── Lenis Smooth Scrolling (respecting reduced motion) ──
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion && typeof Lenis !== 'undefined') {
    new Lenis({ autoRaf: true });
  }

  // ── Elements ──
  const engineStatus     = document.getElementById('engine-status');
  const engineStatusText = document.getElementById('engine-status-text');
  const dropZone         = document.getElementById('drop-zone');
  const fileInput        = document.getElementById('file-input');
  const folderInput      = document.getElementById('folder-input');
  const btnFiles         = document.getElementById('btn-files');
  const btnFolder        = document.getElementById('btn-folder');

  const queuePanel       = document.getElementById('queue-panel');
  const queueCountBadge  = document.getElementById('queue-count-badge');
  const queueLabel       = document.getElementById('queue-label');
  const queueTotalSize   = document.getElementById('queue-total-size');
  const queueList        = document.getElementById('queue-list');
  const btnClear         = document.getElementById('btn-clear');

  const settingsBar      = document.getElementById('settings-bar');
  const modeTabs         = document.querySelectorAll('.mode-tab');
  const targetControls   = document.getElementById('target-controls');
  const exactRow         = document.getElementById('exact-row');
  const targetValue      = document.getElementById('target-value');
  const targetUnit       = document.getElementById('target-unit');
  const chkExact         = document.getElementById('chk-exact');
  const presets          = document.querySelectorAll('.preset');

  const btnAdvanced      = document.getElementById('btn-advanced');
  const advancedPanel    = document.getElementById('advanced-panel');
  const chromaBtns       = document.querySelectorAll('.seg-btn');
  const chkExif          = document.getElementById('chk-exif');
  const chkIcc           = document.getElementById('chk-icc');

  const actionRow        = document.getElementById('action-row');
  const btnConvert       = document.getElementById('btn-convert');
  const btnConvertLabel  = document.getElementById('btn-convert-label');

  const progressWrap     = document.getElementById('progress-wrap');
  const progressSpinner  = document.getElementById('progress-spinner');
  const progressFill     = document.getElementById('progress-fill');
  const progressText     = document.getElementById('progress-text');
  const progressCounter  = document.getElementById('progress-counter');
  const statSpeed        = document.getElementById('stat-speed');
  const statOutput       = document.getElementById('stat-output');
  const statQuality      = document.getElementById('stat-quality');
  const statExact        = document.getElementById('stat-exact');

  const resultsEl        = document.getElementById('results');
  const resultsLabel     = document.getElementById('results-label');
  const resultsList      = document.getElementById('results-list');
  const btnDownloadZip   = document.getElementById('btn-download-zip');

  const previewModal     = document.getElementById('preview-modal');
  const modalBackdrop    = document.getElementById('modal-backdrop');
  const modalClose       = document.getElementById('modal-close');
  const modalTitle       = document.getElementById('modal-title');
  const modalMeta        = document.getElementById('modal-meta');
  const modalImg         = document.getElementById('modal-img');
  const modalDl          = document.getElementById('modal-dl');
  const toastStack       = document.getElementById('toast-stack');
  const pipeChroma       = document.getElementById('pipe-chroma');
  const pipeMeta         = document.getElementById('pipe-meta');
  const pipeMode         = document.getElementById('pipe-mode');
  const themeBtns        = document.querySelectorAll('.theme-btn');
  const targetSlider     = document.getElementById('target-slider');
  const estimatePill     = document.getElementById('estimate-pill');
  const viewBtns         = document.querySelectorAll('.view-btn');
  const compareOverlay   = document.getElementById('compare-overlay');
  const compareDivider   = document.getElementById('compare-divider');
  const compareRange     = document.getElementById('compare-range');
  const modalImgSharp    = document.getElementById('modal-img-sharp');
  const modalExif        = document.getElementById('modal-exif');
  const confettiCanvas   = document.getElementById('confetti-canvas');

  // ── State ──
  let files = [];
  let converted = [];
  let busy = false;
  let selectedMode = 'target_size';
  let chromaSubsampling = 0;
  let currentPreviewIdx = -1;

  // ── Theme Switcher ──
  const savedTheme = localStorage.getItem('heic-studio-theme') || 'obsidian';
  applyTheme(savedTheme);

  function applyTheme(theme) {
    if (theme === 'obsidian') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    themeBtns.forEach(b => b.classList.toggle('active', b.dataset.theme === theme));
    localStorage.setItem('heic-studio-theme', theme);
  }

  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
  });

  // ── Magnetic Buttons & Click Ripples ──
  if (!prefersReducedMotion) {
    document.querySelectorAll('.magnetic-btn').forEach(btn => {
      btn.addEventListener('pointermove', e => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - rect.left - rect.width / 2) * 0.12;
        const dy = (e.clientY - rect.top - rect.height / 2) * 0.22;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  document.addEventListener('click', e => {
    const target = e.target.closest('.btn-convert, .btn-zip, .btn-glass');
    if (!target || prefersReducedMotion) return;
    const rect = target.getBoundingClientRect();
    const wave = document.createElement('span');
    wave.className = 'ripple-wave';
    const size = Math.max(rect.width, rect.height);
    wave.style.width = wave.style.height = `${size}px`;
    wave.style.left = `${e.clientX - rect.left - size / 2}px`;
    wave.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.style.position = target.style.position || 'relative';
    target.style.overflow = 'hidden';
    target.appendChild(wave);
    wave.addEventListener('animationend', () => wave.remove(), { once: true });
  });

  // ── Confetti Celebration Burst ──
  function launchConfetti() {
    if (!confettiCanvas || prefersReducedMotion) return;
    const ctx = confettiCanvas.getContext('2d');
    const w = confettiCanvas.width = window.innerWidth;
    const h = confettiCanvas.height = window.innerHeight;
    const colors = ['#6366f1', '#22d3ee', '#a855f7', '#10b981', '#facc15'];
    const pieces = Array.from({ length: 70 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * 260,
      y: h * 0.55,
      vx: (Math.random() - 0.5) * 12,
      vy: -(Math.random() * 10 + 4),
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      alpha: 1
    }));

    function frame() {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.rot += p.vrot;
        p.alpha -= 0.014;
        if (p.alpha > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      }
      if (alive) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    }
    requestAnimationFrame(frame);
  }

  // ── Animated Counter Helper ──
  function animateCounter(el, endVal, suffix = '', decimals = 0) {
    if (prefersReducedMotion) {
      el.textContent = `${endVal.toFixed(decimals)}${suffix}`;
      return;
    }
    const startVal = parseFloat(el.dataset.val || '0') || 0;
    el.dataset.val = String(endVal);
    const t0 = performance.now();
    const dur = 320;
    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const cur = startVal + (endVal - startVal) * p;
      el.textContent = `${cur.toFixed(decimals)}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ── Toast Notifications ──
  function showToast(message, type = 'info') {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = message;
    toastStack.appendChild(t);
    setTimeout(() => {
      t.classList.add('leaving');
      t.addEventListener('animationend', () => t.remove(), { once: true });
    }, 3200);
  }

  // ── Interactive Cursor Spotlight & Drop-Zone 3D Tilt ──
  document.addEventListener('pointermove', e => {
    document.querySelectorAll('.glass-card').forEach(card => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  }, { passive: true });

  if (!prefersReducedMotion) {
    dropZone.addEventListener('pointermove', e => {
      const rect = dropZone.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      dropZone.style.transform = `perspective(900px) rotateX(${(-ny * 4).toFixed(2)}deg) rotateY(${(nx * 4).toFixed(2)}deg) translateY(-2px)`;
    });
    dropZone.addEventListener('pointerleave', () => {
      dropZone.style.transform = '';
    });
  }

  // ── Interactive Particle Canvas ──
  const pCanvas = document.getElementById('particle-canvas');
  if (pCanvas && !prefersReducedMotion) {
    const ctx = pCanvas.getContext('2d');
    let w = 0, h = 0;
    const mouse = { x: -9999, y: -9999 };
    const resize = () => {
      w = pCanvas.width = window.innerWidth;
      h = pCanvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

    const count = Math.min(55, Math.floor((window.innerWidth * window.innerHeight) / 26000));
    const nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.8
    }));

    function drawParticles() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;

        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(165, 180, 252, 0.45)';
        ctx.fill();

        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (dm < 150) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(34, 211, 238, ${(1 - dm / 150) * 0.28})`;
          ctx.stroke();
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(99, 102, 241, ${(1 - dist / 120) * 0.16})`;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(drawParticles);
    }
    requestAnimationFrame(drawParticles);
  }

  // ── Pipeline Visualizer Sync ──
  function updatePipelineViz() {
    const chromaNames = ['4:4:4 Chroma', '4:2:2 Chroma', '4:2:0 Chroma'];
    pipeChroma.innerHTML = `<span class="pipe-dot"></span>${chromaNames[chromaSubsampling]}`;

    const metaParts = [];
    if (chkExif.checked) metaParts.push('EXIF');
    if (chkIcc.checked) metaParts.push('ICC');
    pipeMeta.innerHTML = `<span class="pipe-dot"></span>${metaParts.length ? metaParts.join(' + ') : 'Strip Meta'}`;
    pipeMeta.classList.toggle('active', metaParts.length > 0);

    if (selectedMode === 'lossless') {
      pipeMode.innerHTML = `<span class="pipe-dot"></span>Max Q=98+`;
    } else if (selectedMode === 'match_original') {
      pipeMode.innerHTML = `<span class="pipe-dot"></span>${chkExact.checked ? 'Exact Orig' : 'Match Orig'}`;
    } else {
      const v = targetValue.value || '2';
      const u = targetUnit.value || 'MB';
      pipeMode.innerHTML = `<span class="pipe-dot"></span>${chkExact.checked ? 'Exact ' : '≤ '}${v} ${u}`;
    }
    updateEstimate();
  }

  function updateEstimate() {
    if (!estimatePill) return;
    const n = files.length || 1;
    const rawV = parseFloat(targetValue.value) || 2;
    const perMb = targetUnit.value === 'KB' ? rawV / 1024 : rawV;
    const totalMb = (perMb * n).toFixed(1);
    estimatePill.textContent = `~${totalMb} MB estimated across ${n} photo${n !== 1 ? 's' : ''}`;
  }

  // ── Engine Health Telemetry ──
  fetch('/api/health')
    .then(r => r.json())
    .then(data => {
      engineStatus.classList.add('online');
      const workers = data.available_workers || 4;
      engineStatusText.textContent = `${workers} Workers Ready`;
    })
    .catch(() => {
      engineStatusText.textContent = 'Engine Offline';
    });

  // ── File Pickers ──
  btnFiles.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  btnFolder.addEventListener('click', e => { e.stopPropagation(); folderInput.click(); });
  dropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { addFiles(Array.from(fileInput.files)); fileInput.value = ''; });
  folderInput.addEventListener('change', () => { addFiles(Array.from(folderInput.files)); folderInput.value = ''; });

  // ── Drag & Drop (page-wide + recursive folder support) ──
  let dragDepth = 0;
  document.addEventListener('dragenter', ev => {
    ev.preventDefault();
    dragDepth++;
    dropZone.classList.add('drag-over');
  });
  document.addEventListener('dragover', ev => {
    ev.preventDefault();
  });
  document.addEventListener('dragleave', ev => {
    ev.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropZone.classList.remove('drag-over');
  });
  document.addEventListener('drop', async ev => {
    ev.preventDefault();
    dragDepth = 0;
    dropZone.classList.remove('drag-over');

    const collected = [];
    const q = [];
    if (ev.dataTransfer?.items) {
      for (const item of ev.dataTransfer.items) {
        if (item.webkitGetAsEntry) {
          const entry = item.webkitGetAsEntry();
          if (entry) q.push(entry);
        } else if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f && isHeic(f)) collected.push(f);
        }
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
      function batch() {
        reader.readEntries(entries => {
          if (!entries.length) return resolve(all);
          all.push(...entries);
          batch();
        }, () => resolve(all));
      }
      batch();
    });
  }

  // ── Mode Tabs & Presets ──
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      modeTabs.forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      selectedMode = tab.dataset.mode;

      targetControls.classList.toggle('hidden', selectedMode !== 'target_size');
      exactRow.classList.toggle('hidden', selectedMode === 'lossless');
      updatePipelineViz();
    });
  });

  presets.forEach(btn => {
    btn.addEventListener('click', () => {
      presets.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      targetValue.value = btn.dataset.v;
      targetUnit.value = btn.dataset.u;
      if (targetSlider) {
        const mb = btn.dataset.u === 'KB' ? parseFloat(btn.dataset.v) / 1024 : parseFloat(btn.dataset.v);
        targetSlider.value = Math.min(15, Math.max(0.2, mb));
      }
      updatePipelineViz();
    });
  });

  if (targetSlider) {
    targetSlider.addEventListener('input', () => {
      presets.forEach(b => b.classList.remove('active'));
      targetValue.value = parseFloat(targetSlider.value).toFixed(1);
      targetUnit.value = 'MB';
      updatePipelineViz();
    });
  }

  targetValue.addEventListener('input', () => {
    presets.forEach(b => b.classList.remove('active'));
    if (targetSlider && targetUnit.value === 'MB') {
      targetSlider.value = Math.min(15, Math.max(0.2, parseFloat(targetValue.value) || 2));
    }
    updatePipelineViz();
  });
  targetUnit.addEventListener('change', updatePipelineViz);
  chkExact.addEventListener('change', updatePipelineViz);
  chkExif.addEventListener('change', updatePipelineViz);
  chkIcc.addEventListener('change', updatePipelineViz);

  // ── Pro Pipeline Accordion & Chroma ──
  btnAdvanced.addEventListener('click', () => {
    const isOpen = advancedPanel.classList.toggle('open');
    btnAdvanced.setAttribute('aria-expanded', String(isOpen));
  });

  chromaBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      chromaBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      chromaSubsampling = parseInt(btn.dataset.chroma, 10);
      updatePipelineViz();
    });
  });

  // ── File Queue ──
  function isHeic(f) { return /\.(heic|heif)$/i.test(f.name); }

  function addFiles(newFiles) {
    const heic = newFiles.filter(isHeic);
    if (!heic.length) {
      showToast('Only .heic / .heif files are supported', 'warn');
      return;
    }
    files.push(...heic);
    updateUI();
    showToast(`Added ${heic.length} HEIC photo${heic.length !== 1 ? 's' : ''} to queue`, 'success');
  }

  function removeFile(index) {
    if (busy) return;
    files.splice(index, 1);
    updateUI();
  }

  function updateUI() {
    const hasFiles = files.length > 0;
    queuePanel.classList.toggle('hidden', !hasFiles);
    settingsBar.classList.toggle('hidden', !hasFiles);
    actionRow.classList.toggle('hidden', !hasFiles);

    if (!hasFiles) return;

    const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    animateCounter(queueCountBadge, files.length, '', 0);
    queueLabel.textContent = `${files.length} photo${files.length !== 1 ? 's' : ''} queued`;
    queueTotalSize.textContent = `${fmt(totalBytes)} total`;
    updateEstimate();

    queueList.innerHTML = '';
    const previewLimit = 60;
    files.slice(0, previewLimit).forEach((f, idx) => {
      const chip = document.createElement('div');
      chip.className = 'queue-chip';
      chip.innerHTML = `
        <span class="queue-chip-name" title="${esc(f.name)}">${esc(f.name)}</span>
        <span class="queue-chip-size">${fmt(f.size)}</span>
        <button type="button" class="queue-chip-rm" aria-label="Remove ${esc(f.name)}">×</button>
      `;
      chip.querySelector('.queue-chip-rm').addEventListener('click', () => removeFile(idx));
      queueList.appendChild(chip);
    });
    if (files.length > previewLimit) {
      const more = document.createElement('div');
      more.className = 'queue-chip';
      more.textContent = `+${files.length - previewLimit} more`;
      queueList.appendChild(more);
    }
  }

  btnClear.addEventListener('click', () => {
    if (busy) return;
    files = [];
    converted = [];
    resultsList.innerHTML = '';
    progressWrap.classList.add('hidden');
    resultsEl.classList.add('hidden');
    btnDownloadZip.classList.add('hidden');
    updateUI();
  });

  // ── Conversion Pipeline ──
  btnConvert.addEventListener('click', async () => {
    if (!files.length || busy) return;
    busy = true;
    btnConvert.disabled = true;
    btnConvertLabel.textContent = '⏳ Converting Pipeline…';

    converted = [];
    resultsList.innerHTML = '';
    resultsEl.classList.remove('hidden');
    progressWrap.classList.remove('hidden');
    progressSpinner.classList.remove('done');
    progressFill.style.width = '0%';
    progressText.textContent = 'Initializing workers…';
    statSpeed.textContent = '—';
    statOutput.textContent = '0 MB';
    statQuality.textContent = '—';
    statExact.textContent = '0';

    const total = files.length;
    let done = 0;
    const startTime = Date.now();

    const rawV = parseFloat(targetValue.value);
    const targetMb = (selectedMode === 'target_size' && !isNaN(rawV) && rawV > 0)
      ? (targetUnit.value === 'KB' ? rawV / 1024 : rawV)
      : null;

    let idx = 0;
    async function worker() {
      while (idx < total) {
        const i = idx++;
        await convertOne(files[i], targetMb);
        done++;

        const pct = Math.round((done / total) * 100);
        progressFill.style.width = `${pct}%`;
        progressCounter.textContent = `${done} / ${total}`;

        const sec = (Date.now() - startTime) / 1000;
        const fps = sec > 0 ? (done / sec).toFixed(1) : '—';
        statSpeed.textContent = `${fps}/s`;
        progressText.textContent = done < total ? `Processing batch (${pct}%)…` : `Complete in ${sec.toFixed(1)}s`;

        if (converted.length > 0) {
          const outBytes = converted.reduce((a, c) => a + c.final_bytes, 0);
          const avgQ = Math.round(converted.reduce((a, c) => a + c.quality_used, 0) / converted.length);
          const exactCount = converted.filter(c => c.is_exact_match).length;
          statOutput.textContent = fmt(outBytes);
          statQuality.textContent = `Q=${avgQ}`;
          statExact.textContent = `${exactCount}`;
        }
      }
    }

    const workers = Array.from({ length: Math.min(12, total) }, () => worker());
    await Promise.all(workers);

    busy = false;
    progressSpinner.classList.add('done');
    btnConvert.disabled = false;
    btnConvertLabel.textContent = '⚡ Convert & Download All';
    resultsLabel.textContent = `${converted.length} converted`;

    if (converted.length > 0) {
      btnDownloadZip.classList.remove('hidden');
      launchConfetti();
      showToast(`Converted ${converted.length} photo${converted.length !== 1 ? 's' : ''} successfully!`, 'success');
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
    fd.append('mode', selectedMode);
    if (selectedMode === 'target_size' && targetMb !== null) {
      fd.append('target_mb', targetMb);
    }
    fd.append('exact_bytes', selectedMode !== 'lossless' ? chkExact.checked : false);
    fd.append('preserve_exif', chkExif.checked);
    fd.append('preserve_icc', chkIcc.checked);
    fd.append('chroma_subsampling', chromaSubsampling);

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

  // ── Grid / List View Toggle ──
  viewBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      viewBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      resultsList.classList.toggle('grid-view', btn.dataset.view === 'grid');
    });
  });

  // ── Result Cards & Lightbox Preview ──
  function addResultCard(d) {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.innerHTML = `
      <img src="${d.download_url}" class="result-thumb" alt="${esc(d.filename)}" loading="lazy">
      <div class="result-info">
        <div class="result-name">${esc(d.filename)}</div>
        <div class="result-meta">
          <span>${fmt(d.original_bytes)} → <strong>${fmt(d.final_bytes)}</strong></span>
          <span class="badge-dim">${d.width}×${d.height}</span>
          <span class="badge-q">Q=${d.quality_used}</span>
          ${d.is_exact_match ? '<span class="badge-exact">Exact ✓</span>' : ''}
        </div>
      </div>
      <div class="result-actions">
        <button type="button" class="btn-preview">Preview</button>
        <a href="${d.download_url}" class="btn-dl" download="${esc(d.filename)}">↓ JPG</a>
      </div>
    `;
    card.querySelector('.btn-preview').addEventListener('click', () => openPreview(d));
    card.querySelector('.result-thumb').addEventListener('click', () => openPreview(d));
    resultsList.prepend(card);
  }

  function addErrorCard(name, msg) {
    const card = document.createElement('div');
    card.className = 'result-card error';
    card.innerHTML = `<div class="result-info"><div class="result-name">⚠ ${esc(name)}</div><div class="result-meta">${esc(msg)}</div></div>`;
    resultsList.prepend(card);
  }

  function openPreview(d) {
    currentPreviewIdx = converted.indexOf(d);
    modalImg.classList.remove('zoomed');
    modalTitle.textContent = d.filename;
    modalMeta.textContent = `${d.width}×${d.height} · ${fmt(d.final_bytes)} · Q=${d.quality_used}`;
    modalImg.src = d.download_url;
    modalImgSharp.src = d.download_url;
    if (compareRange) {
      compareRange.value = 50;
      compareOverlay.style.width = '50%';
      compareDivider.style.left = '50%';
    }
    if (modalExif) {
      modalExif.innerHTML = `
        <span class="exif-chip">Source: <strong>${fmt(d.original_bytes)}</strong></span>
        <span class="exif-chip">Output: <strong>${fmt(d.final_bytes)}</strong></span>
        <span class="exif-chip">Padding: <strong>${d.padded_bytes || 0} B</strong></span>
        <span class="exif-chip">Scale: <strong>${d.scaling_factor || 1}×</strong></span>
        <span class="exif-chip">EXIF: <strong>${d.exif_preserved ? 'Preserved ✓' : 'Stripped'}</strong></span>
        <span class="exif-chip">ICC: <strong>${d.icc_preserved ? 'Preserved ✓' : 'None'}</strong></span>
      `;
    }
    modalDl.href = d.download_url;
    modalDl.setAttribute('download', d.filename);
    previewModal.classList.remove('hidden');
  }

  if (compareRange) {
    compareRange.addEventListener('input', () => {
      const pct = `${compareRange.value}%`;
      compareOverlay.style.width = pct;
      compareDivider.style.left = pct;
    });
  }

  function closePreview() {
    previewModal.classList.add('hidden');
    modalImg.classList.remove('zoomed');
    modalImg.src = '';
    currentPreviewIdx = -1;
  }

  modalImg.addEventListener('click', () => {
    modalImg.classList.toggle('zoomed');
  });

  modalBackdrop.addEventListener('click', closePreview);
  modalClose.addEventListener('click', closePreview);
  document.addEventListener('keydown', e => {
    if (previewModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') closePreview();
    if (e.key === 'ArrowRight' && converted.length > 1) {
      openPreview(converted[(currentPreviewIdx + 1) % converted.length]);
    }
    if (e.key === 'ArrowLeft' && converted.length > 1) {
      openPreview(converted[(currentPreviewIdx - 1 + converted.length) % converted.length]);
    }
  });

  // ── ZIP Download ──
  btnDownloadZip.addEventListener('click', downloadZip);

  async function downloadZip() {
    if (!converted.length) return;
    btnDownloadZip.textContent = '⏳ Packaging ZIP…';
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
      btnDownloadZip.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Download All as ZIP`;
      btnDownloadZip.disabled = false;
    }
  }

  function triggerDirectDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ── Helpers ──
  function fmt(bytes) {
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + ' MB' : (bytes / 1024).toFixed(0) + ' KB';
  }
  function esc(s) {
    return (s || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
});
