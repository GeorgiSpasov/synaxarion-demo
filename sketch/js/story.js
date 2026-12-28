// The page of a saint or a feast: who, the Life as a list beside the chosen event and the map, the time, the connections.
(() => {
  // Long words in the narrow column of the dates may be divided only here
  const soft = (text) => text.replace(/(Петдесет|тридесе|осемна|погребе|Богояв)(?=ница|тата|десет|нието|ление)/g, "$1\u00ad");

  const { el, people, feasts, lives } = SYN;
  SYN.pages = {};

  const years = { year: "годината е известна", reign: "известен е само царят", none: "годината не е известна" };
  const markOf = (event) => (event.year ? "year" : event.reign ? "reign" : "none");

  // ---------- the head ----------

  const head = (id) => {
    const person = people[id];
    const feast = feasts[id];
    const data = person || feast;
    const icon = SYN.pictures[id];
    const days = person ? SYN.daysOf(id) : [];
    return el(
      "header",
      { class: "story-head" },
      icon
        ? el("button", { type: "button", class: "story-icon", "aria-label": "Виж иконата отблизо", onclick: () => SYN.openIcon(id) }, SYN.picture(id, { loading: "eager" }))
        : null,
      el(
        "div",
        { class: "story-about" },
        el("h1", { tabindex: "-1" }, feast ? feast.title || feast.name : data.name),
        data.role ? el("p", { class: "role" }, data.role) : null,
        el("p", { class: "dates" }, (feast ? [SYN.feastDate(id)] : SYN.dates(id)).map((text) => el("span", {}, text))),
        feast ? el("p", { class: "lead" }, feast.text) : null,
        data.known ? el("ul", { class: "known" }, data.known.map((text) => el("li", {}, text))) : null,
        typeof data.keep === "string" ? el("p", {}, data.keep) : null,
        days.length ? el("div", { class: "row" }, el("p", { class: "own" }, days.length > 1 ? "Празници" : "Празник"), el("div", { class: "chips" }, days.map((day) => SYN.chip(day, dayText(day, id))))) : null,
        feast && feast.people ? el("div", { class: "row" }, el("p", { class: "own" }, "Хора"), SYN.chips(feast.people)) : null,
        id === "nikolay" ? el("button", { type: "button", class: "button strong", onclick: () => SYN.openIcon(id) }, "Разгледай иконата") : null,
        data.note ? el("p", { class: "own" }, data.note) : null,
        SYN.srcLine(data.src),
      ),
    );
  };
  // "1 януари", but "30 януари, Тримата светители" when the feast is not only his
  const dayText = (day, id) => {
    const feast = feasts[day];
    const date = feast.month ? SYN.dayName(`${feast.month}-${feast.day}`) : null;
    if (date && feast.main === id) return date;
    return [date, feast.short || feast.name].filter(Boolean).join(", ");
  };

  // ---------- the Life: the list, the map and the chosen event ----------

  const life = (id, first) => {
    const steps = SYN.steps(id);
    const person = people[id];
    const map = el("div", { class: "map" });
    const details = el("div", { class: "details", "aria-live": "polite" });
    const list = el("ol", { class: "events" });
    const rows = [];
    let step = -1;
    let timer = null;

    const play = el("button", { type: "button", class: "button strong", "aria-pressed": "false" }, "Пусни");
    const stop = () => {
      clearTimeout(timer);
      timer = null;
      play.textContent = "Пусни";
      play.setAttribute("aria-pressed", "false");
    };

    // On a narrow screen the map is above the event, and the arrows stand between them, always at the same place
    const count = el("span", { class: "own" });
    const arrow = (by, label, sign) => el("button", { type: "button", class: "button", "aria-label": label, onclick: () => (stop(), choose(step + by)) }, sign);
    const before = arrow(-1, "Предишно събитие", "‹");
    const after = arrow(1, "Следващо събитие", "›");

    const pictureOf = (event) => {
      const scenes = SYN.scenesOf(event.id);
      if (id === "nikolay" && scenes.length)
        return el(
          "div",
          { class: "event-pictures" },
          scenes.map((scene) => el("button", { type: "button", "aria-label": "Виж сцената на иконата", onclick: () => SYN.openIcon(id, scene.index) }, el("img", { src: SYN.sceneFile(scene.index), alt: `Сцена от иконата: ${scene.title || event.title}` }))),
        );
      const picture = SYN.pictures[event.id];
      return picture ? el("div", { class: "event-pictures wide" }, el("button", { type: "button", "aria-label": "Виж изображението отблизо", onclick: () => SYN.openIcon(event.id) }, SYN.picture(event.id))) : null;
    };
    const describe = (event) => {
      const others = (event.people || []).filter((one) => one !== id);
      const topics = event.topics || [];
      return el(
        "div",
        { class: "event-body" },
        el("h3", {}, event.title),
        el("p", { class: "dates" }, [event.when || event.reign, event.place && SYN.placeName(event.place)].filter(Boolean).join(" · ")),
        pictureOf(event),
        el("p", {}, event.text),
        event.verse ? el("p", { class: "own" }, `Срв. ${event.verse}`) : null,
        event.note ? el("p", { class: "own" }, event.note) : null,
        others.length || topics.length ? el("div", { class: "chips" }, [...others, ...topics].map((one) => SYN.chip(one))) : null,
        SYN.srcLine(event.src),
      );
    };

    const choose = (index, { quiet, still } = {}) => {
      if (index < 0 || index >= steps.length || (index === step && !quiet)) return;
      rows[step]?.button.removeAttribute("aria-current");
      step = index;
      const { node, button, event } = rows[step];
      button.setAttribute("aria-current", "true");
      rows.forEach((row, i) => {
        row.node.classList.toggle("on", i === step);
        row.node.classList.toggle("seen", i < step);
      });
      details.replaceChildren(describe(event));
      details.scrollTop = 0;
      count.textContent = `${step + 1} от ${steps.length}`;
      before.disabled = step === 0;
      after.disabled = step === steps.length - 1;
      // only the list moves, so that the chosen event is seen in it
      const inside = node.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (inside < 40 || inside > list.clientHeight - 80) list.scrollTo({ top: list.scrollTop + inside - list.clientHeight / 2 + 20, behavior: still || SYN.calm.matches ? "auto" : "smooth" });
      view.step(step, !still);
      if (!quiet) SYN.remember(SYN.href(id, event.id));
    };

    const next = () => {
      timer = setTimeout(() => {
        if (!map.isConnected || step >= steps.length - 1) return stop();
        choose(step + 1);
        next();
      }, 6000);
    };
    play.addEventListener("click", () => {
      if (timer) return stop();
      play.textContent = "Спри";
      play.setAttribute("aria-pressed", "true");
      choose(step >= steps.length - 1 ? 0 : step + 1);
      next();
    });

    let part = null;
    steps.forEach((event, index) => {
      if (event.part !== part) list.append(el("li", { class: "part" }, el("h3", {}, (part = event.part))));
      const button = el(
        "button",
        {
          type: "button",
          class: "event-head",
          onclick: () => {
            stop();
            if (index === step) view.back(); // the map may have been moved by hand
            else choose(index);
            // on a narrow screen the event is described above the list
            if (SYN.narrow.matches) map.scrollIntoView({ block: "start", behavior: SYN.calm.matches ? "auto" : "smooth" });
          },
        },
        el("span", { class: "when" }, soft(event.when || event.reign || "")),
        el("span", { class: `dot ${markOf(event)}`, title: years[markOf(event)] }),
        el("span", { class: "event-title" }, event.title),
      );
      const node = el("li", { class: "event" }, button);
      rows.push({ node, button, event });
      list.append(node);
    });

    const kinds = Object.keys(years).filter((kind) => steps.some((event) => markOf(event) === kind));
    const ways = SYN.waysOf(id);
    const view = SYN.mapView(map, { mode: "life", label: "Карта на събитията", onplace: (place) => SYN.card(place) });
    const section = el(
      "section",
      { class: "life", "aria-labelledby": "life-title" },
      el(
        "div",
        { class: "life-list" },
        el("div", { class: "life-bar" }, el("h2", { id: "life-title" }, id in feasts ? "Историята на празника" : person.group ? "Животът им" : person.woman ? "Животът ѝ" : "Животът му"), steps.length > 1 ? play : null),
        el("ul", { class: "legend own life-years" }, kinds.map((kind) => el("li", {}, el("span", { class: `dot ${kind}` }), years[kind]))),
        list,
      ),
      el(
        "div",
        { class: "life-now" },
        details,
        map,
        ways.size ? el("div", { class: "life-ways" }, SYN.wayLegend(ways), el("p", { class: "own" }, "Линиите показват посоката, а не точния път.")) : null,
        steps.length > 1 ? el("div", { class: "life-steps" }, before, count, after) : null,
      ),
    );
    view.life(id, false);
    const at = steps.findIndex((event) => event.id === first);
    choose(Math.max(0, at), { quiet: true, still: true });
    return {
      section,
      stop,
      go: (event) => choose(Math.max(0, steps.findIndex((one) => one.id === event))),
      // the address names an event: the page opens at the map, and the list at the event
      scroll: () => {
        if (at < 0 || step !== at) return; // another event is already chosen
        choose(at, { quiet: true, still: true });
        (SYN.narrow.matches ? map : section).scrollIntoView({ block: "start" });
      },
    };
  };

  // ---------- the whole page ----------

  let open = null;
  const page = {
    title: (id) => (people[id] || feasts[id]).name,
    has: (id) => id in lives,
    open(root, id, event) {
      const story = life(id, event);
      open = { id, story };
      const person = people[id];
      const article = el("article", { class: "story" }, head(id), person ? SYN.worksSection(id) : null, story.section);
      root.replaceChildren(article);
      if (person && person.from) {
        const box = el("div");
        article.append(el("section", {}, el("h2", {}, person.group ? "Тяхното време" : person.woman ? "Нейното време" : "Неговото време"), box));
        SYN.timeView(box, { saint: id });
      }
      if (person && SYN.linksOf(id).length) {
        const box = el("div");
        article.append(el("section", {}, el("h2", {}, "Връзки"), box));
        SYN.circleView(box, id);
      }
      if (event) requestAnimationFrame(() => setTimeout(story.scroll, 60));
    },
    // the same saint with another event: only the list and the map move
    change(id, event) {
      if (!open || open.id !== id || !event) return false;
      open.story.stop();
      open.story.go(event);
      return true;
    },
    close() {
      open?.story.stop();
      open = null;
    },
  };
  SYN.pages.svetiya = page;
  SYN.pages.praznik = page;
})();
