/**
 * insert-disk: DOS Autosave Recovery Engine
 * haX.baby 404 Hackathon
 */

(function () {
  'use strict';

  // Real companion routes available in the system
  const REAL_ROUTES = [
    { path: '/docs/', name: 'DOCS\\', desc: 'Project Documentation' },
    { path: '/notes/', name: 'NOTES\\', desc: 'Session Notes' },
    { path: '/archive/', name: 'ARCHIVE\\', desc: 'Previous Revisions' }
  ];

  // DOM Elements
  const filenameEl = document.getElementById('target-filename');
  const fragListEl = document.getElementById('fragment-list');
  const frag3TargetEl = document.getElementById('frag-3-target');
  const frag3StatusEl = document.getElementById('frag-3-status');
  const frag3Row = document.getElementById('fragment-3-row');
  const reconstructBtn = document.getElementById('btn-reconstruct');
  const homeLink = document.getElementById('link-home');
  const liveRegion = document.getElementById('status-live');

  // State
  let isReconstructed = false;
  let isReconstructing = false;
  let reconstructAnimTimer = null;
  let selectedIndex = 0;
  let fragRows = [];
  let frag3Destination = null;

  /**
   * Sanitizes input to avoid XSS / control characters.
   * Only printable characters, max 64 chars.
   */
  function sanitizePath(raw) {
    if (typeof raw !== 'string') return '';
    // Strip non-printable ASCII and control characters
    const clean = raw.replace(/[^\x20-\x7E]/g, '').trim();
    return clean.slice(0, 64);
  }

  /**
   * Convert arbitrary URL path into standard DOS 8.3 short filename
   * Example: /docs/chapter-3/untitled-9 -> UNTITL~1.DOC
   */
  function toShortDosFilename(pathname) {
    const sanitized = sanitizePath(pathname);
    // Split by slash and filter empty parts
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

    // Clean name and extension: alphanumeric and dashes only, uppercase
    name = name.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'UNTITLED';
    ext = ext.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'DOC';
    ext = ext.slice(0, 3);

    // Enforce 8-char DOS limit with ~1 short name convention
    if (name.length > 8) {
      name = name.slice(0, 6) + '~1';
    }

    return name + '.' + ext;
  }

  /**
   * Simple string similarity calculation (Levenshtein distance)
   */
  function levenshtein(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    return matrix[b.length][a.length];
  }

  /**
   * Match requested path against real site routes
   */
  function rankRoutes(pathname) {
    const sanitized = sanitizePath(pathname).toLowerCase();
    const scored = REAL_ROUTES.map(route => {
      const routePath = route.path.toLowerCase();
      const routeName = route.name.toLowerCase();
      // Direct token match bonus
      let bonus = 0;
      if (sanitized.includes(routeName.replace('\\', '')) || sanitized.includes(routePath.replace(/\//g, ''))) {
        bonus = -5;
      }
      const dist = levenshtein(sanitized, routePath) + bonus;
      return { route, dist };
    });

    scored.sort((a, b) => a.dist - b.dist);
    return scored.map(s => s.route);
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
   * Highlight selected row
   */
  function setSelection(index) {
    fragRows = Array.from(document.querySelectorAll('.fragment-row'));
    if (!fragRows.length) return;

    selectedIndex = (index + fragRows.length) % fragRows.length;
    fragRows.forEach((row, i) => {
      if (i === selectedIndex) {
        row.classList.add('is-selected');
        row.focus();
      } else {
        row.classList.remove('is-selected');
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
    const destinationText = `${finalRoute.path} (${finalRoute.name} — ${finalRoute.desc})`;

    if (prefersReducedMotion) {
      // Instant swap for reduced motion
      applyReconstructedState(finalRoute, destinationText);
      return;
    }

    // Left-to-right decipher animation over ~1.5 seconds
    isReconstructing = true;
    reconstructBtn.disabled = true;
    reconstructBtn.textContent = 'Reconstructing...';
    announce('Reconstructing fragment 3...');

    const glyphs = ['▒', '░', '▓', '·', '/', '0', '1', '?', '#', '%', 'X'];
    const targetChars = destinationText.split('');
    const totalChars = targetChars.length;
    let resolvedIndex = 0;
    const duration = 1500; // 1.5s
    const steps = 30;
    const stepInterval = duration / steps;
    const charsPerStep = Math.max(1, Math.ceil(totalChars / steps));

    reconstructAnimTimer = setInterval(() => {
      resolvedIndex += charsPerStep;
      if (resolvedIndex >= totalChars) {
        clearInterval(reconstructAnimTimer);
        applyReconstructedState(finalRoute, destinationText);
      } else {
        // Build intermediate scrambled string
        let displayStr = '';
        for (let i = 0; i < totalChars; i++) {
          if (i < resolvedIndex) {
            displayStr += targetChars[i];
          } else {
            displayStr += glyphs[Math.floor(Math.random() * glyphs.length)];
          }
        }
        // Write safely to textContent
        frag3TargetEl.textContent = displayStr;
      }
    }, stepInterval);
  }

  /**
   * Set reconstructed DOM state
   */
  function applyReconstructedState(finalRoute, destinationText) {
    isReconstructed = true;
    isReconstructing = false;

    // Build link element securely
    frag3TargetEl.textContent = '';
    const link = document.createElement('a');
    link.className = 'path-link';
    link.href = finalRoute.path;
    link.textContent = destinationText;
    frag3TargetEl.appendChild(link);

    // Update status badge
    frag3StatusEl.textContent = '[RESTORED]';
    frag3StatusEl.className = 'col-status status-ok';

    // Update row destination attribute
    frag3Row.setAttribute('data-href', finalRoute.path);

    // Button becomes Reset [Esc]
    reconstructBtn.disabled = false;
    reconstructBtn.textContent = 'Reset [Esc]';
    reconstructBtn.setAttribute('aria-keyshortcuts', 'Escape');

    announce(`Fragment 3 restored: ${destinationText}. Press Enter to open or Escape to reset.`);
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

    // Reset DOM
    frag3TargetEl.textContent = '';
    const garbledSpan = document.createElement('span');
    garbledSpan.className = 'fragment-garbled';
    garbledSpan.id = 'frag-3-text';
    garbledSpan.setAttribute('aria-label', 'Corrupted fragment');
    garbledSpan.textContent = '▒▒▒▒▒▒▒▒';
    frag3TargetEl.appendChild(garbledSpan);

    frag3StatusEl.textContent = '[DAMAGED]';
    frag3StatusEl.className = 'col-status status-damaged';
    frag3Row.setAttribute('data-href', (frag3Destination && frag3Destination.path) || '/archive/');

    reconstructBtn.disabled = false;
    reconstructBtn.textContent = 'Reconstruct fragment 3 [R]';
    reconstructBtn.setAttribute('aria-keyshortcuts', 'r');

    announce('Autosave state reset. Fragment 3 is unreadable.');
  }

  /**
   * Initialize layout with current URL parameters
   */
  function init() {
    const rawPath = window.location.pathname || '/';

    // 1. Safe filename display (textContent only, truncated, stripped control chars)
    const dosFilename = toShortDosFilename(rawPath);
    if (filenameEl) {
      filenameEl.textContent = dosFilename;
    }

    // 2. Fuzzy match against real routes
    const ranked = rankRoutes(rawPath);
    const route1 = ranked[0] || REAL_ROUTES[0];
    const route2 = ranked[1] || REAL_ROUTES[1];
    frag3Destination = ranked[2] || REAL_ROUTES[2];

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
        // If clicking directly on an anchor, default browser navigation handles it
        if (e.target.tagName.toLowerCase() !== 'a') {
          activateRow(row);
        }
      });
      row.addEventListener('mouseenter', () => {
        setSelection(i);
      });
    });

    // Button click listener
    if (reconstructBtn) {
      reconstructBtn.addEventListener('click', () => {
        if (isReconstructed) {
          resetReconstruction();
        } else {
          triggerReconstruction();
        }
      });
    }

    // Global keyboard listener
    document.addEventListener('keydown', (e) => {
      // Ignore if user is typing in any input or form control
      if (['input', 'textarea', 'select'].includes((e.target.tagName || '').toLowerCase())) {
        return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelection(selectedIndex - 1);
          break;

        case 'ArrowDown':
          e.preventDefault();
          setSelection(selectedIndex + 1);
          break;

        case 'Enter':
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

    // Initial polite announcement
    announce(`Autosave recovery screen loaded. ${dosFilename}. 2 of 3 fragments recovered. Use Up and Down arrow keys to navigate rows.`);
  }

  // Run on DOMContentLoaded or immediately if already ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
