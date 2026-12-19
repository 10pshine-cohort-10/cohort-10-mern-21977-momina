const { pool } = require('../config/db');
const logger = require('../config/logger');

const createNote = async ({ userId, title, content, isPinned = 0 }) => {
  const pinnedValue = isPinned ? 1 : 0;
  const [result] = await pool.execute(
    'INSERT INTO notes (user_id, title, content, is_pinned) VALUES (?, ?, ?, ?)',
    [userId, title, content, pinnedValue]
  );

  const [rows] = await pool.execute(
    'SELECT id, user_id, title, content, is_pinned, created_at, updated_at FROM notes WHERE id = ?',
    [result.insertId]
  );

  logger.info({ noteId: result.insertId, userId }, 'Note created in MySQL');
  return rows[0];
};

const getNotesByUser = async (userId) => {
  const [rows] = await pool.execute(
    `SELECT id, user_id, title, content, is_pinned, created_at, updated_at
     FROM notes
     WHERE user_id = ?
     ORDER BY is_pinned DESC, updated_at DESC`,
    [userId]
  );

  return rows;
};

const getNoteById = async (noteId, userId) => {
  const [rows] = await pool.execute(
    'SELECT id, user_id, title, content, is_pinned, created_at, updated_at FROM notes WHERE id = ? AND user_id = ?',
    [noteId, userId]
  );

  return rows[0] || null;
};

const updateNote = async (noteId, userId, updates = {}) => {
  const setClauses = [];
  const params = [];

  if (updates.title !== undefined) {
    setClauses.push('title = ?');
    params.push(updates.title);
  }

  if (updates.content !== undefined) {
    setClauses.push('content = ?');
    params.push(updates.content);
  }

  const rawPinned = updates.is_pinned !== undefined ? updates.is_pinned : updates.isPinned;
  if (rawPinned !== undefined) {
    setClauses.push('is_pinned = ?');
    params.push(rawPinned ? 1 : 0);
  }

  if (setClauses.length === 0) {
    return getNoteById(noteId, userId);
  }

  params.push(noteId, userId);

  const [result] = await pool.execute(
    `UPDATE notes SET ${setClauses.join(', ')} WHERE id = ? AND user_id = ?`,
    params
  );

  if (result.affectedRows === 0) {
    return null;
  }

  return getNoteById(noteId, userId);
};

const deleteNote = async (noteId, userId) => {
  const [result] = await pool.execute(
    'DELETE FROM notes WHERE id = ? AND user_id = ?',
    [noteId, userId]
  );

  if (result.affectedRows === 0) {
    return false;
  }

  logger.info({ noteId, userId }, 'Note deleted from MySQL');
  return true;
};

module.exports = {
  createNote,
  getNotesByUser,
  getNoteById,
  updateNote,
  deleteNote,
};