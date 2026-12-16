import type { Language } from '../types';

export interface PageSeoInput {
  title: string;
  description: string;
  canonicalPath?: string;
  lang?: Language;
  noindex?: boolean;
}

function upsertMetaTag(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Dynamically updates page title, meta description, robots directives,
 * canonical URL, and OpenGraph / Twitter cards for SPA route changes.
 */
export function applyPageSeo({
  title,
  description,
  canonicalPath,
  lang = 'vi',
  noindex = false,
}: PageSeoInput): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  document.title = title;
  document.documentElement.lang = lang === 'en' ? 'en' : 'vi';

  const origin = window.location.origin || 'https://nexoerp.asia';
  const normalizedOrigin = origin.includes('nexoerp.asia') ? 'https://nexoerp.asia' : origin;
  const resolvedPath = canonicalPath ?? window.location.pathname;
  const canonicalUrl = `${normalizedOrigin}${resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`}`;

  const robotsContent = noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

  upsertMetaTag('meta[name="description"]', 'name', 'description', description);
  upsertMetaTag('meta[name="robots"]', 'name', 'robots', robotsContent);
  upsertCanonicalLink(canonicalUrl);

  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[property="og:locale"]', 'property', 'og:locale', lang === 'en' ? 'en_US' : 'vi_VN');

  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
}
