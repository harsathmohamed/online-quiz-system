'use strict';
const { pool } = require('../config/database');

module.exports = {
  all: async (activeOnly=true) => {
    const w = activeOnly ? 'WHERE q.is_active=1' : '';
    const [r] = await pool.execute(`
      SELECT q.*, u.name AS creator_name, u.role AS creator_role,
             COUNT(DISTINCT qu.id) AS question_count
      FROM quizzes q
      LEFT JOIN users u ON u.id=q.created_by
      LEFT JOIN questions qu ON qu.quiz_id=q.id
      ${w} GROUP BY q.id ORDER BY q.created_at DESC`);
    return r;
  },
  byId: async (id) => {
    const [r] = await pool.execute(`SELECT q.*,u.name AS creator_name FROM quizzes q LEFT JOIN users u ON u.id=q.created_by WHERE q.id=? LIMIT 1`,[id]);
    return r[0]||null;
  },
  byTeacher: async (uid) => {
    const [r] = await pool.execute(`
      SELECT q.*, COUNT(DISTINCT qu.id) AS question_count
      FROM quizzes q LEFT JOIN questions qu ON qu.quiz_id=q.id
      WHERE q.created_by=? GROUP BY q.id ORDER BY q.created_at DESC`,[uid]);
    return r;
  },
  create: async ({title,description,time_limit,created_by}) => {
    const [r] = await pool.execute('INSERT INTO quizzes(title,description,time_limit,created_by) VALUES(?,?,?,?)',[title,description||null,time_limit,created_by]);
    return r.insertId;
  },
  update: async (id,{title,description,time_limit,is_active}) => {
    await pool.execute('UPDATE quizzes SET title=?,description=?,time_limit=?,is_active=? WHERE id=?',[title,description||null,time_limit,is_active,id]);
  },
  delete: async (id) => { await pool.execute('DELETE FROM quizzes WHERE id=?',[id]); },
  stats: async () => {
    const [r] = await pool.execute('SELECT COUNT(*) as total, SUM(is_active) as active FROM quizzes');
    return r[0];
  },
};
