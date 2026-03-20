'use strict';
const jwt = require('jsonwebtoken');

function authenticate(req, res, next) {
  const h = req.headers['authorization'];
  if (!h || !h.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'Authentication required' });
  try {
    req.user = jwt.verify(h.slice(7), process.env.JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({ success: false, message: e.name === 'TokenExpiredError' ? 'Session expired, please login again' : 'Invalid token' });
  }
}

function allow(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role))
      return res.status(403).json({ success: false, message: `Access denied. Required role: ${roles.join(' or ')}` });
    next();
  };
}

module.exports = { authenticate, allow };
