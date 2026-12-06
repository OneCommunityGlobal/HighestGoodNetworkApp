/** Per-file upload cap; must match the server limit on POST /jobforms/:formId/responses. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const INVALID_WEBSITE_MESSAGE =
  'Please enter a valid website or social media link (e.g., linkedin.com/in/yourname).';

/** Optional field: empty is fine; otherwise it must look like a web address. */
export function validateWebsiteSocial(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 200 || /\s/.test(trimmed)) return INVALID_WEBSITE_MESSAGE;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const { hostname } = new URL(withProtocol);
    // Needs a real domain such as linkedin.com or www.example.org
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(hostname)) {
      return INVALID_WEBSITE_MESSAGE;
    }
  } catch {
    return INVALID_WEBSITE_MESSAGE;
  }
  return '';
}

/** Returns a readable error for a file over the upload cap, or '' when it is fine. */
export function getUploadSizeError(file) {
  if (file && file.size > MAX_UPLOAD_BYTES) return 'File too large, max 5 MB.';
  return '';
}

/** Resume/CV prompts are handled by the dedicated resume upload, not the question list. */
export function isResumeQuestion(question) {
  const label = String(question?.label || question?.questionText || '').toLowerCase();
  // Unicode-aware word boundaries: `\b` is ASCII-only, so it never matched "résumé".
  return /(^|[^\p{L}\p{N}_])(resume|résumé|curriculum\s*vitae|cv)(?=$|[^\p{L}\p{N}_])/u.test(label);
}

/** Detect file-upload prompts without treating "document" used as a verb as an upload. */
export function isJobApplicationFileUploadQuestion(question) {
  const label = String(question?.label || question?.questionText || '').toLowerCase();

  if (isResumeQuestion(question)) return false;

  const questionType = String(question?.questionType || question?.type || '').toLowerCase();
  if (['file', 'upload', 'document', 'attachment'].includes(questionType)) return true;

  if (/\b(work\s*sample|portfolio|writing\s*sample)\b/.test(label)) return false;
  if (/\b(upload|attach|file)\b/.test(label)) return true;

  return (
    /^documents?\b(?:\s*(?:\([^)]*\)|[-–—:;,.!*]))*\s*$/.test(label.trim()) ||
    /\b(first|second|third|additional|supporting|supplemental|other|required|optional)\s+documents?\b(?:\s*(?:\([^)]*\)|[-–—:;,.!*]))*\s*$/.test(
      label.trim(),
    )
  );
}
