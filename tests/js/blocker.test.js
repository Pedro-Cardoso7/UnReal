const test = require('node:test');
const assert = require('node:assert/strict');
const { decideRoute, reelId, reelLockStep, isScrollLocked, EMPTY_LOCK } =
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
