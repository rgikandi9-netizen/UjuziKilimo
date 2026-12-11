import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AEC_VARIABLES, addNode, addObservation, emptyState,
  nodeSummary, shareRows, signedExport, validateCoordinates,
} from '../src/tracker.js';

function completeVariables(prefix = 'value') {
  return Object.fromEntries(AEC_VARIABLES.map((variable, index) => [variable.id, `${prefix}-${index + 1}`]));
}

function baseObservation(overrides = {}) {
  return {
    id: 'obs-1', nodeId: 'AEC-MAI-001', observer: 'Raphie',
    observedAt: '2026-05-13T08:00:00Z', latitude: -0.4231, longitude: 36.9503,
    accuracyMeters: 4, spatialNote: 'Ridge A fixed point', photoRef: 'IMG_001.jpg',
    variables: completeVariables('mai'), timestampConfirmed: true, ...overrides,
  };
}

function registeredState() {
  return addNode(emptyState(), { id: 'AEC-MAI-001', farmerName: 'Raphie', location: 'Mairoinya' });
}

test('validates GPS coordinate bounds and rejects blanks', () => {
  assert.deepEqual(validateCoordinates('-0.4231', '36.9503'), { latitude: -0.4231, longitude: 36.9503 });
  assert.throws(() => validateCoordinates('91', '36'), /Latitude/);
  assert.throws(() => validateCoordinates('0', '181'), /Longitude/);
  assert.throws(() => validateCoordinates('', ''), /required/);
});

test('normalizes node IDs and prevents duplicates or incomplete registrations', () => {
  const state = addNode(emptyState(), { id: ' aec-mai-001 ', farmerName: 'Raphie', location: 'Mairoinya' });
  assert.equal(state.nodes[0].id, 'AEC-MAI-001');
  assert.throws(() => addNode(state, { id: 'AEC-MAI-001', farmerName: 'Other', location: 'Elsewhere' }), /already exists/);
  assert.throws(() => addNode(emptyState(), { id: 'AEC-X', farmerName: '', location: 'Place' }), /required/);
});

test('requires all eight AEC variables before verification', () => {
  const state = registeredState();
  assert.throws(() => addObservation(state, baseObservation({ variables: { soilMoistureGradient: '22%' } })), /All eight/);
});

test('rejects incomplete evidence and future-dated observations', () => {
  const state = registeredState();
  assert.throws(() => addObservation(state, baseObservation({ photoRef: '' })), /photo reference/);
  assert.throws(() => addObservation(state, baseObservation({ spatialNote: '' })), /spatial point/);
  assert.throws(() => addObservation(state, baseObservation({ observer: '' })), /Observer/);
  assert.throws(() => addObservation(state, baseObservation({ timestampConfirmed: false })), /Timestamp/);
  assert.throws(() => addObservation(state, baseObservation({ observedAt: 'not-a-date' })), /valid observation/);
  assert.throws(() => addObservation(state, baseObservation({ observedAt: '2999-01-01T00:00:00Z' })), /future/);
});

test('calculates compliance, bonus eligibility and Schedule A share', () => {
  let state = registeredState();
  state = addNode(state, { id: 'AEC-NYE-002', farmerName: 'Uncle', location: 'Kanjuri' });
  state = addObservation(state, baseObservation());
  assert.equal(nodeSummary(state, 'AEC-MAI-001').complianceRate, 100);
  assert.equal(nodeSummary(state, 'AEC-MAI-001').bonusEligible, true);
  assert.equal(shareRows(state).find((row) => row.node.id === 'AEC-MAI-001').sharePercent, 50);
  assert.throws(() => shareRows({ ...state, farmerPoolPercent: 101 }), /Farmer Pool/);
});

test('exports node data with a SHA-256 integrity checksum', async () => {
  const state = addObservation(registeredState(), baseObservation());
  const exported = await signedExport(state, 'AEC-MAI-001');
  assert.equal(exported.observations[0].spatial.note, 'Ridge A fixed point');
  assert.match(exported.sha256, /^[a-f0-9]{64}$/);
  assert.equal(exported.schema, 'AEC Compliance Tracker v4.1 Spatial Export');
});
