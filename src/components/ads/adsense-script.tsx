/**
 * Server-rendered Google AdSense loader scoped to editorial & landing pages.
 * Keeps utility, auth, billing, pricing, and thin screens free of third-party ad JS
 * while preserving AdSense review/verification on / and editorial hubs.
 */
export function AdsenseScript() {
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  if (!adsenseClient) return null;
  return (
    <script
      async
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
      crossOrigin="anonymous"
    />
  );
}
