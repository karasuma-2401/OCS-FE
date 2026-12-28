import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);

function loadTypeScript(path, dependencies = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(
    (name) => dependencies[name] ?? require(name),
    module,
    module.exports,
  );
  return module.exports;
}

const barcodeReader = loadTypeScript('../../src/utils/barcodeReader.ts');

test('pickPreferredBackCameraId selects back/environment camera over front camera', () => {
  const devices = [
    { deviceId: 'front-1', label: 'FaceTime HD Camera (Front)' },
    { deviceId: 'back-2', label: 'Back Dual Wide Camera (environment)' },
  ];
  assert.equal(barcodeReader.pickPreferredBackCameraId(devices), 'back-2');
  assert.equal(
    barcodeReader.pickPreferredBackCameraId([{ deviceId: 'only-1', label: 'USB Webcam' }]),
    'only-1',
  );
  assert.equal(barcodeReader.pickPreferredBackCameraId([]), undefined);
});

test('renderQrCodeSvgMarkup produces valid crisp SVG markup for pairing URL', () => {
  const url = 'https://ocs.example.com/remote-scan?session=abc123&token=secretXYZ';
  const markup = barcodeReader.renderQrCodeSvgMarkup(url);
  assert.match(markup, /^<svg[\s>]/);
  assert.match(markup, /viewBox="0 0 \d+ \d+"/);
  assert.ok(markup.includes('<path d="M'));
});

test('createScanLatch locks repeated sightings until tag leaves frame or switches code', () => {
  const latch = barcodeReader.createScanLatch(2500);

  // First sighting accepts
  assert.equal(latch.accept('OCS-001', 1000), true);
  // Holding still on the same tag keeps suppressing repeats even across 1s autofocus wobbles
  assert.equal(latch.accept('OCS-001', 2500), false);
  latch.markEmpty(3500); // 1000ms absent (< 2500ms) -> stays locked
  assert.equal(latch.accept('OCS-001', 3600), false);

  // Moving to a different barcode immediately accepts the new one
  assert.equal(latch.accept('OCS-002', 3700), true);
  assert.equal(latch.accept('OCS-002', 4000), false);

  // Leaving frame for >= 2500ms unlocks the code so it can be scanned again
  latch.markEmpty(6600);
  assert.equal(latch.getLatchedCode(), null);
  assert.equal(latch.accept('OCS-002', 6700), true);
});
