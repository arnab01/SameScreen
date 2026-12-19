let demo = true;                                                   // true until the server says it has a key
const isDemo = () => demo;                                         // demo mode uses the made-up titles

// Asks the server whether the TMDB key is set up.
async function checkSetup() {
  if (location.protocol === "file:") return;                       // opened from a folder, so there's no server
  const res = await fetch("/api/tmdb?path=status").catch(() => null); // ask the server
  if (!res || res.status === 404) return;                          // no server function here, stay in demo mode
  const info = await res.json().catch(() => ({ ready: true }));    // a glitch shouldn't show sample titles
  demo = !info.ready;                                              // use real data if the key is ready
}

// Sends one request to our own server function, which asks TMDB.
async function tmdb(path, params = {}) {
  const res = await fetch("/api/tmdb?" + new URLSearchParams({ path, ...params })); // make the request
  if (res.status === 401) throw new Error("TMDB didn't accept the site's key."); // wrong key
  if (res.status === 429) throw new Error("Too many requests. Wait a few seconds and try again."); // too fast
  if (!res.ok) throw new Error("Couldn't get streaming data. Try again in a moment."); // anything else
  return res.json();                                               // hand back the data
}

// Movies use "title", shows use "name". This makes them the same shape.
function tidy(item, type) {
  return {
    id: item.id,                                                   // TMDB's number for this title
    type,                                                          // "movie" or "tv"
    title: item.title || item.name,                                // the display name
    year: (item.release_date || item.first_air_date || "").slice(0, 4), // just the year
    poster: item.poster_path ? "/poster" + item.poster_path : "", // small picture
  };
}

// Finds titles by name.
async function searchTitles(query) {
  if (isDemo()) return DEMO.filter((t) => t.title.toLowerCase().includes(query.toLowerCase())); // sample data
  const data = await tmdb("/search/multi", { query });             // searches movies, shows and people
  return data.results.filter((r) => r.media_type !== "person")     // drop the people
    .slice(0, 8).map((r) => tidy(r, r.media_type));                // keep the first eight
}

// Gets every country's services for one title, in a single request.
async function getAvailability(title) {
  if (isDemo()) return title.on;                                   // sample data
  const data = await tmdb(`/${title.type}/${title.id}/watch/providers`); // all countries at once
  const out = {};                                                  // country code -> service names
  for (const [country, info] of Object.entries(data.results)) {    // go through each country
    const names = (info.flatrate || []).map((p) => p.provider_name); // "flatrate" = included in a subscription
    out[country] = toServices(names);                              // keep the services we support
  }
  return out;                                                      // the finished table
}

// Gets popular titles on the shared services in one country. These are only candidates to check.
async function getCandidates(type, services, country, page) {
  if (isDemo()) return page === 1 ? DEMO.filter((t) => t.type === type) : []; // sample data has one page
  const list = await tmdb(`/watch/providers/${type}`, { watch_region: country }); // services in this country
  const ids = list.results                                         // turn service names into TMDB ids
    .filter((p) => toServices([p.provider_name]).some((s) => services.includes(s))) // only the shared ones
    .map((p) => p.provider_id);                                    // keep the id
  if (!ids.length) return [];                                      // none of them run in this country
  const data = await tmdb(`/discover/${type}`, {                   // ask for matching titles
    watch_region: country,                                         // in this country
    with_watch_providers: ids.join("|"),                           // "|" means any of these services
    with_watch_monetization_types: "flatrate",                     // subscription only, no rentals
    sort_by: "popularity.desc",                                    // most popular first
    page,                                                          // 20 titles per page
  });
  return data.results.map((r) => tidy(r, type));                   // same shape as search results
}
