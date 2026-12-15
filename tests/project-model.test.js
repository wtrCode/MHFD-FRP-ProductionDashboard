import test from 'node:test';
import assert from 'node:assert/strict';
import { formatScheduleDate, projectModel } from '../app/project-model.js';
import { config } from '../app/config.js';

const fields = { name: 'name', status: 'status' };
const layer = { objectIdField: 'OBJECTID' };

test('schedule is empty without configured fields', () => {
  const result = projectModel({ attributes: { OBJECTID: 1, name: 'Golden', status: 'Active' } }, layer, { fields });
  assert.deepEqual(result.schedule, []);
});

test('schedule dates display readably and the test sentinel displays as TBD', () => {
  assert.equal(formatScheduleDate('2026-11-15'), 'Nov 15, 2026');
  assert.equal(formatScheduleDate('9/9/9999'), 'TBD');
  assert.equal(formatScheduleDate(new Date(9999, 8, 9).getTime()), 'TBD');
  assert.equal(formatScheduleDate(null), 'Not scheduled');
});

test('configured overview and schedule fields are prepared for the flip card', () => {
  const result = projectModel({
    attributes: { OBJECTID: 8, name: 'Basin 8', status: 'Active', basin_area: 124.5, watershed: null, BeingScoped: Date.UTC(2026, 10, 15, 12) },
  }, layer, {
    fields,
    cardFields: [{ field: 'basin_area', label: 'Basin area' }, { field: 'watershed', label: 'Watershed' }],
    scheduleFields: [{ field: 'BeingScoped', label: 'Being Scoped' }, { field: 'WorkPlan', label: 'Work Plan' }],
  });
  assert.deepEqual(result.details, [{ label: 'Basin area', value: '124.5' }, { label: 'Watershed', value: 'Not provided' }]);
  assert.deepEqual(result.schedule, [{ label: 'Being Scoped', value: 'Nov 15, 2026', nested: false }, { label: 'Work Plan', value: 'Not scheduled', nested: false }]);
});

test('schedule nests the six child milestones under the requested parents', () => {
  const result = projectModel({ attributes: {} }, layer, config);
  assert.equal(result.schedule.length, 18);
  assert.deepEqual(result.schedule.filter(row => row.nested).map(row => row.label), [
    'Mesh QC Checkpoint', 'Structure 10% QC', 'Structure 100% QC',
    'Pipe QC Checkpoint', 'Pre-Calibration QC', 'Post-Calibration QC',
  ]);
  let parent;
  const groups = {};
  for (const row of result.schedule) {
    if (!row.nested) parent = row.label;
    else (groups[parent] ||= []).push(row.label);
    assert.equal(row.value, 'Not scheduled');
  }
  assert.deepEqual(groups, {
    'Mesh Complete': ['Mesh QC Checkpoint'],
    'Structures Incorporated': ['Structure 10% QC', 'Structure 100% QC'],
    'Pipes Incorporated': ['Pipe QC Checkpoint'],
    'Calibration Complete': ['Pre-Calibration QC', 'Post-Calibration QC'],
  });
});

test('missing attributes have readable fallbacks', () => {
  const result = projectModel({ attributes: {} }, layer, { fields });
  assert.equal(result.id, 'Not available');
  assert.equal(result.name, 'Unnamed project');
  assert.equal(result.status, 'No status');
});
