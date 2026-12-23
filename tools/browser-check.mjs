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
  // v1.1.1 terminology: none of the replaced terms appear outside Model details (which explains the mapping).
  const clone = document.querySelector('main').cloneNode(true);
  clone.querySelector('#model-details')?.remove();
  const words = clone.textContent + [...document.querySelectorAll('[aria-label]')].map((n) => n.getAttribute('aria-label')).join(' ');
  for (const old of ['How sure', 'Production scenario', 'Conservative', 'Aggressive', "Wright's Law", 'Experience doublings', 'Target first', 'Target cost', 'Target $', 'cumulative experience', 'Calendar', 'Targets']) {
    if (words.includes(old)) problems.push('old term shown: ' + old);
  }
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

// Phones (v1.3.0): the four primary control groups visible, all cards collapsed, comfortable
// touch targets, and each component's date under the milestone summary.
const MOBILE_OVERVIEW = `(() => {
  const p = [];
  const vis = (el) => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden';
  for (const [name, sel] of [['Show', '.tech-seg'], ['Cost milestones', '#target-seg'], ['Horizontal axis', '[aria-labelledby=lbl-axis]'], ['Production rate', '#scenario-seg']]) {
    const el = document.querySelector(sel);
    if (!vis(el)) p.push(name + ' controls not visible');
    for (const btn of el.querySelectorAll('button')) {
      const r = btn.getBoundingClientRect();
      if (r.height < 44) p.push(name + ' button "' + btn.textContent.trim() + '" is ' + Math.round(r.height) + 'px tall');
      if (btn.scrollWidth > btn.clientWidth + 1) p.push(name + ' button "' + btn.textContent.trim() + '" truncated');
      if (r.left < 0 || r.right > innerWidth) p.push(name + ' button "' + btn.textContent.trim() + '" outside the viewport');
    }
  }
  if (document.querySelectorAll('.row-summary[aria-expanded=true]').length || !document.getElementById('detail').hidden) p.push('a component is expanded on load');
  for (const row of document.querySelectorAll('.row-summary')) {
    if (!vis(row) || row.getBoundingClientRect().height < 44) p.push('card button too small or hidden');
    if (!/How likely [>0-9]/.test(row.innerText) || !/·/.test(row.innerText)) p.push('card summary incomplete: ' + row.innerText.replace(/\\n/g, ' | '));
  }
  const dates = [...document.querySelectorAll('#th-dates li')].map((li) => li.innerText.replace(/\\s+/g, ' ').trim());
  if (dates.length !== 3 || !vis(document.getElementById('th-dates'))) p.push('component dates under the summary: ' + dates.join(' / '));
  return p;
})()`;

