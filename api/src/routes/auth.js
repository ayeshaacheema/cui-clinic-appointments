const express = require('express');
const bcrypt = require('bcryptjs');
const { db, newId, publicUser } = require('../db');
const { signToken, authenticate } = require('../auth');

const router = express.Router();

// Self-registration always creates a STUDENT. Staff accounts are created by admin.
router.post('/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email and password are required' });
  if (String(password).length < 6) return res.status(400).json({ error: 'password must be at least 6 characters' });
  const normalized = String(email).toLowerCase().trim();
  if (db.users.some((u) => u.email === normalized)) return res.status(409).json({ error: 'Email already registered' });

  const user = { id: newId(), name, email: normalized, passwordHash: bcrypt.hashSync(password, 8), role: 'student' };
  db.users.push(user);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

// Shared by the midterm login (email) and the /api/v1 login (username). Returns null when it fails.
function login(match, password) {
  const user = db.users.find(match);
  if (!user || !bcrypt.compareSync(String(password || ''), user.passwordHash)) return null;
  return { token: signToken(user), user: publicUser(user) };
}

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalized = String(email || '').toLowerCase().trim();
  const session = login((u) => u.email === normalized, password);
  if (!session) return res.status(401).json({ error: 'Invalid email or password' });
  res.json(session);
});

router.get('/me', authenticate, (req, res) => {
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(publicUser(user));
});

module.exports = router;
module.exports.login = login;
