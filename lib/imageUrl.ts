/** Width for feed tiles and saved-item cards (tiles are ~130-260pt wide). */
export const FEED_IMAGE_WIDTH = 600;
/** Width for small previews such as collection covers. */
export const THUMB_IMAGE_WIDTH = 400;

function isShopifyImage(url: string): boolean {
  return url.includes('cdn.shopify.com') || url.includes('/cdn/shop/');
}

/**
 * Ask the image CDN for a resized copy. Brand catalog images are often 1-2 MB
 * at full size; Shopify serves a `width`-resized version 4-7x smaller. Other
 * hosts are returned unchanged.
 */
export function sizedImageUrl(url: string, width: number): string {
  if (!url || !isShopifyImage(url)) return url;
  if (/[?&]width=\d+/.test(url)) return url.replace(/([?&]width=)\d+/, `$1${width}`);
  const hashIndex = url.indexOf('#');
  const base = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex);
  return `${base}${base.includes('?') ? '&' : '?'}width=${width}${hash}`;
}
