/**
 * Tests for lib/agentsys.js: where the resolver looks for a global npm
 * install. The package publishes as @avifen/agentsys; the unscoped agentsys
 * package (6.1.1 and older) is still a fallback.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const { candidatePaths } = require('../lib/agentsys');

const realExecPath = process.execPath;
let prefix;

beforeEach(() => {
  prefix = fs.mkdtempSync(path.join(os.tmpdir(), 'agentsys-resolver-'));
  // Unix shape: <prefix>/bin/node with <prefix>/lib/node_modules beside it.
  process.execPath = path.join(prefix, 'bin', 'node');
});

afterEach(() => {
  process.execPath = realExecPath;
  fs.rmSync(prefix, { recursive: true, force: true });
});

function installGlobally(root, name) {
  const lib = path.join(root, ...name.split('/'), 'lib');
  fs.mkdirSync(lib, { recursive: true });
  return lib;
}

const unixRoot = () => path.join(prefix, 'lib', 'node_modules');
const windowsRoot = () => path.join(prefix, 'bin', 'node_modules');

test('finds a global install of @avifen/agentsys', () => {
  const lib = installGlobally(unixRoot(), '@avifen/agentsys');
  expect(candidatePaths()).toContain(lib);
});

test('finds it in the Windows global root, next to the node binary', () => {
  const lib = installGlobally(windowsRoot(), '@avifen/agentsys');
  expect(candidatePaths()).toContain(lib);
});

test('still finds a global install of the unscoped agentsys package', () => {
  const lib = installGlobally(unixRoot(), 'agentsys');
  expect(candidatePaths()).toContain(lib);
});

test('prefers @avifen/agentsys when both are installed', () => {
  const legacy = installGlobally(unixRoot(), 'agentsys');
  const scoped = installGlobally(unixRoot(), '@avifen/agentsys');
  const paths = candidatePaths();
  expect(paths.indexOf(scoped)).toBeGreaterThan(-1);
  expect(paths.indexOf(scoped)).toBeLessThan(paths.indexOf(legacy));
});

test('lists no global install when there is none', () => {
  const paths = candidatePaths();
  expect(paths.filter(p => p.startsWith(prefix))).toEqual([]);
});

test('the vendored lib/ stays first, before any global install', () => {
  installGlobally(unixRoot(), '@avifen/agentsys');
  expect(candidatePaths()[0]).toBe(path.join(__dirname, '..', 'lib'));
});

test('the not-found error names the package to install', () => {
  jest.isolateModules(() => {
    const exists = jest.spyOn(fs, 'existsSync').mockReturnValue(false);
    try {
      const { findAgentsysLib } = require('../lib/agentsys');
      expect(() => findAgentsysLib()).toThrow(/npm install -g @avifen\/agentsys\)/);
    } finally {
      exists.mockRestore();
    }
  });
});
