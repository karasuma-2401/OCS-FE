import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function compile(path, mocks = {}) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => mocks[name] ?? require(name), module, module.exports);
  return module.exports;
}
const validation = compile('../../src/utils/validation.ts');

test('profile editing validates input, prevents duplicate saves and updates auth only after success', async () => {
  for (const fails of [false, true]) {
    const slots = ['  Updated Name  ', 'invalid', false, '', false];
    let cursor = 0;
    const guard = { current: false };
    const calls = [], updates = [];
    const { ProfileInformation } = compile('../../src/components/customer/profile/ProfileFeatures.tsx', {
      'lucide-react': new Proxy({}, { get: () => () => null }),
      react: { ...React, useRef: () => guard, useState: () => { const i = cursor++; return [slots[i], value => { slots[i] = value; }]; } },
      'react-router-dom': { Link: () => null },
      '@/context/AuthContext': { useAuth: () => ({ user: { fullName: 'Old', phoneNumber: '0912345678' }, expiresAt: '2030-01-01', setAuthenticatedUser: value => updates.push(value) }) },
      '@/api/profile': { profileApi: { update: async (...args) => { calls.push(args); if (fails) throw new Error('offline'); return { fullName: args[0], phoneNumber: args[1] }; } } },
      '@/components/shared': new Proxy({}, { get: () => () => null }),
    });
    const render = () => { cursor = 0; return ProfileInformation(); };
    await render().props.children.props.onSubmit({ preventDefault() {} });
    assert.equal(calls.length, 0);
    slots[1] = '0987654321';
    const form = render().props.children;
    const first = form.props.onSubmit({ preventDefault() {} });
    await form.props.onSubmit({ preventDefault() {} }); await first;
    assert.deepEqual(calls, [['Updated Name', '0987654321']]);
    assert.equal(updates.length, fails ? 0 : 1);
    // A failed save keeps what was typed; a successful one goes back to following the saved profile.
    assert.deepEqual(slots.slice(0, 2), fails ? ['  Updated Name  ', '0987654321'] : [null, null]);
    assert.equal(slots[2], false);
    assert.equal(Boolean(slots[3]), fails);
    assert.equal(slots[4], !fails);
  }
});

test('profile fields accept typing right away and offer saving only while something differs', async () => {
  const slots = [null, null, false, '', false];
  const calls = [];
  let cursor = 0;
  const Card = () => null, Form = () => null, Input = () => null, Button = () => null, AlertBanner = () => null;
  const { ProfileInformation } = compile('../../src/components/customer/profile/ProfileFeatures.tsx', {
    'lucide-react': new Proxy({}, { get: () => () => null }),
    react: { ...React, useRef: () => ({ current: false }), useState: () => { const i = cursor++; return [slots[i], value => { slots[i] = value; }]; } },
    '@/context/AuthContext': { useAuth: () => ({ user: { fullName: 'Lan', phoneNumber: '0987654321', email: 'lan@example.com', username: 'lan' }, expiresAt: '2030-01-01', setAuthenticatedUser() {} }) },
    '@/api/profile': { profileApi: { update: async (...args) => { calls.push(args); return {}; } } },
    '@/components/shared': { AlertBanner, Badge: () => null, Button, Card, Form, Input },
  });
  const collect = (node, type) => [node].flat(Infinity).flatMap(item => item?.props ? [...(item.type === type ? [item.props] : []), ...collect(item.props.children, type)] : []);
  const view = () => {
    cursor = 0;
    const tree = ProfileInformation();
    const [name, phone, email, username] = collect(tree, Input);
    return { name, phone, email, username, buttons: collect(tree, Button), submit: collect(tree, Form)[0].onSubmit };
  };
  const labels = () => view().buttons.map(button => button.children);

  assert.deepEqual([view().name.value, view().phone.value], ['Lan', '0987654321']);
  for (const field of [view().name, view().phone]) assert.ok(!field.readOnly && !field.disabled && field.tabIndex === undefined);
  assert.ok(view().email.disabled && view().username.disabled);
  assert.deepEqual(labels(), []);
  await view().submit({ preventDefault() {} });
  assert.deepEqual(calls, []);

  slots[4] = true;
  view().name.onChange({ target: { value: 'Lan Anh' } });
  assert.equal(slots[4], false);
  assert.equal(view().name.value, 'Lan Anh');
  assert.deepEqual(labels(), ['Hủy', 'Lưu thông tin']);
  for (const value of ['Lan', ' Lan ']) {
    view().name.onChange({ target: { value } });
    assert.deepEqual(labels(), []);
  }

  view().phone.onChange({ target: { value: '' } });
  assert.equal(view().phone.value, '');
  assert.deepEqual(labels(), ['Hủy', 'Lưu thông tin']);
  view().buttons[0].onClick();
  assert.equal(view().phone.value, '0987654321');
  assert.deepEqual(labels(), []);
});

