import DOMPurify from 'dompurify';

// Use for every on-screen email preview. Removes scripts, event handlers and iframes, but keeps
// target so preview links still open in a new tab. The email that gets sent is not changed here.
const sanitizeEmailHtml = html => DOMPurify.sanitize(html || '', { ADD_ATTR: ['target'] });

export default sanitizeEmailHtml;
