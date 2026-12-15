const notesService = require('../services/notesService');

const resolveUserId = (req) => {
  const rawUserId = req.query.userId || req.query.user_id || req.body.userId || req.body.user_id;
  const userId = Number(rawUserId);
  if (!rawUserId || Number.isNaN(userId) || userId <= 0) {
    const err = new Error('Valid userId is required');
    err.statusCode = 400;
    throw err;
  }
  return userId;
};

const createNoteHandler = async (req, res, next) => {
  try {
    const userId = resolveUserId(req);
    const { title, content, is_pinned, isPinned } = req.body;

    if (!title || !content) {
      const err = new Error('title and content are required');
      err.statusCode = 400;
      throw err;
    }

    const note = await notesService.createNote({
      userId,
      title: String(title).trim(),
      content: String(content),
      isPinned: is_pinned !== undefined ? is_pinned : isPinned,
    });

    res.status(201).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
};

const getNotesHandler = async (req, res, next) => {
  try {
    const userId = resolveUserId(req);
    const notes = await notesService.getNotesByUser(userId);
    res.status(200).json({ success: true, data: notes });
  } catch (err) {
    next(err);
  }
};

const getNoteByIdHandler = async (req, res, next) => {
  try {
    const userId = resolveUserId(req);
    const noteId = Number(req.params.id);
    if (Number.isNaN(noteId) || noteId <= 0) {
      const err = new Error('Valid note id is required');
      err.statusCode = 400;
      throw err;
    }

    const note = await notesService.getNoteById(noteId, userId);
    if (!note) {
      const err = new Error('Note not found');
      err.statusCode = 404;
      throw err;
    }

    res.status(200).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
};

const updateNoteHandler = async (req, res, next) => {
  try {
    const userId = resolveUserId(req);
    const noteId = Number(req.params.id);
    if (Number.isNaN(noteId) || noteId <= 0) {
      const err = new Error('Valid note id is required');
      err.statusCode = 400;
      throw err;
    }

    const updated = await notesService.updateNote(noteId, userId, req.body);
    if (!updated) {
      const err = new Error('Note not found');
      err.statusCode = 404;
      throw err;
    }

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

const deleteNoteHandler = async (req, res, next) => {
  try {
    const userId = resolveUserId(req);
    const noteId = Number(req.params.id);
    if (Number.isNaN(noteId) || noteId <= 0) {
      const err = new Error('Valid note id is required');
      err.statusCode = 400;
      throw err;
    }

    const deleted = await notesService.deleteNote(noteId, userId);
    if (!deleted) {
      const err = new Error('Note not found');
      err.statusCode = 404;
      throw err;
    }

    res.status(200).json({ success: true, message: 'Note deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createNoteHandler,
  getNotesHandler,
  getNoteByIdHandler,
  updateNoteHandler,
  deleteNoteHandler,
};