function securityForm(component, initial) {
  const slots = [...initial];
  const guard = { current: false };
  const calls = [];
  let completed = 0;
  let cursor = 0;
  const Wrap = ({ children }) => React.createElement('div', null, children);
  const exports = compile('../../src/components/customer/profile/AccountSecurityModals.tsx', {
    react: { ...React, useId: () => 'profile-form', useRef: () => guard, useState: () => {
      const index = cursor++;
      return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
    } },
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/components/shared': { Modal: Wrap, Form: Wrap, Input: () => null, AlertBanner: () => null, Combobox: () => null, PasswordInput: () => null, Button: Wrap },
    '@/utils/validation': validation,
    '@/api/auth': { parseProblemDetails: () => ({ title: 'Không thể thực hiện' }) },
    '@/api/profile': { profileApi: {
      changePassword: async (...args) => { calls.push(['password', ...args]); },
      deactivate: async (...args) => { calls.push(['deactivate', ...args]); },
    } },
  });
  const render = () => { cursor = 0; return exports[component]({ onClose() {}, onDone: async () => { completed++; } }); };
  const submit = async () => { render().props.children.props.onSubmit({ preventDefault() {} }); await new Promise(setImmediate); };
  return { slots, calls, render, submit, completed: () => completed };
}

test('password mismatch stops submission before calling the API', async () => {
  const view = securityForm('ChangePasswordModal', ['OldPassword123!', 'NewPassword123!', 'Different123!', {}, '', false]);
  await view.submit();
  assert.deepEqual(view.calls, []);
  assert.match(view.slots[3].confirmation, /không khớp/);
});

test('valid password change sends both passwords and completes once', async () => {
  const view = securityForm('ChangePasswordModal', ['OldPassword123!', 'NewPassword123!', 'NewPassword123!', {}, '', false]);
  const form = view.render().props.children;
  form.props.onSubmit({ preventDefault() {} });
  form.props.onSubmit({ preventDefault() {} });
  await new Promise(setImmediate);
  assert.deepEqual(view.calls, [['password', 'OldPassword123!', 'NewPassword123!']]);
  assert.equal(view.completed(), 1);
});

test('deletion survey requires a reason and Other requires explanation', async () => {
  for (const reason of ['', 'other']) {
    const view = securityForm('DeleteAccountModal', ['survey', reason, '', '', false, '']);
    await view.submit();
    assert.equal(view.slots[0], 'survey');
    assert.deepEqual(view.calls, []);
    assert.match(view.slots[5], /Vui lòng/);
  }
});

test('survey advances to password confirmation without deactivating the account', async () => {
  const view = securityForm('DeleteAccountModal', ['survey', 'privacy', 'Feedback', '', false, '']);
  await view.submit();
  assert.equal(view.slots[0], 'confirm');
  assert.deepEqual(view.calls, []);
  await view.submit();
  assert.deepEqual(view.calls, []);
  view.slots[3] = 'OldPassword123!';
  await view.submit();
  assert.deepEqual(view.calls, [['deactivate', 'OldPassword123!', 'privacy', 'Feedback']]);
  assert.equal(view.completed(), 1);
});

test('profile transport uses authenticated self-service endpoints without account IDs', async () => {
  const calls = [];
  const { profileApi } = compile('../../src/api/profile.ts', { './client': { apiClient: { post: async (...args) => { calls.push(args); } } } });
  await profileApi.changePassword('old', 'new');
  await profileApi.deactivate('old', 'privacy', '  feedback  ');
  assert.deepEqual(calls, [['/auth/change-password', { currentPassword: 'old', newPassword: 'new' }], ['/auth/deactivate', { currentPassword: 'old', reason: 'privacy', feedback: 'feedback' }]]);
});

