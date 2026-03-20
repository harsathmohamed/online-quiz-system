'use strict';
const { pool } = require('../config/database');

module.exports = {
  byEmail: async (email) => { const [r] = await pool.execute('SELECT * FROM users WHERE email=? LIMIT 1',[email]); return r[0]||null; },
  byId:    async (id)    => { const [r] = await pool.execute('SELECT id,name,email,role,created_at FROM users WHERE id=? LIMIT 1',[id]); return r[0]||null; },
  create:  async ({name,email,password,role='student'}) => {
    const [r] = await pool.execute('INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)',[name,email,password,role]);
    return r.insertId;
  },
  all: async () => { const [r] = await pool.execute('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC'); return r; },
  countByRole: async () => {
    const [r] = await pool.execute('SELECT role, COUNT(*) as cnt FROM users GROUP BY role');
    const out = { admin:0, teacher:0, student:0 };
    r.forEach(x => out[x.role] = x.cnt);
    return out;
  },
};
