/**
 * Sanitizes HTML produced by rich text editing or AI responses to prevent XSS
 * while preserving clean document formatting elements.
 */
const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'HR', 'A', 'IMG', 'TABLE', 'THEAD', 'TBODY', 'TFOOT',
  'COLGROUP', 'COL', 'TR', 'TH', 'TD', 'SPAN', 'DIV', 'SUB', 'SUP', 'PRE', 'CODE', 'FONT',
  'INS', 'DEL', 'MARK', 'CAPTION', 'FIGURE', 'FIGCAPTION', 'MATH', 'MROW', 'MFRAC', 'MSUP',
  'MSUB', 'MSQRT', 'MI', 'MN', 'MO', 'MTEXT',
  // Safe static SVG elements for Word Shapes, Org Charts, Flowcharts & Barcodes
  'SVG', 'G', 'DEFS', 'MARKER', 'PATH', 'RECT', 'CIRCLE', 'ELLIPSE', 'POLYGON', 'POLYLINE',
  'LINE', 'TEXT', 'TSPAN', 'LINEARGRADIENT', 'RADIALGRADIENT', 'STOP',
]);

const ALLOWED_ATTRS = new Set([
  'id', 'href', 'src', 'alt', 'referrerpolicy', 'style', 'colspan', 'rowspan', 'align', 'valign', 'width', 'height',
  'cellpadding', 'cellspacing', 'border', 'color', 'face', 'size',
  'class', 'contenteditable', 'data-page-break', 'data-break-label', 'data-excel-link-id', 'data-comment-id', 'data-tc-id', 'data-caption-type', 'data-equation',
  'data-table-theme', 'data-xref-target', 'data-endnote-id', 'data-section-orientation',
  'data-bookmark', 'data-citation-id', 'data-shape-type', 'title',
  'data-tab-cm', 'data-tab-align', 'data-tab-leader', 'data-reader-block', 'data-reader-heading',
  // Safe static SVG attributes
  'xmlns', 'viewbox', 'preserveaspectratio', 'd', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
  'cx', 'cy', 'r', 'rx', 'ry', 'dx', 'dy', 'fill', 'fill-opacity', 'stroke', 'stroke-width',
  'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'opacity',
  'transform', 'text-anchor', 'dominant-baseline', 'font-size', 'font-weight', 'font-family',
  'letter-spacing', 'marker-end', 'marker-start', 'markerwidth', 'markerheight', 'refx', 'refy',
  'orient', 'offset', 'stop-color', 'stop-opacity',
]);

const ALLOWED_CLASSES = new Set([
  'word-page-break', 'word-section-break', 'word-landscape-section', 'word-callout', 'word-dropcap',
  'track-ins', 'track-del', 'tc-focused-ring', 'word-excel-link', 'word-comment-mark', 'word-equation', 'word-caption',
  'word-cover-page', 'word-cell-active', 'word-smartart', 'word-chart-figure', 'word-xref',
  'word-endnote-ref', 'word-endnotes-block', 'word-index-block', 'word-exec-summary', 'word-tab-leader',
  'word-bookmark', 'word-wordart', 'word-citation', 'word-bibliography', 'word-envelope',
  'word-labels-grid', 'word-video-card', 'word-merge-hl',
  'word-shape-block', 'word-diagram-block', 'word-vietqr-card', 'word-barcode-card',
  'word-initial-sign', 'word-dispatch-num',
  'word-tab-stop', 'word-tab-leader-dots', 'word-tab-leader-dashes', 'word-tab-leader-underline', 'word-tab-bar',
  'word-visual-banner', 'word-kpi-grid',
]);

export function sanitizeDocumentHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<(script|style|iframe|object|embed|form|foreignobject)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<(script|iframe|object|embed)[^>]*\/?>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi, '$1=""')
      .replace(/url\s*\(\s*['"]?\s*(?:javascript|data:text\/html)[^)]*\)/gi, '');
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const walk = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tagUpper = el.tagName.toUpperCase();
        if (!ALLOWED_TAGS.has(tagUpper)) {
          // Drop script/iframe/object/style/foreignObject completely; unwrap harmless containers
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'FOREIGNOBJECT', 'ANIMATE', 'SET'].includes(tagUpper)) {
            el.remove();
            continue;
          }
          while (el.firstChild) {
            node.insertBefore(el.firstChild, el);
          }
          el.remove();
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim();
          if (!ALLOWED_ATTRS.has(name) || name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'class') {
            const safeClasses = val.split(/\s+/).filter((cls) => ALLOWED_CLASSES.has(cls));
            if (safeClasses.length > 0) {
              el.setAttribute('class', safeClasses.join(' '));
            } else {
              el.removeAttribute('class');
            }
            continue;
          }
          if (name === 'style' && /(expression\s*\(|javascript:|vbscript:|behavior\s*:|@import|url\s*\(\s*['"]?\s*(?:javascript|data:text\/html))/i.test(val)) {
            el.removeAttribute('style');
            continue;
          }
          if (name === 'href' && /^(?:javascript|vbscript|data):/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'src' && /^(?:javascript|vbscript|data:text\/html|data:image\/svg\+xml)/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'href') {
            el.setAttribute('rel', 'noopener noreferrer');
            el.setAttribute('target', '_blank');
          }
        }
        walk(el);
      }
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}
