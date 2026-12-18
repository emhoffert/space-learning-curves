// Focused acceptance checks in headless Chrome: Standalone and SSL at 1728x1000 and 390x844, in the
// default, Doublings, Space PV focused and Laser expanded states (plus a tap tooltip on mobile).
// Usage: node tools/browser-check.mjs http://127.0.0.1:8775/   (Node 24+, Google Chrome)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { open, sleep } from './cdp.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:8775/';
const out = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(out, { recursive: true });

// Runs in the page: collects problems for the current state.
const CHECK = `(() => {
  const problems = [];
  const overflow = document.documentElement.scrollWidth - innerWidth;
  if (overflow > 0) problems.push('horizontal overflow ' + overflow + 'px');
  for (const sel of ['#composite', '#chart']) {
    const svg = document.querySelector(sel);
    if (!svg || svg.closest('[hidden]')) continue;
    const sb = svg.getBoundingClientRect();
    const texts = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim() && getComputedStyle(t).display !== 'none');
    const boxes = texts.map((t) => ({ t: t.textContent, r: t.getBoundingClientRect() }));
    for (const b of boxes) {
      if (b.r.left < sb.left - 1 || b.r.right > sb.right + 1 || b.r.top < sb.top - 1 || b.r.bottom > sb.bottom + 1) problems.push(sel + ' clipped label: ' + b.t);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r, c = boxes[j].r;
      const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
      const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ox > 1 && oy > 1) problems.push(sel + ' overlap: "' + boxes[i].t + '" / "' + boxes[j].t + '"');
    }
  }
  const text = document.body.innerText;
  for (const bad of ['NaN', 'Infinity', 'undefined']) if (text.includes(bad)) problems.push('page shows ' + bad);
  if (/LCOE|¢\\/kWh|Cost Advantage Year|kW delivered/i.test(text)) problems.push('forbidden economics term shown');
  return problems;
})()`;

// Near-term defaults (calculated by the adapters; Stretch reproduces the standalone pinned dates).
// Near-term defaults with Launch extended through 2041 (Base: 50,000 launches by 2041.0).
const PINNED = ['$21.96/kg (by 2041)', 'mid 2030', 'early 2030', '94%', '99%', '>99%', '$100/kg', '$3/W', '$15/W optical', 'by launch 50,000'];
const LINKS = {
  launch: 'https://emhoffert.github.io/launch-learning-curve/',
  pv: 'https://emhoffert.github.io/space-pv-learning-curve/',
  laser: 'https://emhoffert.github.io/laser-learning-curve/',
};

