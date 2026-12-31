'use strict';

function clamp(value, min, max) {
  const upper = Math.max(min, max);
  return Math.min(Math.max(value, min), upper);
}

function evaluateExpression(input) {
  const normalized = String(input)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s/g, '');

  if (!normalized) {
    throw new Error('Geçersiz ifade');
  }

  const tokens = normalized.match(/\d+(?:\.\d+)?|[+\-*/()]/g) || [];
  if (tokens.join('') !== normalized) {
    throw new Error('Geçersiz ifade');
  }

  let position = 0;

  function parseFactor() {
    const token = tokens[position];
    if (token === '+' || token === '-') {
      position += 1;
      const value = parseFactor();
      return token === '-' ? -value : value;
    }
    if (token === '(') {
      position += 1;
      const value = parseExpression();
      if (tokens[position] !== ')') {
        throw new Error('Geçersiz ifade');
      }
      position += 1;
      return value;
    }
    if (token === undefined || !/^\d/.test(token)) {
      throw new Error('Geçersiz ifade');
    }
    position += 1;
    return Number(token);
  }

  function parseTerm() {
    let value = parseFactor();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position];
      position += 1;
      const right = parseFactor();
      if (operator === '/' && right === 0) {
        throw new Error('Sıfıra bölme tanımsız');
      }
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  }

  function parseExpression() {
    let value = parseTerm();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position];
      position += 1;
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }

  const result = parseExpression();
  if (position !== tokens.length || !Number.isFinite(result)) {
    throw new Error('Geçersiz ifade');
  }
  return Number(result.toFixed(10));
}

const DEMO_FILESYSTEM = {
  '/': [
    { name: 'Belgeler', type: 'folder', path: '/Belgeler' },
    { name: 'Resimler', type: 'folder', path: '/Resimler' },
    { name: 'readme.txt', type: 'file', path: '/readme.txt', content: 'EasySiteAI masaüstü simülasyonuna hoş geldiniz.' }
  ],
  '/Belgeler': [
    { name: 'projeler', type: 'folder', path: '/Belgeler/projeler' },
    { name: 'notlar.txt', type: 'file', path: '/Belgeler/notlar.txt', content: 'Demo notlar dosyası.' }
  ],
  '/Belgeler/projeler': [
    { name: 'desktop.js', type: 'file', path: '/Belgeler/projeler/desktop.js', content: 'Masaüstü simülasyonunun JavaScript dosyası.' }
  ],
  '/Resimler': [
    { name: 'manzara.txt', type: 'file', path: '/Resimler/manzara.txt', content: 'Demo görsel dosyası.' }
  ]
};

function getParentPath(path) {
  if (!path || path === '/') {
    return '/';
  }
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.length === 0 ? '/' : `/${parts.join('/')}`;
}

function getExplorerEntries(path) {
  return (DEMO_FILESYSTEM[path] || []).map((entry) => ({ ...entry }));
}

