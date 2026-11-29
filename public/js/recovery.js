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

  // State
  let isReconstructed = false;
  let isReconstructing = false;
  let reconstructAnimTimer = null;
  let selectedIndex = 0;
  let fragRows = [];
  let frag3Destination = null;
  let currentDosFilename = 'UNTITL~1.DOC';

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
      // Instant swap for reduced motion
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
    const duration = 1500; // 1.5s
    const steps = 30;
    const stepInterval = duration / steps;
    const charsPerStep = Math.max(1, Math.ceil(totalChars / steps));

    reconstructAnimTimer = setInterval(() => {
      resolvedIndex += charsPerStep;
      if (resolvedIndex >= totalChars) {
        clearInterval(reconstructAnimTimer);
        applyReconstructedState(finalRoute);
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
   * Set reconstructed DOM state showing short text line with short filename, then link
   */
  function applyReconstructedState(finalRoute) {
    isReconstructed = true;
    isReconstructing = false;

    // Show a short line of text using visitor's short filename, then the link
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

    // Update status badge
    frag3StatusEl.textContent = '[RESTORED]';
    frag3StatusEl.className = 'col-status status-ok';

    // Update row destination attribute
    frag3Row.setAttribute('data-href', finalRoute.path);

    // Button becomes Reset [Esc] with aria-disabled removed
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

    // Remove multiline formatting
    frag3Row.classList.remove('has-multiline');

    // Reset DOM with visually hidden text for screen readers and aria-hidden glyphs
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

    // Return focus to reconstruct button on reset
    reconstructBtn.focus();

    announce('Autosave state reset. Fragment 3 is unreadable.');
  }

  /**
   * Initialize layout with current URL parameters
   */
  function init() {
    const rawPath = window.location.pathname || '/';

    // 1. Safe filename display (textContent only, truncated, stripped control chars)
    currentDosFilename = toShortDosFilename(rawPath);
    if (filenameEl) {
      filenameEl.textContent = currentDosFilename;
    }

    // 2. Prefix-matching against route names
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

    // Order routes based on prefix match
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
        // If clicking directly on an anchor, default browser navigation handles it
        if (e.target.tagName.toLowerCase() !== 'a') {
          activateRow(row);
        }
      });

      // Remove row.focus() from mouseenter path
      row.addEventListener('mouseenter', () => {
        setSelection(i, false);
      });
    });

    // Sync selectedIndex to the focused row on focusin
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

    // Button click listener
    if (reconstructBtn) {
      reconstructBtn.addEventListener('click', () => {
        // Return early if currently reconstructing (aria-disabled)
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

    // Global keyboard listener
    document.addEventListener('keydown', (e) => {
      // 1. Return early if ctrlKey/metaKey/altKey is held
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Ignore if user is typing in any input or form control
      if (['input', 'textarea', 'select'].includes((e.target.tagName || '').toLowerCase())) {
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
          // Return early for Enter when the event target is inside a link or button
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
    announce(`Autosave recovery screen loaded. ${currentDosFilename}. 2 of 3 fragments recovered. Use Up and Down arrow keys to navigate rows.`);
  }

  // Run on DOMContentLoaded or immediately if already ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