const b = await open(9381, out);
let failures = 0;
const report = (name, problems) => {
  failures += problems.length;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}${problems.length ? '\n     - ' + problems.join('\n     - ') : ''}`);
};
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__errs=[];const e=console.error;console.error=(...a)=>{window.__errs.push(a.join(" "));e(...a)}' });
  for (const theme of ['standalone', 'ssl']) {
    for (const [w, h] of [[1728, 1000], [390, 844]]) {
      const tag = `${theme}-${w < 600 ? 'mobile' : 'desktop'}`;
      const url = `${base}?theme=${theme}&dev=0`;
      await b.load(url, w, h);
      b.errors.length = 0;
      const step = async (state, action, extra = async () => []) => {
        if (action) { await b.evaluate(action); await sleep(500); }
        const problems = [...await b.evaluate(CHECK), ...await extra()];
        const errs = [...b.errors, ...await b.evaluate('window.__errs')];
        if (errs.length) problems.push('console/exception: ' + errs.join(' | '));
        b.errors.length = 0;
        await b.evaluate('window.__errs.length = 0');
        await b.shot(`${tag}-${state}`, w < 600);
        report(`${tag} ${state}`, problems);
      };
      await step('default', null, async () => {
        const p = [];
        const years = await b.evaluate("[...document.querySelectorAll('#composite .year-label')].map((t) => t.textContent)");
        if (years[0] !== '2027' || years.at(-1) !== '2041') p.push(`calendar endpoints ${years[0]}–${years.at(-1)}`);
        const text = await b.evaluate('document.body.innerText');
        if (w > 600) for (const s of PINNED) if (!text.includes(s)) p.push(`missing pinned text ${s}`);
        const shell = await b.evaluate("getComputedStyle(document.querySelector('.inst-header')).display");
        if ((shell !== 'none') !== (theme === 'ssl')) p.push(`SSL shell display ${shell}`);
        const head = await b.evaluate("document.getElementById('th-value').textContent");
        if (head !== 'mid 2030') p.push(`headline value ${head}`);
        const label = await b.evaluate("document.getElementById('th-label').textContent");
        if (label !== 'All near-term component targets reached') p.push(`headline label ${label}`);
        const pressed = await b.evaluate("[...document.querySelectorAll('[aria-pressed=true]')].map((x) => x.textContent.trim()).join('|')");
        for (const want of ['Calendar', 'Base', 'All', 'Near-term']) if (!pressed.split('|').includes(want)) p.push(`${want} not selected on load (${pressed})`);
        if (await b.evaluate("document.querySelectorAll('#composite .right-axis').length")) p.push('right axis shown with All');
        if ((await b.evaluate("document.querySelectorAll('#composite .target-marker').length")) !== 3) p.push('expected three near-term target markers'); if ((await b.evaluate("document.querySelectorAll('#composite .milestone-band').length")) !== 1) p.push('near-term: expected one shared 2030 milestone band');
        if (w < 600) {
          // Phones: secondary settings start collapsed, open with one tap and close with another.
          const state = "getComputedStyle(document.getElementById('secondary-controls')).display + '|' + document.getElementById('settings-toggle').getAttribute('aria-expanded')";
          if (await b.evaluate(state) !== 'none|false') p.push('mobile settings not collapsed on load');
          await b.evaluate("document.getElementById('settings-toggle').click()");
          if (await b.evaluate(state) !== 'flex|true') p.push('mobile settings did not open');
          await b.evaluate("document.getElementById('settings-toggle').click()");
          if (await b.evaluate(state) !== 'none|false') p.push('mobile settings did not close');
        }
        const caps = await b.evaluate("document.querySelectorAll('#composite .end-cap').length");
        if (caps !== 3) p.push(`${caps} endpoint caps`);
        // All three curves reach the right side of the 2027–2041 axis: the Launch end cap sits at 2041.
        const ends = await b.evaluate("(() => { const svg = document.getElementById('composite'); const w = svg.viewBox.baseVal.width; return [...svg.querySelectorAll('.series')].map((g) => [g.dataset.tech, +(g.querySelector('.end-cap')?.getAttribute('x1') ?? 0) / w]); })()");
        const launchEnd = ends.find(([id]) => id === 'launch')?.[1] ?? 0;
        if (launchEnd < 0.9) p.push(`Launch curve ends at ${(launchEnd * 100).toFixed(0)}% of the chart width`);
        return p;
      });
      await step('doublings', "document.getElementById('view-doublings').click()", async () => {
        const top = await b.evaluate("document.querySelectorAll('#composite .year-label').length");
        const ticks = await b.evaluate("[...document.querySelectorAll('#composite .tick-label')].map(t=>t.textContent).filter(t=>/^[0-9]+$/.test(t))");
        const p = [];
        if (top) p.push('calendar labels shown in doublings view');
        if (!ticks.includes('10')) p.push('doublings ticks missing 10');
        return p;
      });
      await step('stretch', "document.getElementById('view-calendar').click(); document.querySelector('[data-target-set=stretch]').click()", async () => {
        const p = [];
        const v = await b.evaluate("document.getElementById('th-value').textContent + '|' + document.getElementById('th-label').textContent");
        if (v !== 'mid 2035|All stretch component targets reached') p.push(`stretch headline ${v}`);
        // Option A Stretch ($35/kg, $1.50/W, $7/W optical): all three cross in 2035 and share one band.
        const flags = await b.evaluate("[...document.querySelectorAll('#composite .flag-label')].map((t) => t.textContent).join('|')");
        for (const want of ['Launch · $35/kg · mid 2035', 'Space PV · $1.50/W · early 2035', 'Laser · $7/W optical · early 2035']) {
          if (w > 600 && !flags.includes(want)) p.push(`stretch flag missing "${want}": ${flags}`);
        }
        if ((await b.evaluate("document.querySelectorAll('#composite .target-marker').length")) !== 3) p.push('stretch: expected three markers');
        if ((await b.evaluate("document.querySelectorAll('#composite .milestone-band').length")) !== 1) p.push('stretch: expected one shared milestone band');
        const panel = await b.evaluate("document.querySelector('[data-tech=pv] .stats').innerText");
        if (!panel.includes('$1.50/W')) p.push('stretch: Space PV panel does not show $1.50/W');
        await b.evaluate("document.querySelector('[data-target-set=nearterm]').click()");
        return p;
      });
      await step('scenarios', null, async () => {
        // Scenario horizon: the chart stays 2027–2041; a crossing after 2041 is not a milestone.
        const p = [];
        const read = "({ label: document.getElementById('th-label').textContent, value: document.getElementById('th-value').textContent, sub: document.getElementById('th-sub').textContent, markers: document.querySelectorAll('#composite .target-marker').length, bands: document.querySelectorAll('#composite .milestone-band').length, guide: document.querySelectorAll('#composite .all-targets').length, lastYear: [...document.querySelectorAll('#composite .year-label')].at(-1)?.textContent })";
        const set = async (scenario, targets) => {
          await b.evaluate(`document.querySelector('[data-scenario=${scenario}]').click(); document.querySelector('[data-target-set=${targets}]').click()`);
          await sleep(300);
          return b.evaluate(read);
        };
        let s = await set('conservative', 'stretch');
        if (w > 600) await b.shot(`${tag}-conservative-stretch`, false);
        if (s.label !== 'Not all selected component targets are reached by 2041.') p.push(`conservative stretch headline: ${s.label}`);
        if (s.value !== '') p.push(`conservative stretch shows a date: ${s.value}`);
        if (!s.sub.includes('Not reached by 2041: Laser (projected late 2046, after the 2041 horizon; extrapolated)')) p.push(`conservative stretch detail: ${s.sub}`);
        if (!(await b.evaluate("getComputedStyle(document.getElementById('th-sub')).display !== 'none'"))) p.push('unreached components are not visible in the headline');
        if (s.markers !== 2 || s.bands !== 0 || s.guide !== 0) p.push(`conservative stretch markers ${s.markers}, bands ${s.bands}, guide ${s.guide}`);
        if (s.lastYear !== '2041') p.push(`conservative axis ends ${s.lastYear}`);
        const laserRow = await b.evaluate("document.querySelector('.tech-panel[data-tech=laser]').innerText");
        if (!laserRow.includes('not by 2041')) p.push('conservative stretch: Laser panel/row does not say "not by 2041"');
        s = await set('conservative', 'nearterm');
        if (s.value !== 'mid 2037' || s.markers !== 3 || s.lastYear !== '2041') p.push(`conservative near-term ${JSON.stringify(s)}`);
        s = await set('aggressive', 'nearterm');
        if (s.value !== 'early 2030' || s.markers !== 3) p.push(`aggressive near-term ${s.value}, ${s.markers} markers`);
        s = await set('aggressive', 'stretch');
        if (s.value !== 'early 2034' || s.markers !== 3) p.push(`aggressive stretch ${s.value}, ${s.markers} markers`);
        s = await set('base', 'stretch');
        if (s.value !== 'mid 2035' || s.markers !== 3 || s.bands !== 1) p.push(`base stretch ${s.value}, ${s.markers} markers, ${s.bands} bands`);
        s = await set('base', 'nearterm');
        if (s.value !== 'mid 2030' || s.markers !== 3 || s.bands !== 1) p.push(`base near-term ${s.value}, ${s.markers} markers, ${s.bands} bands`);
        return p;
      });
      await step('pv-focus', "document.querySelector('[data-focus=pv]').click()", async () => {
        const p = [];
        const right = await b.evaluate("document.querySelectorAll('#composite .right-axis').length");
        if ((right === 1) !== (w > 600)) p.push(`right axis count ${right}`);
        const dim = await b.evaluate("[...document.querySelectorAll('#composite .series.dim')].map((g) => g.dataset.tech).sort().join()");
        if (dim !== 'laser,launch') p.push(`dimmed ${dim}`);
        // Back to All: every curve restored, right axis gone.
        await b.evaluate("document.querySelector('[data-focus=all]').click()");
        await sleep(300);
        if (await b.evaluate("document.querySelectorAll('#composite .series.dim, #composite .right-axis').length")) p.push('All did not restore the full view');
        // Clicking the selected technology again also returns to All.
        await b.evaluate("document.querySelector('[data-focus=launch]').click(); document.querySelector('[data-focus=launch]').click()");
        await sleep(300);
        if (await b.evaluate("document.querySelector('[data-focus=all]').getAttribute('aria-pressed')") !== 'true') p.push('re-clicking a technology did not return to All');
        await b.evaluate("document.querySelector('[data-focus=pv]').click()");
        return p;
      });
      await step('laser-expanded', "document.querySelector('[data-focus=pv]').click(); document.querySelector('[data-tech=laser] .expand-btn').click()", async () => {
        const p = [];
        const href = await b.evaluate("document.querySelector('#detail .detail-head a').href");
        const want = LINKS.laser + (theme === 'ssl' ? '?theme=ssl' : '');
        if (href !== want) p.push(`simulator link ${href}`);
        const open = await b.evaluate("document.querySelectorAll('#detail .detail-grid').length");
        if (open !== 1) p.push(`${open} expanded details`);
        // Target value and production scenario are editable in the expanded controls and drive the composite.
        const before = await b.evaluate("document.querySelector('[data-tech=laser] .stats').innerText");
        await b.evaluate("(() => { const t = document.getElementById('d-target'); t.value = '7'; t.dispatchEvent(new Event('change')); })()");
        await sleep(300);
        await b.evaluate("(() => { const s = document.getElementById('d-scenario'); s.value = 'aggressive'; s.dispatchEvent(new Event('change')); })()");
        await sleep(400);
        const after = await b.evaluate("document.querySelector('[data-tech=laser] .stats').innerText");
        if (!after.includes('$7/W optical') || after === before) p.push('detail target edit did not reach the panel');
        if (await b.evaluate("document.getElementById('scenario-mixed').hidden")) p.push('detail scenario edit did not make the global scenario Mixed');
        if (await b.evaluate("document.querySelector('[data-target-set=custom]').getAttribute('aria-pressed')") !== 'true') p.push('target edit did not switch to Custom');
        const lab = await b.evaluate("document.getElementById('th-label').textContent + '|' + document.getElementById('th-eyebrow').textContent");
        if (!/^(All custom component targets reached|Not all selected component targets are reached within the modeled range\.)\|Custom component milestone$/.test(lab)) p.push(`custom headline ${lab}`);
        const flag = await b.evaluate("[...document.querySelectorAll('#composite .flag-label')].map((t) => t.textContent).join('|')");
        if (w > 600 && !flag.includes('Laser · $7/W optical')) p.push(`composite flag not updated: ${flag}`);
        if (w < 600) {
          const order = await b.evaluate("(() => { const a = document.querySelector('#detail #d-lr').getBoundingClientRect().top; const c = document.querySelector('#detail #chart').getBoundingClientRect().top; return a < c; })()");
          if (!order) p.push('mobile: learning-rate control is below the detail chart');
        }
        return p;
      });
      if (theme === 'standalone' && w > 600) {
        await step('links', null, async () => {
          const p = [];
          for (const id of ['launch', 'pv']) {
            await b.evaluate(`document.querySelector('[data-tech=${id}] .expand-btn').click()`);
            await sleep(400);
            const href = await b.evaluate("document.querySelector('#detail .detail-head a').href");
            if (href !== LINKS[id]) p.push(`${id} link ${href}`);
            if (id === 'launch') {
              // A fractional Launch target typed in the detail ($87.50/kg) reads with cents in its table and summary.
              await b.evaluate("(() => { const t = document.getElementById('d-targetPerKg'); t.value = '87.5'; t.dispatchEvent(new Event('change')); })()");
              await sleep(300);
              const text = await b.evaluate("document.getElementById('detail').innerText");
              if (!text.includes('$87.50/kg')) p.push('Launch detail does not show $87.50/kg');
              if (text.split('Target $87.5/kg').join('').includes('$87.5/kg')) p.push('Launch detail text shows $87.5/kg outside the vendored chart label');
              await b.evaluate("document.querySelector('[data-target-set=nearterm]').click()");
            }
          }
          return p;
        });
      }
      if (w < 600) {
        await step('tooltip', "document.querySelector('[data-tech=laser] .expand-btn').click(); window.scrollTo(0,0)", async () => {
          const r = await b.evaluate("(() => { const s = document.getElementById('composite').getBoundingClientRect(); return { x: s.left + s.width * 0.5, y: s.top + s.height * 0.5 }; })()");
          await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
          await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await sleep(300);
          const t = await b.evaluate("document.getElementById('tooltip').hidden ? '' : document.getElementById('tooltip').innerText");
          const p = [];
          if (!t.includes('Launch') || !t.includes('$')) p.push(`tooltip text "${t}"`);
          const tb = await b.evaluate("(() => { const a = document.getElementById('tooltip').getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth; })()");
          if (!tb) p.push('tooltip outside the viewport');
          return p;
        });
      }
    }
  }
} finally {
  b.close();
}
console.log(failures ? `\n${failures} problem(s)` : '\nAll browser checks passed');
process.exit(failures ? 1 : 0);
