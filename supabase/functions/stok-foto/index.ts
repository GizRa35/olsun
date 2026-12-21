// Pixabay aramasına aracılık eder; anahtar uygulamaya gömülmez. Gizli değer: PIXABAY_KEY
Deno.serve(async (req) => {
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') ?? '').trim().slice(0, 60);
  const page = Math.min(20, Math.max(1, Number(u.searchParams.get('sayfa')) || 1));
  const lang = u.searchParams.get('dil') === 'tr' ? 'tr' : 'en';
  if (!q) return Response.json({ photos: [] });
  const p = new URLSearchParams({ key: Deno.env.get('PIXABAY_KEY') ?? '', q, lang, page: String(page), per_page: '40', image_type: 'photo', orientation: u.searchParams.get('yon') === 'yatay' ? 'horizontal' : 'vertical', safesearch: 'true' });
  const r = await fetch(`https://pixabay.com/api/?${p}`);
  if (!r.ok) return Response.json({ error: 'arama' }, { status: 502 });
  const d = await r.json();
  // yalnızca gerçek fotoğraflar: yapay zekâ üretimleri elenir
  const ai = (h: any) => h.isAiGenerated === true || /(^|[,\s/-])(ai|yapay[- ]zeka)([,\s-]|$)/i.test(`${h.tags} ${h.pageURL}`);
  const photos = d.hits.filter((h: any) => !ai(h)).map((h: any) => ({ id: String(h.id), thumb: h.webformatURL, full: h.largeImageURL, by: h.user, link: h.pageURL, tags: h.tags }));
  // Pixabay kuralı: aynı arama 24 saat önbellekte tutulur
  return Response.json({ photos }, { headers: { 'Cache-Control': 'public, max-age=86400, s-maxage=86400' } });
});
