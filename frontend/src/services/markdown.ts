import MarkdownIt from "markdown-it";
import hljs from "highlight.js";
import DOMPurify from "dompurify";

const md = new MarkdownIt({
  linkify: true,
  breaks: true,
  highlight: (code, lang) => {
    try {
      if (lang && hljs.getLanguage(lang)) {
        const html = hljs.highlight(code, { language: lang }).value;
        return `<pre><code class="hljs language-${lang}">${html}</code></pre>`;
      }
      const html = hljs.highlightAuto(code).value;
      return `<pre><code class="hljs">${html}</code></pre>`;
    } catch {
      return `<pre><code>${md.utils.escapeHtml(code)}</code></pre>`;
    }
  },
});

export function renderMarkdown(input: string): string {
  const html = md.render(input ?? "");
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
  });
}