function initializeDesktop() {
  const desktop = document.getElementById('desktop');
  const startButton = document.getElementById('start-button');
  const startMenu = document.getElementById('start-menu');
  const clock = document.getElementById('clock');
  const hint = document.getElementById('desktop-hint');
  const calculatorDisplay = document.getElementById('calculator-display');
  const explorerFiles = document.getElementById('explorer-files');
  const explorerPath = document.getElementById('explorer-path');
  const explorerPreview = document.getElementById('explorer-preview');
  const explorerUp = document.getElementById('explorer-up');
  const windows = new Map();
  const openApps = new Set();
  const minimizedApps = new Set();
  let zCounter = 10;
  let calculatorInput = '';
  let currentExplorerPath = '/';
  let dragState = null;

  document.querySelectorAll('.window').forEach((element) => {
    windows.set(element.dataset.app, element);
  });

  function updateClock() {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    clock.dateTime = now.toISOString();
  }

  function closeStartMenu() {
    startMenu.hidden = true;
    startButton.setAttribute('aria-expanded', 'false');
  }

  function focusApp(id) {
    const element = windows.get(id);
    if (!element || !openApps.has(id) || minimizedApps.has(id)) {
      return;
    }
    zCounter += 1;
    element.style.zIndex = String(zCounter);
    windows.forEach((windowElement, appId) => {
      windowElement.classList.toggle('is-active', appId === id);
    });
    document.querySelectorAll('[data-taskbar-app]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.taskbarApp === id);
    });
    hint.hidden = true;
  }

  function openApp(id) {
    const element = windows.get(id);
    if (!element) {
      return;
    }
    openApps.add(id);
    minimizedApps.delete(id);
    element.hidden = false;
    focusApp(id);
    closeStartMenu();
  }

  function closeApp(id) {
    const element = windows.get(id);
    if (!element) {
      return;
    }
    openApps.delete(id);
    minimizedApps.delete(id);
    element.hidden = true;
    element.classList.remove('is-active', 'is-maximized');
    document.querySelectorAll('[data-taskbar-app]').forEach((button) => {
      if (button.dataset.taskbarApp === id) {
        button.classList.remove('is-active');
      }
    });
  }

  function minimizeApp(id) {
    const element = windows.get(id);
    if (!element || !openApps.has(id)) {
      return;
    }
    minimizedApps.add(id);
    element.hidden = true;
    element.classList.remove('is-active');
    document.querySelectorAll('[data-taskbar-app]').forEach((button) => {
      if (button.dataset.taskbarApp === id) {
        button.classList.remove('is-active');
      }
    });
  }

  function restoreApp(id) {
    const element = windows.get(id);
    if (!element) {
      return;
    }
    if (!openApps.has(id)) {
      openApp(id);
      return;
    }
    minimizedApps.delete(id);
    element.hidden = false;
    focusApp(id);
  }

  function toggleMaximize(id) {
    const element = windows.get(id);
    if (!element || !openApps.has(id)) {
      return;
    }
    minimizedApps.delete(id);
    element.hidden = false;
    element.classList.toggle('is-maximized');
    focusApp(id);
  }

  function toggleTaskbarApp(id) {
    const element = windows.get(id);
    if (!openApps.has(id) || minimizedApps.has(id)) {
      restoreApp(id);
      return;
    }
    if (!element.classList.contains('is-active')) {
      focusApp(id);
      return;
    }
    minimizeApp(id);
  }

  function renderCalculator() {
    calculatorDisplay.textContent = calculatorInput || '0';
  }

  function renderExplorer() {
    const entries = getExplorerEntries(currentExplorerPath);
    explorerPath.textContent = currentExplorerPath;
    explorerUp.disabled = currentExplorerPath === '/';
    explorerFiles.replaceChildren();

    if (entries.length === 0) {
      const item = document.createElement('li');
      item.textContent = 'Bu klasör boş.';
      explorerFiles.append(item);
      return;
    }

    entries.forEach((entry) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'file-entry';
      button.textContent = `${entry.type === 'folder' ? '📁' : '📄'} ${entry.name}`;
      button.addEventListener('click', () => {
        if (entry.type === 'folder') {
          currentExplorerPath = entry.path;
          explorerPreview.textContent = 'Bir klasör veya dosya seçin.';
          renderExplorer();
          return;
        }
        explorerPreview.textContent = entry.content;
      });
      item.append(button);
      explorerFiles.append(item);
    });
  }

  startButton.addEventListener('click', () => {
    startMenu.hidden = !startMenu.hidden;
    startButton.setAttribute('aria-expanded', String(!startMenu.hidden));
  });

  document.querySelectorAll('[data-open-app]').forEach((button) => {
    button.addEventListener('click', () => openApp(button.dataset.openApp));
  });

  document.querySelectorAll('[data-taskbar-app]').forEach((button) => {
    button.addEventListener('click', () => toggleTaskbarApp(button.dataset.taskbarApp));
  });

  windows.forEach((element, id) => {
    element.addEventListener('pointerdown', () => focusApp(id));
    element.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'close') {
          closeApp(id);
        } else if (action === 'minimize') {
          minimizeApp(id);
        } else if (action === 'maximize') {
          toggleMaximize(id);
        }
      });
    });
  });

  document.querySelectorAll('[data-calc]').forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.calc;
      if (value === 'C') {
        calculatorInput = '';
      } else if (value === 'backspace') {
        calculatorInput = calculatorInput.slice(0, -1);
      } else if (value === '=') {
        try {
          calculatorInput = String(evaluateExpression(calculatorInput));
        } catch (error) {
          calculatorInput = '';
          calculatorDisplay.textContent = error.message;
          return;
        }
      } else {
        calculatorInput += value;
      }
      renderCalculator();
    });
  });

  explorerUp.addEventListener('click', () => {
    currentExplorerPath = getParentPath(currentExplorerPath);
    explorerPreview.textContent = 'Bir klasör veya dosya seçin.';
    renderExplorer();
  });

  desktop.addEventListener('pointerdown', (event) => {
    const titleBar = event.target.closest('.title-bar');
    if (!titleBar || event.target.closest('button')) {
      return;
    }
    const element = titleBar.closest('.window');
    if (!element || element.classList.contains('is-maximized') || window.matchMedia('(max-width: 700px)').matches) {
      return;
    }
    const rect = element.getBoundingClientRect();
    dragState = {
      element,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: rect.left,
      startTop: rect.top
    };
    titleBar.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  desktop.addEventListener('pointermove', (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) {
      return;
    }
    const desktopRect = desktop.getBoundingClientRect();
    const taskbarHeight = document.querySelector('.taskbar').offsetHeight;
    const maxLeft = Math.max(0, desktopRect.width - dragState.element.offsetWidth);
    const maxTop = Math.max(0, desktopRect.height - dragState.element.offsetHeight - taskbarHeight);
    const left = clamp(dragState.startLeft + event.clientX - dragState.startX, 0, maxLeft);
    const top = clamp(dragState.startTop + event.clientY - dragState.startY, 0, maxTop);
    dragState.element.style.left = `${left}px`;
    dragState.element.style.top = `${top}px`;
    dragState.element.style.right = 'auto';
  });

  function stopDrag(event) {
    if (dragState && event.pointerId === dragState.pointerId) {
      dragState = null;
    }
  }

  desktop.addEventListener('pointerup', stopDrag);
  desktop.addEventListener('pointercancel', stopDrag);

  document.addEventListener('click', (event) => {
    if (!startMenu.hidden && !event.target.closest('#start-menu') && !event.target.closest('#start-button')) {
      closeStartMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeStartMenu();
    }
  });

  updateClock();
  setInterval(updateClock, 1000);
  renderCalculator();
  renderExplorer();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { clamp, evaluateExpression, getParentPath, getExplorerEntries };
} else {
  initializeDesktop();
}
