/**
 * Markdown → sanitized HTML. Both libraries load on demand.
 * Output is always passed through DOMPurify before it touches the DOM.
 */
export async function renderMarkdown(markdown: string): Promise<string> {
  const [{ marked }, { default: DOMPurify }] = await Promise.all([import("marked"), import("dompurify")]);
  const raw = await marked.parse(markdown, { gfm: true, breaks: false, async: true });
  const fragment = DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target"],
    RETURN_DOM_FRAGMENT: true,
    // <input> stays so GFM task-list checkboxes render; they're disabled below.
    FORBID_TAGS: ["style", "form", "button", "textarea", "select", "iframe", "video", "audio", "source", "track", "picture"],
    FORBID_ATTR: ["style", "srcset", "background", "ping"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
  // Sanitizing scripts alone still permits tracking pixels and CSS requests.
  // Markdown keeps embedded raster images; remote assets require no request.
  for (const image of fragment.querySelectorAll("img")) {
    if (!/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z\d+/=\s]+$/i.test(image.getAttribute("src") ?? "")) {
      image.replaceWith(document.createTextNode(image.alt || "[Remote image blocked]"));
    }
  }
  for (const input of fragment.querySelectorAll("input")) {
    input.disabled = true;
    input.setAttribute("aria-label", input.closest("li")?.textContent?.trim() || "Task item");
  }
  const container = document.createElement("div");
  container.append(fragment);
  return container.innerHTML;
}
