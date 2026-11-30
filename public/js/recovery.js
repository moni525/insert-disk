/**
 * insert-disk: 404 Recovery Engine & Gamified Puzzle Logic
 * haX.baby 404 Hackathon
 *
 * Full Retro Terminal Package with Secret "Flip to Side B":
 * - Status bar drive LED indicator (IDLE / BUSY / REPAIRED)
 * - 16-Sector Map Track visualizer (Sectors 08-09 repair animation)
 * - Left-to-right glyph deciphering animation (respects prefers-reduced-motion)
 * - "Flip to Side B" secret: toggles unredacted phosphor green night-shift whispers
 * - Deterministic variant = hash(path) % 3
 * - Safe sanitization of path-derived text
 * - Polite live region announcements (once, never per-character)
 * - Esc key reset with focus return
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
  let isDeciphering = false;
  let currentVariant = null;
  let sanitizedPath = '/';
  let decipherTimer = null;
  let currentSide = 'A';

  // DOM Elements
  const statusDiskId = document.querySelector('.status-disk-id');
  const plainPathDisplay = document.getElementById('plain-path-display');
  const meterDesktop = document.getElementById('meter-desktop');
  const meterMobile = document.getElementById('meter-mobile');
  const ledIndicator = document.getElementById('led-indicator');
  const ledStatusText = document.getElementById('led-status-text');
  const frag2Text = document.getElementById('frag-2-text');
  const frag3Placeholder = document.getElementById('frag-3-placeholder');
  const sec08 = document.getElementById('sec-08');
  const sec09 = document.getElementById('sec-09');
  const sectorSummary = document.getElementById('sector-status-summary');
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
  const btnFlipDisk = document.getElementById('btn-flip-disk');
  const btnFlipModal = document.getElementById('btn-flip-modal');
  const sideAView = document.getElementById('side-a-view');
  const sideBView = document.getElementById('side-b-view');
  const chapter3RestoredSection = document.getElementById('chapter-3-restored-section');

  /**
   * Safe path sanitization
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
   * Announce message once via polite live region
   */
  function announce(msg) {
    if (!liveRegion) return;
    liveRegion.textContent = '';
    setTimeout(function () {
      liveRegion.textContent = msg;
    }, 40);
  }

  /**
   * Set Drive LED state (idle / busy / repaired)
   */
  function setDriveLed(state) {
    if (!ledIndicator || !ledStatusText) return;
    if (state === 'busy') {
      ledIndicator.className = 'led-indicator is-busy';
      ledStatusText.textContent = 'READ';
    } else if (state === 'repaired') {
      ledIndicator.className = 'led-indicator is-repaired';
      ledStatusText.textContent = 'SYNC';
    } else {
      ledIndicator.className = 'led-indicator';
      ledStatusText.textContent = 'IDLE';
    }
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
   * Apply Side A vs Side B view state
   */
  function applySideState(side) {
    currentSide = side;
    const isB = side === 'B';

    if (statusDiskId) {
      statusDiskId.textContent = isB ? 'B:\\' : 'A:\\';
    }
    if (btnFlipDisk) {
      btnFlipDisk.textContent = isB ? 'Flip to Side A [F]' : 'Flip to Side B [F]';
    }
    if (btnFlipModal) {
      btnFlipModal.textContent = isB ? 'Flip Diskette to Side A' : 'Flip Diskette to Side B';
    }

    if (sideAView) sideAView.hidden = isB;
    if (sideBView) sideBView.hidden = !isB;

    if (isB) {
      announce('Diskette flipped to Side B. Drive Head 1 calibrated. Reading unredacted night-shift whispers.');
    } else {
      announce('Diskette flipped to Side A. Drive Head 0 calibrated.');
    }
  }

  /**
   * Toggle Side A / Side B
   */
  function flipSide() {
    if (window.InsertDiskGame && window.InsertDiskGame.toggleDiskSide) {
      window.InsertDiskGame.toggleDiskSide(applySideState);
    } else {
      const next = currentSide === 'A' ? 'B' : 'A';
      document.body.classList.toggle('is-side-b', next === 'B');
      applySideState(next);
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
    if (isSolved || isDeciphering) return;

    setDriveLed('busy');

    if (targetFolder === currentVariant.answer) {
      // Correct!
      triggerSolveAnimation();
    } else {
      // Wrong: ATTEMPTS +1, retry allowed, no penalty
      attempts += 1;
      updateMeter();

      setTimeout(function () {
        setDriveLed('idle');
      }, 300);

      const errMsg = MISMATCH_MESSAGES[targetFolder] || 'CHECKSUM MISMATCH. Try another directory.';
      if (puzzleFeedback) {
        puzzleFeedback.className = 'puzzle-feedback is-error';
        puzzleFeedback.textContent = errMsg;
      }
      announce(errMsg + ' Attempts: ' + attempts + '. Try again or select Show me.');
    }
  }

  /**
   * Trigger Glyph Deciphering Animation & Sector Repair
   */
  function triggerSolveAnimation() {
    isDeciphering = true;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      finalizeSolve();
      return;
    }

    // Scramble / Decipher animation over ~1.2 seconds
    const targetWord = currentVariant.answer + '\\';
    const chars = targetWord.split('');
    const glyphs = ['░', '▒', '▓', '·', '/', '0', '1', '?', '#', '%', 'X'];
    let step = 0;
    const totalSteps = 24;

    if (frag3Placeholder) {
      frag3Placeholder.className = 'target-badge';
    }

    decipherTimer = setInterval(function () {
      step++;
      const resolvedCount = Math.floor((step / totalSteps) * chars.length);
      let output = '';
      for (let i = 0; i < chars.length; i++) {
        if (i < resolvedCount) {
          output += chars[i];
        } else {
          output += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
      }
      if (frag3Placeholder) {
        frag3Placeholder.textContent = output;
      }

      if (step >= totalSteps) {
        clearInterval(decipherTimer);
        finalizeSolve();
      }
    }, 50);
  }

  /**
   * Finalize solved state
   */
  function finalizeSolve() {
    isSolved = true;
    isDeciphering = false;
    updateMeter();
    setDriveLed('repaired');

    // Reveal word in fragment 3
    if (frag3Placeholder) {
      frag3Placeholder.className = 'target-badge';
      frag3Placeholder.textContent = currentVariant.answer + '\\';
    }

    // Repair Sector Map
    if (sec08) {
      sec08.className = 'sector-cell is-repaired';
      sec08.title = 'Sector 08: REPAIRED';
    }
    if (sec09) {
      sec09.className = 'sector-cell is-repaired';
      sec09.title = 'Sector 09: REPAIRED';
    }
    if (sectorSummary) {
      sectorSummary.textContent = 'ALL 16 SECTORS OK (100%)';
      sectorSummary.style.color = 'var(--phosphor-green)';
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
    if (decipherTimer) {
      clearInterval(decipherTimer);
    }
    isSolved = false;
    isDeciphering = false;
    attempts = 0;
    updateMeter();
    setDriveLed('idle');

    if (frag3Placeholder) {
      frag3Placeholder.className = 'fragment-garbled';
      frag3Placeholder.textContent = '▒▒▒▒▒▒\\';
    }

    // Reset Sector Map
    if (sec08) {
      sec08.className = 'sector-cell is-bad';
      sec08.title = 'Sector 08: CORRUPT';
    }
    if (sec09) {
      sec09.className = 'sector-cell is-bad';
      sec09.title = 'Sector 09: CORRUPT';
    }
    if (sectorSummary) {
      sectorSummary.textContent = 'SECTORS 08-09 BAD';
      sectorSummary.style.color = '';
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
      if (state.side === 'B') {
        document.body.classList.add('is-side-b');
        applySideState('B');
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

    // 4. Update status bar meter & LED
    updateMeter();
    setDriveLed('idle');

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

    // 6. Check Tier B restored status & side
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
        triggerSolveAnimation();
      });
    }

    // Flip disk listeners
    if (btnFlipDisk) {
      btnFlipDisk.addEventListener('click', flipSide);
    }
    if (btnFlipModal) {
      btnFlipModal.addEventListener('click', flipSide);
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
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          flipSide();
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

        case 'f':
        case 'F':
          e.preventDefault();
          flipSide();
          break;

        case 'Escape':
          e.preventDefault();
          resetPuzzle();
          break;
      }
    });

    announce('Autosave recovery page loaded. No such file: ' + sanitizedPath + '. Use the Open working directory link or press F to flip to Side B.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
