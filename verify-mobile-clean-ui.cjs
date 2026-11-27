'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const distDir = path.join(__dirname, 'dist');
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const iphoneHtml = fs.readFileSync(path.join(distDir, 'iphone.html'), 'utf8');
const cleanCss = fs.readFileSync(path.join(distDir, 'mobile-clean-ui.css'), 'utf8');
const cleanJs = fs.readFileSync(path.join(distDir, 'mobile-clean-ui.js'), 'utf8');
const geJs = fs.readFileSync(path.join(distDir, 'ground-explorer.js'), 'utf8');

console.log('1. Checking HTML wiring of mobile-clean-ui.css and mobile-clean-ui.js...');
for (const [name, html] of [['index.html', indexHtml], ['iphone.html', iphoneHtml]]) {
  assert(html.includes('mobile-clean-ui.css'), `${name} must include mobile-clean-ui.css`);
  assert(html.includes('mobile-clean-ui.js'), `${name} must include mobile-clean-ui.js`);
  const pocketPos = html.indexOf('flight-pocket.css');
  const cleanCssPos = html.indexOf('mobile-clean-ui.css');
  assert(cleanCssPos > pocketPos, `${name} must load mobile-clean-ui.css AFTER flight-pocket.css`);
  const flightJsPos = html.indexOf('flight.js');
  const cleanJsPos = html.indexOf('mobile-clean-ui.js');
  assert(cleanJsPos > flightJsPos, `${name} must load mobile-clean-ui.js AFTER flight.js`);
}

console.log('2. Checking mobile-clean-ui.css key declutter selectors...');
for (const sel of ['.hub-nav-cat-bar', '.ge-ground-active', '#touchQuick:not(.expanded)', '.mob-drawer-section', '.mobile-hide-mini-radar', '.ap-mcp-wrap', '#geTouchPad', '.flight-panel-open .ap-mcp-wrap']) {
  assert(cleanCss.includes(sel), `mobile-clean-ui.css must contain ${sel}`);
}
assert(iphoneHtml.includes('data-device="mobile"'), 'iphone.html must default html data-device="mobile"');

console.log('3. Checking ground-explorer.js exports & ge-ground-active toggle...');
assert(geJs.includes('enterAirportTerminal'), 'ground-explorer.js must expose enterAirportTerminal');
assert(geJs.includes('ge-ground-active'), 'ground-explorer.js must toggle ge-ground-active class');
assert(geJs.includes('gePickerToggle') && geJs.includes('gePickerRow'), 'ground-explorer.js must wrap pickers for mobile toggle');

console.log('4. Running functional VM check on mobile-clean-ui.js...');
function makeNode(tag, id = '') {
  const classes = new Set();
  const children = [];
  const attrs = new Map();
  const listeners = new Map();
  const node = {
    tagName: tag.toUpperCase(),
    id,
    dataset: {},
    hidden: false,
    textContent: '',
    style: {},
    children,
    parentNode: null,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (force) classes.add(c); else classes.delete(c);
        return Boolean(force);
      },
      contains: (c) => classes.has(c)
    },
    set className(v) { String(v).split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); },
    get className() { return [...classes].join(' '); },
    set innerHTML(html) {
      if (html.includes('mob-drawer-grid')) {
        const title = makeNode('div'); title.className = 'mob-drawer-title';
        const grid = makeNode('div'); grid.className = 'mob-drawer-grid';
        node.appendChild(title);
        node.appendChild(grid);
      }
    },
    get firstElementChild() { return children[0] || null; },
    appendChild(child) {
      if (child.parentNode && child.parentNode !== node) {
        const idx = child.parentNode.children.indexOf(child);
        if (idx >= 0) child.parentNode.children.splice(idx, 1);
      }
      child.parentNode = node;
      children.push(child);
      return child;
    },
    prepend(child) {
      child.parentNode = node;
      children.unshift(child);
      return child;
    },
    insertBefore(child, ref) {
      const idx = children.indexOf(ref);
      if (idx >= 0) { child.parentNode = node; children.splice(idx, 0, child); }
      else node.appendChild(child);
      return child;
    },
    after(...nodes) {
      if (!node.parentNode) return;
      const idx = node.parentNode.children.indexOf(node);
      nodes.forEach((n, k) => {
        n.parentNode = node.parentNode;
        node.parentNode.children.splice(idx + 1 + k, 0, n);
      });
    },
    remove() {
      if (!node.parentNode) return;
      const idx = node.parentNode.children.indexOf(node);
      if (idx >= 0) node.parentNode.children.splice(idx, 1);
      node.parentNode = null;
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k); },
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    },
    click() {
      (listeners.get('click') || []).forEach((fn) => fn({ preventDefault() {}, target: node }));
    },
    querySelector(sel) {
      const match = (el) => {
        if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
        if (sel.startsWith('#')) return el.id === sel.slice(1);
        if (sel.startsWith('[')) {
          const m = sel.match(/\[([^=]+)="([^"]+)"\]/);
          return m && el.getAttribute(m[1]) === m[2];
        }
        if (sel.includes('.')) {
          const [t, c] = sel.split('.');
          return el.tagName.toLowerCase() === t.toLowerCase() && el.classList.contains(c);
        }
        return el.tagName.toLowerCase() === sel.toLowerCase();
      };
      const walk = (root) => {
        for (const ch of root.children) {
          if (match(ch)) return ch;
          const deep = walk(ch);
          if (deep) return deep;
        }
        return null;
      };
      return walk(node);
    },
    querySelectorAll(sel) {
      const out = [];
      const match = (el) => {
        if (sel.startsWith('[data-mob-ge-mode]')) return el.dataset.mobGeMode !== undefined;
        return false;
      };
      const walk = (root) => {
        for (const ch of root.children) {
          if (match(ch)) out.push(ch);
          walk(ch);
        }
      };
      walk(node);
      return out;
    }
  };
  return node;
}

