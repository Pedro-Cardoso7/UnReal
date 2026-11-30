(function () {
  'use strict';

  var INBOX = '/direct/inbox/';
  var SEARCH = '/explore/search/';
  var REEL_RE = /^\/reels?\/([A-Za-z0-9_-]+)\/?$/;
  var EMPTY_LOCK = { lockedId: null, lockedPath: null };

  function normalize(path) {
    if (!path) return '/';
    return path.charAt(path.length - 1) === '/' ? path : path + '/';
  }

  function decideRoute(path) {
    var p = normalize(path);
    if (p === '/' || p === '/reels/') return { action: 'redirect', to: INBOX };
    if (p === '/explore/') return { action: 'redirect', to: SEARCH };
    return { action: 'allow' };
  }

  function reelId(path) {
    var m = REEL_RE.exec(path || '');
    return m ? m[1] : null;
  }

  function reelLockStep(state, path) {
    var id = reelId(path);
    if (!id) return { state: EMPTY_LOCK, action: 'allow' };
    if (!state.lockedId) return { state: { lockedId: id, lockedPath: path }, action: 'allow' };
    if (id === state.lockedId) return { state: state, action: 'allow' };
    return { state: state, action: 'revert', to: state.lockedPath };
  }

  var api = { decideRoute: decideRoute, reelId: reelId, reelLockStep: reelLockStep, EMPTY_LOCK: EMPTY_LOCK };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  // DOM_WIRING_PLACEHOLDER (replaced in Task 2)
})();
