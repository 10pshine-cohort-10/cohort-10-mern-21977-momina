const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  createNoteHandler,
  getNotesHandler,
  getNoteByIdHandler,
  updateNoteHandler,
  deleteNoteHandler,
} = require('../controllers/notesController');

const router = express.Router();

router.use(requireAuth);

router.post('/', createNoteHandler);
router.get('/', getNotesHandler);
router.get('/:id', getNoteByIdHandler);
router.put('/:id', updateNoteHandler);
router.patch('/:id', updateNoteHandler);
router.delete('/:id', deleteNoteHandler);

module.exports = router;