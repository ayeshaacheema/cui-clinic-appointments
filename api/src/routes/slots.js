// Resource A: Clinic slots. Staff/admin = full CRUD, students = read only.
const express = require('express');
const { db, newId } = require('../db');
const { authenticate, authorize } = require('../auth');
const cache = require('../cache');
const realtime = require('../realtime');
const { serializeAppointment, activeAppointmentFor } = require('./appointments');

const router = express.Router();
const SLOTS_TTL = 60; // seconds; also invalidated on every slot/appointment change

router.use(authenticate);

// Public view of a slot: adds "available" but never reveals who booked it
const withAvailability = (s) => ({ ...s, available: !activeAppointmentFor(s.id) });
const findSlot = (id) => db.slots.find((s) => s.id === id);

function validateSlot(body) {
  const errors = [];
  if (!body || typeof body.doctor !== 'string' || !body.doctor.trim()) errors.push('doctor is required');
  if (!body || typeof body.clinic !== 'string' || !body.clinic.trim()) errors.push('clinic is required');
  const start = new Date(body?.startTime);
  const end = new Date(body?.endTime);
  if (isNaN(start) || isNaN(end)) errors.push('startTime and endTime must be valid ISO dates');
  else if (start >= end) errors.push('startTime must be before endTime');
  return errors;
}

// ---- Read (all roles) — CACHED ----
// Optional filters: ?doctor=...&available=true
router.get(
  '/',
  cache.cacheResponse((req) => `slots:list:${req.query.doctor || ''}:${req.query.available || ''}`, SLOTS_TTL),
  (req, res) => {
    let list = db.slots.map(withAvailability);
    if (req.query.doctor) list = list.filter((s) => s.doctor.toLowerCase().includes(String(req.query.doctor).toLowerCase()));
    if (req.query.available === 'true') list = list.filter((s) => s.available);
    list.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));
    res.json(list);
  }
);

router.get('/:id', cache.cacheResponse((req) => `slots:${req.params.id}`, SLOTS_TTL), (req, res) => {
  const slot = findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  res.json(withAvailability(slot));
});

// ---- Nested URI: appointments of one slot (staff/admin) ----
router.get('/:id/appointments', authorize('staff', 'admin'), (req, res) => {
  const slot = findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  res.json(db.appointments.filter((a) => a.slotId === slot.id).map(serializeAppointment));
});

// ---- Write (staff/admin) — invalidates cache ----
router.post('/', authorize('staff', 'admin'), (req, res) => {
  const errors = validateSlot(req.body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  const now = new Date().toISOString();
  const slot = {
    id: newId(),
    doctor: req.body.doctor.trim(),
    clinic: req.body.clinic.trim(),
    startTime: new Date(req.body.startTime).toISOString(),
    endTime: new Date(req.body.endTime).toISOString(),
    createdAt: now,
    updatedAt: now,
  };
  db.slots.push(slot);
  cache.invalidate('slots:');
  realtime.slotsChanged('created', withAvailability(slot));
  res.status(201).location(`/api/slots/${slot.id}`).json(withAvailability(slot));
});

router.put('/:id', authorize('staff', 'admin'), (req, res) => {
  const slot = findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  const errors = validateSlot(req.body);
  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });
  Object.assign(slot, {
    doctor: req.body.doctor.trim(),
    clinic: req.body.clinic.trim(),
    startTime: new Date(req.body.startTime).toISOString(),
    endTime: new Date(req.body.endTime).toISOString(),
    updatedAt: new Date().toISOString(),
  });
  cache.invalidate('slots:');
  realtime.slotsChanged('updated', withAvailability(slot));
  res.json(withAvailability(slot));
});

router.delete('/:id', authorize('staff', 'admin'), (req, res) => {
  const slot = findSlot(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  if (activeAppointmentFor(slot.id)) {
    return res.status(409).json({ error: 'Slot has an active appointment; cancel it first' });
  }
  db.slots = db.slots.filter((s) => s.id !== slot.id);
  cache.invalidate('slots:');
  realtime.slotsChanged('deleted', { id: slot.id });
  res.status(204).end();
});

module.exports = router;
