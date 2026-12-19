// The streaming services we support. "match" finds the service in JustWatch's provider names.
const SERVICES = [
  { name: "Netflix", match: /^netflix/i },                                        // also matches "Netflix Standard with Ads"
  { name: "Prime Video", match: /^amazon prime video( with ads)?$/i },            // ignores "X Amazon Channel" add-ons
  { name: "Disney+", match: /^disney (plus|\+)|^disney\+/i },                     // "Disney Plus"
  { name: "JioHotstar", match: /hotstar/i },                                      // India's service, separate from Disney+
  { name: "HBO Max", match: /^(hbo )?max$/i },                                    // has been listed under both names
  { name: "Hulu", match: /^hulu$/i },                                             // US only
  { name: "Crunchyroll", match: /^crunchyroll$/i },                               // anime
  { name: "Apple TV+", match: /^apple tv( plus|\+)?$/i },                         // has been listed under both names
  { name: "Paramount+", match: /^paramount(\+| plus)( (essential|premium|basic with ads))?$/i }, // ignores channel add-ons
];

// Country codes shown in the dropdown. Add more two-letter codes here if you need them.
const COUNTRIES = "AE AR AU AT BE BR CA CH CL CO CZ DE DK EG ES FI FR GB GR HK HU ID IE IL IN IT JP KE KR MX MY NG NL NO NZ PE PH PL PT RO SA SE SG TH TR TW US ZA".split(" ");

// Turns "IN" into "India" using the browser's own country list.
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code) => regionNames.of(code);

// Turns raw provider names into our short list, without repeats.
function toServices(rawNames) {
  return SERVICES.filter((s) => rawNames.some((raw) => s.match.test(raw))).map((s) => s.name);
}

// Services that every person in the group pays for.
function sharedServices(people) {
  return SERVICES.map((s) => s.name).filter((name) => people.every((p) => p.services.includes(name)));
}

// THE MAIN RULE: a service works only if everyone has it AND it carries the title in each person's country.
// "availability" looks like { IN: ["Netflix"], US: ["Netflix", "Hulu"] }.
function watchTogetherOn(availability, people) {
  return sharedServices(people).filter((name) =>
    people.every((p) => (availability[p.country] || []).includes(name))
  );
}
