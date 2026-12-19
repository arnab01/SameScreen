const $ = (id) => document.getElementById(id);                     // short way to find an element

// Creates an element. Text is added safely, never as HTML.
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);  // make it and set its properties
  node.append(...children);                                        // put the children inside
  return node;                                                     // give it back
}

// ---------- The group ----------
// Reads a group from a shared link, or returns null if the link is missing or damaged.
function groupFromLink() {
  try {
    const list = JSON.parse(decodeURIComponent(location.hash.slice(1))); // the group sits after the # sign
    const good = list.filter(([, c, s]) => COUNTRIES.includes(c) && Array.isArray(s)); // drop anything invalid
    return good.length ? good.map(([name, country, services]) => ({ name: String(name).slice(0, 20), country, services })) : null;
  } catch { return null; }                                         // not a group link
}

let people = groupFromLink() || JSON.parse(localStorage.getItem("people") || "null") || [ // load the saved group, or start with two
  { name: "Me", country: "IN", services: ["Netflix", "Prime Video"] },
  { name: "Friend", country: "US", services: ["Netflix", "Prime Video", "Hulu"] },
];
let editing = -1;                                                  // which ticket is open (-1 = none)
let latest = 0;                                                    // number of the newest request
let repeat = null;                                                 // redraws the results after a group change

// Saves the group, redraws it, and refreshes any results on screen.
function groupChanged() {
  localStorage.setItem("people", JSON.stringify(people));          // remember it for next time
  drawPeople();                                                    // redraw the tickets
  if (repeat) repeat();                                            // results depend on the group
}

// Draws all tickets, plus the editor for the open one.
function drawPeople() {
  $("people").replaceChildren();                                   // clear the old tickets
  people.forEach((p, i) => {                                       // one ticket per person
    const ticket = el("button", { className: "ticket" }, el("b", { textContent: p.name || "Friend" }), el("span", { textContent: countryName(p.country) }));
    ticket.setAttribute("aria-expanded", i === editing);           // marks the open ticket
    ticket.onclick = () => { editing = i === editing ? -1 : i; drawPeople(); }; // open or close it
    $("people").append(ticket);                                    // add it to the page
  });
  const add = el("button", { className: "add", textContent: "Add person" }); // the add button
  add.onclick = () => {                                            // when pressed
    people.push({ name: "Friend " + people.length, country: "GB", services: ["Netflix"] }); // add a new person
    editing = people.length - 1;                                   // open their ticket
    groupChanged();                                                // save and redraw
  };
  $("people").append(add);                                         // goes after the tickets
  if (people[editing]) $("people").append(drawEditor(people[editing])); // show the editor if one is open
  const shared = sharedServices(people);                           // services everyone has
  $("shared").textContent = shared.length ? "You all have " + shared.join(", ") + "." : "No service in common yet. Tap a ticket to edit it.";
}

// Draws the form for one person.
function drawEditor(p) {
  const name = el("input", { value: p.name, maxLength: 20 });      // name box
  name.setAttribute("aria-label", "Name");                         // label for screen readers
  name.onchange = () => { p.name = name.value.trim(); groupChanged(); }; // save a new name
  const country = el("select");                                    // country dropdown
  country.setAttribute("aria-label", "Country");                   // label for screen readers
  [...COUNTRIES].sort((a, b) => countryName(a).localeCompare(countryName(b))) // A to Z by name
    .forEach((c) => country.append(el("option", { value: c, textContent: countryName(c) }))); // one option each
  country.value = p.country;                                       // show the current choice
  country.onchange = () => { p.country = country.value; groupChanged(); }; // save a new country
  const chips = el("div", { className: "chips" });                 // the service buttons
  SERVICES.forEach(({ name: s }) => {                              // one button per service
    const on = p.services.includes(s);                             // does this person have it?
    const chip = el("button", { className: "chip", textContent: s }); // the button
    chip.setAttribute("aria-pressed", on);                         // filled in when they have it
    chip.onclick = () => { p.services = on ? p.services.filter((x) => x !== s) : [...p.services, s]; groupChanged(); }; // switch it
    chips.append(chip);                                            // add it to the row
  });
  const box = el("div", { className: "editor" }, el("div", { className: "row" }, name, country), chips); // put it together
  if (people.length > 1) {                                         // always keep one person
    const remove = el("button", { className: "link", textContent: "Remove" }); // remove button
    remove.onclick = () => { people.splice(people.indexOf(p), 1); editing = -1; groupChanged(); }; // take them out
    box.append(remove);                                            // add it at the end
  }
  return box;                                                      // the finished form
}

// ---------- Results ----------
const say = (text) => $("results").replaceChildren(el("p", { className: "muted", textContent: text })); // shows one message

// Runs a task, shows errors, and ignores answers that arrive after a newer request.
async function run(message, task) {
  const mine = ++latest;                                           // this request's number
  say(message);                                                    // "Searching..."
  try {
    const nodes = await task();                                    // do the work
    if (mine === latest) $("results").replaceChildren(...nodes);   // show it only if still the newest
  } catch (e) {
    if (mine === latest) say(e instanceof TypeError ? "Couldn't connect. Check your connection." : e.message); // say what failed
  }
}

