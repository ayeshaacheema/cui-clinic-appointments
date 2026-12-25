const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, SECRET, { expiresIn: '2h' });
}

function verifyToken(token) {
  const payload = jwt.verify(token, SECRET);
  return { id: payload.sub, role: payload.role, name: payload.name };
}

// 401 when there is no valid token
function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header', message: 'Please log in first' });
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token', message: 'Your session has expired, please log in again' });
  }
}

// 403 when the role is not allowed (RBAC)
function authorize(...roles) {
  return (req, res, next) =>
    roles.includes(req.user.role)
      ? next()
      : res.status(403).json({ error: `Forbidden: requires role ${roles.join(' or ')}`, message: `Only ${roles[0]} users can do this` });
}

module.exports = { signToken, verifyToken, authenticate, authorize };
