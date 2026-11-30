(function () {
  'use strict';

  var MAIN = '/explore/';
  var REEL_RE = /^\/reels?\/([A-Za-z0-9_-]+)\/?$/;
  var EMPTY_LOCK = { lockedId: null, lockedPath: null };

  function normalize(path) {
    if (!path) return '/';
    return path.charAt(path.length - 1) === '/' ? path : path + '/';
  }

  function decideRoute(path) {
    var p = normalize(path);
    if (p === '/' || p === '/reels/') return { action: 'redirect', to: MAIN };
    return { action: 'allow' };
  }

  function reelId(path) {
    var m = REEL_RE.exec(path || '');
    return m ? m[1] : null;
  }

  // Pages where scrolling is blocked: the Explore grid (no endless feed) and single reels
  // (no swiping to the next reel).
  function isScrollLocked(path) {
    return normalize(path) === MAIN || reelId(path) !== null;
  }

  function reelLockStep(state, path) {
    var id = reelId(path);
    if (!id) return { state: EMPTY_LOCK, action: 'allow' };
    if (!state.lockedId) return { state: { lockedId: id, lockedPath: path }, action: 'allow' };
    if (id === state.lockedId) return { state: state, action: 'allow' };
    return { state: state, action: 'revert', to: state.lockedPath };
  }

  var api = {
    decideRoute: decideRoute,
    reelId: reelId,
    isScrollLocked: isScrollLocked,
    reelLockStep: reelLockStep,
    EMPTY_LOCK: EMPTY_LOCK
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  if (typeof window === 'undefined' || window.__unrealInstalled) return;
  window.__unrealInstalled = true;

  var lock = EMPTY_LOCK;

  function check() {
    var path = location.pathname;
    var route = decideRoute(path);
    if (route.action === 'redirect') {
      location.replace(route.to);
      return;
    }
    var step = reelLockStep(lock, path);
    lock = step.state;
    if (step.action === 'revert') location.replace(step.to);
  }

  ['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name];
    history[name] = function () {
      var result = original.apply(this, arguments);
      check();
      return result;
    };
  });
  window.addEventListener('popstate', check);

  // Block vertical swipes / wheel where scrolling is locked (Explore grid, single reels).
  var startX = 0, startY = 0;
  window.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    if (t) { startX = t.clientX; startY = t.clientY; }
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (e) {
    if (!isScrollLocked(location.pathname)) return;
    var t = e.touches[0];
    if (t && Math.abs(t.clientY - startY) > Math.abs(t.clientX - startX)) e.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('wheel', function (e) {
    if (isScrollLocked(location.pathname)) e.preventDefault();
  }, { capture: true, passive: false });

  // Cosmetic: hide links to blocked destinations. Blocking never depends on this.
  var CSS = 'a[href="/"],a[href="/reels/"]{display:none!important}';
  function addStyle() {
    if (document.getElementById('unreal-css')) return;
    var s = document.createElement('style');
    s.id = 'unreal-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  addStyle();
  document.addEventListener('DOMContentLoaded', addStyle);

  check();
})();
