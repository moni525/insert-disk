/**
 * insert-disk: 404 Recovery Engine & Puzzle Logic
 * haX.baby 404 Hackathon
 *
 * TIER A:
 * - Progress meter: RECOVERY 66%  ▓▓▓▓░░  ATTEMPTS n
 * - Variant = hash(path) % 3 (V0: ARCHIVE, V1: NOTES, V2: DOCS)
 * - Safe sanitization of path-derived text (decodeURIComponent, control chars stripped, max 60 chars)
 * - Puzzle resolution with polite live region announcements
 * - Esc resets puzzle and focuses first puzzle button
 * - Open working directory [H] visible without scrolling
 * - Eject diskette [E] modal kept for operator notes
 */

(function () {
  'use strict';

  // Variant definitions
  const VARIANTS = [
    {
      answer: 'ARCHIVE',
      path: '/archive/',
      clue: 'Moved chapter 3 in with the old versions, so nobody finds the bad draft.'
    },
    {
      answer: 'NOTES',
      path: '/notes/',
      clue: 'Chapter 3 is only scribbles, so it lives with the session notes.'
    },
    {
      answer: 'DOCS',
      path: '/docs/',
      clue: 'Chapter 3 is the one real document, so it lives with the documentation.'
    }
  ];

  // Checksum mismatch feedback messages
  const MISMATCH_MESSAGES = {
    'DOCS': 'CHECKSUM MISMATCH. DOCS\\ holds the manual, not the draft.',
    'NOTES': 'CHECKSUM MISMATCH. NOTES\\ holds scribbles about other things.',
    'ARCHIVE': 'CHECKSUM MISMATCH. ARCHIVE\\ holds revisions, and this is not one.'
  };

  // Real companion routes for prefix search
  const REAL_ROUTES = [
    { path: '/docs/', name: 'DOCS\\', desc: 'project documentation' },
    { path: '/notes/', name: 'NOTES\\', desc: 'session notes' },
    { path: '/archive/', name: 'ARCHIVE\\', desc: 'previous revisions' }
  ];

  const ROUTE_PREFIXES = {
    '/docs/': ['doc', 'docs', 'documentation', 'document'],
    '/notes/': ['note', 'notes'],
    '/archive/': ['arch', 'archive', 'archives', 'bak']
  };

  // State
  let attempts = 0;
  let isSolved = false;
  let currentVariant = null;
  let sanitizedPath = '/';

  // DOM Elements
  const plainPathDisplay = document.getElementById('plain-path-display');
  const meterDesktop = document.getElementById('meter-desktop');
  const meterMobile = document.getElementById('meter-mobile');
  const frag2Text = document.getElementById('frag-2-text');
  const frag3Placeholder = document.getElementById('frag-3-placeholder');
  const puzzleFeedback = document.getElementById('puzzle-feedback');
  const restoredActionWrap = document.getElementById('restored-action-wrap');
  const btnRestoredPrimary = document.getElementById('btn-restored-primary');
  const liveRegion = document.getElementById('status-live');
  const btnGuessDocs = document.getElementById('btn-guess-docs');
  const btnGuessNotes = document.getElementById('btn-guess-notes');
  const btnGuessArchive = document.getElementById('btn-guess-archive');
  const btnShowMe = document.getElementById('btn-puzzle-showme');
  const matchStatusEl = document.getElementById('match-status');
  const homeLink = document.getElementById('link-home');
  const btnEject = document.getElementById('btn-eject');
  const diskModal = document.getElementById('disk-modal');
  const diskBackdrop = document.getElementById('disk-backdrop');
  const btnInsertDisk = document.getElementById('btn-insert-disk');
  const chapter3RestoredSection = document.getElementById('chapter-3-restored-section');

  /**
   * Safe path sanitization:
   * decodeURIComponent in try/catch, strip control chars, truncate to 60 chars, write with textContent
   */
  function sanitizePath(raw) {
    if (window.InsertDiskGame && window.InsertDiskGame.sanitizePathText) {
      return window.InsertDiskGame.sanitizePathText(raw);
    }
    let decoded = '';
    try {
      decoded = decodeURIComponent(raw || '');
    } catch (e) {
      decoded = String(raw || '');
    }
    const clean = decoded.replace(/[\x00-\x1F\x7F-\x9F]/g, '').trim();
    return clean.slice(0, 60) || '/';
  }

  /**
   * Deterministic variant calculation: hash(path) % 3
   */
  function getVariantForPath(pathStr) {
    if (window.InsertDiskGame && window.InsertDiskGame.hashPathVariant) {
      const idx = window.InsertDiskGame.hashPathVariant(pathStr);
      return VARIANTS[idx];
    }
    let hash = 0;
    for (let i = 0; i < pathStr.length; i++) {
      hash = ((hash << 5) - hash) + pathStr.charCodeAt(i);
      hash |= 0;
    }
    const idx = Math.abs(hash) % 3;
    return VARIANTS[idx];
  }

  /**
   * Announce message once via polite live region (never per-character)
   */
  function announce(msg) {
    if (!liveRegion) return;
    liveRegion.textContent = '';
    setTimeout(function () {
      liveRegion.textContent = msg;
    }, 40);
  }

  /**
   * Update status bar meter
   */
  function updateMeter() {
    if (isSolved) {
      if (meterDesktop) {
        meterDesktop.textContent = 'RECOVERY 100%  ▓▓▓▓▓▓  ATTEMPTS ' + attempts;
      }
      if (meterMobile) {
        meterMobile.textContent = 'ERR 404 · RECOVERY 100%';
      }
    } else {
      if (meterDesktop) {
        meterDesktop.textContent = 'RECOVERY 66%  ▓▓▓▓░░  ATTEMPTS ' + attempts;
      }
      if (meterMobile) {
        meterMobile.textContent = 'ERR 404 · RECOVERY 66%';
      }
    }
  }

  /**
   * Check route prefixes to populate route matching
   */
  function checkRouteMatch(pathStr) {
    const lower = pathStr.toLowerCase();
    for (const route of REAL_ROUTES) {
      const prefixes = ROUTE_PREFIXES[route.path] || [];
      for (const p of prefixes) {
        if (lower.includes(p)) {
          return route;
        }
      }
    }
    return null;
  }

  /**
   * Handle user guess
   */
  function handleGuess(targetFolder) {
    if (isSolved) return;

    if (targetFolder === currentVariant.answer) {
      // Correct!
      solvePuzzle();
    } else {
      // Wrong: ATTEMPTS +1, retry allowed, no penalty
      attempts += 1;
      updateMeter();

      const errMsg = MISMATCH_MESSAGES[targetFolder] || 'CHECKSUM MISMATCH. Try another directory.';
      if (puzzleFeedback) {
        puzzleFeedback.className = 'puzzle-feedback is-error';
        puzzleFeedback.textContent = errMsg;
      }
      announce(errMsg + ' Attempts: ' + attempts + '. Try again or select Show me.');
    }
  }

  /**
   * Solve puzzle (Correct answer or "Show me")
   */
  function solvePuzzle() {
    isSolved = true;
    updateMeter();

    // Reveal word in fragment 3
    if (frag3Placeholder) {
      frag3Placeholder.className = 'target-badge';
      frag3Placeholder.textContent = currentVariant.answer + '\\';
    }

    // Success feedback message
    const successMsg = 'Fragment 3 restored. Chapter 3 is in ' + currentVariant.answer + '\\. Recovery is read-only; nothing else on this disk is damaged.';
    if (puzzleFeedback) {
      puzzleFeedback.className = 'puzzle-feedback is-success';
      puzzleFeedback.textContent = successMsg;
    }

    // Show primary action link
    if (restoredActionWrap && btnRestoredPrimary) {
      btnRestoredPrimary.href = currentVariant.path;
      btnRestoredPrimary.textContent = 'Open ' + currentVariant.answer + '\\ [Primary Action] \u2192';
      restoredActionWrap.hidden = false;
      btnRestoredPrimary.focus();
    }

    // Highlight folder link in directory list
    const folderLinkId = 'link-folder-' + currentVariant.answer.toLowerCase();
    const folderLink = document.getElementById(folderLinkId);
    if (folderLink) {
      folderLink.style.borderColor = 'var(--phosphor-green)';
      folderLink.style.backgroundColor = 'rgba(157, 255, 122, 0.12)';
    }

    // Announce once
    announce(successMsg);

    // Sync with game state
    if (window.InsertDiskGame && window.InsertDiskGame.markSolved) {
      window.InsertDiskGame.markSolved();
    }
  }

  /**
   * Reset puzzle state (triggered by Esc)
   */
  function resetPuzzle() {
    isSolved = false;
    attempts = 0;
    updateMeter();

    if (frag3Placeholder) {
      frag3Placeholder.className = 'fragment-garbled';
      frag3Placeholder.textContent = '▒▒▒▒▒▒\\';
    }

    if (puzzleFeedback) {
      puzzleFeedback.className = 'puzzle-feedback';
      puzzleFeedback.textContent = '';
    }

    if (restoredActionWrap) {
      restoredActionWrap.hidden = true;
    }

    // Remove folder highlight
    ['docs', 'notes', 'archive'].forEach(function (name) {
      const el = document.getElementById('link-folder-' + name);
      if (el) {
        el.style.borderColor = '';
        el.style.backgroundColor = '';
      }
    });

    // Return focus to first puzzle button
    if (btnGuessDocs) {
      btnGuessDocs.focus();
    }

    announce('Puzzle reset. Recovery status: 66%. Select a destination directory.');
  }

  /**
   * Floppy disk modal controls
   */
  function openDiskModal() {
    if (!diskModal) return;
    diskModal.hidden = false;
    if (btnEject) btnEject.setAttribute('aria-expanded', 'true');
    if (btnInsertDisk) btnInsertDisk.focus();
    announce('Diskette ejected. Read operator notes or press Escape to re-insert.');
  }

  function closeDiskModal() {
    if (!diskModal) return;
    diskModal.hidden = true;
    if (btnEject) {
      btnEject.setAttribute('aria-expanded', 'false');
      btnEject.focus();
    }
    announce('Diskette re-inserted.');
  }

  /**
   * Check Tier B progress
   */
  function checkChapter3Restored() {
    if (window.InsertDiskGame && window.InsertDiskGame.loadState) {
      const state = window.InsertDiskGame.loadState();
      if (state.solved || state.pages.length >= 3) {
        if (chapter3RestoredSection) {
          chapter3RestoredSection.hidden = false;
        }
      }
    }
  }

  /**
   * Initialize 404 Recovery page
   */
  function init() {
    const rawPath = window.location.pathname || '/';
    sanitizedPath = sanitizePath(rawPath);

    // 1. Display plain error path safely
    if (plainPathDisplay) {
      plainPathDisplay.textContent = sanitizedPath;
    }

    // 2. Compute deterministic variant: hash(path) % 3
    currentVariant = getVariantForPath(sanitizedPath);

    // 3. Populate Fragment 2 clue
    if (frag2Text) {
      frag2Text.textContent = currentVariant.clue;
    }

    // 4. Update status bar meter
    updateMeter();

    // 5. Prefix search match
    const match = checkRouteMatch(sanitizedPath);
    if (matchStatusEl) {
      if (match) {
        matchStatusEl.textContent = '[CLOSEST MATCH] ' + match.name;
        matchStatusEl.className = 'match-status';
      } else {
        matchStatusEl.textContent = 'no close match found';
        matchStatusEl.className = 'match-none';
      }
    }

    // 6. Check Tier B restored status
    checkChapter3Restored();

    // 7. Event listeners for puzzle buttons
    if (btnGuessDocs) {
      btnGuessDocs.addEventListener('click', function () {
        handleGuess('DOCS');
      });
    }
    if (btnGuessNotes) {
      btnGuessNotes.addEventListener('click', function () {
        handleGuess('NOTES');
      });
    }
    if (btnGuessArchive) {
      btnGuessArchive.addEventListener('click', function () {
        handleGuess('ARCHIVE');
      });
    }
    if (btnShowMe) {
      btnShowMe.addEventListener('click', function () {
        solvePuzzle();
      });
    }

    // Floppy disk modal listeners
    if (btnEject) btnEject.addEventListener('click', openDiskModal);
    if (btnInsertDisk) btnInsertDisk.addEventListener('click', closeDiskModal);
    if (diskBackdrop) diskBackdrop.addEventListener('click', closeDiskModal);

    // Global keyboard listener
    document.addEventListener('keydown', function (e) {
      // Never intercept Ctrl / Cmd / Alt combinations
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Never intercept input fields
      if (['input', 'textarea', 'select'].includes((e.target.tagName || '').toLowerCase())) {
        return;
      }

      // Modal handling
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
        case 'h':
        case 'H':
          e.preventDefault();
          if (homeLink) {
            window.location.href = homeLink.getAttribute('href') || '/';
          }
          break;

        case 'e':
        case 'E':
          e.preventDefault();
          openDiskModal();
          break;

        case 'Escape':
          e.preventDefault();
          resetPuzzle();
          break;
      }
    });

    announce('Autosave recovery page loaded. No such file: ' + sanitizedPath + '. Use the Open working directory link or solve the Fragment 3 puzzle.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
