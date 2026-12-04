// KhabarShort news API — fetches RSS DIRECTLY from publishers (no aggregator, no AI rewriting).
// Zero npm dependencies. Cached at Vercel's edge (see CACHE_SECONDS), so news is 1–3 hrs behind at most.

const CACHE_SECONDS = 3600;          // 1 ghanta. 2-4 ghante chahiye to 7200 / 14400 kar do.
const FETCH_TIMEOUT_MS = 7000;
const MAX_AGE_HOURS = 96;            // isse purani khabar nahi dikhayenge
const PER_SOURCE_CAP = 8;            // ek source se ek category me max itni (variety ke liye)
const MAX_PER_CATEGORY = 30;

const HT = "https://www.hindustantimes.com/feeds/rss";
const TOI = "https://timesofindia.indiatimes.com/rssfeeds";
const IE = "https://indianexpress.com/section";
const HINDU = "https://www.thehindu.com";
const BBC = "https://feeds.bbci.co.uk/news";
const LH = "https://api.livehindustan.com/feeds/rss";

// [Source name, feed URL]. Koi feed band ho gaya to bas skip ho jayega; /api/news?debug=1 se health dekho.
const SOURCES = {
  en: {
    top: [
      ["The Hindu", `${HINDU}/news/national/feeder/default.rss`],
      ["NDTV", "https://feeds.feedburner.com/ndtvnews-top-stories"],
      ["Indian Express", "https://indianexpress.com/feed/"],
      ["Hindustan Times", `${HT}/topnews/rssfeed.xml`],
      ["Times of India", "https://timesofindia.indiatimes.com/rssfeedstopstories.cms"],
    ],
    india: [
      ["The Hindu", `${HINDU}/news/national/feeder/default.rss`],
      ["NDTV", "https://feeds.feedburner.com/ndtvnews-india-news"],
      ["Indian Express", `${IE}/india/feed/`],
      ["Hindustan Times", `${HT}/india-news/rssfeed.xml`],
      ["Times of India", `${TOI}/-2128936835.cms`],
    ],
    world: [
      ["The Hindu", `${HINDU}/news/international/feeder/default.rss`],
      ["BBC News", `${BBC}/world/rss.xml`],
      ["NDTV", "https://feeds.feedburner.com/ndtvnews-world-news"],
      ["Indian Express", `${IE}/world/feed/`],
      ["Hindustan Times", `${HT}/world-news/rssfeed.xml`],
      ["Times of India", `${TOI}/296589292.cms`],
    ],
    business: [
      ["The Hindu", `${HINDU}/business/feeder/default.rss`],
      ["BBC News", `${BBC}/business/rss.xml`],
      ["Indian Express", `${IE}/business/feed/`],
      ["Hindustan Times", `${HT}/business/rssfeed.xml`],
      ["Times of India", `${TOI}/1898055.cms`],
    ],
    sports: [
      ["The Hindu", `${HINDU}/sport/feeder/default.rss`],
      ["Indian Express", `${IE}/sports/feed/`],
      ["Hindustan Times", `${HT}/sports/rssfeed.xml`],
      ["Times of India", `${TOI}/4719148.cms`],
      ["BBC Sport", "https://feeds.bbci.co.uk/sport/rss.xml"],
    ],
    technology: [
      ["The Hindu", `${HINDU}/sci-tech/technology/feeder/default.rss`],
      ["BBC News", `${BBC}/technology/rss.xml`],
      ["Indian Express", `${IE}/technology/feed/`],
      ["Hindustan Times", `${HT}/technology/rssfeed.xml`],
      ["Times of India", `${TOI}/66949542.cms`],
    ],
    entertainment: [
      ["The Hindu", `${HINDU}/entertainment/feeder/default.rss`],
      ["Indian Express", `${IE}/entertainment/feed/`],
      ["Hindustan Times", `${HT}/entertainment/rssfeed.xml`],
      ["Times of India", `${TOI}/1081479906.cms`],
    ],
    science: [
      ["The Hindu", `${HINDU}/sci-tech/science/feeder/default.rss`],
      ["BBC News", `${BBC}/science_and_environment/rss.xml`],
      ["Hindustan Times", `${HT}/science/rssfeed.xml`],
    ],
  },
  hi: {
    top: [
      ["BBC हिन्दी", "https://feeds.bbci.co.uk/hindi/rss.xml"],
      ["नवभारत टाइम्स", "https://navbharattimes.indiatimes.com/rssfeedstopstories.cms"],
      ["अमर उजाला", "https://www.amarujala.com/rss/breaking-news.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/national/rssfeed.xml`],
    ],
    india: [
      ["BBC हिन्दी", "https://feeds.bbci.co.uk/hindi/india/rss.xml"],
      ["अमर उजाला", "https://www.amarujala.com/rss/india-news.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/national/rssfeed.xml`],
      ["नवभारत टाइम्स", "https://navbharattimes.indiatimes.com/rssfeedstopstories.cms"],
    ],
    world: [
      ["BBC हिन्दी", "https://feeds.bbci.co.uk/hindi/international/rss.xml"],
      ["अमर उजाला", "https://www.amarujala.com/rss/world.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/international/rssfeed.xml`],
    ],
    business: [
      ["अमर उजाला", "https://www.amarujala.com/rss/business.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/business/rssfeed.xml`],
    ],
    sports: [
      ["BBC हिन्दी", "https://feeds.bbci.co.uk/hindi/sport/rss.xml"],
      ["अमर उजाला", "https://www.amarujala.com/rss/sports.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/sports/rssfeed.xml`],
    ],
    technology: [
      ["अमर उजाला", "https://www.amarujala.com/rss/tech-and-auto.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/gadgets/rssfeed.xml`],
    ],
    entertainment: [
      ["अमर उजाला", "https://www.amarujala.com/rss/entertainment.xml"],
      ["लाइव हिन्दुस्तान", `${LH}/entertainment/rssfeed.xml`],
    ],
    science: [
      ["BBC हिन्दी", "https://feeds.bbci.co.uk/hindi/science/rss.xml"],
    ],
  },
};

// ---------- tiny RSS/Atom parser (no dependencies) ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…" };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENT[e.toLowerCase()] ?? m;
  });
const unwrap = (s) => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
const getTag = (block, name) => {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? unwrap(m[1]) : "";
};
const attr = (tagStr, name) => {
  const m = tagStr.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return m ? decode(m[1]) : "";
};
const textOf = (raw) => {
  let s = decode(unwrap(raw || ""));
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ");
  return decode(s).replace(/\s+/g, " ").trim();
};
const https = (u) => (u ? u.replace(/^http:\/\//i, "https://") : "");

function findImage(block) {
  const tries = [
    () => { const m = block.match(/<media:content[^>]*>/i); return m && /image|jpe?g|png|webp/i.test(m[0]) ? attr(m[0], "url") : ""; },
    () => { const m = block.match(/<media:thumbnail[^>]*>/i); return m ? attr(m[0], "url") : ""; },
    () => { const m = block.match(/<enclosure[^>]*>/i); return m && /image/i.test(m[0]) ? attr(m[0], "url") : ""; },
    () => { const m = block.match(/<media:content[^>]*>/i); return m ? attr(m[0], "url") : ""; },
    () => {
      const html = decode(unwrap(getTag(block, "content:encoded") + getTag(block, "description")));
      const m = html.match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
      return m ? m[1] : "";
    },
  ];
  for (const t of tries) {
    const u = https(t());
    if (/^https:\/\//i.test(u) && !/(logo|favicon|sprite|1x1|pixel|blank)/i.test(u)) return u;
  }
  return "";
}

function trimWords(s, maxChars) {
  if (s.length <= maxChars) return s;
  const cut = s.slice(0, maxChars);
  const lastStop = Math.max(cut.lastIndexOf("।"), cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  if (lastStop > maxChars * 0.5) return cut.slice(0, lastStop + 1).trim();
  return cut.replace(/\s+\S*$/, "").trim() + "…";
}

function cleanSummary(raw, title) {
  let s = textOf(raw);
  s = s.replace(/\s*(The post .* appeared first on .*|Continue reading.*|Read more.*|और पढ़ें.*|पूरी खबर.*)$/i, "").trim();
  const norm = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (s.length < 40 || norm(s) === norm(title) || norm(s).startsWith(norm(title)) && norm(s).length < norm(title).length + 25) return "";
  return trimWords(s, 380);
}

function parseFeed(xml, source) {
  const out = [];
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  for (const b of blocks) {
    const title = textOf(getTag(b, "title"));
    let link = textOf(getTag(b, "link"));
    if (!link) {
      const m = b.match(/<link[^>]*href\s*=\s*["'][^"']+["'][^>]*>/i);
      if (m) link = attr(m[0], "href");
    }
    if (!link) link = textOf(getTag(b, "guid"));
    const dateStr = textOf(getTag(b, "pubDate") || getTag(b, "published") || getTag(b, "updated") || getTag(b, "dc:date"));
    const t = Date.parse(dateStr);
    if (!title || !/^https?:\/\//i.test(link) || !t) continue;
    out.push({
      title,
      summary: cleanSummary(getTag(b, "description") || getTag(b, "summary") || getTag(b, "content:encoded"), title),
      url: https(link),
      image: findImage(b),
      source,
      publishedAt: new Date(t).toISOString(),
      _t: t,
    });
  }
  return out;
}

async function fetchFeed(source, url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; KhabarShortBot/1.0; +RSS reader)",
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5",
      },
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const items = parseFeed(await r.text(), source);
    if (!items.length) throw new Error("no items parsed");
    return { ok: true, items };
  } catch (e) {
    return { ok: false, items: [], error: String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

const words = (t) => new Set(t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((w) => w.length > 2));
function similar(a, b) {
  if (!a.size || !b.size) return false;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter) > 0.7;
}

function assemble(items) {
  const cutoff = Date.now() - MAX_AGE_HOURS * 3600 * 1000;
  const fresh = items.filter((i) => i._t >= cutoff && i._t <= Date.now() + 3600 * 1000).sort((a, b) => b._t - a._t);
  const seenUrl = new Set(), kept = [], perSource = {};
  for (const it of fresh) {
    if (seenUrl.has(it.url)) continue;
    if ((perSource[it.source] || 0) >= PER_SOURCE_CAP) continue;
    const w = words(it.title);
    if (kept.some((k) => similar(k._w, w))) continue;
    seenUrl.add(it.url);
    perSource[it.source] = (perSource[it.source] || 0) + 1;
    kept.push({ ...it, _w: w });
    if (kept.length >= MAX_PER_CATEGORY) break;
  }
  return kept.map(({ _t, _w, ...rest }) => rest);
}

module.exports = async (req, res) => {
  const lang = req.query && req.query.lang === "hi" ? "hi" : "en";
  const debug = !!(req.query && req.query.debug);
  const plan = SOURCES[lang];
  const health = [];
  const categories = {};

  await Promise.all(
    Object.keys(plan).map(async (cat) => {
      const results = await Promise.all(plan[cat].map(([name, url]) => fetchFeed(name, url).then((r) => ({ name, url, ...r }))));
      const all = [];
      for (const r of results) {
        health.push({ category: cat, source: r.name, url: r.url, ok: r.ok, count: r.items.length, error: r.error });
        all.push(...r.items);
      }
      categories[cat] = assemble(all);
    })
  );

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", debug ? "no-store" : `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`);
  const body = { lang, updatedAt: new Date().toISOString(), categories };
  if (debug) body.health = health.sort((a, b) => Number(a.ok) - Number(b.ok));
  res.status(200).json(body);
};

module.exports._parseFeed = parseFeed; // testing ke liye
