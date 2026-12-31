import { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { shareApi } from '../api';
import { IconCopy } from './Icons';
import Spinner from './Spinner';

const shareUrl = (token) => `${window.location.origin}/shared/${token}`;

function ShareBody({ noteId, onClose }) {
  const [share, setShare] = useState(undefined); // undefined: loading, null: not shared
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const linkRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    shareApi.get(noteId)
      .then((data) => { if (!cancelled) setShare(data.share); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [noteId]);

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const create = () => run(async () => setShare((await shareApi.create(noteId)).share));
  const stop = () => run(async () => {
    await shareApi.remove(noteId);
    setShare(null);
    toast.success('Sharing stopped. The old link no longer works.');
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(share.token));
      toast.success('Link copied');
    } catch {
      linkRef.current?.select();
      toast.info('Press Ctrl+C to copy the link');
    }
  };

  return (
    <div className="dialog-body">
      <h2 id="share-title">Share this note</h2>
      <p>{share
        ? 'Anyone with this link can read the note without logging in. They cannot edit it. Changes you save show up on the link.'
        : 'Create a link that lets anyone read this note without logging in. You can stop sharing at any time.'}</p>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {share === undefined && !error && <Spinner label="Checking link…" />}
      {share && (
        <div className="share-link">
          <input ref={linkRef} type="text" readOnly aria-label="Share link" value={shareUrl(share.token)} onFocus={(e) => e.target.select()} />
          <button type="button" className="btn btn-primary" onClick={copy}><IconCopy size={16} /> Copy</button>
        </div>
      )}

      <div className="dialog-actions">
        {share && <button type="button" className="btn btn-danger-ghost share-stop" onClick={stop} disabled={busy}>Stop sharing</button>}
        {share && <a className="btn btn-ghost" href={shareUrl(share.token)} target="_blank" rel="noopener noreferrer">Open link</a>}
        <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        {share === null && <button type="button" className="btn btn-primary" onClick={create} disabled={busy}>Create link</button>}
      </div>
    </div>
  );
}

/** Lets the owner create, copy and stop a public read-only link for one note. */
export default function ShareDialog({ open, noteId, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  // Editor shortcuts (Esc closes the note, Ctrl+S saves and leaves) must not fire underneath the dialog.
  const onKeyDown = (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  return (
    <dialog ref={ref} className="dialog share-dialog" aria-labelledby="share-title" onKeyDown={onKeyDown}
      onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {open && <ShareBody noteId={noteId} onClose={onClose} />}
    </dialog>
  );
}
