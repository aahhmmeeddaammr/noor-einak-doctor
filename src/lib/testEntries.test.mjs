import assert from 'node:assert/strict';
import test from 'node:test';
import { filterEntries, getTestEntries } from './testEntries.ts';

const OCT = ['OCT Scan'];

test('merges a test with its approved record and keeps every attachment', () => {
  const tests = [{ _id: 't1', testType: 'OCT Scan', status: 'approved', eye: 'Both', testDate: '2026-05-02T00:00:00.000Z', attachments: [{ url: 'a.png', type: 'image/png' }, { url: 'b.pdf', type: 'application/pdf' }] }];
  const records = [{ _id: 'r1', medicalTestId: 't1', testType: 'OCT Scan', eye: 'Both', testDate: '2026-05-02T00:00:00.000Z', fileUrl: 'a.png', fileType: 'image/png', doctorNotes: 'Stable' }];
  const entries = getTestEntries(records, tests, OCT);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].files.length, 2);
  assert.equal(entries[0].doctorNotes, 'Stable');
  assert.equal(entries[0].status, 'approved');
});

test('shows pending and rejected tests, ignores other test types', () => {
  const tests = [
    { _id: 'p', testType: 'OCT Scan', status: 'pending_review', eye: 'Left', testDate: '2026-05-03' },
    { _id: 'x', testType: 'OCT Scan', status: 'rejected', eye: 'Right', testDate: '2026-05-04' },
    { _id: 'o', testType: 'Visual Acuity', status: 'approved', eye: 'Right', testDate: '2026-05-04' },
  ];
  const entries = getTestEntries([], tests, OCT);
  assert.deepEqual(entries.map((e) => e.id).sort(), ['p', 'x']);
});

test('filters by eye, status and sorts by date', () => {
  const entries = getTestEntries([], [
    { _id: 'a', testType: 'OCT Scan', status: 'approved', eye: 'Right', testDate: '2026-05-01' },
    { _id: 'b', testType: 'OCT Scan', status: 'approved', eye: 'Left', testDate: '2026-05-02' },
    { _id: 'c', testType: 'OCT Scan', status: 'pending_review', eye: 'Both', testDate: '2026-05-03' },
  ], OCT);
  const base = { eye: 'both', period: 'all', status: 'all', sort: 'newest' };
  assert.deepEqual(filterEntries(entries, base).map((e) => e.id), ['c', 'b', 'a']);
  assert.deepEqual(filterEntries(entries, { ...base, eye: 'od' }).map((e) => e.id), ['c', 'a']);
  assert.deepEqual(filterEntries(entries, { ...base, status: 'pending_review', sort: 'oldest' }).map((e) => e.id), ['c']);
});

test('reads pachymetry values from the note when they were not stored as numbers', () => {
  const tests = [{ _id: 'p1', testType: 'Pachymetry Test', status: 'pending_review', eye: 'Left', testDate: '2026-10-07', description: 'Corneal Thickness: OS: 5555 µm' }];
  const [entry] = getTestEntries([], tests, ['Pachymetry Test']);
  assert.equal(entry.cctOS, 5555);
  assert.equal(entry.cctOD, null);
  assert.equal(entry.readingsFromNote, true);
});

test('stored numeric readings win over the note, and other test types are untouched', () => {
  const stored = getTestEntries([], [{ _id: 'p2', testType: 'Pachymetry Test', status: 'approved', testDate: '2026-10-07', cctOD: 540, description: 'OD: 999' }], ['Pachymetry Test'])[0];
  assert.equal(stored.cctOD, 540);
  assert.equal(stored.readingsFromNote, false);
  const oct = getTestEntries([], [{ _id: 'o1', testType: 'OCT Scan', status: 'approved', testDate: '2026-10-07', description: 'OD: 300' }], ['OCT Scan'])[0];
  assert.equal(oct.cctOD, null);
});
