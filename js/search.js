// The index of names on the page of the saints. A letter or a search shows the names as rows, in place of the pictures there.
// Rulers, heretics and persecutors stand among the saints, but in gray and with a red word.
(() => {
  const { el, people, feasts, lives, days } = SYN;

  // Only the letters matter: "Йоан" is "Иоан", and "Илѝ" is "Или"
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^а-яa-z0-9]+/g, " ").trim();
  // The names that are written in another way today; they are found after the second letter
  const today = { иван: "иоан", исус: "иисус", ерусалим: "иерусалим" };
  const spellings = (word) => [word, ...Object.entries(today).flatMap(([now, old]) => (word.length > 1 && now.startsWith(word) ? [old] : word.startsWith(now) ? [old + word.slice(now.length)] : []))];
  const holy = /^(св|свети|света|преп|преподобни|преподобна)$/; // these are not looked for
  const has = (text, words) => words.every((word) => spellings(word).some((one) => ` ${text}`.includes(` ${one}`)));

  const byName = (a, b) => a.name.localeCompare(b.name, "bg");
  // the day of the feast, the own day of the saint, or the day on which the saint stands in the volumes
  const dayOf = (id) => {
    const feast = feasts[id in feasts ? id : SYN.daysOf(id).find((one) => SYN.ownDay(feasts[one], id) || feasts[one].people.length === 1)];
    const day = feast?.month ? `${feast.month}-${feast.day}` : Object.keys(days).find((one) => days[one].some((entry) => entry.id === id && !entry.name));
    return day ? SYN.dayName(day) : "";
  };
  // name: what is looked through first; more: titles, towns and days
  const names = Object.keys(people)
    .map((id) => {
      const { name, rest } = SYN.parts(id);
      const { saint, ruler, tag, unnamed, role = "" } = people[id];
      const listed = Boolean(saint || ruler || tag) && !unnamed && id !== "hristos" && id !== "bogorodica";
      return { id, name, rest, tag, listed, day: dayOf(id), words: plain(`${name} ${SYN.short(id)}`), more: plain(`${people[id].name} ${SYN.full(id)} ${role} ${rest} ${tag || ""} ${dayOf(id)}`) };
    })
    .sort(byName);
  const holidays = Object.keys(feasts)
    .filter((id) => feasts[id].kind !== "s" || typeof feasts[id].main !== "string") // the day of one saint stands beside his name
    .map((id) => ({ id, name: feasts[id].title || feasts[id].name, rest: "", day: dayOf(id) || "подвижен празник" }))
    .map((feast) => ({ ...feast, words: plain(`${feast.name} ${feasts[feast.id].short || ""} ${feasts[feast.id].name}`), more: plain(feast.day) }))
    .sort(byName);
  const listed = names.filter((one) => one.listed);
  const letters = [...new Set(listed.map(({ name }) => name[0]))];

  // The names that have all the words, and after them those with a word only in the title.
  // In both groups the saints with a page are first, then the other saints, and at the end everyone else.
  const rank = ({ id, listed: known }) => (id in lives ? 0 : id in feasts || SYN.isSaint(id) ? 1 : known ? 2 : 3);
  const search = (list, words) => {
    const sorted = [...list].sort((a, b) => rank(a) - rank(b));
    const first = sorted.filter((one) => has(one.words, words));
    return [...first, ...sorted.filter((one) => !first.includes(one) && has(`${one.words} ${one.more}`, words))];
  };

  const row = ({ id, name, rest, tag, day }) => {
    const kind = id in lives ? "page" : id in people ? SYN.side(id) : "saint";
    const inside = [
      SYN.face(id),
      el("span", {}, el("span", { class: "row-name" }, name), el("span", { class: "row-more" }, tag ? el("span", { class: "tag" }, tag) : null, [tag && " ", rest, day].filter(Boolean).join(" · ").replace(/^ $/, ""))),
    ];
    return el("li", {}, id in lives ? el("a", { class: `name-row ${kind}`, href: SYN.href(id) }, inside) : el("button", { type: "button", class: `name-row ${kind}`, onclick: () => SYN.card(id) }, inside));
  };
  const rows = (list) => el("ul", { class: "name-rows" }, list.map(row));

  // others: what stands on the page when nothing is looked for. The letter or the words are kept in the address: #svetii/В
  SYN.indexView = (others, wanted) => {
    let open = "";
    const field = el("input", { type: "search", placeholder: "Име, титла или град", "aria-label": "Търсене на светии и празници", autocomplete: "off", spellcheck: "false", oninput: () => write(field.value) });
    const buttons = letters.map((letter) => el("button", { type: "button", onclick: () => write(letter === open ? "" : letter) }, letter));
    const count = el("p", { class: "own", "aria-live": "polite" });
    const title = el("h2", {});
    const list = el("div");
    const found = el(
      "section",
      { class: "found", hidden: true },
      el("div", { class: "found-head" }, title, count, el("button", { type: "button", class: "button", onclick: () => write("") }, "Всички светии")),
      list,
      el("p", { class: "own" }, "Златните имена имат своя страница. Сивите не са на светии."),
    );

    const show = (text) => {
      open = text;
      const letter = letters.includes(text) ? text : "";
      const words = letter ? [] : plain(text).split(" ").filter((word) => word && !holy.test(word));
      if (letter) field.value = "";
      else if (field.value !== text) field.value = text;
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.textContent === letter));
      found.hidden = !letter && !words.length;
      others.hidden = !found.hidden;
      if (found.hidden) return;

      const some = letter ? listed.filter(({ name }) => name[0] === letter) : search(names, words);
      const days = letter ? [] : search(holidays, words);
      title.textContent = letter || "Намерени";
      count.textContent = some.length + days.length ? [some.length && SYN.count(some.length, "име", "имена"), days.length && SYN.count(days.length, "празник", "празника")].filter(Boolean).join(" и ") : "";
      list.replaceChildren(
        ...(some.length ? [rows(some)] : []),
        ...(days.length ? [el("h3", {}, "Празници"), rows(days)] : []),
        ...(some.length + days.length ? [] : [el("p", { class: "no-data" }, "Няма такова име. В скицата е само малка част от светиите в томовете.")]),
      );
    };
    // The first letter or word is a step for the button Back, the next ones only change it
    const write = (text) => {
      const hash = `#svetii${text ? `/${encodeURIComponent(text)}` : ""}`;
      const first = !open && text;
      show(text);
      if (first) location.hash = hash;
      else SYN.remember(hash);
    };

    if (wanted) show(wanted);
    return { node: el("div", { class: "index" }, field, el("div", { class: "letters", role: "group", "aria-label": "Азбучен показалец" }, buttons), found), show, isOpen: (text) => open === text };
  };
})();
