'use strict';
const { pool } = require('../config/database');

module.exports = {
  byQuiz: async (quizId, withCorrect=false) => {
    const [qs] = await pool.execute('SELECT * FROM questions WHERE quiz_id=? ORDER BY order_index,id',[quizId]);
    if (!qs.length) return [];
    const ph = qs.map(()=>'?').join(',');
    const col = withCorrect ? ',is_correct' : '';
    const [opts] = await pool.execute(`SELECT id,question_id,option_text${col} FROM options WHERE question_id IN(${ph}) ORDER BY id`, qs.map(q=>q.id));
    const map = {};
    opts.forEach(o=>{ (map[o.question_id]=map[o.question_id]||[]).push(o); });
    return qs.map(q=>({...q, options: map[q.id]||[]}));
  },
  byId: async (id) => { const [r] = await pool.execute('SELECT * FROM questions WHERE id=? LIMIT 1',[id]); return r[0]||null; },
  create: async ({quiz_id,question_text,order_index=0}) => {
    const [r] = await pool.execute('INSERT INTO questions(quiz_id,question_text,order_index) VALUES(?,?,?)',[quiz_id,question_text,order_index]);
    return r.insertId;
  },
  addOptions: async (qid, options) => {
    if (!options?.length) return;
    const vals = options.map(o=>[qid, o.option_text, o.is_correct?1:0]);
    await pool.query('INSERT INTO options(question_id,option_text,is_correct) VALUES ?',[vals]);
  },
  delete: async (id) => { await pool.execute('DELETE FROM questions WHERE id=?',[id]); },
};
