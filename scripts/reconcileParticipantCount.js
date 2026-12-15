'use strict';
// One-time guarded reconciliation for an intentionally removed participant.
// Default mode is READ-ONLY. This script never deletes, creates, or edits an
// employee, assignment, or wishlist. --apply only updates Event metadata.
require('dotenv').config();
const mongoose = require('mongoose');
const Employee = require('../models/Employee');
const Assignment = require('../models/Assignment');
const Event = require('../models/Event');
const { canComplete } = require('../services/onDemandDraw');

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const confirmed = args.includes('--confirm=RECONCILE-ROSTER');
const expectedArg = args.find(a => a.startsWith('--expected-participants='));
const expected = expectedArg ? Number(expectedArg.split('=')[1]) : NaN;
const eventId = process.env.EVENT_ID || 'office-secret-santa-2026';

function requireState(test, message) {
  if (!test) throw new Error('REPAIR STOPPED: ' + message);
}
function inspect(event, participants, assignments) {
  requireState(event, 'event not found');
  requireState(event.assignmentsGenerated === true, 'drawing has not been marked as started');
  requireState(Number.isInteger(expected) && expected >= 2, 'supply --expected-participants=N');
  const ids = participants.map(p => String(p._id));
  const members = new Set(ids);
  requireState(ids.length === expected, 'active employee count differs from expected count');
  requireState(members.size === ids.length, 'duplicate employee IDs');
  requireState(event.participantCount === expected + 1,
    'stored participant count is not exactly one higher than expected; manual review required');
  requireState(Number.isInteger(event.currentRound) && event.currentRound >= 1,
    'current round is missing or invalid');
  requireState(assignments.length > 0, 'no current-round assignments found');
  requireState(assignments.length < ids.length, 'no unassigned participants left; manual review required');

  const givers = new Set(), recipients = new Set(), pairs = [];
  for (const a of assignments) {
    const giver = String(a.giverId), recipient = String(a.recipientId);
    requireState(members.has(giver) && members.has(recipient),
      'an assignment references a removed or inactive employee');
    requireState(giver !== recipient, 'self-assignment detected');
    requireState(!givers.has(giver), 'duplicate giver detected');
    requireState(!recipients.has(recipient), 'duplicate recipient detected');
    givers.add(giver);
    recipients.add(recipient);
    pairs.push([giver, recipient]);
  }
  requireState(canComplete(ids, pairs),
    'the remaining assignments cannot be completed one-to-one without changes');
  return { round: event.currentRound, active: ids.length,
    assigned: assignments.length, remaining: ids.length - assignments.length,
    before: event.participantCount, after: ids.length };
}
async function snapshot(session) {
  const event = await Event.findOne({ eventId }).session(session);
  const participants = await Employee.find({ role: 'employee', isActive: true })
    .select('_id').sort({ _id: 1 }).session(session);
  const assignments = event
    ? await Assignment.find({ eventId, round: event.currentRound })
      .select('giverId recipientId').session(session)
    : [];
  return { event, participants, assignments };
}
async function main() {
  requireState(!!process.env.MONGODB_URI, 'MONGODB_URI is missing');
  requireState(!apply || confirmed,
    'to apply, supply --apply --confirm=RECONCILE-ROSTER');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const session = await mongoose.startSession();
  try {
    let details;
    await session.withTransaction(async () => {
      const { event, participants, assignments } = await snapshot(session);
      details = inspect(event, participants, assignments);
      if (apply) {
        // Same event write fence used by the normal draw transaction.
        // A concurrent draw or change to the event invalidates this write.
        const result = await Event.updateOne({
          _id: event._id,
          eventId,
          currentRound: details.round,
          participantCount: details.before,
          operationVersion: event.operationVersion
        }, {
          $set: { participantCount: details.after },
          $inc: { operationVersion: 1 }
        }, { session });
        requireState(result.modifiedCount === 1,
          'event was changed concurrently; nothing committed');
      }
    }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    console.log(JSON.stringify({
      mode: apply ? 'APPLIED' : 'DRY RUN - NO CHANGES',
      eventId, ...details,
      assignmentsChanged: 0,
      employeeRecordsChanged: 0,
      wishlistsChanged: 0
    }, null, 2));
    if (!apply) console.log('No data was modified. Take a verified database backup before running --apply.');
  } finally {
    await session.endSession();
  }
}
main().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
}).finally(async () => { await mongoose.disconnect(); });
