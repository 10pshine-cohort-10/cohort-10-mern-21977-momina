import { useEffect, useMemo, useRef, useState } from 'react';
import { createNoteApi, deleteNoteApi, getNotesApi, updateNoteApi } from '../api/notes';
import NoteEditor from './NoteEditor';

function sanitizeNoteHtml(html) {
  if (!html) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return String(html);
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(String(html), 'text/html');
  const allowedTags = new Set([
    'H1', 'H2', 'H3', 'P', 'BR', 'PRE', 'CODE', 'BLOCKQUOTE',
    'UL', 'OL', 'LI', 'A', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'MARK', 'SPAN', 'DIV',
  ]);

  const walk = (node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      if (!allowedTags.has(child.tagName)) {
        child.replaceWith(doc.createTextNode(child.textContent || ''));
        continue;
      }

      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        const val = attr.value.trim();

        if (name.startsWith('on')) {
          child.removeAttribute(attr.name);
        } else if (name === 'href' && /^javascript:/i.test(val)) {
          child.removeAttribute(attr.name);
        } else if (name === 'style') {
          const safeProps = val
            .split(';')
            .map((part) => part.trim())
            .filter((part) =>
              /^(color|background-color)\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]+\)|[a-z]+)$/i.test(part)
            );
          if (safeProps.length) {
            child.setAttribute('style', safeProps.join('; '));
          } else {
            child.removeAttribute('style');
          }
        } else if (name === 'class') {
          const safeClasses = val
            .split(/\s+/)
            .filter((c) =>
              /^(ql-syntax|ql-code-block-container|ql-code-block|ql-indent-\d+|ql-align-(center|right|justify))$/.test(
                c
              )
            );
          if (safeClasses.length) {
            child.setAttribute('class', safeClasses.join(' '));
          } else {
            child.removeAttribute('class');
          }
        } else if (name === 'data-list' && child.tagName === 'LI') {
          if (!['bullet', 'ordered', 'checked', 'unchecked'].includes(val)) {
            child.removeAttribute('data-list');
          }
        } else if (!['href', 'target', 'rel'].includes(name)) {
          child.removeAttribute(attr.name);
        }
      }

      if (child.tagName === 'A') {
        child.setAttribute('target', '_blank');
        child.setAttribute('rel', 'noopener noreferrer');
      }

      walk(child);
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

