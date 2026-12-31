import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import ShareDialog from '../components/ShareDialog';
import SharedNote from '../pages/SharedNote';
import { jsonResponse } from './testUtils';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const ok = (data) => jsonResponse({ success: true, data });
const mockFetch = (routes) => {
  global.fetch = jest.fn((url, opts = {}) => routes[`${opts.method || 'GET'} ${url}`]());
};
afterEach(() => { delete global.fetch; jest.clearAllMocks(); });

describe('ShareDialog', () => {
  test('creates a link, copies it and stops sharing', async () => {
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    mockFetch({
      'GET /api/notes/5/share': () => ok({ share: null }),
      'POST /api/notes/5/share': () => ok({ share: { token: 'abc' } }),
      'DELETE /api/notes/5/share': () => jsonResponse(null, 204),
    });
    render(<ShareDialog open noteId={5} onClose={jest.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create link' }));
    expect(await screen.findByLabelText('Share link')).toHaveValue('http://localhost/shared/abc');
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith('http://localhost/shared/abc');
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(await screen.findByRole('button', { name: 'Create link' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument();
  });

  test('Escape closes the dialog without reaching the editor shortcuts', async () => {
    mockFetch({ 'GET /api/notes/5/share': () => ok({ share: null }) });
    const onClose = jest.fn();
    const pageShortcut = jest.fn();
    window.addEventListener('keydown', pageShortcut);
    render(<ShareDialog open noteId={5} onClose={onClose} />);
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Create link' }), { key: 'Escape' });
    window.removeEventListener('keydown', pageShortcut);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(pageShortcut).not.toHaveBeenCalled();
  });

  test('shows the reason when the link cannot be loaded', async () => {
    mockFetch({ 'GET /api/notes/5/share': () => jsonResponse({ success: false, error: { message: 'Down' } }, 500) });
    render(<ShareDialog open noteId={5} onClose={jest.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Down');
  });
});

describe('SharedNote', () => {
  const open = () => render(<RouterProvider router={createMemoryRouter([
    { path: '/shared/:token', element: <SharedNote /> }, { path: '/', element: <div>Home</div> },
  ], { initialEntries: ['/shared/abc'] })} />);

  test('shows a read-only note to a visitor', async () => {
    mockFetch({ 'GET /api/shared/abc': () => ok({ note: { title: 'Trip', content: '<p>Pack bags</p>', color: 'blue', tags: ['travel'], updatedAt: '2026-01-05T00:00:00Z' } }) });
    open();
    expect(await screen.findByRole('heading', { name: 'Trip' })).toBeInTheDocument();
    expect(screen.getByText('Pack bags')).toBeInTheDocument();
    expect(screen.getByText('#travel')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  });

  test('explains a stopped or unknown link', async () => {
    mockFetch({ 'GET /api/shared/abc': () => jsonResponse({ success: false, error: { message: 'gone' } }, 404) });
    open();
    expect(await screen.findByText('This link is no longer available.')).toBeInTheDocument();
  });
});
