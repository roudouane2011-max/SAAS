#!/usr/bin/env node
/**
 * Wave 14E — visible account password change card.
 * The authenticated server route already existed; this suite locks the UI
 * contract so the owner can always find and use it from organization settings.
 */
import { existsSync, readFileSync } from 'node:fs';

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
let passed = 0;
let failed = 0;
function assert(condition, message) {
  if (condition) { passed += 1; console.log(`  ✓ ${message}`); }
  else { failed += 1; console.error(`  ✗ FAIL: ${message}`); }
}

const view = read('src/components/organization/OrganizationAdminView.tsx');
const api = read('src/lib/api/auth-org.ts');
const route = read('server/routes/auth-orgs.mjs');

console.log('\n1. Visible account-settings card');
assert(view.includes('هوية المؤسسة وإعدادات الحساب'), 'profile tab names account settings');
assert(view.includes('إعدادات الحساب — تغيير كلمة السر'), 'password card title is visible');
assert(view.includes('id="current-password"') && view.includes('autoComplete="current-password"'), 'current password field is labelled for browsers');
assert(view.includes('id="new-password"') && view.includes('id="confirm-password"'), 'new and confirmation fields exist');
assert((view.match(/autoComplete="new-password"/g) || []).length === 2, 'both new-password fields use new-password autocomplete');
assert(view.includes('minLength={8}'), 'new password minimum is enforced in the form');
assert(view.includes('passwordForm.newPassword !== passwordForm.confirmPassword'), 'confirmation mismatch is rejected before submit');
assert(view.includes('passwordForm.newPassword === passwordForm.currentPassword'), 'reusing the current password is rejected before submit');

console.log('\n2. API and revoked-session handling');
assert(api.includes("'/api/auth/change-password'"), 'client calls the authenticated change-password route');
assert(api.includes('currentPassword') && api.includes('newPassword'), 'client sends the route contract fields');
assert(api.includes('setAuthCredentials(null, null)'), 'dead local session is cleared after success');
assert(view.includes('api.changePassword(passwordForm.currentPassword, passwordForm.newPassword)'), 'card submits through the API client');
assert(view.includes('window.location.reload()'), 'owner returns to login after session revocation');
assert(route.includes("app.post('/api/auth/change-password'"), 'server route remains present');
assert(route.includes('bumpTokenVersion(storedUser)'), 'server still revokes previous sessions');

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