function htmlToPlainText(html = '') {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

export default function NotesDashboard({ token }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'pinned'
  const [copiedId, setCopiedId] = useState(null);
  const [pinningId, setPinningId] = useState(null);
  const searchInputRef = useRef(null);

  const loadNotes = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getNotesApi(token);
      const list = Array.isArray(res) ? res : res.data || res.notes || [];
      const sorted = [...list].sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)));
      setNotes(sorted);
    } catch (err) {
      setError(err.message || 'Failed to load notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotes();
  }, [token]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && editorOpen && !saving) {
        setEditorOpen(false);
        setEditingNote(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorOpen, saving]);

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (editingNote) {
        await updateNoteApi(token, editingNote.id, payload);
      } else {
        await createNoteApi(token, payload);
      }
      setEditorOpen(false);
      setEditingNote(null);
      await loadNotes();
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note) => {
    setPinningId(note.id);
    setError('');
    const nextPinned = !Boolean(note.is_pinned);
    try {
      await updateNoteApi(token, note.id, {
        title: note.title,
        content: note.content,
        is_pinned: nextPinned,
      });
      setNotes((prev) =>
        [...prev.map((n) => (n.id === note.id ? { ...n, is_pinned: nextPinned } : n))].sort(
          (a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned))
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to update pin status.');
    } finally {
      setPinningId(null);
    }
  };

  const handleCopy = async (note) => {
    const plain = [note.title, htmlToPlainText(note.content)].filter(Boolean).join('\n\n');
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedId(note.id);
      setTimeout(() => setCopiedId((curr) => (curr === note.id ? null : curr)), 1600);
    } catch {
      setError('Could not copy note to clipboard.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this note?')) return;
    setError('');
    try {
      await deleteNoteApi(token, id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete note.');
    }
  };

  const pinnedCount = useMemo(() => notes.filter((n) => Boolean(n.is_pinned)).length, [notes]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((note) => {
      const isPinned = Boolean(note.is_pinned);
      if (filterMode === 'pinned' && !isPinned) return false;
      if (!q) return true;
      const titleMatch = (note.title || '').toLowerCase().includes(q);
      const bodyMatch = htmlToPlainText(note.content).toLowerCase().includes(q);
      return titleMatch || bodyMatch;
    });
  }, [notes, query, filterMode]);

  return (
    <div className="dashboard-wrap">
      <div className="dashboard-top">
        <div>
          <h2 style={{ margin: 0 }}>Your Notes</h2>
          <div className="stats-row">
            <span className="stat-chip">{notes.length} Total</span>
            <span className="stat-chip stat-chip--accent">{pinnedCount} Pinned</span>
          </div>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditingNote(null);
            setEditorOpen(true);
          }}
        >
          + New Note
        </button>
      </div>

      <div className="toolbar-strip">
        <div className="search-box">
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes by title or text..."
            aria-label="Search notes"
          />
          {query && (
            <button
              type="button"
              className="clear-btn"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="filter-pills" role="group" aria-label="Filter notes">
          <button
            type="button"
            className={`pill-btn ${filterMode === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            All ({notes.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${filterMode === 'pinned' ? 'is-active' : ''}`}
            onClick={() => setFilterMode('pinned')}
          >
            Pinned ({pinnedCount})
          </button>
        </div>
      </div>

      {editorOpen && (
        <NoteEditor
          initialNote={editingNote}
          onSave={handleSave}
          onCancel={() => {
            setEditorOpen(false);
            setEditingNote(null);
          }}
          saving={saving}
        />
      )}

      {error && <p className="error-banner">{error}</p>}

      {loading ? (
        <div className="notes-grid" aria-busy="true">
          {[1, 2].map((skeleton) => (
            <div key={skeleton} className="note-card skeleton-card" />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">✎</div>
          <h3>{notes.length === 0 ? 'No notes yet' : 'No matching notes'}</h3>
          <p>
            {notes.length === 0
              ? 'Create your first rich-text note with code blocks, quotes, and checklists.'
              : 'Try another keyword or switch back to All notes.'}
          </p>
          {notes.length === 0 ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setEditingNote(null);
                setEditorOpen(true);
              }}
            >
              Create Note
            </button>
          ) : (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setQuery('');
                setFilterMode('all');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="notes-grid">
          {filteredNotes.map((note) => {
            const isPinned = Boolean(note.is_pinned);
            return (
              <article
                key={note.id}
                data-note-card="true"
                className={`note-card ${isPinned ? 'is-pinned' : ''}`}
              >
                <div className="note-card-header">
                  <h3 style={{ margin: 0 }}>
                    {isPinned && <span className="pin-badge">Pinned</span>}
                    {note.title || 'Untitled'}
                  </h3>
                  <div className="note-actions">
                    <button
                      type="button"
                      className={`action-chip ${isPinned ? 'is-pinned' : ''}`}
                      disabled={pinningId === note.id}
                      onClick={() => handleTogglePin(note)}
                      title={isPinned ? 'Unpin note' : 'Pin note'}
                    >
                      {pinningId === note.id ? '...' : isPinned ? '📌 Pinned' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      className="action-chip"
                      onClick={() => handleCopy(note)}
                    >
                      {copiedId === note.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      className="action-chip"
                      onClick={() => {
                        setEditingNote(note);
                        setEditorOpen(true);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="action-chip action-chip--danger"
                      onClick={() => handleDelete(note.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div
                  className="note-content"
                  dangerouslySetInnerHTML={{ __html: sanitizeNoteHtml(note.content) }}
                />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}