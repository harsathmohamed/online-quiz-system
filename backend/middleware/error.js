'use strict';
const { validationResult } = require('express-validator');

function validate(req, res, next) {
  const errs = validationResult(req);
  if (!errs.isEmpty())
    return res.status(422).json({ success: false, message: errs.array()[0].msg, errors: errs.array() });
  next();
}

function errorHandler(err, req, res, next) {
  console.error('[ERR]', err.message);
  const status = err.statusCode || 500;
  res.status(status).json({ success: false, message: err.expose ? err.message : 'Internal server error' });
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

function createError(code, msg) {
  const e = new Error(msg); e.statusCode = code; e.expose = true; return e;
}

module.exports = { validate, errorHandler, notFound, createError };
