/** Data-access layer for `note_shares`: at most one public read-only link per note. */
export const mapShare = (row) => row && ({ token: row.token, createdAt: row.created_at });

export const createShareRepository = ({ db }) => ({
  async findByNote(userId, noteId) {
    const [rows] = await db.execute(
      `SELECT s.token, s.created_at FROM note_shares s
       JOIN notes n ON n.id = s.note_id
       WHERE s.note_id = :noteId AND n.user_id = :userId`,
      { noteId, userId },
    );
    return mapShare(rows[0]) || null;
  },

  /** Keeps the existing link when there is one, so two quick clicks cannot replace a link already sent out. */
  async create(userId, noteId, token) {
    await db.execute(
      `INSERT IGNORE INTO note_shares (note_id, token)
       SELECT id, :token FROM notes WHERE id = :noteId AND user_id = :userId`,
      { token, noteId, userId },
    );
    return this.findByNote(userId, noteId);
  },

  async delete(userId, noteId) {
    const [result] = await db.execute(
      `DELETE s FROM note_shares s
       JOIN notes n ON n.id = s.note_id
       WHERE s.note_id = :noteId AND n.user_id = :userId`,
      { noteId, userId },
    );
    return result.affectedRows > 0;
  },

  /** Public lookup: selects only the columns a visitor may see. */
  async findNoteByToken(token) {
    const [rows] = await db.execute(
      `SELECT n.title, n.content, n.color, n.updated_at, GROUP_CONCAT(DISTINCT t.name ORDER BY t.name) AS tags
       FROM note_shares s
       JOIN notes n ON n.id = s.note_id
       LEFT JOIN note_tags nt ON nt.note_id = n.id
       LEFT JOIN tags t ON t.id = nt.tag_id
       WHERE s.token = :token
       GROUP BY n.id`,
      { token },
    );
    const row = rows[0];
    if (!row) return null;
    return {
      title: row.title,
      content: row.content,
      color: row.color,
      tags: row.tags ? String(row.tags).split(',') : [],
      updatedAt: row.updated_at,
    };
  },
});
