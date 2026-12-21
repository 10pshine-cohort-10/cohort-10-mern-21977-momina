import { useEffect, useRef, useState } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';

export default function NoteEditor({ initialNote, onSave, onCancel, saving }) {
  const [title, setTitle] = useState(initialNote?.title || '');
  const [isPinned, setIsPinned] = useState(Boolean(initialNote?.is_pinned));
  const [error, setError] = useState('');

  const containerRef = useRef(null);
  const quillRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || quillRef.current) return;

    const quill = new Quill(containerRef.current, {
      theme: 'snow',
      placeholder: 'Write your note here...',
      modules: {
        toolbar: [
          [{ header: [false, 1, 2] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }, { list: 'check' }],
          ['link', 'blockquote', 'code-block'],
          ['clean'],
        ],
      },
    });

    quillRef.current = quill;
  }, []);

  useEffect(() => {
    setTitle(initialNote?.title || '');
    setIsPinned(Boolean(initialNote?.is_pinned));
    setError('');

    const quill = quillRef.current;
    if (!quill) return;

    const raw = initialNote?.content || '';
    if (!raw) {
      quill.setContents([]);
    } else if (raw.trim().startsWith('<')) {
      quill.clipboard.dangerouslyPasteHTML(raw);
    } else {
      quill.setText(raw);
    }
  }, [initialNote]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const quill = quillRef.current;
    const plainText = quill ? quill.getText().trim() : '';
    const htmlContent = quill ? quill.root.innerHTML : '';

    if (!title.trim() && !plainText) {
      setError('Title or content is required.');
      return;
    }

    try {
      await onSave({
        title: title.trim(),
        content: htmlContent,
        is_pinned: isPinned,
      });
    } catch (err) {
      setError(err.message || 'Failed to save note.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        border: '1px solid #e2e8f0',
        borderRadius: 12,
        padding: '1.25rem',
        marginBottom: '1.5rem',
        background: '#ffffff',
        color: '#0f172a',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.9rem',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.05)',
      }}
    >
      <h3 style={{ margin: 0 }}>{initialNote ? 'Edit Note' : 'New Note'}</h3>

      <input
        type="text"
        placeholder="Note title..."
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        style={{
          padding: '0.7rem 0.85rem',
          borderRadius: 8,
          border: '1px solid #cbd5e1',
          background: '#f8fafc',
          color: '#0f172a',
          fontSize: '1rem',
        }}
      />

      <div
        style={{
          borderRadius: 8,
          overflow: 'hidden',
          border: '1px solid #cbd5e1',
          background: '#fff',
        }}
      >
        <div ref={containerRef} style={{ minHeight: 190 }} />
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
        <input
          type="checkbox"
          checked={isPinned}
          onChange={(e) => setIsPinned(e.target.checked)}
        />
        Pin this note
      </label>

      {error && <p style={{ color: '#dc2626', margin: 0, fontSize: '0.9rem' }}>{error}</p>}

      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <button
          type="submit"
          disabled={saving}
          style={{
            padding: '0.6rem 1.25rem',
            borderRadius: 8,
            border: 'none',
            background: '#2563eb',
            color: '#fff',
            cursor: 'pointer',
          }}
        >
          {saving ? 'Saving...' : 'Save Note'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          style={{
            padding: '0.6rem 1.25rem',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            background: '#fff',
            color: '#0f172a',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}