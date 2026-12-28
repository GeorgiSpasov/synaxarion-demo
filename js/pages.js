// The first page and the general pages: saints, map, timeline, calendar.
(() => {
  const { el, people, feasts, places, events, lives, days, works, pages } = SYN;

  const heading = (title, text) => el("header", { class: "page-head" }, el("h1", { tabindex: "-1" }, title), text ? el("p", { class: "own" }, text) : null);
  const isFeast = (id) => id in feasts;
  const dataOf = (id) => people[id] || feasts[id];

  // ---------- Today ----------

  const number = (day) => day.split("-").reduce((month, date) => month * 31 + Number(date), 0);
  const order = Object.keys(days).sort((a, b) => number(a) - number(b)); // the days with data
  const now = new Date();
  const today = `${now.getMonth() + 1}-${now.getDate()}`;
  const EXAMPLE = "1-30";
  const isDay = (day) => {
    const [month, date] = (day || "").split("-").map(Number);
    return month >= 1 && month <= 12 && date >= 1 && date <= new Date(Date.UTC(2024, month, 0)).getUTCDate();
  };
  // „му“, „ѝ“ or „им“
  const whose = (data) => (data.group ? "им" : data.woman ? "ѝ" : "му");

  // ‹ 28 януари: to the nearest day with data
  const dayStep = (day, by) => {
    const at = order.findIndex((one) => number(one) >= number(day));
    const next = at < 0 ? 0 : order[at] === day ? at + 1 : at;
    const other = order[(by > 0 ? next : (at < 0 ? order.length : at) - 1 + order.length) % order.length];
    const parts = [el("span", { "aria-hidden": "true" }, by < 0 ? "‹" : "›"), el("span", { class: "long" }, SYN.dayName(other)), el("span", { class: "short" }, SYN.dayName(other, true))];
    return el("a", { class: "button day-step", href: `#dnes/${other}`, "aria-label": `${by < 0 ? "Предишен" : "Следващ"} ден с данни: ${SYN.dayName(other)}` }, by < 0 ? parts : parts.reverse());
  };
  // „петък, 2026 г. ▪ Пост с олио, Рождественски пост“
  const fastLine = (day) => {
    const fast = SYN.fastOf(day, day === today);
    if (!fast) return null;
    const { kind, departed, long, when } = fast;
    return el(
      "p",
      { class: "own day-fast" },
      el("span", {}, when),
      el("span", { class: "what" }, kind ? el("i", { class: `eat-${kind}`, "aria-hidden": "true" }) : null, [departed && "Задушница", kind ? SYN.fastKinds[kind] : departed ? "" : "Няма пост"].filter(Boolean).join(", ")),
      long ? el("button", { type: "button", class: "link", onclick: () => SYN.card(long) }, SYN.fasts[long].name) : null,
    );
  };
  const dayBar = (day, note) => {
    const button = el("button", { type: "button", class: "day", title: "Избери друг ден" }, el("span", {}, SYN.dayName(day)), SYN.calendarSign());
    const picker = SYN.picker(button, { chosen: day, has: (one) => one in days, choose: (one) => (location.hash = `#dnes/${one}`) });
    return el("div", { class: "day-bar" }, dayStep(day, -1), el("div", { class: "day-now" }, el("h1", { tabindex: "-1" }, button), note ? el("p", { class: "own" }, note) : null, fastLine(day), picker), dayStep(day, 1));
  };

  // One saint or feast alone on the day: the icon and what is known
  const alone = ({ id, name }) => {
    const data = dataOf(id);
    const href = SYN.href(id);
    return el(
      "article",
      { class: "today-main" },
      SYN.pictures[id] ? el(href ? "a" : "div", { class: "today-icon", href, tabindex: href && "-1", "aria-hidden": href && "true" }, SYN.picture(id, { loading: "eager" })) : null,
      el(
        "div",
        { class: "today-about" },
        el("h2", {}, name || data.title || data.name),
        data.role ? el("p", { class: "role" }, data.role) : null,
        isFeast(id) ? el("p", { class: "lead" }, data.text) : el("p", { class: "dates" }, SYN.dates(id).map((text) => el("span", {}, text))),
        data.known ? el("ul", { class: "known" }, data.known.map((text) => el("li", {}, text))) : null,
        href ? el("a", { class: "button strong", href }, isFeast(id) ? "Виж празника" : `Виж живота ${whose(data)}`) : null,
      ),
    );
  };

  // Several: an equal list with a small icon, the name and the years. Pointing at one of them lights it in the pictures below.
  const several = (entries, light) =>
    el(
      "ul",
      { class: "day-list" },
      entries.map(({ id, name }) => {
        const data = id ? dataOf(id) : {};
        const parts = [
          id ? SYN.face(id) : el("span", { class: "face empty", "aria-hidden": "true" }, name.replace(/^(Свети|Света|Преподобни|Преподобна) /, "")[0]),
          el("span", {}, el("span", { class: "day-name" }, name || data.title || data.name), data.years ? el("span", { class: "dates" }, data.years) : null),
        ];
        const props = { class: "day-entry", ...(id ? SYN.pointing(() => light(id), () => light(null)) : {}) };
        const href = id && SYN.href(id);
        return el("li", {}, href ? el("a", { ...props, href }, parts) : id ? el("button", { ...props, type: "button", onclick: () => SYN.card(id) }, parts) : el("div", props, parts));
      }),
    );

  pages.dnes = {
    title: () => "Днес",
    open(root, wanted) {
      const day = isDay(wanted) ? wanted : today in days ? today : EXAMPLE;
      const note = day === today ? "днес" : isDay(wanted) ? "" : `Пример. За днес, ${SYN.dayName(today)}, още няма данни.`;
      const entries = days[day];
      if (!entries) return root.replaceChildren(dayBar(day, note), el("p", { class: "no-data" }, "За този ден още няма данни."));

      const some = entries.filter(({ id }) => id);
      const ids = some.map(({ id }) => id);
      const one = entries.length === 1;
      const id = ids[0];
      const data = dataOf(id);
      const views = [];
      const light = (which) => views.forEach((view) => view.light(which));

      const map = el("div", { class: "map quiet" });
      const time = el("div", { class: "time-small" });
      const year = el("div", { class: "wheel-small" });
      const preview = (link, title, text, box, kind) => el("a", { class: `preview ${kind}`, href: link }, el("h2", {}, title), el("p", { class: "own" }, text), box);
      // the map can be moved, so only its title is a link
      const previewOfMap = (link, title, text, box, kind) => el("div", { class: `preview ${kind}` }, el("h2", {}, el("a", { href: link }, title)), el("p", { class: "own" }, text), box);
      const whole = one && id in lives; // the whole way of one saint is drawn
      const lone = one && !isFeast(id);
      const mapLink = whole ? `#karta/${id}` : "#karta";
      root.replaceChildren(
        dayBar(day, note),
        one ? alone(entries[0]) : several(entries, light),
        el(
          "div",
          { class: "previews" },
          previewOfMap(mapLink, "Карта", whole ? (lone ? `Местата от живота ${whose(data)}` : "Местата от историята на празника") : "По едно място за всеки", map, "half"),
          preview("#kalendar", "Календар", lone ? "Великите празници и другите дни в негова памет".replace("негова", data.group ? "тяхна" : data.woman ? "нейна" : "негова") : one ? "Великите празници през годината" : "Великите празници и другите дни на светиите от този ден", year, "half"),
          preview(lone ? `#vreme/${id}` : "#vreme", "Времева линия", `${lone ? `Животът ${whose(data)}` : one ? "Историята на празника" : "Животът им"} сред царе, гонения, ереси, творби, събори и ${one ? "" : "други "}светии`, time, "full"),
        ),
      );
      const view = SYN.mapView(map, { mode: "preview", label: "Карта на деня", onpress: () => (location.hash = mapLink) });
      if (whole) view.life(id, false);
      else view.spots(some.map(({ id: which, at }) => ({ id: which, name: which in people ? SYN.nameIn(which) : SYN.short(which), at: at || dataOf(which).at })));
      views.push(view, SYN.timePreview(time, ids), SYN.wheelPreview(year, day, ids));
    },
  };

  // ---------- Saints ----------

  const cardOf = (id) => {
    const data = dataOf(id);
    const day = isFeast(id) ? data : feasts[SYN.daysOf(id)[0]];
    return el(
      "a",
      { class: "tile", href: SYN.href(id) },
      el("span", { class: "tile-picture" }, SYN.picture(id, SYN.pictures[id]?.focus ? { style: { "object-position": SYN.pictures[id].focus } } : {}) || el("span", { "aria-hidden": "true" }, SYN.letter(id))),
      el("span", { class: "tile-name" }, isFeast(id) ? data.short || data.name : SYN.nameIn(id)),
      data.role ? el("span", { class: "tile-role" }, data.role) : null,
      day && day.month ? el("span", { class: "dates" }, SYN.dayName(`${day.month}-${day.day}`)) : null,
    );
  };
  // by the church year, from 1 September
  const place = (id) => {
    const feast = feasts[isFeast(id) ? id : SYN.daysOf(id)[0]];
    return feast?.month ? ((feast.month + 3) % 12) * 31 + feast.day : 999;
  };
  let index = null;
  pages.svetii = {
    title: () => "Светии и празници",
    // wanted: a letter or the words of a search
    open(root, wanted) {
      const web = el("div");
      const sorted = (ids) => [...ids].sort((a, b) => place(a) - place(b));
      const others = el(
        "div",
        {},
        el("p", { class: "own" }, "Светиите със своя страница, наредени по църковната година, от 1 септември."),
        el("div", { class: "tiles" }, sorted(SYN.saints).map(cardOf)),
        el("h2", {}, "Празници"),
        el("div", { class: "tiles" }, sorted(SYN.stories).map(cardOf)),
        el("section", {}, el("h2", {}, "Връзките между светиите"), el("p", { class: "own" }, "Хората са наредени по времето, в което са живели. Всяка линия е връзка, разказана в томовете."), web),
      );
      index = SYN.indexView(others, wanted);
      root.replaceChildren(heading("Светии и празници"), index.node, others);
      SYN.webView(web);
    },
    change(wanted = "") {
      if (!index.isOpen(wanted)) index.show(wanted);
      return true;
    },
  };

  // ---------- Map ----------

  pages.karta = {
    title: () => "Карта",
    open(root, wanted) {
      const map = el("div", { class: "map large-map" });
      const said = el("div", { class: "said", "aria-live": "polite" });
      let chosen = wanted in lives ? wanted : null;
      const view = SYN.mapView(map, { mode: "world", label: "Карта на всички места", onplace: (id) => SYN.card(id) });
      const used = Object.keys(places).filter((id) => !places[id].sea && Object.values(events).some((event) => event.place === id));

      const show = (id, animated = true) => {
        chosen = id;
        for (const button of strip.querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset.id === (id || "")));
        view.life(id, animated);
        legend.replaceChildren(id ? SYN.wayLegend(SYN.waysOf(id)) : "");
        said.replaceChildren(
          ...(id
            ? [
                el("p", {}, el("strong", {}, dataOf(id).name), `: ${SYN.count(new Set(SYN.steps(id).map(({ place: one }) => one).filter(Boolean)).size, "място", "места")}`),
                el("a", { class: "chip strong", href: SYN.href(id) }, "Отвори страницата"),
                SYN.calm.matches ? "" : el("button", { type: "button", class: "chip", onclick: () => view.again() }, "Пътят отново"),
              ]
            : [el("p", { class: "own" }, `${used.length} места. Изберете светия, за да видите пътя му, или място.`)]),
        );
      };
      const strip = el(
        "div",
        { class: "strip", role: "group", "aria-label": "Чий път да се вижда" },
        el("button", { type: "button", "data-id": "", onclick: () => show(null) }, el("span", { class: "face all", "aria-hidden": "true" }, "∗"), el("span", {}, "Всички")),
        [...SYN.saints.filter((id) => SYN.steps(id).some(({ place: one }) => one)), ...SYN.stories.filter((id) => SYN.steps(id).some(({ place: one }) => one))].map((id) => el("button", { type: "button", "data-id": id, onclick: () => show(id) }, SYN.face(id), el("span", {}, id in people ? SYN.nameIn(id) : SYN.short(id)))),
      );
      const legend = el("div");
      const byName = [...used].sort((a, b) => places[a].name.localeCompare(places[b].name, "bg"));
      root.replaceChildren(
        heading("Карта"),
        strip,
        map,
        said,
        legend,
        el("p", { class: "own" }, "Картата се мести с влачене, а на телефон с два пръста. Линиите показват посоката, а не точния път."),
        el("details", {}, el("summary", {}, "Местата като списък"), el("ul", { class: "columns" }, byName.map((id) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(id) }, SYN.placeName(id)))))),
      );
      show(chosen, false);
      if (chosen && !SYN.calm.matches) setTimeout(() => map.isConnected && view.again(), 400);
    },
  };

  // ---------- Timeline ----------

  pages.vreme = {
    title: () => "Времева линия",
    open(root, wanted) {
      const box = el("div");
      root.replaceChildren(heading("Времева линия", "Отдалече се виждат най-важните имена, а при приближаване се появяват и останалите. Приближената линия се мести с влачене. Преливащ край означава, че годината не е известна."), box);
      const view = SYN.timeView(box);
      if (wanted && SYN.items.has(wanted)) requestAnimationFrame(() => setTimeout(() => view.begin(wanted), 60));
    },
  };

  // ---------- Calendar ----------

  let calendar = null;
  pages.kalendar = {
    title: () => "Календар",
    // wanted: an open month, "2027-1"
    open(root, wanted) {
      const box = el("div");
      root.replaceChildren(heading("Календар"), box);
      calendar = SYN.wheelView(box);
      calendar.show(wanted);
    },
    change(wanted) {
      calendar.show(wanted);
      return true;
    },
  };

  // ---------- About: written in index.html ----------

  pages.za = {
    title: () => "За енциклопедията",
    open(root) {
      root.replaceChildren(document.getElementById("about").content.cloneNode(true));
      const total = [
        SYN.count(SYN.saints.length, "светия", "светии"),
        `${SYN.count(SYN.stories.length, "празник", "празника")} със своя страница`,
        SYN.count(Object.keys(events).length, "събитие", "събития"),
        SYN.count(Object.keys(works).length, "творба", "творби"),
        SYN.count(Object.keys(places).filter((id) => !places[id].sea).length, "място", "места"),
      ];
      root.querySelector("[data-count]").textContent = `са събрани ${total.join(", ")} и ${SYN.count(SYN.links.length, "връзка", "връзки")} между ${Object.keys(people).length} души.`;
      const list = root.querySelector("[data-pictures]");
      for (const [id, picture] of Object.entries(SYN.pictures)) if (picture.name) list.append(el("li", {}, SYN.items.has(id) ? `${SYN.short(id)}: ` : "", SYN.source(picture)));
    },
  };
})();
