import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Logo from '../components/Logo';
import Seo from '../components/Seo';
import Spinner from '../components/Spinner';
import { shareApi } from '../api';
import { formatDate } from '../utils/format';

/** Public read-only view of a note, opened from a share link. Works without an account. */
export default function SharedNote() {
  const { token } = useParams();
  return <SharedNoteView key={token} token={token} />;
}

function SharedNoteView({ token }) {
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    shareApi.view(token)
      .then((data) => { if (!cancelled) setNote(data.note); })
      .catch((err) => { if (!cancelled) setError(err); });
    return () => { cancelled = true; };
  }, [token]);

  if (error) {
    const gone = error.status === 404;
    return (
      <div className="not-found">
        <Seo title={gone ? 'Link not available' : 'Could not open note'} path="/shared" noindex />
        {gone && <p className="big-404" aria-hidden="true">404</p>}
        <h1>{gone ? 'This link is no longer available.' : 'This note could not be opened.'}</h1>
        <p className="muted">{gone ? 'The owner may have stopped sharing the note, or the link is incomplete.' : error.message}</p>
        <Link to="/" className="btn btn-primary">Go to Bayaz</Link>
      </div>
    );
  }

  if (!note) return <><Seo title="Shared note" path="/shared" noindex /><Spinner fullscreen label="Opening note…" /></>;

  return (
    <div className="shared-page">
      <Seo title={note.title} path="/shared" noindex />
      <header className="shared-bar">
        <Logo />
        <span className="chip chip-muted">Read-only</span>
      </header>
      <main className={`editor-sheet note-${note.color}`}>
        <article className="window">
          <div className="shared-head">
            <h1>{note.title}</h1>
            <p className="muted">Last updated {formatDate(note.updatedAt)}</p>
            {note.tags.length > 0 && (
              <div className="note-tags">{note.tags.map((t) => <span key={t} className="chip chip-sm chip-muted">#{t}</span>)}</div>
            )}
          </div>
          {/* The API sanitises this HTML both when the note is saved and when it is shared. */}
          {note.content
            ? <div className="prose shared-content" dangerouslySetInnerHTML={{ __html: note.content }} />
            : <p className="shared-content muted">This note is empty.</p>}
        </article>
      </main>
      <footer className="shared-foot">Shared with <Link to="/">Bayaz</Link></footer>
    </div>
  );
}
