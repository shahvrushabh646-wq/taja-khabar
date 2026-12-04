# KhabarShort – deploy guide

Files: `index.html` (app), `api/news.js` (publisher RSS fetcher), `vercel.json`, `package.json` (no dependencies, no build step).

## Deploy (Vercel)
1. Is folder ko GitHub repo me daalo (ya `vercel deploy` se seedha).
2. Vercel me import karo. Framework preset: **Other**. Build command khali rakho.
3. Deploy ke baad kholo: `https://<your-site>/api/news?debug=1`
   - `health` list me dikhega kaunsa feed chal raha hai (`ok:true`) aur kaunsa band hai.
   - Band feed ka URL `api/news.js` ke `SOURCES` me badal do ya hata do. App apne aap skip kar deta hai.
4. Refresh time: `api/news.js` me `CACHE_SECONDS` (3600 = 1 ghanta, 7200 = 2 ghante, 14400 = 4 ghante).

## Naya source / language jodna
`SOURCES` me `["Source Name", "RSS URL"]` add karo. Nayi language ke liye `SOURCES.mr = {...}` banao aur `index.html` me T + language button add karo.
