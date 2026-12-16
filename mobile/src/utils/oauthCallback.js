/**
 * Extract OAuth query and hash parameters from a deep-link or web redirect URL.
 * Supports Supabase implicit fragments (#access_token=...) and direct query params.
 * @param {string | null | undefined} url
 */
export function parseOAuthCallbackUrl(url) {
  if (!url || typeof url !== 'string') return null;

  const result = {};

  const parseSegment = (segment) => {
    if (!segment) return;
    const pairs = segment.split('&');
    for (const pair of pairs) {
      if (!pair) continue;
      const eqIdx = pair.indexOf('=');
      const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
      const rawVal = eqIdx >= 0 ? pair.slice(eqIdx + 1) : '';
      const key = decodeURIComponent(rawKey);
      const val = decodeURIComponent(rawVal.replace(/\+/g, ' '));
      result[key] = val;
    }
  };

  const hashIdx = url.indexOf('#');
  const withoutHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url;
  const hashPart = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';

  const queryIdx = withoutHash.indexOf('?');
  const queryPart = queryIdx >= 0 ? withoutHash.slice(queryIdx + 1) : '';

  parseSegment(queryPart);
  parseSegment(hashPart);

  return result;
}
