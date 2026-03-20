'use strict';
const express = require('express');
const { body, param } = require('express-validator');
const { validate }    = require('../middleware/error');
const { authenticate, allow } = require('../middleware/auth');
const auth    = require('../controllers/authController');
const quiz    = require('../controllers/quizController');
const attempt = require('../controllers/attemptController');

const r = express.Router();

// ── Auth ──────────────────────────────────────────────────────
r.post('/auth/register',
  [body('name').trim().isLength({min:2}).withMessage('Name min 2 chars'),
   body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
   body('password').isLength({min:8}).withMessage('Password min 8 chars'),
   body('role').optional().isIn(['teacher','student']).withMessage('Role must be teacher or student')],
  validate, auth.register);

r.post('/auth/login',
  [body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
   body('password').notEmpty().withMessage('Password required')],
  validate, auth.login);

r.get('/auth/me', authenticate, auth.me);

// ── Admin dashboard ────────────────────────────────────────────
r.get('/admin/dashboard', authenticate, allow('admin'), attempt.adminDashboard);
r.get('/admin/users',     authenticate, allow('admin'), attempt.allUsers);
r.get('/admin/results',   authenticate, allow('admin'), attempt.allResults);

// ── Quizzes ───────────────────────────────────────────────────
r.get('/quizzes',    authenticate, quiz.list);
r.get('/quizzes/:id', authenticate, [param('id').isInt({min:1})], validate, quiz.get);
r.post('/quizzes',
  authenticate, allow('admin','teacher'),
  [body('title').trim().isLength({min:3}).withMessage('Title min 3 chars'),
   body('time_limit').isInt({min:1,max:180}).withMessage('Time limit 1–180 mins')],
  validate, quiz.create);
r.put('/quizzes/:id',    authenticate, allow('admin','teacher'), quiz.update);
r.delete('/quizzes/:id', authenticate, allow('admin','teacher'), quiz.remove);

// ── Questions ─────────────────────────────────────────────────
r.get('/quizzes/:id/questions', authenticate, [param('id').isInt({min:1})], validate, quiz.getQuestions);
r.post('/questions',
  authenticate, allow('admin','teacher'),
  [body('quiz_id').isInt({min:1}).withMessage('quiz_id required'),
   body('question_text').trim().isLength({min:5}).withMessage('Question too short'),
   body('options').isArray({min:2}).withMessage('Min 2 options'),
   body('options.*.option_text').trim().notEmpty().withMessage('Option text required'),
   body('options.*.is_correct').isBoolean().withMessage('is_correct must be boolean')],
  validate, quiz.addQuestion);
r.delete('/questions/:id', authenticate, allow('admin','teacher'), quiz.deleteQuestion);

// ── Attempts ──────────────────────────────────────────────────
r.post('/attempt/start',
  authenticate, allow('student'),
  [body('quiz_id').isInt({min:1}).withMessage('quiz_id required')],
  validate, attempt.start);
r.post('/attempt/submit',
  authenticate, allow('student'),
  [body('attempt_id').isInt({min:1}).withMessage('attempt_id required'),
   body('answers').isArray().withMessage('answers must be array')],
  validate, attempt.submit);

r.get('/results',           authenticate, allow('student'),          attempt.myResults);
r.get('/results/:id',       authenticate,                            attempt.detail);
r.get('/teacher/results',   authenticate, allow('admin','teacher'),  attempt.teacherResults);

// ── Health ────────────────────────────────────────────────────
r.get('/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date() }));

module.exports = r;
