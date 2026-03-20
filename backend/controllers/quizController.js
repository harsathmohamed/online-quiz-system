'use strict';
const Quiz     = require('../models/Quiz');
const Question = require('../models/Question');
const Attempt  = require('../models/Attempt');
const { createError } = require('../middleware/error');

async function list(req, res, next) {
  try {
    const isAdmin   = req.user.role === 'admin';
    const isTeacher = req.user.role === 'teacher';
    let quizzes;
    if (isAdmin)   quizzes = await Quiz.all(false);
    else if (isTeacher) quizzes = await Quiz.byTeacher(req.user.id);
    else           quizzes = await Quiz.all(true);
    res.json({ success: true, data: quizzes });
  } catch (e) { next(e); }
}

async function get(req, res, next) {
  try {
    const q = await Quiz.byId(req.params.id);
    if (!q) throw createError(404, 'Quiz not found');
    res.json({ success: true, data: q });
  } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const { title, description, time_limit } = req.body;
    const id = await Quiz.create({ title, description, time_limit, created_by: req.user.id });
    res.status(201).json({ success: true, message: 'Quiz created', data: await Quiz.byId(id) });
  } catch (e) { next(e); }
}

async function update(req, res, next) {
  try {
    const q = await Quiz.byId(req.params.id);
    if (!q) throw createError(404, 'Quiz not found');
    if (req.user.role === 'teacher' && q.created_by !== req.user.id) throw createError(403, 'Not your quiz');
    await Quiz.update(req.params.id, {
      title:       req.body.title       ?? q.title,
      description: req.body.description ?? q.description,
      time_limit:  req.body.time_limit  ?? q.time_limit,
      is_active:   req.body.is_active   !== undefined ? req.body.is_active : q.is_active,
    });
    res.json({ success: true, message: 'Quiz updated', data: await Quiz.byId(req.params.id) });
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try {
    const q = await Quiz.byId(req.params.id);
    if (!q) throw createError(404, 'Quiz not found');
    if (req.user.role === 'teacher' && q.created_by !== req.user.id) throw createError(403, 'Not your quiz');
    await Quiz.delete(req.params.id);
    res.json({ success: true, message: 'Quiz deleted' });
  } catch (e) { next(e); }
}

async function getQuestions(req, res, next) {
  try {
    const q = await Quiz.byId(req.params.id);
    if (!q) throw createError(404, 'Quiz not found');
    const withCorrect = req.user.role !== 'student';
    const questions   = await Question.byQuiz(req.params.id, withCorrect);
    res.json({ success: true, data: { quiz: q, questions } });
  } catch (e) { next(e); }
}

async function addQuestion(req, res, next) {
  try {
    const { quiz_id, question_text, order_index, options } = req.body;
    const q = await Quiz.byId(quiz_id);
    if (!q) throw createError(404, 'Quiz not found');
    if (req.user.role === 'teacher' && q.created_by !== req.user.id) throw createError(403, 'Not your quiz');
    if (!options || options.length < 2) throw createError(400, 'Minimum 2 options required');
    if (options.filter(o => o.is_correct).length !== 1) throw createError(400, 'Exactly one correct option required');
    const qid = await Question.create({ quiz_id, question_text, order_index });
    await Question.addOptions(qid, options);
    res.status(201).json({ success: true, message: 'Question added', data: await Question.byId(qid) });
  } catch (e) { next(e); }
}

async function deleteQuestion(req, res, next) {
  try {
    const question = await Question.byId(req.params.id);
    if (!question) throw createError(404, 'Question not found');
    const quiz = await Quiz.byId(question.quiz_id);
    if (req.user.role === 'teacher' && quiz.created_by !== req.user.id) throw createError(403, 'Not your quiz');
    await Question.delete(req.params.id);
    res.json({ success: true, message: 'Question deleted' });
  } catch (e) { next(e); }
}

module.exports = { list, get, create, update, remove, getQuestions, addQuestion, deleteQuestion };
