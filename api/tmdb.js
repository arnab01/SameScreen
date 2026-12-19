// Runs on the server, so visitors never see the TMDB key.
// It also means visitors don't connect to TMDB themselves, which some Indian networks block.

// Only these TMDB addresses are allowed, so nobody can use your key for anything else.
const ALLOWED = [
  /^\/search\/multi$/,                                             // search by name
  /^\/discover\/(movie|tv)$/,                                      // popular titles
  /^\/watch\/providers\/(movie|tv)$/,                              // services in a country
  /^\/(movie|tv)\/\d+\/watch\/providers$/,                         // where one title streams
];

export default async function handler(req, res) {
  const key = process.env.TMDB_KEY;                                // the secret key, set in Vercel
  const { path = "", ...params } = req.query;                      // split the address from its options
  if (path === "status") return res.status(200).json({ ready: Boolean(key) }); // is the key set up?
  if (!key) return res.status(503).json({ error: "No key" });      // can't continue without it
  if (!ALLOWED.some((rule) => rule.test(path))) return res.status(400).json({ error: "Not allowed" }); // block the rest

  const url = new URL("https://api.themoviedb.org/3" + path);      // build the TMDB address
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v); // add the options
  const headers = {};                                              // extra request details
  if (key.length > 40) headers.Authorization = "Bearer " + key;    // long token goes in a header
  else url.searchParams.set("api_key", key);                       // short key goes in the address

  try {
    const reply = await fetch(url, { headers });                   // ask TMDB
    if (!reply.ok) return res.status(reply.status).json({ error: "TMDB error" }); // pass on the problem
    const data = await reply.json();                               // read the answer
    res.setHeader("Cache-Control", "s-maxage=86400");              // reuse this answer for a day
    return res.status(200).json(data);                             // send it to the page
  } catch {
    return res.status(502).json({ error: "Couldn't reach TMDB" }); // TMDB is down
  }
}