const hud = makeNode('div', 'hud');
const extras = makeNode('section', 'mobileExtras');
const closeBtn = makeNode('button'); closeBtn.className = 'flight-panel-close';
const helpP = makeNode('p'); helpP.className = 'mobile-only';
const glassActions = makeNode('div'); glassActions.className = 'glass-actions';
const sysBtn = makeNode('button'); sysBtn.setAttribute('data-panel', 'systems');
const helpGlide = makeNode('button', 'helpGlide');
const mpBtn = makeNode('button', 'mobileMultiplayer');
const settingsBtn = makeNode('button', 'touchSettings');
glassActions.appendChild(sysBtn);
glassActions.appendChild(helpGlide);
glassActions.appendChild(mpBtn);
glassActions.appendChild(settingsBtn);
const timeControls = makeNode('div', 'flightTimeControls');
const motionStatus = makeNode('p', 'motionStatus');
extras.appendChild(closeBtn);
extras.appendChild(helpP);
extras.appendChild(motionStatus);
extras.appendChild(glassActions);
extras.appendChild(timeControls);

const touchQuick = makeNode('div', 'touchQuick');
const combatBar = makeNode('div', 'touchCombatBar');
touchQuick.appendChild(combatBar);

const lookSurface = makeNode('div', 'flightLookSurface');
const allById = new Map([
  ['hud', hud], ['mobileExtras', extras], ['touchQuick', touchQuick],
  ['touchCombatBar', combatBar], ['flightTimeControls', timeControls],
  ['motionStatus', motionStatus], ['flightLookSurface', lookSurface],
  ['helpGlide', helpGlide], ['mobileMultiplayer', mpBtn], ['touchSettings', settingsBtn]
]);

const sandbox = {
  document: {
    readyState: 'complete',
    body: makeNode('body'),
    getElementById: (id) => allById.get(id) || null,
    createElement: (tag) => {
      const n = makeNode(tag);
      const origSet = Object.getOwnPropertyDescriptor(n, 'id');
      return new Proxy(n, {
        set(target, prop, val) {
          target[prop] = val;
          if (prop === 'id' && val) allById.set(val, target);
          return true;
        }
      });
    },
    querySelector: (sel) => null,
    addEventListener: () => {}
  },
  window: {},
  console, setTimeout
};
sandbox.window = sandbox;
sandbox.window.SkyboundGroundExplorer = { getMode: () => 'flight', setMode: () => {}, enterAirportTerminal: () => {} };

vm.createContext(sandbox);
vm.runInContext(cleanJs, sandbox);

assert.strictEqual(extras.dataset.cleanGrouped, '1', '#mobileExtras should be grouped cleanly');
assert(extras.querySelector('.mob-drawer-section'), 'Grouped .mob-drawer-section cards must be created');
assert(extras.querySelector('.mob-help-accordion'), 'Help paragraph must be collapsed into accordion');
assert.strictEqual(helpGlide.parentNode.parentNode.classList.contains('mob-drawer-section'), true, 'Existing buttons must move into grouped cards without cloning');

const moreQuick = allById.get('touchQuickMoreBtn');
assert(moreQuick, '#touchQuickMoreBtn must be created');
assert.strictEqual(touchQuick.classList.contains('expanded'), false, '#touchQuick must start collapsed');
moreQuick.click();
assert.strictEqual(touchQuick.classList.contains('expanded'), true, 'Clicking more toggles #touchQuick.expanded');
moreQuick.click();
assert.strictEqual(touchQuick.classList.contains('expanded'), false, 'Clicking again collapses #touchQuick');

console.log('ALL MOBILE CLEAN UI CHECKS PASSED!');
