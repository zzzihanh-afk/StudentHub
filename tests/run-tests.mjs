import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function loadBrowserScript(relPath, contextObj) {
  const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  vm.runInNewContext(code, contextObj, { filename: relPath });
  return contextObj;
}

function createSandbox() {
  const sandbox = {
    console,
    Date,
    Math,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    setTimeout,
    clearTimeout,
    document: {
      querySelectorAll: () => [],
      getElementById: () => null,
      addEventListener: () => {}
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  loadBrowserScript('assets/js/supabase-config.js', sandbox);
  loadBrowserScript('assets/js/utils.js', sandbox);
  return sandbox;
}

test('supabase-config: validates URL/key format and never stores secret keys', () => {
  const sb = createSandbox();
  const cfgCode = fs.readFileSync(path.join(ROOT, 'assets/js/supabase-config.js'), 'utf8');
  assert.equal(cfgCode.includes('sb_secret_'), false, 'supabase-config.js must never contain sb_secret_');
  const configured = sb.StudentHubConfig.isSupabaseConfigured();
  assert.equal(typeof configured, 'boolean');
  assert.equal(sb.StudentHubConfig.SUPABASE_URL.startsWith('https://'), true);
});

test('utils.sanitizeSearchQuery: strips PostgREST filter injection characters', () => {
  const { StudentHubUtils } = createSandbox();
  const dirty = 'Sarah,id.neq.0),full_name.ilike.%admin%*\\';
  const cleaned = StudentHubUtils.sanitizeSearchQuery(dirty);
  assert.equal(cleaned.includes(','), false);
  assert.equal(cleaned.includes('('), false);
  assert.equal(cleaned.includes(')'), false);
  assert.equal(cleaned.includes('%'), false);
  assert.equal(cleaned.includes('*'), false);
  assert.equal(cleaned.includes('\\'), false);
});

test('utils.validateStudentInput: rejects missing fields, bad email, bad ID, future DOB', () => {
  const { StudentHubUtils } = createSandbox();
  const res = StudentHubUtils.validateStudentInput({
    student_id: 'A!',
    full_name: ' ',
    email: 'not-an-email',
    phone: '123',
    date_of_birth: '2099-01-01',
    department_id: '',
    enrollment_date: '',
    status: 'Suspended'
  });

  assert.equal(res.valid, false);
  assert.ok(res.errors.student_id);
  assert.ok(res.errors.full_name);
  assert.ok(res.errors.email);
  assert.ok(res.errors.phone);
  assert.ok(res.errors.date_of_birth);
  assert.ok(res.errors.department_id);
  assert.ok(res.errors.enrollment_date);
  assert.ok(res.errors.status);
});

test('utils.validateStudentInput: accepts valid student payload and trims fields', () => {
  const { StudentHubUtils } = createSandbox();
  const res = StudentHubUtils.validateStudentInput({
    student_id: ' STU00125 ',
    full_name: ' Sarah Johnson ',
    email: ' sarah@example.edu ',
    phone: ' +1-555-0101 ',
    gender: 'Female',
    date_of_birth: '2004-03-14',
    department_id: '11111111-1111-1111-1111-111111111111',
    enrollment_date: '2026-09-01',
    status: 'Active',
    address: ' 142 Oakridge Ave '
  });

  assert.equal(res.valid, true);
  assert.equal(res.clean.student_id, 'STU00125');
  assert.equal(res.clean.full_name, 'Sarah Johnson');
  assert.equal(res.clean.email, 'sarah@example.edu');
  assert.equal(res.clean.status, 'Active');
});

test('utils.validateDepartmentInput: validates name & length', () => {
  const { StudentHubUtils } = createSandbox();
  assert.equal(StudentHubUtils.validateDepartmentInput({ name: 'A', description: '' }).valid, false);
  const valid = StudentHubUtils.validateDepartmentInput({
    name: ' Computer Science ',
    description: ' Computing programs '
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.clean.name, 'Computer Science');
  assert.equal(valid.clean.description, 'Computing programs');
});

test('utils.validatePasswordInput: enforces complexity and match', () => {
  const { StudentHubUtils } = createSandbox();
  assert.equal(StudentHubUtils.validatePasswordInput('weak', 'weak').valid, false);
  assert.equal(StudentHubUtils.validatePasswordInput('lowercase1', 'lowercase1').valid, false);
  assert.equal(StudentHubUtils.validatePasswordInput('StrongPass1', 'Mismatch1').valid, false);
  assert.equal(StudentHubUtils.validatePasswordInput('StrongPass1', 'StrongPass1').valid, true);
});

test('utils.mapSupabaseError: translates DB constraint and RLS errors safely', () => {
  const { StudentHubUtils } = createSandbox();
  assert.match(StudentHubUtils.mapSupabaseError({ code: '23505' }, 'student'), /Student ID already exists/i);
  assert.match(StudentHubUtils.mapSupabaseError({ code: '23505' }, 'department'), /department with this name/i);
  assert.match(StudentHubUtils.mapSupabaseError({ code: '23503' }, 'department'), /students are still assigned/i);
  assert.match(StudentHubUtils.mapSupabaseError({ code: '42501' }), /Access denied/i);
});

test('utils.escapeHtml: escapes XSS payloads', () => {
  const { StudentHubUtils } = createSandbox();
  const escaped = StudentHubUtils.escapeHtml('<script>alert("xss")</script>');
  assert.equal(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
});

test('Static Security Audit: no unsafe DOM sinks, inline scripts, or secret leaks', () => {
  const jsDir = path.join(ROOT, 'assets', 'js');
  for (const file of fs.readdirSync(jsDir)) {
    const raw = fs.readFileSync(path.join(jsDir, file), 'utf8');
    const content = raw.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert.equal(/\binnerHTML\b/.test(content), false, `${file} must not use innerHTML`);
    assert.equal(/\bouterHTML\b/.test(content), false, `${file} must not use outerHTML`);
    assert.equal(/\bdocument\.write\b/.test(content), false, `${file} must not use document.write`);
    assert.equal(/\beval\s*\(/.test(content), false, `${file} must not use eval`);
    assert.equal(/sb_secret_|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\./.test(raw), false, `${file} must not contain hardcoded keys`);
  }

  const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  assert.equal(htmlFiles.length, 7);
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), false, `${file} must not have inline <script>`);
    assert.equal(/\sonclick\s*=/i.test(html), false, `${file} must not have inline onclick handlers`);
    assert.ok(html.includes('Content-Security-Policy'), `${file} must include CSP meta tag`);
  }

  const protectedPages = ['dashboard.html', 'students.html', 'add-student.html', 'departments.html', 'settings.html'];
  for (const file of protectedPages) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.ok(html.includes('class="auth-pending"'), `${file} must hide UI until auth resolves`);
    assert.ok(html.includes('assets/js/auth.js'), `${file} must include auth.js`);
  }
});

test('SQL Security Audit: RLS, search_path, ON DELETE RESTRICT, and least-privilege grants present', () => {
  const schema = fs.readFileSync(path.join(ROOT, 'database', 'schema.sql'), 'utf8');
  const policies = fs.readFileSync(path.join(ROOT, 'database', 'policies.sql'), 'utf8');

  for (const table of ['profiles', 'departments', 'students', 'activity_logs']) {
    assert.ok(
      policies.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`),
      `RLS must be enabled on ${table}`
    );
  }
  assert.ok(schema.includes('ON DELETE RESTRICT'), 'students.department_id must use ON DELETE RESTRICT');
  assert.ok(schema.includes('prevent_role_escalation'), 'Role escalation trigger must exist');
  assert.ok(policies.includes('REVOKE ALL ON TABLE public.students FROM anon'), 'anon must be revoked');
  assert.ok(policies.includes('SET search_path = public, pg_temp'), 'is_admin must lock search_path');
});
