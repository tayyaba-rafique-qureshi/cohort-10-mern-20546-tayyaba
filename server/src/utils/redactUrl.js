/** Hides share tokens in URLs before they are logged: anyone holding a token can read the note. */
export const redactUrl = (url = '') => url.replace(/(\/shared\/)[^/?#]+/gi, '$1[REDACTED]');
