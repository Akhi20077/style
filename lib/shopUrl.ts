/** Tags outbound shop links so brands can see Style traffic in their analytics. */
export function withStyleUtm(url: string): string {
  const [base, hash] = url.split('#', 2);
  if (/[?&]utm_source=/.test(base)) return url;

  const separator = base.includes('?') ? '&' : '?';
  const tagged = `${base}${separator}utm_source=style&utm_medium=app&utm_campaign=discover`;
  return hash !== undefined ? `${tagged}#${hash}` : tagged;
}
