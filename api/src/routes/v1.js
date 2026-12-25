// Versioned API used by the Next.js frontend (lab final contract).
// resources = clinic slots, bookings = appointments. Same data and rules as the midterm routes.
const express = require('express');
const { db } = require('../db');
const { authenticate, authorize } = require('../auth');
const { login } = require('./auth');
const { activeAppointmentFor, serializeAppointment, createAppointment, changeStatus } = require('./appointments');

const router = express.Router();

const toResource = (s) => ({
  id: s.id,
  doctor: s.doctor,
  clinic: s.clinic,
  startTime: s.startTime,
  endTime: s.endTime,
  available: !activeAppointmentFor(s.id),
});

const toBooking = (a) => {
  const { slotId, slot, ...rest } = serializeAppointment(a);
  return { ...rest, resourceId: slotId, resource: slot };
};

const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : fallback;
};

router.get('/health', (req, res) => res.json({ status: 'ok' }));

// ---- Auth ----
router.post('/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const session = login((u) => u.username && u.username === username, password);
  if (!session) return res.status(401).json({ message: 'Invalid username or password' });
  res.json({ accessToken: session.token, user: { ...session.user, username } });
});

// ---- Resources (public) ----
router.get('/resources', (req, res) => {
  const limit = positiveInt(req.query.limit, 6, 100);
  const page = positiveInt(req.query.page, 1, 100000);
  const q = String(req.query.q || '').trim().toLowerCase();

  const matches = db.slots
    .filter((s) => !q || `${s.doctor} ${s.clinic}`.toLowerCase().includes(q))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const total = matches.length;

  res.json({
    data: matches.slice((page - 1) * limit, page * limit).map(toResource),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

router.get('/resources/:id', (req, res) => {
  const slot = db.slots.find((s) => s.id === req.params.id);
  if (!slot) return res.status(404).json({ message: 'Clinic slot not found' });
  res.json(toResource(slot));
});

// ---- Bookings ----
router.post('/bookings', authenticate, authorize('student'), (req, res) => {
  const { resourceId, reason } = req.body || {};
  const errors = [];
  if (typeof resourceId !== 'string' || !resourceId) errors.push('resourceId is required');
  if (typeof reason !== 'string' || reason.trim().length < 3) errors.push('reason must be at least 3 characters');
  if (errors.length) return res.status(422).json({ message: errors.join(', '), errors });

  const slot = db.slots.find((s) => s.id === resourceId);
  if (!slot) return res.status(404).json({ message: 'Clinic slot not found' });
  if (new Date(slot.startTime) < new Date()) return res.status(422).json({ message: 'This slot is in the past' });

  const appointment = createAppointment(req.user, slot, reason.trim());
  if (!appointment) return res.status(409).json({ message: 'Slot already taken' });
  res.status(201).location(`/api/v1/bookings/${appointment.id}`).json(toBooking(appointment));
});

router.get('/bookings/mine', authenticate, authorize('student'), (req, res) => {
  const mine = db.appointments.filter((a) => a.studentId === req.user.id);
  res.json({ data: mine.map(toBooking).reverse() });
});

// All bookings, for the staff page
router.get('/bookings', authenticate, authorize('staff', 'admin'), (req, res) => {
  res.json({ data: db.appointments.map(toBooking).reverse() });
});

router.patch('/bookings/:id/status', authenticate, authorize('staff', 'admin'), (req, res) => {
  const result = changeStatus(req.user, req.params.id, req.body?.status);
  if (result.error) {
    // the v1 contract uses 422 for every invalid body
    return res.status(result.status === 400 ? 422 : result.status).json({ message: result.error });
  }
  res.json(toBooking(result.appointment));
});

module.exports = router;
