import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function loadToastProvider(fakeWindow) {
  const source = readFileSync(new URL('../../src/context/ToastContext.tsx', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;

  // Execute ToastProvider with a minimal synchronous hook harness to verify timer & mouse handlers directly.
  const states = [];
  const refs = [];
  let stateIdx = 0;
  let refIdx = 0;
  let rendered = null;
  let latestContext = null;

  const hookReact = {
    ...React,
    useState: (initial) => {
      const idx = stateIdx++;
      if (!(idx in states)) {
        states[idx] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (updater) => {
        states[idx] = typeof updater === 'function' ? updater(states[idx]) : updater;
      };
      return [states[idx], setState];
    },
    useRef: (initial) => {
      const idx = refIdx++;
      if (!(idx in refs)) refs[idx] = { current: initial };
      return refs[idx];
    },
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useEffect: () => {},
    createContext: (def) => ({
      Provider: 'ToastContext.Provider',
      _defaultValue: def,
    }),
  };

  const module = { exports: {} };
  new Function('require', 'module', 'exports', 'window', compiled)((name) => {
    if (name === 'react') return hookReact;
    if (name === 'lucide-react') return new Proxy({}, { get: () => () => null });
    if (name === '@/components/shared/Toast') return { Toast: () => null };
    return require(name);
  }, module, module.exports, fakeWindow);

  const { ToastProvider } = module.exports;
  const render = () => {
    stateIdx = 0;
    refIdx = 0;
    rendered = ToastProvider({ children: null });
    latestContext = rendered?.props?.value ?? null;
    return rendered;
  };

  return { render, getContext: () => latestContext, getTree: () => rendered };
}

function findRegion(node) {
  if (!node || typeof node !== 'object') return null;
  if (node.props?.role === 'region') return node;
  const children = node.props?.children;
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findRegion(child);
      if (found) return found;
    }
  } else if (children) {
    return findRegion(children);
  }
  return null;
}

test('hovering and leaving a multi-toast deck resumes timers finitely without freezing', () => {
  let nextId = 1;
  let scheduledCount = 0;
  const activeTimers = new Map();
  const fakeWindow = {
    setTimeout: (fn, delay) => {
      scheduledCount += 1;
      if (scheduledCount > 20) {
        throw new Error('Infinite loop detected while scheduling toast timers');
      }
      const id = nextId++;
      activeTimers.set(id, { fn, delay });
      return id;
    },
    clearTimeout: (id) => {
      activeTimers.delete(id);
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  };

  const harness = loadToastProvider(fakeWindow);
  harness.render();

  // Simulate booking success toast + incoming FCM notification toast
  harness.getContext().success('Đặt lịch hẹn ký gửi thành công!', {
    description: 'Mã lịch hẹn: APT-261228-8620 (10:00 - 11:00)',
  });
  harness.getContext().show({
    id: 'ocs-noti-1',
    variant: 'info',
    tag: 'Lịch hẹn',
    title: 'Đặt lịch hẹn ký gửi thành công',
    description: 'Lịch hẹn ký gửi mã APT-261228-8620 đã được xác nhận.',
    duration: 5500,
    action: { label: 'Đánh dấu đã đọc', onClick: () => {} },
  });

  harness.render();
  assert.equal(harness.getContext().toasts.length, 2);
  assert.equal(activeTimers.size, 2);

  // Mouse enters toast deck (pauses timers & expands deck)
  const regionBeforeLeave = findRegion(harness.getTree());
  assert.ok(regionBeforeLeave, 'Expected toast region to render');
  regionBeforeLeave.props.onMouseEnter();
  assert.equal(activeTimers.size, 0);

  // Mouse leaves toast deck (resumes timers) — must NOT enter an infinite loop
  harness.render();
  const regionOnLeave = findRegion(harness.getTree());
  regionOnLeave.props.onMouseLeave();

  assert.equal(activeTimers.size, 2);
  assert.ok(scheduledCount <= 6, `Expected finite timer rescheduling, got ${scheduledCount}`);

  // Firing both resumed timers dismisses both toasts cleanly
  for (const { fn } of Array.from(activeTimers.values())) {
    fn();
  }
  harness.render();
  assert.equal(harness.getContext().toasts.length, 0);
  assert.equal(activeTimers.size, 0);
});
