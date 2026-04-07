const copyTimers = new WeakMap();

const els = {
  fileInput: document.getElementById('image-input'),
  fileWrapper: document.getElementById('file-wrapper'),
  fileName: document.getElementById('file-name'),
  fileSizeText: document.getElementById('file-size-text'),
  generateBtn: document.getElementById('generate-btn'),
  paletteList: document.getElementById('palette-list'),
  complementaryPalette: document.getElementById('complementary-palette'),
  previewArea: document.getElementById('preview-area'),
  statusMsg: document.getElementById('status-msg'),
  colorCountRange: document.getElementById('color-count'),
  colorCountValue: document.getElementById('color-count-value'),
  clearBtn: document.getElementById('clear-btn'),
  exportBtn: document.getElementById('export-btn'),
  exportHint: document.getElementById('export-hint'),
  savedPalettes: document.getElementById('saved-palettes'),
};

const state = {
  imageFile: null,
  imageUrl: null,
  palette: [],
  colorCount: 8,
  complementaryPalette: [],
  savedPalettes: [],
};

function formatSize(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function showStatus(message, type = 'info') {
  els.statusMsg.textContent = message;
  els.statusMsg.className = `status-msg ${type}`;
}

function handleFileSelection(file) {
  if (!file) return;
  state.imageFile = file;
  state.imageUrl && URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = URL.createObjectURL(file);
  els.fileName.textContent = file.name;
  els.fileSizeText.textContent = formatSize(file.size);
  renderPreview();
  showStatus('Imagen cargada. Ajusta los colores y genera la paleta.', 'info');
}

function renderPreview() {
  if (!state.imageUrl) return;
  els.previewArea.innerHTML = `<img src="${state.imageUrl}" alt="imagen seleccionada" loading="lazy">`;
}

function handleGeneratePalette() {
  if (!state.imageFile) {
    showStatus('Selecciona una imagen primero.', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const scale = Math.min(400 / img.width, 400 / img.height, 1);
      canvas.width = Math.floor(img.width * scale);
      canvas.height = Math.floor(img.height * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const palette = quantize(imageData.data, state.colorCount);
      state.palette = palette;
      state.complementaryPalette = deriveComplementaryPalette(palette);
      renderPalette();
      renderComplementaryPalette();
      saveCurrentPalette();
      updateExportButton();
      showStatus('Paleta generada. Copia los HEX cuando quieras.', 'success');
    };
    img.onerror = () => showStatus('Error al leer la imagen.', 'error');
    img.src = reader.result;
  };
  reader.readAsDataURL(state.imageFile);
}

function quantize(data, colorCount) {
  const buckets = {};
  for (let i = 0; i < data.length; i += 4) {
    const hex = rgbToHex(data[i], data[i + 1], data[i + 2]);
    buckets[hex] = (buckets[hex] || 0) + 1;
  }
  return Object.entries(buckets)
    .sort((a, b) => b[1] - a[1])
    .slice(0, colorCount)
    .map(([hex, count]) => ({ hex, count }));
}

function rgbToHex(r, g, b) {
  const toHex = (value) => value.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function renderPalette() {
  renderColorList(
    els.paletteList,
    state.palette,
    'Genera una paleta para ver los colores dominantes.'
  );
}

function renderComplementaryPalette() {
  renderColorList(
    els.complementaryPalette,
    state.complementaryPalette,
    'La paleta complementaria aparecerá después de generar una paleta principal.'
  );
}

function renderColorList(container, colors, placeholder) {
  container.innerHTML = '';
  if (!colors.length) {
    const empty = document.createElement('div');
    empty.className = 'palette-empty hint-text';
    empty.textContent = placeholder;
    container.appendChild(empty);
    return;
  }

  colors.forEach((color) => {
    container.appendChild(createColorCard(color));
  });
}

function createColorCard(color) {
  const countText = color.count ? `${color.count} pixeles` : '';
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'color-card color-copy';
  card.dataset.hex = color.hex;
  card.setAttribute('aria-label', `Copiar ${color.hex}`);
  card.innerHTML = `
    <div class="color-swatch" style="background:${color.hex}"></div>
    <div class="color-meta">
      <span>${color.hex}</span>
      ${countText ? `<span class="hint-text">${countText}</span>` : ''}
    </div>
  `;
  return card;
}

function handleColorClick(event) {
  const card = event.target.closest('.color-copy');
  if (!card) return;
  const hex = card.dataset.hex;
  navigator.clipboard.writeText(hex).then(() => {
    triggerCopyIndicator(card);
    showStatus(`${hex} copiado al portapapeles`, 'success');
  });
}

function triggerCopyIndicator(card) {
  card.dataset.copied = 'true';
  if (copyTimers.has(card)) {
    clearTimeout(copyTimers.get(card));
  }
  const timer = setTimeout(() => {
    card.removeAttribute('data-copied');
    copyTimers.delete(card);
  }, 1800);
  copyTimers.set(card, timer);
}

function deriveComplementaryPalette(colors) {
  return colors.map((color) => {
    const { r, g, b } = hexToRgb(color.hex);
    const { h, s, l } = rgbToHsl(r, g, b);
    const complement = hslToHex((h + 180) % 360, s, l);
    return { hex: complement, count: color.count };
  });
}

function hexToRgb(hex) {
  const normalized = hex.replace('#', '');
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (value) => {
    const channel = Math.round((value + m) * 255);
    return channel.toString(16).padStart(2, '0');
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function handleRangeChange() {
  state.colorCount = Number(els.colorCountRange.value);
  els.colorCountValue.textContent = `${state.colorCount} colores`;
}

function handleClear() {
  state.imageFile = null;
  state.imageUrl && URL.revokeObjectURL(state.imageUrl);
  state.imageUrl = null;
  state.palette = [];
  state.complementaryPalette = [];
  els.fileInput.value = '';
  els.fileName.textContent = 'Selecciona o arrastra';
  els.fileSizeText.textContent = '';
  els.previewArea.innerHTML = `
    <div class="preview-placeholder">
      <span class="placeholder-icon">🖼️</span>
      <p>Tu imagen será visible aquí</p>
    </div>
  `;
  renderPalette();
  renderComplementaryPalette();
  updateExportButton();
  showStatus('Área limpia. Sube otra imagen para generar una nueva paleta.', 'info');
}

function handleDrop(event) {
  event.preventDefault();
  const file = event.dataTransfer?.files?.[0];
  if (file) {
    handleFileSelection(file);
  }
}

function handleDragOver(event) {
  event.preventDefault();
  els.fileWrapper.classList.add('drag-over');
}

function handleDragLeave() {
  els.fileWrapper.classList.remove('drag-over');
}

function handleExportPalette() {
  if (!state.palette.length) return;
  const blob = createAseBlob(state.palette);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'paleta.ase';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus('Archivo ASE listo para abrir en Illustrator o Figma.', 'success');
}

function createAseBlob(colors) {
  const header = [
    ...[0x41, 0x53, 0x45, 0x46], // "ASEF"
    ...uint16ToBytes(1),
    ...uint16ToBytes(0),
  ];
  const blockBytes = [];

  colors.forEach((color, index) => {
    const name = `Color ${index + 1} ${color.hex}`;
    const nameLength = name.length + 1;
    const nameBytes = [];
    for (const char of name) {
      const code = char.charCodeAt(0);
      nameBytes.push((code >> 8) & 0xff, code & 0xff);
    }
    nameBytes.push(0, 0);
    const colorSpace = [0x52, 0x47, 0x42, 0x20]; // "RGB "
    const { r, g, b } = hexToRgb(color.hex);
    const floats = [
      ...float32ToBytes(r / 255),
      ...float32ToBytes(g / 255),
      ...float32ToBytes(b / 255),
    ];
    const blockData = [
      ...uint16ToBytes(nameLength),
      ...nameBytes,
      ...colorSpace,
      ...floats,
      ...uint16ToBytes(0),
    ];
    const block = [
      ...uint16ToBytes(1),
      ...uint32ToBytes(blockData.length),
      ...blockData,
    ];
    blockBytes.push(...block);
  });

  const headerWithCount = [...header, ...uint32ToBytes(colors.length)];
  const payload = new Uint8Array([...headerWithCount, ...blockBytes]);
  return new Blob([payload], { type: 'application/octet-stream' });
}

function float32ToBytes(value) {
  const buffer = new ArrayBuffer(4);
  new DataView(buffer).setFloat32(0, value, false);
  return Array.from(new Uint8Array(buffer));
}

function uint16ToBytes(value) {
  return [(value >> 8) & 0xff, value & 0xff];
}

function uint32ToBytes(value) {
  return [
    (value >> 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ];
}

function saveCurrentPalette() {
  if (!state.palette.length) return;
  const key = state.palette.map((color) => color.hex).join(',');
  const entry = {
    id: `pal-${Date.now()}`,
    colors: state.palette.map((color) => ({ hex: color.hex, count: color.count })),
    createdAt: new Date().toISOString(),
    key,
  };
  state.savedPalettes = state.savedPalettes.filter((item) => item.key !== key);
  state.savedPalettes.unshift(entry);
  if (state.savedPalettes.length > 6) {
    state.savedPalettes = state.savedPalettes.slice(0, 6);
  }
  persistSavedPalettes();
  renderSavedPalettes();
}

function persistSavedPalettes() {
  try {
    localStorage.setItem('palette-history', JSON.stringify(state.savedPalettes));
  } catch (error) {
    console.warn('No se pudo guardar el historial de paletas.', error);
  }
}

function loadSavedPalettes() {
  try {
    const stored = localStorage.getItem('palette-history');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        state.savedPalettes = parsed.slice(0, 6);
      }
    }
  } catch (error) {
    console.warn('No se pudo cargar el historial de paletas.', error);
  }
}

function renderSavedPalettes() {
  if (!els.savedPalettes) return;
  els.savedPalettes.innerHTML = '';
  if (!state.savedPalettes.length) {
    els.savedPalettes.classList.add('empty');
    els.savedPalettes.innerHTML = '<p class="hint-text">Aún no hay paletas guardadas.</p>';
    return;
  }
  els.savedPalettes.classList.remove('empty');
  state.savedPalettes.forEach((entry) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'saved-palette';
    card.dataset.id = entry.id;
    card.setAttribute('aria-label', `Restaurar paleta guardada del ${formatSavedDate(entry.createdAt)}`);
    card.innerHTML = `
      <div class="saved-palette-preview">
        ${entry.colors
          .map((color) => `<span style="background:${color.hex}"></span>`)
          .join('')}
      </div>
      <small>${formatSavedDate(entry.createdAt)}</small>
    `;
    els.savedPalettes.appendChild(card);
  });
}

function formatSavedDate(iso) {
  try {
    const date = new Date(iso);
    return date.toLocaleString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return 'Guardado';
  }
}

function handleSavedPaletteClick(event) {
  const card = event.target.closest('.saved-palette');
  if (!card) return;
  const paletteId = card.dataset.id;
  const entry = state.savedPalettes.find((item) => item.id === paletteId);
  if (!entry) return;
  state.savedPalettes = [
    entry,
    ...state.savedPalettes.filter((item) => item.id !== paletteId),
  ];
  persistSavedPalettes();
  renderSavedPalettes();
  state.palette = entry.colors.map((color) => ({ ...color }));
  state.complementaryPalette = deriveComplementaryPalette(state.palette);
  renderPalette();
  renderComplementaryPalette();
  updateExportButton();
  showStatus('Paleta restaurada del historial.', 'info');
}

function updateExportButton() {
  const ready = state.palette.length > 0;
  if (els.exportBtn) {
    els.exportBtn.disabled = !ready;
  }
  if (els.exportHint) {
    els.exportHint.textContent = ready
      ? 'Exporta la paleta en formato ASE para abrirla en tu herramienta favorita.'
      : 'Genera una paleta para habilitar la exportación.';
  }
}

function init() {
  loadSavedPalettes();
  renderSavedPalettes();
  renderPalette();
  renderComplementaryPalette();
  updateExportButton();

  els.fileInput.addEventListener('change', (event) => handleFileSelection(event.target.files?.[0]));
  els.generateBtn.addEventListener('click', handleGeneratePalette);
  els.clearBtn.addEventListener('click', handleClear);
  els.exportBtn.addEventListener('click', handleExportPalette);
  els.paletteList.addEventListener('click', handleColorClick);
  els.complementaryPalette.addEventListener('click', handleColorClick);
  els.savedPalettes.addEventListener('click', handleSavedPaletteClick);
  els.colorCountRange.addEventListener('input', handleRangeChange);
  els.fileWrapper.addEventListener('dragover', handleDragOver);
  els.fileWrapper.addEventListener('dragleave', handleDragLeave);
  els.fileWrapper.addEventListener('drop', handleDrop);
}

document.addEventListener('DOMContentLoaded', init);
