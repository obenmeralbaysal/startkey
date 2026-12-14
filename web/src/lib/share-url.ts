/** Absolute page URL without a hash. A path is joined to the site origin. */
export function canonicalPageUrl(origin: string, path: string): string {
  const bare = path.split("#")[0];
  if (/^https?:\/\//i.test(bare)) return bare;
  const base = origin.replace(/\/$/, "");
  const suffix = bare.startsWith("/") ? bare : `/${bare}`;
  return `${base}${suffix}`;
}

export function shareUrls(pageUrl: string): { facebook: string; x: string; linkedin: string; whatsapp: string } {
  const encoded = encodeURIComponent(pageUrl);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encoded}`,
    x: `https://twitter.com/share?url=${encoded}`,
    linkedin: `https://www.linkedin.com/shareArticle?mini=true&url=${encoded}`,
    whatsapp: `https://web.whatsapp.com/send?text=${encoded}`,
  };
}

const SHARE_HREF: [RegExp, keyof ReturnType<typeof shareUrls>][] = [
  [/https:\/\/www\.facebook\.com\/share(?:r)?(?:\.php|\/sharer\.php)\?[^"]*/g, "facebook"],
  [/https:\/\/twitter\.com\/share\?[^"]*/g, "x"],
  [/https:\/\/www\.linkedin\.com\/shareArticle\?[^"]*/g, "linkedin"],
  [/https:\/\/web\.whatsapp\.com\/send\?[^"]*/g, "whatsapp"],
];

/** Rewrites stored share hrefs to the encoded canonical page URL. */
export function rewriteShareMarkup(html: string, pageUrl: string): string {
  const links = shareUrls(pageUrl);
  let out = html;
  for (const [pattern, key] of SHARE_HREF) {
    out = out.replace(pattern, links[key]);
  }
  return out.replace(
    /<a\b([^>]*href="https:\/\/(?:www\.facebook\.com\/sharer\/sharer\.php|twitter\.com\/share\?|www\.linkedin\.com\/shareArticle\?|web\.whatsapp\.com\/send\?)[^"]*"[^>]*)>/g,
    (_match, attrs: string) => {
      let next = attrs;
      if (!/\btarget=/.test(next)) next += ' target="_blank"';
      if (!/\brel=/.test(next)) next += ' rel="noopener noreferrer"';
      return `<a${next}>`;
    },
  );
}
