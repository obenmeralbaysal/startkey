export type PermanentRedirect = {
  source: string;
  destination: string;
  statusCode: 301;
};

/**
 * `/portfoyler` is a 404. The public catalogue path is `/portfoy`.
 * Next.js keeps the original query string on these permanent redirects.
 * `/portal/desk/portfoyler` is a different route and is not listed here.
 */
export const portfolioRedirects: PermanentRedirect[] = [
  {
    source: "/:lang(tr|en|de)/portfoyler",
    destination: "/:lang/portfoy",
    statusCode: 301,
  },
  {
    source: "/:lang(tr|en|de)/portfoyler/:path*",
    destination: "/:lang/portfoy/:path*",
    statusCode: 301,
  },
  {
    source: "/portfoyler",
    destination: "/tr/portfoy",
    statusCode: 301,
  },
  {
    source: "/portfoyler/:path*",
    destination: "/tr/portfoy/:path*",
    statusCode: 301,
  },
];
