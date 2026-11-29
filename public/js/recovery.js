/**
 * insert-disk: DOS Autosave Recovery Engine
 * haX.baby 404 Hackathon
 */

(function () {
  'use strict';

  // Storage key for visit memory
  const STORAGE_KEY = 'insert_disk_autosave_log_v1';

  // Real companion routes available in the system
  const REAL_ROUTES = [
    { path: '/docs/', name: 'DOCS\\', desc: 'Project Documentation' },
    { path: '/notes/', name: 'NOTES\\', desc: 'Session Notes' },
    { path: '/archive/', name: 'ARCHIVE\\', desc: 'Previous Revisions' }
  ];

  // Segment prefixes for route matching
  const ROUTE_PREFIXES = {
    '/docs/': ['doc', 'docs', 'documentation', 'document'],
    '/notes/': ['note', 'notes'],
    '/archive/': ['arch', 'archive', 'archives', 'bak']
  };

  // DOM Elements
  const filenameEl = document.getElementById('target-filename');
  const matchStatusEl = document.getElementById('match-status');
  const frag1StatusEl = document.getElementById('frag-1-status');
  const frag3TargetEl = document.getElementById('frag-3-target');
  const frag3StatusEl = document.getElementById('frag-3-status');
  const frag3Row = document.getElementById('fragment-3-row');
  const reconstructBtn = document.getElementById('btn-reconstruct');
  const homeLink = document.getElementById('link-home');
  const liveRegion = document.getElementById('status-live');
  const statusAttemptEl = document.getElementById('status-attempt');
  const telemetryWearEl = document.getElementById('telemetry-wear');
  const telemetryLogEl = document.getElementById('telemetry-log');
  const btnEject = document.getElementById('btn-eject');
  const diskModal = document.getElementById('disk-modal');
  const diskBackdrop = document.getElementById('disk-backdrop');
  const btnInsertDisk = document.getElementById('btn-insert-disk');

  // State
  let isReconstructed = false;
  let isReconstructing = false;
  let reconstructAnimTimer = null;
  let selectedIndex = 0;
  let fragRows = [];
  let frag3Destination = null;
  let currentDosFilename = 'UNTITL~1.DOC';

  /**
   * Visit memory log using localStorage
   */
  function updateMemoryLog(filename) {
    let data = { visits: 0, history: [] };
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        data = JSON.parse(stored);
      }
    } catch (e) {
      // Storage unavailable or private mode
    }

    data.visits = (data.visits || 0) + 1;
    const prevLost = data.history && data.history.length > 0 ? data.history[data.history.length - 1] : null;

    if (!data.history) data.history = [];
    if (filename && data.history[data.history.length - 1] !== filename) {
      data.history.push(filename);
      if (data.history.length > 5) {
        data.history.shift();
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}

    return {
      visits: data.visits,
      prevLost: prevLost
    };
  }

  /**
   * Sanitizes input to avoid XSS / control characters.
   * Only printable characters, max 64 chars.
   */
  function sanitizePath(raw) {
    if (typeof raw !== 'string') return '';
    const clean = raw.replace(/[^\x20-\x7E]/g, '').trim();
    return clean.slice(0, 64);
  }

  /**
   * Convert arbitrary URL path into standard DOS 8.3 short filename
   * Example: /docs/chapter-3/untitled-9 -> UNTITL~1.DOC
   */
  function toShortDosFilename(pathname) {
    const sanitized = sanitizePath(pathname);
    const segments = sanitized.split('/').filter(Boolean);
    let target = segments.length > 0 ? segments[segments.length - 1] : 'UNTITLED';

    // Separate existing extension if present
    let name = target;
    let ext = 'DOC';
    const dotIdx = target.lastIndexOf('.');
    if (dotIdx > 0 && dotIdx < target.length - 1) {
      name = target.slice(0, dotIdx);
      ext = target.slice(dotIdx + 1);
    }

    name = name.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'UNTITLED';
    ext = ext.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'DOC';
    ext = ext.slice(0, 3);

    if (name.length > 8) {
      name = name.slice(0, 6) + '~1';
    }

    return name + '.' + ext;
  }

  /**
   * Compare each path segment and prefix-match against route names.
   * Returns matching route object or null.
   */
  function findPrefixMatch(pathname) {
    const sanitized = sanitizePath(pathname).toLowerCase();
    const segments = sanitized.split('/').filter(Boolean);

    for (const segment of segments) {
      for (const route of REAL_ROUTES) {
        const prefixes = ROUTE_PREFIXES[route.path] || [];
        for (const prefix of prefixes) {
          if (segment === prefix || segment.startsWith(prefix)) {
            return route;
          }
        }
      }
    }
    return null;
  }

  /**
   * Sort routes placing prefix match first if found
   */
  function orderRoutes(prefixMatch) {
    if (!prefixMatch) {
      return [...REAL_ROUTES];
    }
    const remainder = REAL_ROUTES.filter(r => r.path !== prefixMatch.path);
    return [prefixMatch, ...remainder];
  }

  /**
   * Update screen reader live region
   */
  function announce(message) {
    if (liveRegion) {
      liveRegion.textContent = '';
      setTimeout(() => {
        liveRegion.textContent = message;
      }, 50);
    }
  }

  /**
   * Open the physical 5.25" floppy disk overlay
   */
  function openDiskModal() {
    if (!diskModal) return;
    diskModal.hidden = false;
    if (btnEject) {
      btnEject.setAttribute('aria-expanded', 'true');
    }
    if (btnInsertDisk) {
      btnInsertDisk.focus();
    }
    announce('Diskette ejected. Read operator notes or press Escape to re-insert.');
  }

  /**
   * Close the physical 5.25" floppy disk overlay
   */
  function closeDiskModal() {
    if (!diskModal) return;
    diskModal.hidden = true;
    if (btnEject) {
      btnEject.setAttribute('aria-expanded', 'false');
      btnEject.focus();
    }
    announce('Diskette re-inserted. Drive head calibrated.');
  }

  /**
   * Highlight selected row.
   * shouldFocus parameter prevents mouse hover from stealing active keyboard focus.
   */
  function setSelection(index, shouldFocus) {
    fragRows = Array.from(document.querySelectorAll('.fragment-row'));
    if (!fragRows.length) return;

    selectedIndex = (index + fragRows.length) % fragRows.length;
    fragRows.forEach((row, i) => {
      const isCurrent = (i === selectedIndex);
      row.classList.toggle('is-selected', isCurrent);
      if (isCurrent && shouldFocus) {
        row.focus();
      }
    });
  }

  /**
   * Open the URL of a given row
   */
  function activateRow(row) {
    if (!row) return;
    const isDamaged = row.id === 'fragment-3-row' && !isReconstructed;
    if (isDamaged) {
      triggerReconstruction();
      return;
    }
    const targetUrl = row.getAttribute('data-href');
    if (targetUrl) {
      window.location.href = targetUrl;
    }
  }

  /**
   * Reconstruct fragment 3
   */
  function triggerReconstruction() {
    if (isReconstructing) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finalRoute = frag3Destination || REAL_ROUTES[2];

    if (prefersReducedMotion) {
      applyReconstructedState(finalRoute);
      return;
    }

    // Left-to-right decipher animation over ~1.5 seconds
    isReconstructing = true;
    reconstructBtn.setAttribute('aria-disabled', 'true');
    reconstructBtn.textContent = 'Reconstructing...';
    announce('Reconstructing fragment 3...');

    const destinationText = `→ ${finalRoute.path} (${finalRoute.name} — ${finalRoute.desc})`;
    const glyphs = ['▒', '░', '▓', '·', '/', '0', '1', '?', '#', '%', 'X'];
    const targetChars = destinationText.split('');
    const totalChars = targetChars.length;
    let resolvedIndex = 0;
    const duration = 1500;
    const steps = 30;
    const stepInterval = duration / steps;
    const charsPerStep = Math.max(1, Math.ceil(totalChars / steps));

    reconstructAnimTimer = setInterval(() => {
      resolvedIndex += charsPerStep;
      if (resolvedIndex >= totalChars) {
        clearInterval(reconstructAnimTimer);
        applyReconstructedState(finalRoute);
      } else {
        let displayStr = '';
        for (let i = 0; i < totalChars; i++) {
          if (i < resolvedIndex) {
            displayStr += targetChars[i];
          } else {
            displayStr += glyphs[Math.floor(Math.random() * glyphs.length)];
          }
        }
        frag3TargetEl.textContent = displayStr;
      }
    }, stepInterval);
  }

  /**
   * Set reconstructed DOM state showing short text line with short filename, then link
   */
  function applyReconstructedState(finalRoute) {
    isReconstructed = true;
    isReconstructing = false;

    frag3Row.classList.add('has-multiline');
    frag3TargetEl.textContent = '';

    const snippet = document.createElement('span');
    snippet.className = 'recovered-snippet';
    snippet.textContent = `REC // ${currentDosFilename}: "Fragment 3 data intact. Sector 404 resolved."`;

    const link = document.createElement('a');
    link.className = 'path-link';
    link.href = finalRoute.path;
    link.textContent = `→ Open file: ${finalRoute.path} (${finalRoute.name} — ${finalRoute.desc})`;

    frag3TargetEl.appendChild(snippet);
    frag3TargetEl.appendChild(link);

    frag3StatusEl.textContent = '[RESTORED]';
    frag3StatusEl.className = 'col-status status-ok';
    frag3Row.setAttribute('data-href', finalRoute.path);

    reconstructBtn.removeAttribute('aria-disabled');
    reconstructBtn.textContent = 'Reset [Esc]';
    reconstructBtn.setAttribute('aria-keyshortcuts', 'Escape');

    announce(`Fragment 3 restored for ${currentDosFilename}. Press Enter to open or Escape to reset.`);
  }

  /**
   * Reset fragment 3 to damaged state
   */
  function resetReconstruction() {
    if (reconstructAnimTimer) {
      clearInterval(reconstructAnimTimer);
    }
    isReconstructed = false;
    isReconstructing = false;

    frag3Row.classList.remove('has-multiline');

    frag3TargetEl.textContent = '';
    const wrapper = document.createElement('span');
    wrapper.id = 'frag-3-text';

    const srSpan = document.createElement('span');
    srSpan.className = 'sr-only';
    srSpan.textContent = 'Corrupted data fragment';

    const garbledSpan = document.createElement('span');
    garbledSpan.className = 'fragment-garbled';
    garbledSpan.setAttribute('aria-hidden', 'true');
    garbledSpan.textContent = '▒▒▒▒▒▒▒▒';

    wrapper.appendChild(srSpan);
    wrapper.appendChild(garbledSpan);
    frag3TargetEl.appendChild(wrapper);

    frag3StatusEl.textContent = '[DAMAGED]';
    frag3StatusEl.className = 'col-status status-damaged';
    frag3Row.setAttribute('data-href', (frag3Destination && frag3Destination.path) || '/archive/');

    reconstructBtn.removeAttribute('aria-disabled');
    reconstructBtn.textContent = 'Reconstruct fragment 3 [R]';
    reconstructBtn.setAttribute('aria-keyshortcuts', 'r');

    reconstructBtn.focus();

    announce('Autosave state reset. Fragment 3 is unreadable.');
  }

  /**
   * Initialize layout with current URL parameters
   */
  function init() {
    const rawPath = window.location.pathname || '/';

    // 1. Safe filename display
    currentDosFilename = toShortDosFilename(rawPath);
    if (filenameEl) {
      filenameEl.textContent = currentDosFilename;
    }

    // 2. Memory Log (Visit 1, 2, 3 progression)
    const memory = updateMemoryLog(currentDosFilename);
    const visits = memory.visits;
    const prevLost = memory.prevLost;

    if (statusAttemptEl) {
      if (visits === 1) {
        statusAttemptEl.textContent = 'ATTEMPT #001 // DRIVE C:';
      } else if (visits === 2) {
        statusAttemptEl.textContent = `ATTEMPT #002 // PREV: ${prevLost || 'SECTOR 404'}`;
      } else {
        statusAttemptEl.textContent = `ATTEMPT #00${visits} // ALIGN DRIFT [E]`;
      }
    }

    if (telemetryWearEl) {
      const wear = Math.min(96, visits * 28);
      telemetryWearEl.textContent = `HEAD WEAR: ${wear}%`;
    }

    if (telemetryLogEl) {
      if (visits === 1) {
        telemetryLogEl.textContent = 'STATUS: INITIAL READ';
      } else if (visits === 2) {
        telemetryLogEl.textContent = `PREV LOST: ${prevLost || 'DOC.BAK'}`;
      } else {
        telemetryLogEl.textContent = 'ATTN: 3+ READ ERRORS // EJECT DISKETTE [E]';
      }
    }

    // 3. Prefix-matching against route names
    const prefixMatch = findPrefixMatch(rawPath);
    if (prefixMatch) {
      if (matchStatusEl) {
        matchStatusEl.textContent = `[CLOSEST MATCH] ${prefixMatch.name}`;
        matchStatusEl.className = 'match-status';
      }
      if (frag1StatusEl) {
        frag1StatusEl.textContent = '[CLOSEST MATCH]';
        frag1StatusEl.className = 'col-status status-match';
      }
    } else {
      if (matchStatusEl) {
        matchStatusEl.textContent = 'no close match found';
        matchStatusEl.className = 'match-none';
      }
      if (frag1StatusEl) {
        frag1StatusEl.textContent = '[RECOVERED]';
        frag1StatusEl.className = 'col-status status-ok';
      }
    }

    const ordered = orderRoutes(prefixMatch);
    const route1 = ordered[0] || REAL_ROUTES[0];
    const route2 = ordered[1] || REAL_ROUTES[1];
    frag3Destination = ordered[2] || REAL_ROUTES[2];

    // Populate Fragment 1 & 2
    fragRows = Array.from(document.querySelectorAll('.fragment-row'));
    if (fragRows[0]) {
      fragRows[0].setAttribute('data-href', route1.path);
      const targetEl = fragRows[0].querySelector('.col-target');
      if (targetEl) {
        targetEl.textContent = '';
        const a = document.createElement('a');
        a.className = 'path-link';
        a.href = route1.path;
        a.textContent = `${route1.path} (${route1.name} — ${route1.desc})`;
        targetEl.appendChild(a);
      }
    }

    if (fragRows[1]) {
      fragRows[1].setAttribute('data-href', route2.path);
      const targetEl = fragRows[1].querySelector('.col-target');
      if (targetEl) {
        targetEl.textContent = '';
        const a = document.createElement('a');
        a.className = 'path-link';
        a.href = route2.path;
        a.textContent = `${route2.path} (${route2.name} — ${route2.desc})`;
        targetEl.appendChild(a);
      }
    }

    if (frag3Row) {
      frag3Row.setAttribute('data-href', frag3Destination.path);
    }

    // Row click listeners
    fragRows.forEach((row, i) => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName.toLowerCase() !== 'a') {
          activateRow(row);
        }
      });

      row.addEventListener('mouseenter', () => {
        setSelection(i, false);
      });
    });

    // Focus synchronization
    document.addEventListener('focusin', (e) => {
      const row = e.target.closest('.fragment-row');
      if (row) {
        const idx = fragRows.indexOf(row);
        if (idx !== -1) {
          selectedIndex = idx;
          fragRows.forEach((r, i) => {
            r.classList.toggle('is-selected', i === selectedIndex);
          });
        }
      }
    });

    // Button click listeners
    if (reconstructBtn) {
      reconstructBtn.addEventListener('click', () => {
        if (reconstructBtn.getAttribute('aria-disabled') === 'true') {
          return;
        }
        if (isReconstructed) {
          resetReconstruction();
        } else {
          triggerReconstruction();
        }
      });
    }

    if (btnEject) {
      btnEject.addEventListener('click', openDiskModal);
    }

    if (btnInsertDisk) {
      btnInsertDisk.addEventListener('click', closeDiskModal);
    }

    if (diskBackdrop) {
      diskBackdrop.addEventListener('click', closeDiskModal);
    }

    // Global keyboard listener
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (['input', 'textarea', 'select'].includes((e.target.tagName || '').toLowerCase())) {
        return;
      }

      // If disk modal is open, trap keys
      if (diskModal && !diskModal.hidden) {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          closeDiskModal();
          return;
        }
        if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          if (homeLink) {
            window.location.href = homeLink.getAttribute('href') || '/';
          }
          return;
        }
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelection(selectedIndex - 1, true);
          break;

        case 'ArrowDown':
          e.preventDefault();
          setSelection(selectedIndex + 1, true);
          break;

        case 'Enter':
          if (e.target && e.target.closest && e.target.closest('a, button')) {
            return;
          }
          e.preventDefault();
          activateRow(fragRows[selectedIndex]);
          break;

        case 'r':
        case 'R':
          e.preventDefault();
          if (!isReconstructed && !isReconstructing) {
            triggerReconstruction();
          }
          break;

        case 'e':
        case 'E':
          e.preventDefault();
          openDiskModal();
          break;

        case 'h':
        case 'H':
          e.preventDefault();
          if (homeLink) {
            window.location.href = homeLink.getAttribute('href') || '/';
          }
          break;

        case 'Escape':
          e.preventDefault();
          if (isReconstructed) {
            resetReconstruction();
          }
          break;
      }
    });

    announce(`Autosave recovery screen loaded. ${currentDosFilename}. Attempt #${visits}. Use Up and Down arrow keys to navigate rows.`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