// One title card. "services" are shown as green tags.
function card(t, services = []) {
  const poster = t.poster ? el("img", { className: "poster", src: t.poster, alt: "" }) : el("div", { className: "poster", textContent: t.title[0] }); // picture or first letter
  const info = el("div", {}, el("h3", { textContent: t.title }), el("div", { className: "muted", textContent: [t.type === "tv" ? "Show" : "Movie", t.year].filter(Boolean).join(", ") })); // name, type, year
  services.forEach((s) => info.append(el("span", { className: "tag", textContent: s }))); // green tags
  const button = el("button", { className: "title" }, poster, info); // the whole card is a button
  button.onclick = () => showTitle(t);                             // opens the details
  return button;
}

// Details for one title: the verdict, each person, then every country.
function showTitle(t) {
  repeat = () => showTitle(t);                                     // refresh this if the group changes
  return run("Checking every country...", async () => {
    const on = await getAvailability(t);                           // country -> services
    const together = watchTogetherOn(on, people);                  // the main rule
    const verdict = el("div", { className: "verdict" + (together.length ? " yes" : ""), textContent: together.length ? "Watch together on " + together.join(" or ") : "No single service works for everyone" });
    const table = el("table");                                     // one row per person
    people.forEach((p) => {
      const here = on[p.country] || [];                            // services in their country
      const has = here.filter((s) => p.services.includes(s));      // the ones they pay for
      const needs = here.filter((s) => !p.services.includes(s));   // the ones they don't
      const cell = el("td");                                       // right side of the row
      if (has.length) cell.append(el("span", { textContent: "Has it on " + has.join(", ") })); // can watch now
      if (needs.length) cell.append(el("span", { className: "muted", textContent: "Would need " + needs.join(" or ") })); // could watch
      if (!here.length) cell.append("Not on these services here"); // can't watch
      table.append(el("tr", {}, el("td", {}, el("b", { textContent: p.name || "Friend" }), el("span", { className: "muted", textContent: countryName(p.country) })), cell));
    });
    const all = el("table");                                       // one row per country
    Object.keys(on).filter((c) => on[c].length).sort((a, b) => countryName(a).localeCompare(countryName(b)))
      .forEach((c) => all.append(el("tr", {}, el("td", { textContent: countryName(c) }), el("td", { textContent: on[c].join(", ") }))));
    const count = all.rows.length;                                 // how many countries have it
    const more = el("details", {}, el("summary", { textContent: `All countries (${count})` }), all); // folded by default
    return [card(t), verdict, table, more];                        // show them in this order
  });
}

// Finds popular titles that work for the whole group.
function findForUs(type, page = 1, found = []) {
  repeat = () => findForUs(type);                                  // start again if the group changes
  const services = sharedServices(people);                         // what everyone has
  if (!services.length) { latest++; return say("Nobody shares a service yet, so there's nothing to match."); } // stop early
  return run("Comparing catalogues...", async () => {
    const list = await getCandidates(type, services, people[0].country, page); // popular where the first person lives
    const checked = await Promise.all(list.map(async (t) => ({ t, on: watchTogetherOn(await getAvailability(t), people) }))); // check each one
    const good = [...found, ...checked.filter((x) => x.on.length)]; // keep only the ones that work
    const nodes = good.map((x) => card(x.t, x.on));                // draw them
    if (!good.length) nodes.push(el("p", { className: "muted", textContent: "No matches in this batch." })); // nothing found
    if (list.length === 20) {                                      // a full page means there are more
      const more = el("button", { className: "primary", textContent: "Check more titles" }); // next page button
      more.onclick = () => findForUs(type, page + 1, good);        // keep what we have and add to it
      nodes.push(more);
    }
    return nodes;
  });
}

// ---------- Buttons ----------
$("checkPanel").onsubmit = (e) => {                                // search form
  e.preventDefault();                                              // don't reload the page
  const q = $("query").value.trim();                               // what they typed
  if (!q) return;                                                  // ignore an empty search
  repeat = null;                                                   // search results don't depend on the group
  run("Searching...", async () => {
    const list = await searchTitles(q);                            // look it up
    return list.length ? list.map((t) => card(t)) : [el("p", { className: "muted", textContent: `Nothing found for "${q}".` })];
  });
};
$("findMovies").onclick = () => findForUs("movie");                // find movies
$("findShows").onclick = () => findForUs("tv");                    // find shows

// Switches between the two tabs.
function openTab(find) {
  $("findPanel").hidden = !find;                                   // show one panel
  $("checkPanel").hidden = find;                                   // hide the other
  $("tabFind").setAttribute("aria-pressed", find);                 // underline the open tab
  $("tabCheck").setAttribute("aria-pressed", !find);
  latest++;                                                        // ignore anything still loading
  repeat = null;                                                   // nothing to refresh now
  $("results").replaceChildren();                                  // start clean
  if (!find && isDemo()) say("Try Night Ferry, Orbit Café or Paper Kingdom."); // sample titles to search
}
$("tabCheck").onclick = () => openTab(false);
$("tabFind").onclick = () => openTab(true);

$("share").onclick = async () => {                                 // copy a link to this group
  const group = people.map((p) => [p.name, p.country, p.services]); // keep it short
  const link = location.href.split("#")[0] + "#" + encodeURIComponent(JSON.stringify(group)); // put it after the #
  try {
    await navigator.clipboard.writeText(link);                     // copy it
    $("share").textContent = "Link copied";                        // tell the user
    setTimeout(() => { $("share").textContent = "Copy group link"; }, 2000); // change it back
  } catch { prompt("Copy this link:", link); }                     // some browsers don't allow copying
};

// ---------- Start ----------
checkSetup().then(() => {                                          // find out if we have real data
  $("demoNote").hidden = !isDemo();                                // note only for sample data
  drawPeople();                                                    // draw the group
  openTab(false);                                                  // start on "Check a title"
});
