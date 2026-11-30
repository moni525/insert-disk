/**
 * /js/game.js — Shared game layer state & Retro Terminal driver for insert-disk
 * haX.baby 404 Hackathon
 *
 * Story: Night-shift writer, 29 November 1988, power cut at 17:17 IST.
 * Goal: Recover Chapter 3 by collecting 3 torn pages or solving fragment 3.
 * State: { pages: [], solved: false } in localStorage "insertdisk-v1"
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'insertdisk-v1';

  // In-memory fallback if localStorage is disabled or throws
  let memoryState = {
    pages: [],
    solved: false
  };

  /**
   * Safely read state from localStorage with fallback
   */
  function loadState() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.pages)) {
            memoryState.pages = parsed.pages.filter(function (n) {
              return typeof n === 'number' && n >= 1 && n <= 3;
            });
          }
          if (typeof parsed.solved === 'boolean') {
            memoryState.solved = parsed.solved;
          }
        }
      }
    } catch (e) {
      // Storage unavailable or blocked; memoryState persists during page session
    }
    return {
      pages: memoryState.pages.slice(),
      solved: Boolean(memoryState.solved || memoryState.pages.length >= 3)
    };
  }

  /**
   * Safely persist state to localStorage
   */
  function saveState(state) {
    memoryState.pages = Array.from(new Set(state.pages || [])).sort(function (a, b) {
      return a - b;
    });
    memoryState.solved = Boolean(state.solved || memoryState.pages.length >= 3);

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryState));
      }
    } catch (e) {
      // Fail silently to memory fallback
    }

    return {
      pages: memoryState.pages.slice(),
      solved: memoryState.solved
    };
  }

  /**
   * Add a page index (1, 2, or 3) to collected pages
   */
  function collectPage(pageNumber) {
    const current = loadState();
    if (!current.pages.includes(pageNumber)) {
      current.pages.push(pageNumber);
    }
    if (current.pages.length >= 3) {
      current.solved = true;
    }
    return saveState(current);
  }

  /**
   * Mark game as solved (e.g. from 404 puzzle completion)
   */
  function markSolved() {
    const current = loadState();
    current.solved = true;
    return saveState(current);
  }

  /**
   * Clear all saved game state
   */
  function resetDisk() {
    memoryState = {
      pages: [],
      solved: false
    };
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {}
    return {
      pages: [],
      solved: false
    };
  }

  /**
   * Safely sanitize path-derived text
   * decodeURIComponent in try/catch, strip control chars, truncate to 60 chars
   */
  function sanitizePathText(raw) {
    let decoded = '';
    try {
      decoded = decodeURIComponent(raw || '');
    } catch (e) {
      decoded = String(raw || '');
    }
    // Strip control characters (ASCII 0x00-0x1F and 0x7F-0x9F)
    const clean = decoded.replace(/[\x00-\x1F\x7F-\x9F]/g, '').trim();
    return clean.slice(0, 60) || '/';
  }

  /**
   * Deterministic hash of path: hash(path) % 3
   */
  function hashPathVariant(pathStr) {
    const clean = sanitizePathText(pathStr);
    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
      hash = ((hash << 5) - hash) + clean.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) % 3;
  }

  /**
   * Drive LED flash helper
   */
  function flashDriveLed(ledEl, durationMs) {
    if (!ledEl) return;
    const indicator = ledEl.querySelector('.led-indicator');
    const label = ledEl.querySelector('#led-status-text') || ledEl.querySelector('span:last-child');
    if (indicator) indicator.className = 'led-indicator is-busy';
    if (label) label.textContent = 'READ';

    setTimeout(function () {
      if (indicator) indicator.className = 'led-indicator';
      if (label) label.textContent = 'IDLE';
    }, durationMs || 350);
  }

  // Story fragments for the 3 torn pages
  const CHAPTER_3_LINES = [
    "\"The transmission was not an accident; they thought the signal died in the relay, but the relay was still broadcasting.\"",
    "\"I copied the buffer to track 404 before the UPS alarm sounded. The generator switch is locked from the outside.\"",
    "\"Whoever finds this disk on the morning shift: do not format track 404. The rest of the novel is in the static.\""
  ];

  // Expose on window object
  window.InsertDiskGame = {
    loadState: loadState,
    saveState: saveState,
    collectPage: collectPage,
    markSolved: markSolved,
    resetDisk: resetDisk,
    sanitizePathText: sanitizePathText,
    hashPathVariant: hashPathVariant,
    flashDriveLed: flashDriveLed,
    CHAPTER_3_LINES: CHAPTER_3_LINES
  };
})();