const cardTap = (id) => `document.querySelector('.tech-panel[data-tech=${id}] .row-summary').click()`;
// One expanded component at a time, opened directly under its card; the tapped card stays put on
// screen; values edited in a collapsed component are kept.
async function mobileAccordion() {
  const p = [];
  const read = "({ open: [...document.querySelectorAll('.row-summary[aria-expanded=true]')].map((r) => r.closest('.tech-panel').dataset.tech).join(), under: document.getElementById('detail').previousElementSibling?.dataset.tech ?? '' })";
  await b.evaluate(cardTap('launch')); await sleep(500);
  let s = await b.evaluate(read);
  if (s.open !== 'launch' || s.under !== 'launch') p.push(`after opening Launch: ${JSON.stringify(s)}`);
  // Laser is below Launch's open analysis: bring it on screen, tap it, and it must not move.
  await b.evaluate("document.querySelector('.tech-panel[data-tech=laser]').scrollIntoView({ block: 'center' })");
  await sleep(200);
  const before = await b.evaluate("document.querySelector('.tech-panel[data-tech=laser]').getBoundingClientRect().top");
  await b.evaluate(cardTap('laser')); await sleep(500);
  const after = await b.evaluate("document.querySelector('.tech-panel[data-tech=laser]').getBoundingClientRect().top");
  if (Math.abs(after - before) > 2) p.push(`Laser card moved ${Math.round(after - before)}px when Launch collapsed`);
  s = await b.evaluate(read);
  if (s.open !== 'laser' || s.under !== 'laser') p.push(`after opening Laser: ${JSON.stringify(s)}`);
  const kept = await b.evaluate("document.getElementById('d-target').value + '|' + document.getElementById('d-scenario').value");
  if (kept !== '7|aggressive') p.push(`Laser values not kept across collapse/expand: ${kept}`);
  if (await b.evaluate("document.querySelector('#detail .advanced-inputs')?.open !== false")) p.push('Advanced inputs not collapsed by default');
  await b.evaluate(cardTap('laser')); await sleep(400);
  if (!(await b.evaluate("document.getElementById('detail').hidden"))) p.push('tapping the open card did not collapse it');
  await b.evaluate(cardTap('laser')); await sleep(400);
  return p;
}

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
        if (label !== 'All near-term cost milestones reached') p.push(`headline label ${label}`);
        const pressed = await b.evaluate("[...document.querySelectorAll('[aria-pressed=true]')].map((x) => x.textContent.trim()).join('|')");
        for (const want of ['Year', 'Medium', 'All', 'Near-term']) if (!pressed.split('|').includes(want)) p.push(`${want} not selected on load (${pressed})`);
        // Sliders take their technology colour in both themes.
        const accents = await b.evaluate("['launch','pv','laser'].map((id) => getComputedStyle(document.getElementById('lr-' + id)).accentColor === getComputedStyle(document.querySelector('.tech-panel[data-tech=' + id + ']')).getPropertyValue('--series').trim() || getComputedStyle(document.getElementById('lr-' + id)).accentColor)");
        const want = await b.evaluate("['launch','pv','laser'].map((id) => { const d = document.createElement('div'); d.style.color = getComputedStyle(document.documentElement).getPropertyValue('--c-' + id); document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })");
        const got = await b.evaluate("['launch','pv','laser'].map((id) => getComputedStyle(document.getElementById('lr-' + id)).accentColor)");
        if (got.join() !== want.join()) p.push(`slider colours ${got.join(' / ')} (want ${want.join(' / ')})`);
        void accents;
        // Cost milestones ⓘ: opens a note inside the viewport; Escape closes it.
        if (w > 600) {
          await b.evaluate("document.querySelector('#lbl-targets').parentNode.querySelector('.info-btn').click()");
          const pop = await b.evaluate("(() => { const n = document.querySelector('#lbl-targets').parentNode.querySelector('.info-pop'); const r = n.getBoundingClientRect(); return { shown: !n.hidden, inside: r.left >= 0 && r.right <= innerWidth, text: n.textContent }; })()");
          if (!pop.shown || !pop.inside || !pop.text.startsWith('Illustrative cost thresholds')) p.push(`milestones info ${JSON.stringify(pop)}`);
          await b.shot(`${tag}-info`, false);
          await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
          if (!(await b.evaluate("document.querySelector('#lbl-targets').parentNode.querySelector('.info-pop').hidden"))) p.push('Escape did not close the info note');
        }
        // Production rate ⓘ: a comparison table from the presets, Medium highlighted for each
        // technology, inside the viewport; desktop opens on hover and closes on moving away; a
        // second click or tap closes it.
        const RP = "document.querySelector('#lbl-scenario').parentNode";
        const rstate = `(() => { const n = ${RP}.querySelector('.info-pop'); const r = n.getBoundingClientRect(); return { shown: !n.hidden && r.width > 0, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 400, cells: n.querySelectorAll('.rate-table td').length, active: [...n.querySelectorAll('td.active')].map((c) => c.dataset.tech + ':' + c.dataset.col).join(), text: n.textContent }; })()`;
        if (w > 600) {
          const c = await b.evaluate(`(() => { const r = ${RP}.querySelector('.info-btn').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
          await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c[0], y: c[1] });
          await sleep(150);
          if (!(await b.evaluate(rstate)).shown) p.push('rate info did not open on hover');
          await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: h - 5 });
          await sleep(150);
          if ((await b.evaluate(rstate)).shown) p.push('rate info did not close when the mouse moved away');
        }
        await b.evaluate(`${RP}.querySelector('.info-btn').click()`);
        const rpop = await b.evaluate(rstate);
        if (!rpop.shown || !rpop.inside || rpop.cells !== 24 || rpop.active !== 'launch:base,launch:base,pv:base,pv:base,pv:base,laser:base,laser:base,laser:base' || !rpop.text.includes('1,050 MW') || !rpop.text.includes('100,000')) p.push(`rate info ${JSON.stringify(rpop)}`);
        await b.shot(`${tag}-rate-info`, false);
        await b.evaluate(`${RP}.querySelector('.info-btn').click()`);
        if ((await b.evaluate(rstate)).shown) p.push('rate info did not close on a second click');
        if (w > 600) {
          // Keyboard: focus the icon, Enter opens, Escape closes with focus kept on the icon.
          await b.evaluate(`${RP}.querySelector('.info-btn').focus()`);
          await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 });
          await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
          await sleep(100);
          if (!(await b.evaluate(rstate)).shown) p.push('rate info did not open with Enter');
          await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
          if ((await b.evaluate(rstate)).shown || !(await b.evaluate(`document.activeElement === ${RP}.querySelector('.info-btn')`))) p.push('Escape did not close the rate info or lost focus');
        } else {
          // Touch: tap opens, a second tap closes, a tap elsewhere closes.
          const tap = async (x, y) => {
            await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
            await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await sleep(200);
          };
          const c = await b.evaluate(`(() => { const r = ${RP}.querySelector('.info-btn').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
          await tap(c[0], c[1]);
          if (!(await b.evaluate(rstate)).shown) p.push('rate info did not open on tap');
          await tap(c[0], c[1]);
          if ((await b.evaluate(rstate)).shown) p.push('rate info did not close on a second tap');
          await tap(c[0], c[1]);
          await tap(20, 60);
          if ((await b.evaluate(rstate)).shown) p.push('rate info did not close on a tap elsewhere');
        }
        if (await b.evaluate("document.querySelectorAll('#composite .right-axis').length")) p.push('right axis shown with All');
        if ((await b.evaluate("document.querySelectorAll('#composite .target-marker').length")) !== 3) p.push('expected three near-term target markers'); if ((await b.evaluate("document.querySelectorAll('#composite .milestone-band').length")) !== 1) p.push('near-term: expected one shared 2030 milestone band');
        if (w < 600) p.push(...await b.evaluate(MOBILE_OVERVIEW));
        const caps = await b.evaluate("document.querySelectorAll('#composite .end-cap').length");
        if (caps !== 0) p.push(`${caps} endpoint caps`);
        // Curves start and end where their models do: Launch and PV at 2027, Laser at 2028; Launch at 2041,
        // PV late 2040, Laser early 2040 (Medium). Bands start and end with their curves.
        const geo = await b.evaluate(`(() => {
          const svg = document.getElementById('composite');
          const xs = (d) => [...d.matchAll(/[ML]([0-9.]+),/g)].map((m) => +m[1]);
          const year = (px) => { const t = [...svg.querySelectorAll('.year-label')]; const a = t[0], z = t.at(-1); const x0 = +a.getAttribute('x'), x1 = +z.getAttribute('x'); return +a.textContent + (px - x0) / (x1 - x0) * (+z.textContent - +a.textContent); };
          return Object.fromEntries([...svg.querySelectorAll('.series')].map((g) => {
            const m = xs(g.querySelector('.median').getAttribute('d')); const band = xs(g.querySelector('.band-outer').getAttribute('d'));
            return [g.dataset.tech, { start: year(Math.min(...m)), end: year(Math.max(...m)), bandStart: year(Math.min(...band)), bandEnd: year(Math.max(...band)) }];
          }));
        })()`);
        const close = (a, b2, tol = 0.05) => Math.abs(a - b2) <= tol;
        // Space PV and Laser ranges are extended to reach 2041 (v1.2.0).
        const expect = { launch: [2027, 2041], pv: [2027, 2041], laser: [2028, 2041] };
        for (const [id, [s0, e0]] of Object.entries(expect)) {
          const g = geo[id];
          if (!close(g.start, s0) || !close(g.end, e0)) p.push(`${id} curve ${g.start.toFixed(2)}–${g.end.toFixed(2)} (want ${s0}–${e0})`);
          if (!close(g.bandStart, g.start, 0.01) || !close(g.bandEnd, g.end, 0.01)) p.push(`${id} band ${g.bandStart.toFixed(2)}–${g.bandEnd.toFixed(2)} does not match its curve`);
        }
        const note = await b.evaluate("document.getElementById('composite-note').textContent");
        if (!note.includes('Year ticks mark January 1') || !note.includes('Laser starts in 2028')) p.push(`chart note: ${note}`);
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
        if (v !== 'mid 2035|All stretch cost milestones reached') p.push(`stretch headline ${v}`);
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
        if (s.label !== 'Not all selected cost milestones are reached by 2041.') p.push(`conservative stretch headline: ${s.label}`);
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
        // High: every curve now reaches the 2041 edge (Space PV and Laser ranges extended).
        const edge = await b.evaluate("(() => { const svg = document.getElementById('composite'); const x41 = +[...svg.querySelectorAll('.year-label')].at(-1).getAttribute('x'); return [...svg.querySelectorAll('.series')].map((g) => [g.dataset.tech, x41 - Math.max(...[...g.querySelector('.median').getAttribute('d').matchAll(/[ML]([0-9.]+),/g)].map((m) => +m[1]))]); })()");
        for (const [id, gap] of edge) if (gap > 2) p.push(`High: ${id} curve ends ${gap.toFixed(0)}px before 2041`);
        if (w > 600) await b.shot(`${tag}-high`, false);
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
      await step('laser-expanded', "document.querySelector('[data-focus=pv]').click(); (() => { const p = document.querySelector('.tech-panel[data-tech=laser]'); const r = p.querySelector('.row-summary'); (r.offsetParent ? r : p.querySelector('.expand-btn')).click(); })()", async () => {
        const p = [];
        const href = await b.evaluate("document.querySelector('#detail .detail-head a').href");
        const want = LINKS.laser + (theme === 'ssl' ? '?theme=ssl' : '');
        if (href !== want) p.push(`simulator link ${href}`);
        const diff = await b.evaluate("document.querySelector('#detail .range-diff')?.textContent ?? ''");
        if (!diff.startsWith('This dashboard runs each range to at least January 1, 2041')) p.push(`range note under the simulator link: "${diff}"`);
        const laserPanel = await b.evaluate("document.querySelector('.tech-panel[data-tech=laser] .stats').innerText");
        if (!laserPanel.includes('$2.85/W optical (by 2041)') || !laserPanel.includes('by 1.5 GW')) p.push(`Laser panel at Medium: ${laserPanel.replace(/\\n/g, ' | ')}`);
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
        if (!/^(All custom cost milestones reached|Not all selected cost milestones are reached by 2041\.)\|Custom component milestone$/.test(lab)) p.push(`custom headline ${lab}`);
        const flag = await b.evaluate("[...document.querySelectorAll('#composite .flag-label')].map((t) => t.textContent).join('|')");
        if (w > 600 && !flag.includes('Laser · $7/W optical')) p.push(`composite flag not updated: ${flag}`);
        if (w < 600) {
          const order = await b.evaluate("(() => { const a = document.querySelector('#detail #d-lr').getBoundingClientRect().top; const c = document.querySelector('#detail #chart').getBoundingClientRect().top; return a < c; })()");
          if (!order) p.push('mobile: learning-rate control is below the detail chart');
          p.push(...await mobileAccordion());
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
              if (text.split('Threshold $87.5/kg').join('').includes('$87.5/kg')) p.push('Launch detail text shows $87.5/kg outside the vendored chart label');
              await b.evaluate("document.querySelector('[data-target-set=nearterm]').click()");
            }
          }
          return p;
        });
      }
      {
        // Launch detail: Log–log by default; Linear opens on Early launches (1–1,024) and switches to Full range.
        await step('launch-linear', "(() => { const e = document.querySelector('[data-tech=launch] .expand-btn'); if (e.getAttribute('aria-expanded') !== 'true') e.click(); })()", async () => {
          const p = [];
          const seg = () => b.evaluate("(() => { const s = document.querySelector('#detail .range-seg'); return s ? { hidden: s.hidden, pressed: [...s.querySelectorAll('[aria-pressed=true]')].map((x) => x.textContent).join() } : null; })()");
          const maxTick = "Math.max(...[...document.querySelectorAll('#chart .tick-label')].filter((t) => +t.getAttribute('y') > 100 && t.getAttribute('text-anchor') === 'middle' && /^[0-9,.]+k?$/.test(t.textContent)).map((t) => { const s = t.textContent.replace(/,/g, ''); return s.endsWith('k') ? +s.slice(0, -1) * 1000 : +s; }))";
          const s0 = await seg();
          if (!s0 || !s0.hidden) p.push('range toggle visible in Log–log');
          await b.evaluate("[...document.querySelectorAll('#detail .chart-head button')].find((x) => x.textContent === 'Linear').click()");
          await sleep(400);
          const s1 = await seg();
          if (s1.hidden || s1.pressed !== 'Early launches') p.push(`linear range toggle ${JSON.stringify(s1)}`);
          const early = await b.evaluate(maxTick);
          if (!(early <= 1024 && early >= 800)) p.push(`early range max tick ${early}`);
          const note = await b.evaluate("document.querySelector('#detail .range-note').textContent");
          if (!note.startsWith('Showing launches 1–1,024 of 50,000.')) p.push(`range note "${note}"`);
          if ((await b.evaluate("document.querySelectorAll('#chart .target-marker').length")) !== 1) p.push('early range: $100/kg marker (launch 682) not shown');
          await b.shot(`${tag}-launch-linear-early`, w < 600);
          await b.evaluate("[...document.querySelectorAll('#detail .range-seg button')].find((x) => x.textContent === 'Full range').click()");
          await sleep(400);
          const full = await b.evaluate(maxTick);
          if (!(full >= 40000)) p.push(`full range max tick ${full}`);
          if (await b.evaluate("document.querySelector('#detail .range-note').textContent")) p.push('range note shown in Full range');
          await b.shot(`${tag}-launch-linear-full`, w < 600);
          // Stretch $35/kg is first reached at launch 13,349: in Early launches the marker is not drawn and the note says why.
          await b.evaluate("document.querySelector('[data-target-set=stretch]').click()");
          await sleep(300);
          await b.evaluate("[...document.querySelectorAll('#detail .range-seg button')].find((x) => x.textContent === 'Early launches').click()");
          await sleep(400);
          if (await b.evaluate("document.querySelectorAll('#chart .target-marker').length")) p.push('early range: marker drawn for a threshold beyond 1,024');
          const n2 = await b.evaluate("document.querySelector('#detail .range-note').textContent");
          if (!n2.includes('first reached at launch 13,349, beyond this range')) p.push(`stretch range note "${n2}"`);
          const sure = await b.evaluate("document.getElementById('detail').innerText");
          for (const want of ['How likely is this?', 'Probability of reaching the cost threshold', 'Threshold first reached', 'Production rate (launch cadence)', 'Cost threshold ($/kg)']) if (!sure.includes(want)) p.push(`Launch detail missing "${want}"`);
          await b.evaluate("document.querySelector('[data-target-set=nearterm]').click(); [...document.querySelectorAll('#detail .chart-head button')].find((x) => x.textContent === 'Log–log').click()");
          await sleep(300);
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
  for (const theme of ['standalone', 'ssl']) {
    for (const w of [320, 375, 430]) {
      const tag = `${theme}-${w}`;
      await b.load(`${base}?theme=${theme}&dev=0`, w, 844);
      b.errors.length = 0;
      const p = [...await b.evaluate(CHECK), ...await b.evaluate(MOBILE_OVERVIEW)];
      await b.shot(`${tag}-overview`, true);
      await b.evaluate("document.querySelector('#lbl-scenario').parentNode.querySelector('.info-btn').click()");
      await sleep(200);
      const pop = await b.evaluate("(() => { const n = document.querySelector('#lbl-scenario').parentNode.querySelector('.info-pop'); const r = n.getBoundingClientRect(); const t = n.querySelector('table'); return { shown: !n.hidden && r.width > 0, inside: r.left >= 0 && r.right <= innerWidth, fits: t.scrollWidth <= n.clientWidth, wide: r.width >= innerWidth * 0.8 }; })()");
      if (!pop.shown || !pop.inside || !pop.fits || !pop.wide) p.push(`rate popover ${JSON.stringify(pop)}`);
      await b.shot(`${tag}-rate-info`, false);
      await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      for (const id of ['launch', 'pv', 'laser']) {
        await b.evaluate(cardTap(id)); await sleep(700);
        p.push(...(await b.evaluate(CHECK)).map((x) => `${id} expanded: ${x}`));
        if (id === 'laser') await b.shot(`${tag}-laser-expanded`, true);
      }
      await b.evaluate(cardTap('laser')); await sleep(300);
      const errs = [...b.errors];
      if (errs.length) p.push('console/exception: ' + errs.join(' | '));
      report(`${tag} phone`, p);
    }
  }
} finally {
  b.close();
}
console.log(failures ? `\n${failures} problem(s)` : '\nAll browser checks passed');
process.exit(failures ? 1 : 0);
