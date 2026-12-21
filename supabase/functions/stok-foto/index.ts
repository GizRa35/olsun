// Pexels aramasına aracılık eder; anahtar uygulamaya gömülmez. Gizli değer: PEXELS_KEY
Deno.serve(async (req) => {
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') ?? '').trim().slice(0, 60);
  const page = Math.min(20, Math.max(1, Number(u.searchParams.get('sayfa')) || 1));
  const locale = u.searchParams.get('dil') === 'tr' ? 'tr-TR' : 'en-US';
  if (!q) return Response.json({ photos: [] });
  const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=24&page=${page}&locale=${locale}&orientation=portrait`, {
    headers: { Authorization: Deno.env.get('PEXELS_KEY') ?? '' },
  });
  if (!r.ok) return Response.json({ error: 'arama' }, { status: 502 });
  const d = await r.json();
  const photos = d.photos.map((p: any) => ({ id: String(p.id), thumb: p.src.medium, full: p.src.large2x, by: p.photographer, link: p.url }));
  return Response.json({ photos }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
});
