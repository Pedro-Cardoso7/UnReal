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

  // A tab bar is thin; full-screen fixed layers (modals, app wrappers) are also "fixed at the
  // bottom" and must not be mistaken for it.
  var MAX_BAR_HEIGHT = 120;

  // Nearest ancestor of `el` (inclusive) that is a thin position:fixed bar at the bottom of the
  // viewport. Finds Instagram's tab bar without relying on its (frequently changing) class names.
  function findBottomBar(el, getStyle, getHeight) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var st = getStyle(n);
      if (st.position !== 'fixed' || !(parseFloat(st.bottom) <= 1)) continue;
      var h = getHeight(n);
      if (h > 0 && h <= MAX_BAR_HEIGHT) return n;
      return null; // a large fixed layer: the bar, if any, is not above it
    }
    return null;
  }

  // True when a visible video fills most of the viewport, i.e. a reel viewer is open. Reels
  // opened from DMs play over the chat without changing the URL, so the path rules miss them.
  var LARGE_VIDEO_RATIO = 0.6;
  function hasLargeVideo(rects, viewportHeight) {
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      var visible = r.bottom > 0 && r.top < viewportHeight;
      if (visible && r.height >= viewportHeight * LARGE_VIDEO_RATIO) return true;
    }
    return false;
  }

  function isTransparent(color) {
    return !color || color === 'transparent' || /rgba\(.*,\s*0\)$/.test(color);
  }

  // First opaque color from `colors`, falling back to white.
  function solidColor(colors) {
    for (var i = 0; i < colors.length; i++) {
      if (!isTransparent(colors[i])) return colors[i];
    }
    return 'rgb(255, 255, 255)';
  }

  var api = {
    decideRoute: decideRoute,
    reelId: reelId,
    isScrollLocked: isScrollLocked,
    reelLockStep: reelLockStep,
    findBottomBar: findBottomBar,
    solidColor: solidColor,
    hasLargeVideo: hasLargeVideo,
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
    if (normalize(path) === MAIN) nudgeLayout();
  }

  // Instagram lazily renders grid rows on scroll/resize. Scrolling is locked on Explore, so
  // after coming back to it nothing would trigger the missing rows; fake those events.
  // They are synthetic, so they never actually move the page.
  function nudgeLayout() {
    [100, 400, 1000].forEach(function (delay) {
      setTimeout(function () {
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
        scheduleFix();
      }, delay);
    });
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

  // Block scrolling where it is locked (Explore grid, single reels).
  // 1. Cancel every touchmove: once a scroll has started the browser no longer lets it be
  //    cancelled, so waiting until a move "looks vertical" is too late.
  // 2. Undo any scroll that still gets through: remember the scroll position of the touched
  //    element and its ancestors at touchstart, and restore it on scroll.
  var savedScroll = [];
  function rememberScroll(target) {
    savedScroll = [];
    for (var n = target; n && n.nodeType === 1; n = n.parentElement) {
      savedScroll.push({ el: n, top: n.scrollTop, left: n.scrollLeft });
    }
    var root = document.scrollingElement;
    if (root) savedScroll.push({ el: root, top: root.scrollTop, left: root.scrollLeft });
  }
  // Decided once per gesture at touchstart: locked page, or a full-screen video (reel viewer).
  var gestureLocked = false;
  var unlockTimer = 0;
  // Release the lock shortly after the finger lifts, so the page's own scrolling afterwards
  // (e.g. a chat jumping to its latest message once the reel is closed) isn't undone.
  window.addEventListener('touchend', function () {
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(function () { gestureLocked = false; }, 500);
  }, { capture: true, passive: true });
  function videoRects() {
    var videos = document.getElementsByTagName('video'), rects = [];
    for (var i = 0; i < videos.length; i++) rects.push(videos[i].getBoundingClientRect());
    return rects;
  }
  function lockedNow() {
    var viewportHeight = window.innerHeight || document.documentElement.clientHeight || screen.height;
    return isScrollLocked(location.pathname) || hasLargeVideo(videoRects(), viewportHeight);
  }
  window.addEventListener('touchstart', function (e) {
    clearTimeout(unlockTimer);
    gestureLocked = lockedNow();
    if (gestureLocked) rememberScroll(e.target);
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (e) {
    if (gestureLocked && e.cancelable) e.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('wheel', function (e) {
    if (lockedNow()) e.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener('scroll', function (e) {
    if (!gestureLocked && !isScrollLocked(location.pathname)) return;
    var el = e.target === document ? document.scrollingElement : e.target;
    for (var i = 0; i < savedScroll.length; i++) {
      var s = savedScroll[i];
      if (s.el === el && (el.scrollTop !== s.top || el.scrollLeft !== s.left)) {
        el.scrollTop = s.top;
        el.scrollLeft = s.left;
      }
    }
  }, { capture: true, passive: true });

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

  // Instagram's bottom tab bar is see-through on some pages (e.g. search) and covers the
  // last results. Give it a solid background and reserve its height below the content.
  var NAV_LINKS = 'a[href="/explore/"], a[href^="/direct/inbox"]';
  var paddedEl = null; // element we added bottom padding to, so it can be undone
  function heightOf(n) { return n.getBoundingClientRect().height; }
  function setPadding(el, pad) {
    if (paddedEl && paddedEl !== el) paddedEl.style.removeProperty('padding-bottom');
    paddedEl = el;
    if (el && el.style.paddingBottom !== pad) el.style.paddingBottom = pad;
  }
  function fixBottomBar() {
    var links = document.querySelectorAll(NAV_LINKS);
    for (var i = 0; i < links.length; i++) {
      var bar = findBottomBar(links[i], getComputedStyle, heightOf);
      if (!bar) continue;
      var bg = solidColor([
        getComputedStyle(document.body).backgroundColor,
        getComputedStyle(document.documentElement).backgroundColor
      ]);
      if (bar.style.backgroundColor !== bg) bar.style.setProperty('background-color', bg, 'important');
      setPadding(document.querySelector('main') || document.body, Math.ceil(heightOf(bar)) + 'px');
      return;
    }
    setPadding(null, ''); // no tab bar on this page: remove any padding we added
  }
  var fixScheduled = false;
  function scheduleFix() {
    if (fixScheduled) return;
    fixScheduled = true;
    setTimeout(function () {
      fixScheduled = false;
      if (document.body) fixBottomBar();
    }, 50);
  }
  new MutationObserver(scheduleFix).observe(document.documentElement, { childList: true, subtree: true });

  check();
})();
