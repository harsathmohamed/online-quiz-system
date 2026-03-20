'use strict';
const Attempt  = require('../models/Attempt');
const Quiz     = require('../models/Quiz');
const Question = require('../models/Question');
const User     = require('../models/User');
const { createError } = require('../middleware/error');

async function start(req, res, next) {
  try {
    const { quiz_id } = req.body;
    const quiz = await Quiz.byId(quiz_id);
    if (!quiz)          throw createError(404, 'Quiz not found');
    if (!quiz.is_active) throw createError(403, 'This quiz is not active');
    const active = await Attempt.active(req.user.id, quiz_id);
    if (active) {
      const rem = Math.max(0, Math.floor((new Date(active.expires_at) - Date.now()) / 1000));
      return res.json({ success: true, data: { attempt: active, remaining_seconds: rem, resumed: true } });
    }
    if (await Attempt.completed(req.user.id, quiz_id))
      throw createError(409, 'You have already completed this quiz');
    const exp = new Date(Date.now() + quiz.time_limit * 60000);
    const id  = await Attempt.create({ user_id: req.user.id, quiz_id, expires_at: exp });
    res.status(201).json({ success: true, data: { attempt: await Attempt.byId(id), remaining_seconds: quiz.time_limit * 60, resumed: false } });
  } catch (e) { next(e); }
}

async function submit(req, res, next) {
  try {
    const { attempt_id, answers } = req.body;
    const att = await Attempt.byId(attempt_id);
    if (!att)                      throw createError(404, 'Attempt not found');
    if (att.user_id !== req.user.id) throw createError(403, 'Forbidden');
    if (att.is_completed)           throw createError(409, 'Already submitted');
    const qs = await Question.byQuiz(att.quiz_id, true);
    if (!qs.length) throw createError(400, 'Quiz has no questions');
    const correctMap = {};
    qs.forEach(q => q.options.forEach(o => { if (o.is_correct) correctMap[q.id] = o.id; }));
    const optMap = {};
    qs.forEach(q => q.options.forEach(o => { optMap[o.id] = !!o.is_correct; }));
    const ansMap = {};
    (answers || []).forEach(a => { ansMap[a.question_id] = a.selected_option_id; });
    let correct = 0;
    const toSave = qs.map(q => {
      const sel = ansMap[q.id] || null;
      const ok  = sel ? !!optMap[sel] : false;
      if (ok) correct++;
      return { question_id: q.id, selected_option_id: sel, is_correct: ok };
    });
    const score = +(((correct / qs.length) * 100).toFixed(2));
    await Attempt.saveAnswers(attempt_id, toSave);
    await Attempt.finish(attempt_id, { score, total_correct: correct, total_questions: qs.length });
    res.json({ success: true, message: 'Quiz submitted!', data: { score, total_correct: correct, total_questions: qs.length, attempt_id } });
  } catch (e) { next(e); }
}

async function myResults(req, res, next) {
  try { res.json({ success: true, data: await Attempt.myResults(req.user.id) }); } catch (e) { next(e); }
}

async function allResults(req, res, next) {
  try { res.json({ success: true, data: await Attempt.allResults() }); } catch (e) { next(e); }
}

async function teacherResults(req, res, next) {
  try { res.json({ success: true, data: await Attempt.teacherResults(req.user.id) }); } catch (e) { next(e); }
}

async function detail(req, res, next) {
  try {
    const uid = req.user.role === 'student' ? req.user.id : null;
    const r   = await Attempt.detail(req.params.id, uid);
    if (!r) throw createError(404, 'Result not found');
    res.json({ success: true, data: r });
  } catch (e) { next(e); }
}

async function adminDashboard(req, res, next) {
  try {
    const [users, quizStats, attStats] = await Promise.all([
      User.countByRole(), Quiz.stats(), Attempt.totalStats()
    ]);
    res.json({ success: true, data: { users, quizzes: quizStats, attempts: attStats } });
  } catch (e) { next(e); }
}

async function allUsers(req, res, next) {
  try { res.json({ success: true, data: await User.all() }); } catch (e) { next(e); }
}

module.exports = { start, submit, myResults, allResults, teacherResults, detail, adminDashboard, allUsers };