test('profile displays registration fields and restricts customer shortcuts and deletion', () => {
  for (const internal of [false, true]) {
    const loadedData = { sessions: [], summary: internal ? null : { onSale: 0, upcomingAppointments: 0, pendingPayout: 0, nextAppointment: null } };
    const auth = { useAuth: () => ({ user: { fullName: 'Profile User', email: 'profile@example.com', phoneNumber: '0912345678', roles: [internal ? 'Admin' : 'Customer'], permissions: [] }, isStaffOrAdmin: internal, logout: async () => {} }) };
    const features = compile('../../src/components/customer/profile/ProfileFeatures.tsx', {
      'lucide-react': new Proxy({}, { get: () => () => null }),
      '@/context/AuthContext': auth,
      'react-router-dom': { Link: ({ children }) => React.createElement('a', null, children) },
      '@/api/profile': { profileApi: {} },
      '@/components/shared': {
        Card: ({ children }) => React.createElement('section', null, children),
        Form: ({ children }) => React.createElement('form', null, children),
        Input: ({ label, endAdornment, helperText, ...props }) => React.createElement('label', null, label, React.createElement('input', props), endAdornment, helperText),
        Button: ({ children }) => React.createElement('button', null, children),
        AlertBanner: () => null,
        Badge: ({ children }) => React.createElement('span', null, children),
      },
    });
    const { ProfilePage } = compile('../../src/pages/ProfilePage.tsx', {
      react: { ...React, useState: initial => initial === null ? [loadedData, () => {}] : React.useState(initial) },
      '@/components/customer/profile/useProfileData': { useProfileData: () => ({ data: loadedData, error: '', retry() {} }) },
      '@/components/customer/profile/ProfileSkeleton': { ProfileSkeleton: () => null },
      '@/components/customer/profile/ProfileFeatures': features,
      'lucide-react': new Proxy({}, { get: () => () => null }),
      'react-router-dom': { useNavigate: () => () => {}, Link: ({ to, children, ...props }) => React.createElement('a', { ...props, href: to }, children) },
      '@/context/AuthContext': { useAuth: () => ({ user: { fullName: 'Profile User', email: 'profile@example.com', phoneNumber: '0912345678', roles: [internal ? 'Admin' : 'Customer'], permissions: [] }, isStaffOrAdmin: internal, logout: async () => {} }) },
      '@/context/NotificationContext': { useNotificationCenter: () => null },
      '@/auth/permissions': { screenPaths: { dashboard: '/shop/dashboard' }, firstAllowedScreen: () => '/admin' },
      '@/components/shared': {
        AlertBanner: () => null,
        Card: ({ title, description, children }) => React.createElement('section', null, title, description, children),
        PageHeaderCard: ({ title, description }) => React.createElement('header', null, title, description),
        Badge: ({ children }) => React.createElement('span', null, children),
        Input: ({ label, ...props }) => React.createElement('label', null, label, React.createElement('input', props)),
        Button: ({ children }) => React.createElement('button', null, children),
      },
      '@/components/notifications/NotificationPushPopover': { NotificationPushPopover: () => null },
      '@/components/customer/profile/AccountSecurityModals': {},
    });
    const html = renderToStaticMarkup(React.createElement(ProfilePage));
    for (const text of ['Profile User', 'profile@example.com', '0912345678', 'Thông báo', 'Đổi mật khẩu']) assert.ok(html.includes(text));
    if (internal) {
      assert.doesNotMatch(html, /href="\/my-consignments"|<button>Xóa tài khoản/);
    } else {
      assert.match(html, /href="\/my-consignments"/);
      assert.match(html, /<button>Xóa tài khoản/);
    }
  }
});

test('profile loader waits for every section and skips customer data for staff', async () => {
  let finishSessions, finishSummary;
  let summaryCalls = 0;
  const { loadProfileData } = compile('../../src/components/customer/profile/useProfileData.ts', {
    '@/api/profile': { profileApi: {
      sessions: () => new Promise(resolve => { finishSessions = resolve; }),
      summary: () => { summaryCalls++; return new Promise(resolve => { finishSummary = resolve; }); },
    } },
  });
  let resolved = false;
  const request = loadProfileData(true, new AbortController().signal).then(data => { resolved = true; return data; });
  finishSessions([]);
  await new Promise(setImmediate);
  assert.equal(resolved, false);
  finishSummary({ onSale: 2 });
  assert.deepEqual(await request, { sessions: [], summary: { onSale: 2 } });
  const staff = loadProfileData(false, new AbortController().signal);
  finishSessions([]);
  assert.deepEqual(await staff, { sessions: [], summary: null });
  assert.equal(summaryCalls, 1);
});

test('profile loader rejects the whole load when a required section fails', async () => {
  const { loadProfileData } = compile('../../src/components/customer/profile/useProfileData.ts', {
    '@/api/profile': { profileApi: { sessions: async () => [], summary: async () => { throw new Error('offline'); } } },
  });
  await assert.rejects(loadProfileData(true, new AbortController().signal), /offline/);
});
