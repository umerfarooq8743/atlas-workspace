/**
 * Markdown → sanitized HTML. Both libraries load on demand.
 * Output is always passed through DOMPurify before it touches the DOM.
 */
export async function renderMarkdown(markdown: string): Promise<string> {
  const [{ marked }, { default: DOMPurify }] = await Promise.all([import("marked"), import("dompurify")]);
  const raw = await marked.parse(markdown, { gfm: true, breaks: false, async: true });
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target"],
    // <input> stays so GFM task-list checkboxes render; they're disabled below.
    FORBID_TAGS: ["style", "form", "button", "textarea", "select", "iframe"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  }).replace(/<input /g, "<input disabled ");
}
