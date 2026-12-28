import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../../src/components/shared/TimePicker.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const module = { exports: {} };
const localRequire = (name) => name === 'lucide-react' ? { Clock3: () => null } : require(name);
new Function('require', 'module', 'exports', compiled)(localRequire, module, module.exports);
const { TimePicker, formatTimeInput, parseTime, shiftTime } = module.exports;

test('time parsing normalizes short forms and rejects impossible times', () => {
  for (const input of ['9:00', '09:00', '900', '0900']) assert.equal(parseTime(input), '09:00');
  assert.equal(parseTime('23:59'), '23:59');
  for (const input of ['', '9', '24:00', '12:60', '1:2', 'ab:cd']) assert.equal(parseTime(input), null);
});

test('typing formats the time progressively', () => {
  const type = keys => [...keys].reduce((steps, key) => [...steps, formatTimeInput((steps.at(-1) ?? '') + key)], []);
  assert.deepEqual(type('1200'), ['1', '12:', '12:0', '12:00']);
  assert.deepEqual(type('930'), ['09:', '09:3', '09:30']);
  assert.deepEqual(type('1:15'), ['1', '01:', '01:1', '01:15']);
  assert.deepEqual(type('12:30'), ['1', '12:', '12:', '12:3', '12:30']);
  assert.deepEqual(type('245'), ['2', '02:4', '02:45']);
  assert.deepEqual(type('127'), ['1', '12:', '12:']);
  assert.equal(formatTimeInput('0900'), '09:00');
  assert.equal(formatTimeInput('abc'), '');
});

test('arrow key steps carry over the hour and stay within the day', () => {
  assert.equal(shiftTime('09:55', 5), '10:00');
  assert.equal(shiftTime('00:00', -5), '00:00');
  assert.equal(shiftTime('23:58', 5), '23:59');
});

test('time field shows a 24-hour value without the native browser picker', () => {
  const html = renderToStaticMarkup(React.createElement(TimePicker, { label: 'Giờ bắt đầu', value: '14:30', name: 'startTime', required: true, onChange() {} }));
  assert.match(html, /value="14:30"/);
  assert.match(html, /name="startTime" value="14:30"/);
  assert.match(html, /aria-label="Chọn giờ bắt đầu"/);
  assert.match(html, /required=""/);
  assert.doesNotMatch(html, /type="time"/);
});
