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

const updateNote = async (noteId, userId, updates) => {
  const existing = await getNoteById(noteId, userId);
  if (!existing) {
    return null;
  }

  const nextTitle = updates.title !== undefined ? updates.title : existing.title;
  const nextContent = updates.content !== undefined ? updates.content : existing.content;
  const nextPinned =
    updates.is_pinned !== undefined
      ? (updates.is_pinned ? 1 : 0)
      : updates.isPinned !== undefined
        ? (updates.isPinned ? 1 : 0)
        : existing.is_pinned;

  await pool.execute(
    'UPDATE notes SET title = ?, content = ?, is_pinned = ? WHERE id = ? AND user_id = ?',
    [nextTitle, nextContent, nextPinned, noteId, userId]
  );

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