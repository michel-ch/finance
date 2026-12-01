import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

const base = { JWT_SECRET: 'a'.repeat(48) };

describe('signup settings', () => {
  test('signup is open with no allow-list by default', () => {
    const c = loadConfig(base);
    assert.equal(c.signupEnabled, true);
    assert.equal(c.allowedEmails, null);
  });

  test('SIGNUP_ENABLED=0 closes signup', () => {
    assert.equal(loadConfig({ ...base, SIGNUP_ENABLED: '0' }).signupEnabled, false);
    assert.equal(loadConfig({ ...base, SIGNUP_ENABLED: '1' }).signupEnabled, true);
  });

  test('ALLOWED_EMAILS is a normalized comma list; empty means no list', () => {
    assert.deepEqual(loadConfig({ ...base, ALLOWED_EMAILS: ' Me@Example.com , ,other@example.com ' }).allowedEmails, ['me@example.com', 'other@example.com']);
    assert.equal(loadConfig({ ...base, ALLOWED_EMAILS: ' ' }).allowedEmails, null);
  });
});

describe('platform settings', () => {
  test('HSTS and the client-IP header are off unless set', () => {
    const c = loadConfig(base);
    assert.equal(c.hsts, false);
    assert.equal(c.clientIpHeader, null);
    assert.equal(c.accessLog, null);
  });

  test('HSTS=1, CLIENT_IP_HEADER and ACCESS_LOG=1 turn them on', () => {
    const c = loadConfig({ ...base, HSTS: '1', CLIENT_IP_HEADER: 'Fly-Client-IP', ACCESS_LOG: '1' });
    assert.equal(c.hsts, true);
    assert.equal(c.clientIpHeader, 'fly-client-ip');
    assert.equal(typeof c.accessLog, 'function');
  });
});

describe('production defaults fail closed', () => {
  test('in production signup is closed unless SIGNUP_ENABLED=1', () => {
    const prod = { ...base, NODE_ENV: 'production' };
    assert.equal(loadConfig(prod).signupEnabled, false);
    assert.equal(loadConfig({ ...prod, SIGNUP_ENABLED: '1' }).signupEnabled, true);
    assert.equal(loadConfig({ ...prod, SIGNUP_ENABLED: '0' }).signupEnabled, false);
  });
});
