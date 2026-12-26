// SPDX-License-Identifier: MIT
// Layer-0 tests for parts/app: six-socket plug lifecycle, guard failure behavior, and evidence collection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connect, counts, ordered, type Events, type Plug, type Socket } from './index.ts';

const PORTS = { now: () => 42, random: () => 'unique', report: () => {} };

test('one plug reaches every socket in order and is absent when removed', () => {
  const calls: string[] = [];
  const events: Events = {
    action: { phase: 'before', kinds: [] },
    answer: 'text',
    outside: 'message',
    job: { name: 'copy', outcome: 'ok' },
    trouble: { source: 'server' },
    version: { phase: 'start', version: '1' },
  };
  const plug: Plug = {
    id: 'probe',
    does: { en: 'Probe', vi: 'Thu' },
    guard: false,
    evidence: () => [],
    sockets: Object.fromEntries(Object.keys(events).map((key) => [key, () => { calls.push(key); }])),
  };
  for (const set of [[plug], []]) {
    const app = connect(set, PORTS);
    for (const key of Object.keys(events) as Socket[]) app.run(key, events[key]);
    assert.equal(app.describe().length, set.length);
  }
  assert.deepEqual(calls, Object.keys(events));
});

test('guard plugs fail closed while non-guard plugs report faults and keep answers flowing', () => {
  const reports: string[] = [];
  const bad: Plug = {
    id: 'probe',
    does: { en: 'Probe', vi: 'Thu' },
    guard: false,
    evidence: () => [],
    sockets: { answer() { throw new Error('broken'); } },
  };
  for (const guard of [false, true]) {
    const app = connect([{ ...bad, guard }], { ...PORTS, report: (id) => { reports.push(id); } });
    for (let n = 0; n < 2; n++) {
      if (guard) assert.throws(() => app.run('answer', 'a'), /broken/);
      else assert.equal(app.run('answer', 'a'), 'a');
    }
  }
  assert.deepEqual(reports, ['probe', 'probe', 'probe']);
});

test('ordered sorts plugs by id and counts DDL is present', () => {
  const a: Plug = { id: 'z-guard', does: { en: 'G', vi: 'G' }, guard: true, evidence: () => [], sockets: { answer: (v) => v } };
  const b: Plug = { id: 'a-obs', does: { en: 'O', vi: 'O' }, guard: false, evidence: () => [], sockets: { answer: (v) => v } };
  const list = ordered([a, b]);
  assert.equal(list[0]?.id, 'a-obs');
  assert.equal(list[1]?.id, 'z-guard');
  assert.match(counts, /CREATE TABLE/i);
});
