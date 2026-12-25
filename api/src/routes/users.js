// Admin-only user management
const express = require('express');
const bcrypt = require('bcryptjs');
const { db, newId, publicUser } = require('../db');
const { authenticate, authorize } = require('../auth');

const router = express.Router();
const ROLES = ['student', 'staff', 'admin'];

router.use(authenticate, authorize('admin'));

router.get('/', (req, res) => res.json(db.users.map(publicUser)));

router.post('/', (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password || !ROLES.includes(role)) {
    return res.status(400).json({ error: `name, email, password and role (${ROLES.join('|')}) are required` });
  }
  const normalized = String(email).toLowerCase().trim();
  if (db.users.some((u) => u.email === normalized)) return res.status(409).json({ error: 'Email already registered' });
  const user = { id: newId(), name, email: normalized, passwordHash: bcrypt.hashSync(password, 8), role };
  db.users.push(user);
  res.status(201).json(publicUser(user));
});

router.patch('/:id/role', (req, res) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (!ROLES.includes(req.body?.role)) return res.status(400).json({ error: `role must be one of ${ROLES.join(', ')}` });
  user.role = req.body.role;
  res.json(publicUser(user));
});

module.exports = router;
