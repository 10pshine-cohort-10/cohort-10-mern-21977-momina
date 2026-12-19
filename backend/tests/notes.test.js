const { pool } = require('../config/db');
const noteService = require('../services/notesService');

describe('Note Service Unit Tests', function () {
  let originalExecute;
  let previousSecret;

  beforeEach(function () {
    previousSecret = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = 'test-secret-for-mocha';
    originalExecute = pool.execute;
  });

  afterEach(function () {
    pool.execute = originalExecute;
    if (previousSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = previousSecret;
    }
  });

  it('should create a note with normalized boolean isPinned flag', async function () {
    const { expect } = await import('chai');
    const capturedParams = [];

    pool.execute = async (sql, params) => {
      capturedParams.push({ sql, params });
      if (sql.startsWith('INSERT INTO notes')) {
        return [{ insertId: 10 }];
      }
      if (sql.startsWith('SELECT id, user_id')) {
        return [[
          {
            id: 10,
            user_id: 1,
            title: 'Pinned Note',
            content: 'Important details',
            is_pinned: 1,
          },
        ]];
      }
      return [[]];
    };

    const note = await noteService.createNote({
      userId: 1,
      title: 'Pinned Note',
      content: 'Important details',
      isPinned: true,
    });

    expect(capturedParams[0].params[3]).to.equal(1);
    expect(note.id).to.equal(10);
    expect(note.is_pinned).to.equal(1);
  });

  it('should update an existing note and return null when note is not found', async function () {
    const { expect } = await import('chai');

    // Case 1: Not found
    pool.execute = async () => [{ affectedRows: 0 }];
    const missingResult = await noteService.updateNote(999, 1, { title: 'Updated' });
    expect(missingResult).to.equal(null);

    // Case 2: Existing note updated (atomic UPDATE + SELECT updated row)
    pool.execute = async (sql) => {
      if (sql.startsWith('UPDATE notes')) {
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('SELECT id, user_id')) {
        return [[
          {
            id: 5,
            user_id: 1,
            title: 'New Title',
            content: 'Old Content',
            is_pinned: 1,
          },
        ]];
      }
      return [[]];
    };

    const updated = await noteService.updateNote(5, 1, { title: 'New Title', is_pinned: true });
    expect(updated.title).to.equal('New Title');
    expect(updated.is_pinned).to.equal(1);
  });

  it('should return true on delete when row is affected and false when not found', async function () {
    const { expect } = await import('chai');

    pool.execute = async () => [{ affectedRows: 1 }];
    expect(await noteService.deleteNote(3, 1)).to.equal(true);

    pool.execute = async () => [{ affectedRows: 0 }];
    expect(await noteService.deleteNote(3, 1)).to.equal(false);
  });
});