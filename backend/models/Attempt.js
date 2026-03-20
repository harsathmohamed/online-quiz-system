'use strict';
const { pool } = require('../config/database');

module.exports = {
  active: async (uid,qid) => {
    const [r] = await pool.execute('SELECT * FROM attempts WHERE user_id=? AND quiz_id=? AND is_completed=0 AND expires_at>NOW() LIMIT 1',[uid,qid]);
    return r[0]||null;
  },
  completed: async (uid,qid) => {
    const [r] = await pool.execute('SELECT id FROM attempts WHERE user_id=? AND quiz_id=? AND is_completed=1 LIMIT 1',[uid,qid]);
    return !!r.length;
  },
  create: async ({user_id,quiz_id,expires_at}) => {
    const [r] = await pool.execute('INSERT INTO attempts(user_id,quiz_id,expires_at) VALUES(?,?,?)',[user_id,quiz_id,expires_at]);
    return r.insertId;
  },
  byId: async (id) => { const [r] = await pool.execute('SELECT * FROM attempts WHERE id=? LIMIT 1',[id]); return r[0]||null; },
  finish: async (id,{score,total_correct,total_questions}) => {
    await pool.execute('UPDATE attempts SET is_completed=1,score=?,total_correct=?,total_questions=?,completed_at=NOW() WHERE id=?',[score,total_correct,total_questions,id]);
  },
  saveAnswers: async (aid, answers) => {
    if (!answers?.length) return;
    const vals = answers.map(a=>[aid,a.question_id,a.selected_option_id,a.is_correct?1:0]);
    await pool.query('INSERT INTO answers(attempt_id,question_id,selected_option_id,is_correct) VALUES ? ON DUPLICATE KEY UPDATE selected_option_id=VALUES(selected_option_id),is_correct=VALUES(is_correct)',[vals]);
  },
  myResults: async (uid) => {
    const [r] = await pool.execute(`SELECT a.*,q.title AS quiz_title,q.time_limit FROM attempts a JOIN quizzes q ON q.id=a.quiz_id WHERE a.user_id=? AND a.is_completed=1 ORDER BY a.completed_at DESC`,[uid]);
    return r;
  },
  allResults: async () => {
    const [r] = await pool.execute(`SELECT a.*,u.name AS student_name,u.email AS student_email,q.title AS quiz_title FROM attempts a JOIN users u ON u.id=a.user_id JOIN quizzes q ON q.id=a.quiz_id WHERE a.is_completed=1 ORDER BY a.completed_at DESC`);
    return r;
  },
  teacherResults: async (teacherId) => {
    const [r] = await pool.execute(`SELECT a.*,u.name AS student_name,u.email AS student_email,q.title AS quiz_title FROM attempts a JOIN users u ON u.id=a.user_id JOIN quizzes q ON q.id=a.quiz_id WHERE q.created_by=? AND a.is_completed=1 ORDER BY a.completed_at DESC`,[teacherId]);
    return r;
  },
  detail: async (aid, uid) => {
    const ownerSQL = uid ? 'AND a.user_id=?' : '';
    const params   = uid ? [aid,uid] : [aid];
    const [rows] = await pool.execute(`SELECT a.*,q.title AS quiz_title,q.time_limit FROM attempts a JOIN quizzes q ON q.id=a.quiz_id WHERE a.id=? ${ownerSQL} AND a.is_completed=1 LIMIT 1`,params);
    if (!rows[0]) return null;
    const att = rows[0];
    const [ans] = await pool.execute(`SELECT an.*,q.question_text,sel.option_text AS selected_text,cor.option_text AS correct_text FROM answers an JOIN questions q ON q.id=an.question_id LEFT JOIN options sel ON sel.id=an.selected_option_id LEFT JOIN options cor ON cor.question_id=an.question_id AND cor.is_correct=1 WHERE an.attempt_id=? ORDER BY q.order_index,q.id`,[aid]);
    att.answers = ans;
    return att;
  },
  totalStats: async () => {
    const [r] = await pool.execute('SELECT COUNT(*) as total, AVG(score) as avg_score FROM attempts WHERE is_completed=1');
    return r[0];
  },
};
