'use strict';
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const User   = require('../models/User');
const { createError } = require('../middleware/error');

async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body;
    // Only admin can create admin/teacher accounts
    const allowedRole = ['admin','teacher','student'].includes(role) ? role : 'student';
    if ((allowedRole === 'admin' || allowedRole === 'teacher')) {
      // for now allow free registration as teacher; admin only via seeding
      if (allowedRole === 'admin') throw createError(403, 'Cannot self-register as admin');
    }
    if (await User.byEmail(email)) throw createError(409, 'Email already registered');
    const hash = await bcrypt.hash(password, 12);
    const id   = await User.create({ name, email, password: hash, role: allowedRole });
    const user = { id, name, email, role: allowedRole };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });
    res.status(201).json({ success: true, message: 'Account created successfully', data: { token, user } });
  } catch (e) { next(e); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const u = await User.byEmail(email);
    if (!u || !(await bcrypt.compare(password, u.password)))
      throw createError(401, 'Invalid email or password');
    const user  = { id: u.id, name: u.name, email: u.email, role: u.role };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });
    res.json({ success: true, message: 'Login successful', data: { token, user } });
  } catch (e) { next(e); }
}

function me(req, res) { res.json({ success: true, data: req.user }); }

module.exports = { register, login, me };
