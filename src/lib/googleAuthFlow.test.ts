import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyGoogleAuthError } from './googleAuthFlow';

test('auth/cancelled-popup-request is treated cleanly without console error or redirect', () => {
  const plan = classifyGoogleAuthError({ code: 'auth/cancelled-popup-request' }, true);
  assert.equal(plan.kind, 'cancelled_popup_request');
  assert.equal(plan.shouldLogError, false);
  assert.equal(plan.shouldTryRedirectFallback, false);
  assert.equal(plan.shouldShowOpenInNewTab, false);
});

test('auth/popup-closed-by-user is treated cleanly without console error', () => {
  const plan = classifyGoogleAuthError({ code: 'auth/popup-closed-by-user' }, false);
  assert.equal(plan.kind, 'popup_closed_by_user');
  assert.equal(plan.shouldLogError, false);
  assert.equal(plan.shouldTryRedirectFallback, false);
});

test('auth/popup-blocked inside iframe disables redirect fallback and enables open-in-new-tab guidance', () => {
  const plan = classifyGoogleAuthError({ code: 'auth/popup-blocked' }, true);
  assert.equal(plan.kind, 'popup_blocked');
  assert.equal(plan.shouldLogError, false);
  assert.equal(plan.shouldTryRedirectFallback, false);
  assert.equal(plan.shouldShowOpenInNewTab, true);
});

test('auth/popup-blocked in top-level tab enables redirect fallback without console error', () => {
  const plan = classifyGoogleAuthError({ code: 'auth/popup-blocked' }, false);
  assert.equal(plan.kind, 'popup_blocked');
  assert.equal(plan.shouldLogError, false);
  assert.equal(plan.shouldTryRedirectFallback, true);
  assert.equal(plan.shouldShowOpenInNewTab, false);
});

test('auth/unauthorized-domain surfaces logging and error kind', () => {
  const plan = classifyGoogleAuthError({ code: 'auth/unauthorized-domain' }, true);
  assert.equal(plan.kind, 'unauthorized_domain');
  assert.equal(plan.shouldLogError, true);
});
