const test = require('node:test');
const assert = require('node:assert/strict');
const { decideRoute, reelId, reelLockStep, isScrollLocked, findBottomBar, solidColor, hasLargeVideo, EMPTY_LOCK } =
  require('../../app/src/main/assets/blocker.js');

test('home redirects to explore', () => {
  assert.deepEqual(decideRoute('/'), { action: 'redirect', to: '/explore/' });
  assert.deepEqual(decideRoute(''), { action: 'redirect', to: '/explore/' });
});

test('reels tab redirects to explore, with or without trailing slash', () => {
  assert.deepEqual(decideRoute('/reels/'), { action: 'redirect', to: '/explore/' });
  assert.deepEqual(decideRoute('/reels'), { action: 'redirect', to: '/explore/' });
});

test('scroll is locked on explore grid and single reels only', () => {
  assert.equal(isScrollLocked('/explore/'), true);
  assert.equal(isScrollLocked('/explore'), true);
  assert.equal(isScrollLocked('/reel/ABC/'), true);
  assert.equal(isScrollLocked('/reels/ABC/'), true);
  assert.equal(isScrollLocked('/explore/search/'), false);
  assert.equal(isScrollLocked('/direct/t/123/'), false);
  assert.equal(isScrollLocked('/someuser/'), false);
});

test('everything else is allowed', () => {
  for (const p of ['/explore/', '/direct/inbox/', '/direct/t/123/', '/explore/search/',
                   '/someuser/', '/someuser/reels/', '/p/ABC/', '/reel/ABC/',
                   '/reels/ABC/', '/accounts/login/', '/stories/someuser/1/']) {
    assert.deepEqual(decideRoute(p), { action: 'allow' }, p);
  }
});

test('reelId extracts id from single-reel paths only', () => {
  assert.equal(reelId('/reel/ABC_1-x/'), 'ABC_1-x');
  assert.equal(reelId('/reels/XYZ'), 'XYZ');
  assert.equal(reelId('/reels/'), null);
  assert.equal(reelId('/someuser/reels/'), null);
  assert.equal(reelId('/direct/inbox/'), null);
  assert.equal(reelId(undefined), null);
});

test('entering a reel locks it', () => {
  const r = reelLockStep(EMPTY_LOCK, '/reel/A/');
  assert.equal(r.action, 'allow');
  assert.deepEqual(r.state, { lockedId: 'A', lockedPath: '/reel/A/' });
});

test('same reel id stays allowed', () => {
  const s = { lockedId: 'A', lockedPath: '/reel/A/' };
  const r = reelLockStep(s, '/reels/A/');
  assert.equal(r.action, 'allow');
  assert.deepEqual(r.state, s);
});

test('different reel id while locked is reverted', () => {
  const s = { lockedId: 'A', lockedPath: '/reel/A/' };
  const r = reelLockStep(s, '/reels/B/');
  assert.deepEqual(r, { state: s, action: 'revert', to: '/reel/A/' });
});

test('leaving to a non-reel path clears the lock', () => {
  const s = { lockedId: 'A', lockedPath: '/reel/A/' };
  const r = reelLockStep(s, '/direct/t/123/');
  assert.equal(r.action, 'allow');
  assert.deepEqual(r.state, EMPTY_LOCK);
  const r2 = reelLockStep(r.state, '/reel/B/');
  assert.equal(r2.action, 'allow');
  assert.equal(r2.state.lockedId, 'B');
});

// Fake DOM nodes: { style, height, parentElement }, nodeType 1 = element.
function node(style, parent, height) {
  return { nodeType: 1, style: style, height: height === undefined ? 50 : height, parentElement: parent || null };
}
const getStyle = (n) => n.style;
const getHeight = (n) => n.height;

test('findBottomBar returns the nearest ancestor fixed to the bottom', () => {
  const bar = node({ position: 'fixed', bottom: '0px' }, node({ position: 'static', bottom: 'auto' }));
  const link = node({ position: 'static', bottom: 'auto' }, node({ position: 'relative', bottom: 'auto' }, bar));
  assert.equal(findBottomBar(link, getStyle, getHeight), bar);
});

test('findBottomBar ignores fixed elements not at the bottom', () => {
  const header = node({ position: 'fixed', bottom: 'auto' });
  const link = node({ position: 'static', bottom: 'auto' }, header);
  assert.equal(findBottomBar(link, getStyle, getHeight), null);
  assert.equal(findBottomBar(null, getStyle, getHeight), null);
});

test('findBottomBar skips full-screen fixed layers and finds the thin bar inside', () => {
  const overlay = node({ position: 'fixed', bottom: '0px' }, null, 800);
  const link = node({ position: 'static', bottom: 'auto' }, overlay);
  assert.equal(findBottomBar(link, getStyle, getHeight), null);

  const bar = node({ position: 'fixed', bottom: '0px' }, overlay, 56);
  const link2 = node({ position: 'static', bottom: 'auto' }, bar);
  assert.equal(findBottomBar(link2, getStyle, getHeight), bar);
});

test('solidColor picks the first non-transparent color, else white', () => {
  assert.equal(solidColor(['rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)']), 'rgb(0, 0, 0)');
  assert.equal(solidColor(['transparent', '', 'rgb(250, 250, 250)']), 'rgb(250, 250, 250)');
  assert.equal(solidColor(['rgba(0, 0, 0, 0)', 'transparent']), 'rgb(255, 255, 255)');
});

test('hasLargeVideo detects a visible video filling most of the screen', () => {
  const vh = 800;
  // reel viewer opened over a DM thread
  assert.equal(hasLargeVideo([{ top: 0, bottom: 800, height: 800 }], vh), true);
  assert.equal(hasLargeVideo([{ top: 100, bottom: 600, height: 500 }], vh), true);
  // small video bubble in a chat
  assert.equal(hasLargeVideo([{ top: 300, bottom: 500, height: 200 }], vh), false);
  // large video scrolled completely off screen
  assert.equal(hasLargeVideo([{ top: 900, bottom: 1700, height: 800 }], vh), false);
  assert.equal(hasLargeVideo([{ top: -900, bottom: -100, height: 800 }], vh), false);
  assert.equal(hasLargeVideo([], vh), false);
});
