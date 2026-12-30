const notesService = require('../services/notesService');

const getAuthenticatedUserId = (req) => {
  const userId = Number(req.user?.userId);
  if (!Number.isInteger(userId) || userId <= 0) {
    const err = new Error('Unauthorized');
    err.statusCode = 401;
    throw err;
  }
  return userId;
};

const parseNoteId = (rawId) => {
  const noteId = Number(rawId);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    const err = new Error('Valid note id is required');
    err.statusCode = 400;
    throw err;
  }
  return noteId;
};

const createNoteHandler = async (req, res, next) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const body = req.body || {};

    if (typeof body.title !== 'string' || typeof body.content !== 'string') {
      const err = new Error('title and content are required');
      err.statusCode = 400;
      throw err;
    }

    const title = body.title.trim();
    const content = body.content.trim();
    if (!title || !content) {
      const err = new Error('title and content cannot be empty');
      err.statusCode = 400;
      throw err;
    }

    const rawPinned = body.is_pinned !== undefined ? body.is_pinned : body.isPinned;
    const note = await notesService.createNote({
      userId,
      title,
      content: body.content,
      isPinned: rawPinned,
    });

    res.status(201).json({ success: true, data: note });
  } catch (err) {
    next(err);
  }
};

const getNotesHandler = async (req, res, next) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const notes = await notesService.getNotesByUser(userId);
    res.status(200).json({ success: true, data: notes });
  } catch (err) {
    next(err);
  }
};

const getNoteByIdHandler = async (req, res, next) => {
  try {
    const userId = getAuthenticatedUserId(req);
    const noteId = parseNoteId(req.params.id);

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
    const userId = getAuthenticatedUserId(req);
    const noteId = parseNoteId(req.params.id);
    const body = req.body || {};

    const updates = {};

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        const err = new Error('title must be a non-empty string');
        err.statusCode = 400;
        throw err;
      }
      updates.title = body.title.trim();
    }

    if (body.content !== undefined) {
      if (typeof body.content !== 'string' || !body.content.trim()) {
        const err = new Error('content must be a non-empty string');
        err.statusCode = 400;
        throw err;
      }
      updates.content = body.content;
    }

    const rawPinned = body.is_pinned !== undefined ? body.is_pinned : body.isPinned;
    if (rawPinned !== undefined) {
      updates.isPinned = Boolean(rawPinned);
    }

    if (Object.keys(updates).length === 0) {
      const err = new Error('At least one field (title, content, is_pinned) is required');
      err.statusCode = 400;
      throw err;
    }

    const updated = await notesService.updateNote(noteId, userId, updates);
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
    const userId = getAuthenticatedUserId(req);
    const noteId = parseNoteId(req.params.id);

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