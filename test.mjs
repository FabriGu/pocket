// Verify command: node test.mjs   (Node built-ins only)
// Runs the <script id="logic"> block of each app and asserts on its pure functions.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const here = new URL('.', import.meta.url);
const read = (f, enc = 'utf8') => readFileSync(new URL(f, here), enc);
const plain = x => JSON.parse(JSON.stringify(x)); // objects from the vm have other prototypes

function logic(file) {
  const m = read(file).match(/<script id="logic">([\s\S]*?)<\/script>/);
  assert(m, `${file}: no <script id="logic"> block`);
  const ctx = vm.createContext({ console, TextDecoder });
  vm.runInContext(m[1], ctx, { filename: file });
  return new Proxy({}, { get: (_, name) => vm.runInContext(String(name), ctx) });
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---- repo shape -------------------------------------------------------------
const APPS = ['gym', 'subway', 'tuner', 'clock', 'bikes'];

test('every app exists, is linked from index, cached by sw.js, and installable', () => {
  const index = read('index.html'), sw = read('sw.js');
  for (const a of APPS) {
    assert(existsSync(new URL(`${a}.html`, here)), `${a}.html missing`);
    assert(index.includes(`href="${a}.html"`), `index.html does not link ${a}.html`);
    assert(sw.includes(`'${a}.html'`), `sw.js does not cache ${a}.html`);
    assert(sw.includes(`'icons/${a}.png'`), `sw.js does not cache icons/${a}.png`);
    assert(existsSync(new URL(`icons/${a}.png`, here)), `icons/${a}.png missing`);
    const html = read(`${a}.html`);
    assert(html.includes('apple-mobile-web-app-capable'), `${a}.html: no home-screen meta`);
    assert(html.includes(`href="icons/${a}.png"`), `${a}.html: no apple-touch-icon`);
    assert(html.includes(`register('sw.js')`), `${a}.html: service worker not registered`);
    assert(!/<script[^>]+src=|<link[^>]+stylesheet/.test(html), `${a}.html: external script or stylesheet`);
  }
});

test('every file sw.js precaches exists (one missing file breaks offline for all)', () => {
  const list = read('sw.js').match(/const FILES = \[([\s\S]*?)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  for (const f of list) if (f !== './') assert(existsSync(new URL(f, here)), `sw.js lists ${f}, which does not exist`);
});

test('one visual identity: the base style block is byte-identical in all six pages', () => {
  const base = f => (read(f).match(/<style id="base">[\s\S]*?<\/style>/) || [])[0];
  const ref = base('index.html');
  assert(ref, 'index.html: no <style id="base"> block');
  for (const a of APPS) {
    const html = read(`${a}.html`);
    assert(base(`${a}.html`) === ref, `${a}.html: base style block differs from index.html (see DESIGN.md)`);
    assert(html.includes(`data-app="${a}"`), `${a}.html: no data-app="${a}" on <html>`);
    assert(/prefers-color-scheme: ?dark/.test(html), `${a}.html: no dark theme-color`);
    // Native dialogs look like a web page, and alert() blocks timers: use the sheet and toast.
    assert(!/\b(alert|confirm|prompt)\(/.test(html.replace(/<script id="logic">[\s\S]*?<\/script>/, '')), `${a}.html: uses a native alert/confirm/prompt`);
  }
});

test('launch screens: each app links a light and a dark image that exist', () => {
  for (const a of APPS) {
    const html = read(`${a}.html`);
    for (const t of ['light', 'dark']) {
      assert(html.includes(`href="icons/splash-${a}-${t}.png"`), `${a}.html: no ${t} launch screen link`);
      assert(existsSync(new URL(`icons/splash-${a}-${t}.png`, here)), `icons/splash-${a}-${t}.png missing`);
    }
  }
});

// ---- gym --------------------------------------------------------------------
test('gym: routine is the 4-day split from ROUTINE.md', () => {
  const g = logic('gym.html');
  const r = plain(g.ROUTINE);
  assert.deepEqual(r.map(d => d.name), ['Upper A', 'Lower A', 'Upper B', 'Lower B']);
  assert.deepEqual(r.map(d => d.ex.length), [7, 6, 7, 6]);
  assert.equal(r[0].ex[0].target, '3 × 6–8');
  assert.equal(r[1].ex[5].target, '3 × max (≤20)');
});

const set = (d, ex, w, r, t, day = 'UA') => ({ t, d, day, ex, w, r });
const LOG = [
  set('2026-12-01', 'Back squat', 145, 8, 1, 'LA'), set('2026-12-01', 'Back squat', 145, 8, 2, 'LA'), set('2026-12-01', 'Back squat', 145, 7, 3, 'LA'),
  set('2026-12-05', 'Back squat', 155, 6, 10, 'LA'), set('2026-12-05', 'Back squat', 155, 6, 11, 'LA'),
  set('2026-12-05', 'Smith squat', 90, 10, 12, 'LA'),
];

test('gym: last time is the most recent earlier day, not today', () => {
  const g = logic('gym.html');
  const last = plain(g.lastTime(LOG, 'Back squat', '2026-12-09'));
  assert.equal(last.d, '2026-12-05');
  assert.deepEqual(last.sets.map(g.fmtSet), ['155×6', '155×6']);
  assert.equal(plain(g.lastTime(LOG, 'Back squat', '2026-12-05')).d, '2026-12-01');
  assert.equal(g.lastTime(LOG, 'Back squat', '2026-12-01'), null);
  assert.equal(g.lastTime(LOG, 'Leg press', '2026-12-09'), null);
});

test('gym: a swapped exercise keeps its own history', () => {
  const g = logic('gym.html');
  assert.deepEqual(plain(g.lastTime(LOG, 'Smith squat', '2026-12-09')).sets.map(g.fmtSet), ['90×10']);
});

test('gym: prefill follows last time, then today\'s bumped weight', () => {
  const g = logic('gym.html');
  assert.deepEqual(plain(g.prefill(LOG, 'Back squat', '2026-12-09')), { w: 155, r: 6 });
  assert.deepEqual(plain(g.prefill(LOG, 'Leg press', '2026-12-09')), { w: '', r: '' });
  const today = LOG.concat([set('2026-12-09', 'Back squat', 165, 5, 20, 'LA')]);
  assert.deepEqual(plain(g.prefill(today, 'Back squat', '2026-12-09')), { w: 165, r: 6 });
  // third set today, only two last time: reps fall back to last time's final set
  const two = today.concat([set('2026-12-09', 'Back squat', 165, 5, 21, 'LA')]);
  assert.deepEqual(plain(g.prefill(two, 'Back squat', '2026-12-09')), { w: 165, r: 6 });
});

test('gym: add-weight hint only when every set hit the top of the range', () => {
  const g = logic('gym.html');
  const def = { sets: 3, lo: 6, hi: 8 };
  const sets = (...reps) => ({ d: 'x', sets: reps.map(r => ({ w: 145, r })) });
  assert.equal(g.shouldAddWeight(sets(8, 8, 8), def), true);
  assert.equal(g.shouldAddWeight(sets(8, 8, 7), def), false);
  assert.equal(g.shouldAddWeight(sets(8, 8), def), false);
  assert.equal(g.shouldAddWeight(null, def), false);
});

test('gym: opens on the day after the last one logged, or the one started today', () => {
  const g = logic('gym.html');
  assert.equal(g.nextDay([], '2026-12-09'), 'UA');
  assert.equal(g.nextDay(LOG, '2026-12-09'), 'UB');
  assert.equal(g.nextDay(LOG, '2026-12-05'), 'LA');
  assert.equal(g.nextDay([set('2026-12-08', 'Leg press', 200, 10, 5, 'LB')], '2026-12-09'), 'UA');
});

test('gym: export → import round trip loses nothing and adds nothing twice', () => {
  const g = logic('gym.html');
  const file = JSON.stringify({ app: 'pocket.gym', v: 1, log: LOG });
  const back = plain(g.cleanLog(JSON.parse(file).log));
  assert.deepEqual(back, LOG);
  assert.deepEqual(plain(g.mergeLogs(LOG, back)), LOG);
  assert.equal(g.mergeLogs(LOG.slice(0, 2), back).length, LOG.length);
});

test('gym: import rejects bad files instead of dropping rows', () => {
  const g = logic('gym.html');
  assert.throws(() => g.cleanLog(undefined));
  assert.throws(() => g.cleanLog({}));
  for (const bad of [null, { ...LOG[0], r: 0 }, { ...LOG[0], r: 2.5 }, { ...LOG[0], w: -5 }, { ...LOG[0], w: '145' },
    { ...LOG[0], d: '12/01/2026' }, { ...LOG[0], ex: '' }, { ...LOG[0], t: 'now' }]) {
    assert.throws(() => g.cleanLog([LOG[1], bad]), /set 2 is not valid/);
  }
});

test('gym: import keeps distinct sets, impossible dates and odd names are handled', () => {
  const g = logic('gym.html');
  const a = set('2026-12-01', 'Leg press', 140, 10, 50), b = { ...a, w: 150 };
  assert.equal(g.mergeLogs([a], [b]).length, 2, 'same instant, different weight: both kept');
  assert.equal(g.mergeLogs([a, b], [a, b]).length, 2);
  assert.throws(() => g.cleanLog([{ ...a, d: '2026-02-31' }]), /not valid/);
  assert.throws(() => g.cleanLog([{ ...a, d: '2026-13-01' }]), /not valid/);
  const odd = ['constructor', '__proto__', 'toString'].map((ex, i) => set('2026-12-01', ex, 10, 5, 60 + i));
  assert.equal(g.mergeLogs(odd, odd).length, 3);
  assert.equal(g.sameSet(a, { ...a }), true);
  assert.equal(g.sameSet(a, b), false);
});

test('gym: local date, not UTC', () => {
  const g = logic('gym.html');
  assert.equal(g.ymd(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

// ---- subway -----------------------------------------------------------------
// tests/gtfs-*.bin are real MTA feeds saved 2026-12-09.
const feedFile = f => new Uint8Array(read(f, null));
test('subway: a feed route id named like an Object method passes through as text', () => {
  const s = logic('subway.html');
  assert.equal(s.routeName('constructor'), 'constructor');
  assert.equal(s.routeName('GS'), 'S');
  assert.equal(s.routeName('A'), 'A');
});

const stationText = () => read('subway.html').match(/<script id="stations" type="text\/plain">([\s\S]*?)<\/script>/)[1];

test('subway: station list parses, ids unique, every feed name is real', () => {
  const s = logic('subway.html');
  const st = plain(s.parseStations(stationText()));
  assert.equal(st.length, 496);
  assert.equal(new Set(st.map(x => x.id)).size, 496);
  const feedsOk = new Set(['', 'ace', 'bdfm', 'g', 'jz', 'nqrw', 'l', 'si']);
  for (const x of st) {
    assert(x.name && x.north && x.south && x.routes.length, `station ${x.id} incomplete`);
    assert(x.feeds.length && x.feeds.every(f => feedsOk.has(f)), `station ${x.id} bad feeds`);
  }
  const bedford = st.find(x => x.id === 'L08');
  assert.deepEqual(bedford, { id: 'L08', name: 'Bedford Av', boro: 'Bk', routes: ['L'], feeds: ['l'], north: 'Manhattan', south: 'Outbound' });
  assert.deepEqual(st.find(x => x.id === '127').feeds, ['']);       // Times Sq 1/2/3: the unnamed feed
  // The MTA dataset has these two swapped; the live feed shows 726N continuing to Queens.
  assert.deepEqual([st.find(x => x.id === '726').north, st.find(x => x.id === '726').south], ['Queens', 'Last Stop']);
  assert.equal(s.feedUrl(''), 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs');
  assert.equal(s.feedUrl('l'), 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l');
});

test('subway: search puts names that start with the query first', () => {
  const s = logic('subway.html');
  const st = s.parseStations(stationText());
  const hit = plain(s.searchStations(st, ' bedf ', 5)).map(x => x.name);
  assert.equal(hit[0].startsWith('Bedf'), true);
  assert.equal(s.searchStations(st, '', 5).length, 0);
  assert.equal(s.searchStations(st, 'st', 7).length, 7);
});

for (const [file, routes] of [['tests/gtfs-l.bin', ['L']], ['tests/gtfs-ace.bin', ['A', 'C', 'E', 'H', 'FS']]]) {
  test(`subway: decodes real feed ${file}`, () => {
    const s = logic('subway.html');
    const buf = feedFile(file);
    const feed = plain(s.parseFeed(buf));
    assert(feed.timestamp > 1.7e9 && feed.timestamp < 2.2e9, 'timestamp ' + feed.timestamp);
    assert(feed.arrivals.length > 50, 'only ' + feed.arrivals.length + ' arrivals');
    for (const a of feed.arrivals) {
      assert(routes.includes(a.route), 'unexpected route ' + a.route);
      assert(/^[A-Z0-9]{3}[NS]$/.test(a.stop), 'unexpected stop ' + a.stop);
      assert(Math.abs(a.time - feed.timestamp) < 4 * 3600, 'time far from feed time: ' + a.time);
    }
    // Independent of the decoder: a stop_time_update's stop id sits in the file
    // as the bytes 0x22 0x04 + four characters. Count those with a plain search.
    const raw = (Buffer.from(buf).toString('latin1').match(/"\x04[A-Z0-9]{3}[NS]/g) || []).length;
    assert.equal(feed.arrivals.length, raw, `decoded ${feed.arrivals.length} of ${raw} stop ids`);
  });
}

test('subway: arrivals at a station are split by direction, sorted, capped, future only', () => {
  const s = logic('subway.html');
  const feed = s.parseFeed(feedFile('tests/gtfs-l.bin'));
  const now = feed.timestamp;
  const at = plain(s.arrivalsAt([feed], 'L08', now, 4));
  assert(at.N.length > 0 && at.N.length <= 4 && at.S.length > 0 && at.S.length <= 4, JSON.stringify(at));
  for (const d of ['N', 'S']) {
    assert.deepEqual(at[d].map(a => a.time), at[d].map(a => a.time).sort((a, b) => a - b));
    assert(at[d].every(a => a.route === 'L' && a.time >= now - 30));
  }
  assert.deepEqual(plain(s.arrivalsAt([feed], 'L08', now + 86400, 4)), { N: [], S: [] });
  assert.deepEqual(plain(s.arrivalsAt([feed], '127', now, 4)), { N: [], S: [] });
  const fake = { timestamp: 100, arrivals: [{ route: 'GS', stop: '901N', time: 400 }, { route: '6X', stop: '901N', time: 160 }, { route: '6', stop: '901N', time: 60 }] };
  assert.deepEqual(plain(s.arrivalsAt([fake], '901', 100, 4)).N, [{ route: '6X', time: 160 }, { route: 'S', time: 400 }]);
});

test('subway: minutes floor, never negative', () => {
  const s = logic('subway.html');
  assert.equal(s.minutes(1000 + 119, 1000), 1);
  assert.equal(s.minutes(1000 + 59, 1000), 0);
  assert.equal(s.minutes(990, 1000), 0);
});

test('subway: a cut-off or non-feed download is an error, not empty arrivals', () => {
  const s = logic('subway.html');
  const buf = feedFile('tests/gtfs-l.bin');
  assert.throws(() => s.parseFeed(buf.subarray(0, buf.length - 7)), /cut short/);
  assert.throws(() => s.parseFeed(new TextEncoder().encode('<html><body>503 Service Unavailable</body></html>')));
  assert.throws(() => s.parseFeed(new Uint8Array(0)), /no timestamp/);
});

test('subway: stored pins are checked against the station list', () => {
  const s = logic('subway.html');
  const st = s.parseStations(stationText());
  assert.deepEqual(plain(s.cleanPins(['L08', 'nope', 'L08', 5, '127'], st)), ['L08', '127']);
  assert.deepEqual(plain(s.cleanPins(undefined, st)), []);
});

// ---- tuner ------------------------------------------------------------------
// A plucked-string stand-in: harmonic amplitudes [fundamental, 2nd, 3rd, ...].
function tone(hz, sampleRate, harmonics, n = 4096, phase = 0.3) {
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    harmonics.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * hz * (k + 1) * i / sampleRate + phase * (k + 1)); });
    buf[i] = 0.2 * v;
  }
  return buf;
}

test('tuner: finds every open string within 2 cents, at both phone sample rates', () => {
  const t = logic('tuner.html');
  for (const sr of [48000, 44100]) for (const [name, hz] of plain(t.STRINGS)) {
    // pure, bright, weak fundamental, and second harmonic 5x the fundamental (a phone mic on a low string)
    for (const shape of [[1], [1, 0.6, 0.4, 0.2], [0.3, 1, 0.5, 0.3], [0.2, 1], [0.2, 1, 0.5]]) {
      const got = t.detectPitch(tone(hz, sr, shape), sr);
      const off = t.cents(got, hz);
      assert(Math.abs(off) < 2, `${name} @${sr} ${JSON.stringify(shape)}: got ${got.toFixed(2)} Hz (${off.toFixed(1)} cents)`);
    }
  }
});

test('tuner: a string 20 cents flat reads flat, not in tune', () => {
  const t = logic('tuner.html');
  const hz = 110 * Math.pow(2, -20 / 1200);
  const r = plain(t.reading(t.detectPitch(tone(hz, 48000, [1, 0.6, 0.4]), 48000), -1));
  assert.equal(r.name, 'A2');
  assert(Math.abs(r.cents + 20) < 2, 'cents ' + r.cents);
  assert.equal(r.ok, false);
  assert.equal(plain(t.reading(110.1, -1)).ok, true);
});

test('tuner: silence and noise give no note', () => {
  const t = logic('tuner.html');
  assert.equal(t.detectPitch(new Float32Array(4096), 48000), 0);
  assert.equal(t.detectPitch(tone(110, 48000, [1]).map(v => v * 0.01), 48000), 0);   // below the gate
  let seed = 7;
  const noise = Float32Array.from({ length: 4096 }, () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824 - 1) * 0.3);
  assert.equal(t.detectPitch(noise, 48000), 0);
});

test('tuner: locked string is measured even when another is closer', () => {
  const t = logic('tuner.html');
  assert.equal(plain(t.reading(100, -1)).name, 'A2');
  const r = plain(t.reading(100, 0));
  assert.equal(r.name, 'E2');
  assert(r.cents > 300);
  assert.equal(t.median([5, 1, 9]), 5);
});

// ---- chess clock ------------------------------------------------------------
test('clock: first tap starts the other side, turns switch, increment is added', () => {
  const k = logic('clock.html');
  let c = k.newClock(3, 2);
  assert.deepEqual(plain(c.left), [180000, 180000]);
  c = k.tick(c, 5000);
  assert.deepEqual(plain(c.left), [180000, 180000], 'nothing runs before the first tap');
  c = k.press(c, 0);                       // top taps: bottom's clock starts, no increment yet
  assert.equal(c.turn, 1);
  assert.deepEqual(plain(c.left), [180000, 180000]);
  c = k.tick(c, 4000);
  assert.deepEqual(plain(c.left), [180000, 176000]);
  c = k.press(c, 0);                       // not top's turn: ignored
  assert.equal(c.turn, 1);
  c = k.press(c, 1);                       // bottom moves: +2 s, top's clock runs
  assert.equal(c.turn, 0);
  assert.deepEqual(plain(c.left), [180000, 178000]);
  assert.deepEqual(plain(c.moves), [0, 1]);
});

test('clock: flag falls at zero and freezes the game', () => {
  const k = logic('clock.html');
  let c = k.press(k.newClock(1, 0), 1);    // top to move
  c = k.tick(c, 59900);
  assert.equal(c.flag, -1);
  c = k.tick(c, 500);
  assert.equal(c.flag, 0);
  assert.equal(c.left[0], 0);
  const frozen = plain(k.tick(k.press(c, 0), 1000));
  assert.deepEqual(frozen, plain(c));
});

test('clock: time format', () => {
  const k = logic('clock.html');
  assert.equal(k.fmt(300000), '5:00');
  assert.equal(k.fmt(299001), '5:00');
  assert.equal(k.fmt(60000), '1:00');
  assert.equal(k.fmt(3909000), '1:05:09');
  assert.equal(k.fmt(19950), '20.0');
  assert.equal(k.fmt(9440), '9.5');
  assert.equal(k.fmt(0), '0.0');
});

// ---- bikes ------------------------------------------------------------------
const INFO = { data: { stations: [
  { station_id: 'a', name: 'Bedford Av & N 7 St', lat: 40.7172, lon: -73.9566 },
  { station_id: 'b', name: 'Broadway & W 41 St', lat: 40.7551, lon: -73.9866 },
  { station_id: 'c', name: 'N 6 St & Bedford Av', lat: 40.7175, lon: -73.9583 },
  { station_id: 'd', name: 'Not installed', lat: 40.7173, lon: -73.9567 },
  { station_id: 'e', name: 'No status row', lat: 40.7173, lon: -73.9567 },
  { station_id: 'f', name: 'bad row', lat: 'x', lon: -73.9 },
] } };
const STATUS = { data: { stations: [
  { station_id: 'a', num_bikes_available: 7, num_ebikes_available: 2, num_docks_available: 11, is_installed: 1, is_renting: 1, is_returning: 1 },
  { station_id: 'b', num_bikes_available: 0, num_ebikes_available: 0, num_docks_available: 30, is_installed: 1, is_renting: 1, is_returning: 1 },
  { station_id: 'c', num_bikes_available: 5, num_ebikes_available: 1, num_docks_available: 9, is_installed: 1, is_renting: 0, is_returning: 0 },
  { station_id: 'd', num_bikes_available: 3, num_docks_available: 3, is_installed: 0, is_renting: 0, is_returning: 0 },
] } };

test('bikes: status is joined to stations; e-bikes are split out; closed stations offer nothing', () => {
  const b = logic('bikes.html');
  const info = b.compactInfo(INFO);
  assert.equal(info.length, 5, 'row without coordinates is dropped');
  const st = plain(b.joinStatus(info, STATUS));
  assert.deepEqual(st.map(s => s.id), ['a', 'b', 'c']);
  assert.deepEqual([st[0].bikes, st[0].ebikes, st[0].docks, st[0].off], [5, 2, 11, false]);
  assert.deepEqual([st[2].bikes, st[2].ebikes, st[2].docks, st[2].off], [0, 0, 0, true]);
});

test('bikes: nearest first, with believable distances', () => {
  const b = logic('bikes.html');
  const st = b.joinStatus(b.compactInfo(INFO), STATUS);
  const near = plain(b.nearest(st, 40.7171, -73.9565, 2));
  assert.deepEqual(near.map(s => s.id), ['a', 'c']);
  assert(near[0].dist > 5 && near[0].dist < 30, 'a is ' + near[0].dist + ' m');
  // Times Sq to Union Sq is about 2.3 km
  const d = b.distM(40.7553, -73.9875, 40.7359, -73.9906);
  assert(d > 2100 && d < 2250, 'distance ' + d);
  const o = b.offsetM(40.7171, -73.9565, 40.7181, -73.9565);
  assert(Math.abs(o.x) < 0.01 && o.y > 100 && o.y < 120, 'north offset ' + JSON.stringify(o));
});

test('bikes: saved station info drops null and wrong-shaped rows', () => {
  const b = logic('bikes.html');
  const ok = ['1', 'A St', 40.7, -74];
  assert.deepEqual(plain(b.validInfo([null, ok, [2, 'x', 1, 1], ['3', 'B', 'n', 1], 'junk'])), [ok]);
  assert.deepEqual(plain(b.validInfo(null)), []);
});

test('bikes: a wrong-shaped download is an error, not an empty map', () => {
  const b = logic('bikes.html');
  assert.throws(() => b.compactInfo({ error: 'rate limited' }), /expected format/);
  assert.throws(() => b.joinStatus([], {}), /expected format/);
  // an empty catalog must not replace the saved one
  assert.throws(() => b.compactInfoNonEmpty({ data: { stations: [{ station_id: 1 }] } }), /empty/);
});

test('bikes: search, distance text, colour level', () => {
  const b = logic('bikes.html');
  const st = b.joinStatus(b.compactInfo(INFO), STATUS);
  assert.deepEqual(plain(b.searchByName(st, 'bedford', 9)).map(s => s.id), ['a', 'c']);
  assert.equal(b.searchByName(st, ' ', 9).length, 0);
  assert.equal(b.fmtDist(184), '180 m');
  assert.equal(b.fmtDist(1260), '1.3 km');
  assert.deepEqual([0, 1, 3, 4, 20].map(b.level), [0, 1, 1, 2, 2]);
});

// ---- run --------------------------------------------------------------------
let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e.message).split('\n').join('\n     ')); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
