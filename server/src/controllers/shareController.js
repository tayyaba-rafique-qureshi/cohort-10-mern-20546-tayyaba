export const createShareController = ({ shareService }) => ({
  async get(req, res) {
    const share = await shareService.get(req.user.id, req.validated.params.id);
    res.json({ success: true, data: { share } });
  },

  async create(req, res) {
    const share = await shareService.create(req.user.id, req.validated.params.id);
    res.json({ success: true, data: { share } });
  },

  async remove(req, res) {
    await shareService.remove(req.user.id, req.validated.params.id);
    res.status(204).end();
  },

  /** Public: no account needed. Never cached, so stopping a link takes effect at once. */
  async view(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const note = await shareService.getPublicNote(req.params.token);
    res.json({ success: true, data: { note } });
  },
});
