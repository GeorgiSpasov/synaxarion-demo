// An ordinary month of the calendar, opened from the wheel of the year: a cell for every day with its feasts and saints.
// On a phone the cells have only dots, and the names stand in a list under them.
(() => {
  const { el, svg, feasts, fasts, days } = SYN;
  const DAY = 864e5;
  const week = ["понеделник", "вторник", "сряда", "четвъртък", "петък", "събота", "неделя"];
  const shortWeek = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"];

  // „Свети мъченик Урпасиан“ → „св. мъченик Урпасиан“
  const shorter = (name) => name.replace(/^(Свети|Света) /, "св. ").replace(/^Преподобн[иа] /, "преп. ").replace("на свети ", "на св. ");

  // Everything on one day: the great feasts, then the saints in the order of the volumes. id: whose card is opened
  const namesOn = ({ church, feasts: here }) => {
    const great = here.filter((id) => "gb".includes(feasts[id].kind));
    const rest = here.filter((id) => !great.includes(id));
    const list = great.map((id) => ({ id, name: SYN.feastName(id), great: true, kind: feasts[id].kind }));
    for (const { id, name } of days[church] || []) {
      if (great.includes(id)) continue;
      // the day of this saint is also among the feasts; another feast of the saint, such as the bringing of the relics, has its own card
      const at = id ? rest.findIndex((feast) => feast === id || (name ? feasts[feast].people?.includes(id) : SYN.ownDay(feasts[feast], id))) : -1;
      const [feast] = at < 0 ? [] : rest.splice(at, 1);
      if (id in feasts) list.push({ id, name: SYN.feastName(id) });
      else list.push(name ? { id: feast || id, name: shorter(name) } : { id, name: SYN.nameIn(id) });
    }
    // the feasts of a day that has no list yet, and the movable ones
    for (const id of rest) list.push({ id: SYN.feastCard(id), name: SYN.feastName(id) });
    return list;
  };

  const sign = (kind) => svg("svg", { width: 15, height: 15, viewBox: "-7.5 -7.5 15 15", "aria-hidden": "true" }, svg("circle", { r: 6.5, class: `mark ${kind}` }), kind === "g" ? svg("path", { d: "M0 -3.6V3.6M-2.9 -1H2.9", class: "cross" }) : null);
  const entry = ({ id, name, great, kind }) => {
    const text = [great ? sign(kind) : null, el("span", {}, name)];
    return id ? el("button", { type: "button", class: `day-link${great ? " great" : ""}`, onclick: () => SYN.card(id) }, text) : el("span", { class: "day-link" }, text);
  };

  // open(time): another month is wanted
  SYN.monthView = ({ open }) => {
    let own, month;
    const title = el("h2", { tabindex: "-1", "aria-live": "polite" });
    const step = (by, label, text) => el("button", { type: "button", class: "button", "aria-label": label, onclick: () => open(Date.UTC(own, month + by, 1)) }, text);
    const grid = el("ol", { class: "month-days" });
    const list = el("ul", { class: "month-list" });
    const legend = el("ul", { class: "legend own" });
    const node = el(
      "section",
      { class: "month-sheet", hidden: true },
      el("div", { class: "month-head" }, step(-1, "Предишен месец", "‹"), title, step(1, "Следващ месец", "›"), el("a", { class: "button whole", href: "#kalendar" }, "Цялата година")),
      el("div", { class: "month-week", "aria-hidden": "true" }, week.map((name, i) => el("span", {}, el("span", { class: "long" }, name), el("span", { class: "short" }, shortWeek[i])))),
      grid,
      list,
      legend,
    );

    const show = (time) => {
      const date = new Date(time);
      [own, month] = [date.getUTCFullYear(), date.getUTCMonth()];
      const now = new Date();
      const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      const name = SYN.months[month];
      title.textContent = `${name[0].toUpperCase()}${name.slice(1)} ${own}`;

      const all = Array.from({ length: new Date(Date.UTC(own, month + 1, 0)).getUTCDate() }, (_, i) => {
        const at = time + i * DAY;
        const day = SYN.dayAt(at);
        return { ...day, at, eat: SYN.fastKind(at), departed: SYN.departed(at), number: String(i + 1), weekday: (new Date(at).getUTCDay() + 6) % 7, names: namesOn(day) };
      });
      // the number of the day is a way to its page
      const numberOf = ({ number, church, old }) => {
        const text = [number, old ? el("small", {}, SYN.dayName(church, true)) : null];
        return church in days ? el("a", { class: "date", href: `#dnes/${church}`, "aria-label": `${number} ${name}, към страницата на деня` }, text) : el("span", { class: "date" }, text);
      };
      const classOf = ({ at, weekday, eat, names }) => [eat && `eat-${eat}`, at === today && "today", (weekday === 6 || names.some(({ great }) => great)) && "red"].filter(Boolean).join(" ");
      // the colour of a day is explained in the legend; screen readers get it in words
      const inCell = ({ eat, departed }) => [departed ? el("span", { class: "eat-word own" }, el("b", {}, "Задушница")) : null, eat ? el("span", { class: "hidden-text" }, SYN.fastKinds[eat]) : null];
      // the list on a phone has no colours, so there the fast is in words
      const wordOf = ({ eat, departed }) => (eat || departed ? el("span", { class: "eat-word own" }, departed ? el("b", {}, "Задушница") : null, departed && eat ? ", " : null, eat ? { strict: "строг пост", oil: "с олио", fish: "риба", milk: "млечна храна", none: "без храна" }[eat] : null) : null);
      grid.replaceChildren(
        ...all.map((day, i) => {
          const { names, church, weekday } = day;
          const most = names.length > 3 ? 2 : 3;
          return el(
            "li",
            { class: `month-day ${classOf(day)}`, style: i ? null : { "grid-column-start": weekday + 1 } },
            numberOf(day),
            el("span", { class: "in-day" }, names.slice(0, most).map(entry), names.length > most ? el("a", { class: "own", href: `#dnes/${church}` }, `и още ${names.length - most}`) : null),
            ...inCell(day),
            el("span", { class: "dots", "aria-hidden": "true" }, names.slice(0, 3).map(({ great }) => el("i", { class: great ? "great" : "" }))),
          );
        }),
      );
      list.replaceChildren(...all.filter(({ names, departed }) => names.length || departed).map((day) => el("li", { class: classOf(day) }, numberOf(day), el("span", { class: "in-day" }, day.names.map(entry), wordOf(day)))));

      const some = [...new Set(all.flatMap(({ fasts: here }) => here))];
      legend.replaceChildren(
        el("li", {}, sign("g"), "Господски празник"),
        el("li", {}, sign("b"), "Богородичен празник"),
        ...Object.entries(SYN.fastKinds).filter(([kind]) => all.some(({ eat }) => eat === kind)).map(([kind, text]) => el("li", {}, el("i", { class: `eat-${kind}` }), text)),
        ...some.map((id) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(id) }, fasts[id].name))),
      );
      node.hidden = false;
      // the wheel is higher, so the month may begin above the window
      if (node.getBoundingClientRect().top < 0) node.scrollIntoView({ block: "start" });
    };
    return { node, show, hide: () => (node.hidden = true) };
  };
})();
