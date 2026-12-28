// Shared by all pages: small helpers, the index of everything, texts, and the card that slides in from the side.
(() => {
  const NS = "http://www.w3.org/2000/svg";

  // "с. 233", "330 г." and "св. Николай" are not divided between two lines
  const tie = (text) => text.replace(/(\d) (?=г\.|ден|дни|век|[а-я]+ври|март|април|май|юни|юли|август)/g, "$1\u00a0").replace(/(^|[\s(„])(т|с|св|преп|ок|дн)\. (?=\S)/gi, "$1$2.\u00a0");
  SYN.tie = tie;

  // el("button", { class: "x", onclick }, "text", child) – text is always added as text, never as HTML
  const make = (node, props, kids) => {
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key === "style" && typeof value === "object") for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
      else node.setAttribute(key, value === true ? "" : value);
    }
    node.append(...kids.flat(2).filter((kid) => kid !== undefined && kid !== null && kid !== false && kid !== "").map((kid) => (typeof kid === "string" ? tie(kid) : kid)));
    return node;
  };
  const el = (tag, props, ...kids) => make(document.createElement(tag), props, kids);
  const svg = (tag, props, ...kids) => make(document.createElementNS(NS, tag), props, kids);
  SYN.el = el;
  SYN.svg = svg;

  // Pointing with the mouse, or going there with the Tab key. A finger only presses; after it some browsers
  // pretend that a mouse stands at the same place, so for a second nothing is believed.
  let touched = -1000;
  document.addEventListener("pointerdown", ({ pointerType, timeStamp }) => pointerType !== "mouse" && (touched = timeStamp), true);
  SYN.pointing = (act, end) => ({
    onpointerenter: ({ pointerType, timeStamp }) => pointerType === "mouse" && timeStamp - touched > 1000 && act(),
    onpointerleave: ({ pointerType }) => pointerType === "mouse" && end(),
    onfocus: act,
    onblur: end,
  });

  SYN.calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  SYN.narrow = window.matchMedia("(max-width: 899px)");

  // Runs step(0…1) for ms milliseconds; the returned function stops it
  SYN.animate = (ms, step, done) => {
    if (SYN.calm.matches || ms <= 0) {
      step(1);
      if (done) done();
      return () => {};
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      step(t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      if (t < 1) frame = requestAnimationFrame(tick);
      else if (done) done();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  };

  // Calls draw(width) now and each time the width of the box changes, with „both“ also when its height does; a hidden box has no width
  SYN.onWidth = (box, draw, both) => {
    let size = "";
    new ResizeObserver(() => {
      const width = Math.round(box.clientWidth);
      const now = both ? `${width} ${box.clientHeight}` : `${width}`;
      if (!width || now === size) return;
      size = now;
      requestAnimationFrame(() => draw(width));
    }).observe(box);
  };

  // Writes what is open into the address, so that the page comes back the same; Back does not go through every step
  SYN.remember = (hash) => {
    try {
      history.replaceState(null, "", hash);
    } catch {
      // a page inside another page may not change its address
    }
  };

  // The width of a text in pixels, also before it is on the page
  const pen = document.createElement("canvas").getContext("2d");
  SYN.textWidth = (text, size, font = "Simbal", weight = 400) => {
    pen.font = `${weight} ${size}px "${font}", sans-serif`;
    return pen.measureText(text).width;
  };

  // Divides a text into lines that are not longer than width
  SYN.wrap = (text, width, size, font) =>
    tie(text).split(" ").reduce((rows, word) => {
      const row = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
      if (rows.length && SYN.textWidth(row, size, font) <= width) return [...rows.slice(0, -1), row];
      return [...rows, word];
    }, []);

  // Calls draw() when the fonts have arrived, because they change the width of the texts
  SYN.onFont = (draw) => {
    if (document.fonts) Promise.all([document.fonts.load("16px Simbal", "Жития"), document.fonts.load('700 16px "Sofia Sans"', "330 г.")]).then(draw, () => {});
  };

  // ---------- everything under one id ----------

  const { people, places, events, lives, links, topics, feasts, fasts, works } = SYN;
  const items = new Map();
  for (const [list, type] of [[people, "person"], [places, "place"], [events, "event"], [topics, "topic"], [feasts, "feast"], [fasts, "fast"], [works, "work"]]) for (const [id, data] of Object.entries(list)) items.set(id, { id, type, data });
  SYN.items = items;

  // near.get(id) = everything directly connected with the item
  const near = new Map([...items.keys()].map((id) => [id, new Set()]));
  const join = (a, b) => {
    if (a === b || !near.has(a) || !near.has(b)) return;
    near.get(a).add(b);
    near.get(b).add(a);
  };
  for (const [id, { data }] of items) {
    for (const other of [data.people, data.topics, data.feasts].flat()) if (other) join(id, other);
    if (data.place) join(id, data.place);
  }
  for (const [id, { by, against, for: to, about, links: others }] of Object.entries(works)) for (const other of [by, against, to, about, others?.map((link) => link.id)].flat()) if (other) join(id, other);
  for (const link of links) join(link.a, link.b);

  // The Life of a saint or the story of a feast as one list of steps; an event can have its own text in every Life
  const steps = new Map();
  SYN.steps = (id) => {
    if (!steps.has(id))
      steps.set(
        id,
        (lives[id] || []).flatMap(({ part, events: list }) => list.map((entry) => (typeof entry === "string" ? { ...events[entry], id: entry, part } : { ...events[entry.id], ...entry, part }))),
      );
    return steps.get(id);
  };
  for (const id of Object.keys(lives)) for (const step of SYN.steps(id)) join(id, step.id);
  SYN.near = near;

  // The saints and feasts that have their own page
  SYN.saints = Object.keys(lives).filter((id) => id in people);
  SYN.stories = Object.keys(lives).filter((id) => id in feasts);
  SYN.href = (id, event) => (id in lives ? `#${id in feasts ? "praznik" : "svetiya"}/${id}${event ? `/${event}` : ""}` : null);
  SYN.eventHref = (id) => {
    const owner = [...SYN.saints, ...SYN.stories].find((one) => SYN.steps(one).some((step) => step.id === id));
    return owner ? SYN.href(owner, id) : null;
  };

  // The feast that is the own day of a person, and all days on which the person is remembered, the own day first
  SYN.ownDay = (feast, id) => [feast.main].flat().includes(id);
  SYN.daysOf = (id) => {
    const rank = (day) => (feasts[day].main === id ? 0 : SYN.ownDay(feasts[day], id) ? 1 : 2);
    return Object.keys(feasts)
      .filter((day) => SYN.ownDay(feasts[day], id) || feasts[day].people?.includes(id))
      .sort((a, b) => rank(a) - rank(b));
  };

  // ---------- texts ----------

  SYN.title = (id) => {
    const { data } = items.get(id);
    return data.title && data.type === undefined && /^[ew]-/.test(id) ? data.title : data.name;
  };
  SYN.short = (id) => {
    const { data } = items.get(id);
    return data.short || SYN.title(id);
  };
  // The name with the title: there are many with the name Nicholas or George
  SYN.full = (id) => {
    const { data } = items.get(id);
    return data.full || data.title || data.name;
  };

  // ---------- how a name is written in lists and pictures ----------

  // Saints, heretics and persecutors stand side by side there, so every saint has „св.“ and the others have a tag (see data/names.js)
  SYN.isSaint = (id) => Boolean(people[id]?.saint);
  // "saint", "against" (heretics, persecutors) or "other"; the Lord Himself is not one of the others
  SYN.side = (id) => (people[id].saint || id === "hristos" ? "saint" : people[id].tag ? "against" : "other");

  const HOLY = /^(Свети|Света|Преподобни|Преподобна|Блажени|Блажена) /;
  const TITLE = /^(равноапостолен|равноапостолна|благоверен|праведни|(?:свещено|велико)?мъчени(?:к|ца|ци)|апостол|пророк|архангел|цар|царица|папа|патриарх|император|императрица|епископ|архиепископ|архимандрит|презвитер|сенатор|епарх|наместникът|лекарят|старецът|отец) /i;

  // What stands before the name of a saint; two together are „св. св.“
  SYN.mark = (id) => {
    const { name, group, saint } = people[id];
    if (!saint || id === "bogorodica") return "";
    return /^Блажен/.test(name) ? "блаж." : group && /^\S+ и [А-Я]\S+$/.test(SYN.short(id)) ? "св. св." : "св.";
  };

  // "Василий Велики" → "св. Василий Велики", "Апостол Петър" → "св. апостол Петър"; the others stay as they are
  SYN.nameIn = (id) => {
    const short = SYN.short(id);
    if (!SYN.isSaint(id) || id === "bogorodica") return short;
    const name = short.replace(HOLY, "");
    return `${SYN.mark(id)} ${TITLE.test(name) ? name[0].toLowerCase() + name.slice(1) : name}`;
  };

  // The name as it stands in the index, without the title, and what comes after it:
  // "Свети Василий Велики, архиепископ на Кесария" → { name: "Василий Велики", rest: "архиепископ на Кесария" }
  SYN.parts = (id) => {
    const data = people[id];
    if (data.parts) return { name: data.parts[0], rest: data.parts[1] };
    if (data.unnamed) return { name: SYN.short(id), rest: data.role || "" };
    const strip = (text) => {
      const titles = [];
      let name = text.replace(HOLY, "");
      for (let found; (found = name.match(TITLE)); name = name.slice(found[0].length)) titles.push(found[1].toLowerCase());
      return { name, title: titles.join(" ") };
    };
    const [first, ...after] = SYN.full(id).split(", ");
    const { name, title } = strip(first);
    // "Григорий, епископ Нисийски" is better known as "Григорий Нисийски"
    const known = strip(SYN.short(id)).name;
    const rest = data.saint ? [title, ...after].filter(Boolean).join(", ") : "";
    return { name: !name.includes(" ") && known.startsWith(`${name} `) ? known : name, rest: rest || (data.role || "").split(", ").filter((part) => part !== data.tag).join(", ") };
  };

  // The name in two rows for the timeline: ["св. Василий", "Велики"]. A heretic or a persecutor has the tag in the second row.
  SYN.lines = (id) => {
    const { line, tag } = people[id];
    const mark = SYN.isSaint(id) ? "св. " : "";
    const [first, ...rest] = line || (tag ? [SYN.short(id), tag] : SYN.short(id).replace(HOLY, "").split(/ (.*)/).filter(Boolean));
    return [mark + first, ...rest];
  };

  // The first letter of the name, for people without an icon
  SYN.letter = (id) => (id in people ? SYN.parts(id).name : SYN.full(id))[0];
  // "Мира (дн. Демре)", but "Бари" when the name is still the same
  SYN.placeName = (id) => {
    const { name, now } = places[id];
    return now ? `${name} (дн. ${now})` : name;
  };
  SYN.reign = ({ from, to }) => (from === to ? `царува през ${from} г.` : `царува ${from}–${to} г.`);

  // "роден: 329 г. в Кесария", "† 1 януари 378 г."; for a ruler also the reign
  SYN.dates = (id) => {
    const { born, died, ruler, woman, group } = people[id];
    const list = [];
    if (born) list.push(`${group ? "родени" : woman ? "родена" : "роден"}: ${born}`);
    if (died) list.push(`† ${died}`);
    if (ruler && people[id].from) list.push(people[id].reign || SYN.reign(people[id]));
    return list;
  };

  // "12:231-233" → "т. 12, с. 231–233"; pages of the same volume are joined
  SYN.source = (list) => {
    const volumes = new Map();
    for (const src of list) {
      const [volume, pages] = src.split(":");
      if (!volumes.has(volume)) volumes.set(volume, []);
      volumes.get(volume).push(pages.replace("-", "–"));
    }
    return [...volumes].map(([volume, pages]) => `т. ${volume}, с. ${pages.join(", ")}`).join("; ");
  };
  SYN.srcLine = (list) => (list && list.length ? el("p", { class: "own src" }, SYN.source(list)) : null);

  // "4 места", but "1 място"
  SYN.count = (number, one, many) => `${number}\u00a0${number === 1 ? one : many}`;

  // ---------- small pieces ----------

  SYN.face = (id) => {
    const face = people[id]?.face || (id in feasts && SYN.pictures[id]?.img);
    return el("span", { class: `face${id in people && SYN.side(id) !== "saint" ? ` ${SYN.side(id)}` : ""}` }, face ? el("img", { src: `img/${face}`, alt: "" }) : el("span", { "aria-hidden": "true" }, SYN.letter(id)));
  };

  // A person, place, topic or feast as a small button that opens the card
  SYN.chip = (id, text) => el("button", { type: "button", class: "chip", onclick: () => SYN.card(id) }, text || (id in feasts ? SYN.feastChip(id) : id in people ? SYN.nameIn(id) : SYN.short(id)));
  SYN.chips = (ids) => el("div", { class: "chips" }, ids.map((id) => SYN.chip(id)));

  // ---------- the card ----------

  const card = document.getElementById("card");
  const body = document.getElementById("card-body");
  let opener = null; // the button that opened the card gets the focus back
  let pressed = null; // the last button or name that was pressed
  document.addEventListener("pointerdown", ({ target }) => (pressed = target.closest("button, [role=button]")), true);

  const row = (label, ids) => (ids.length ? el("div", { class: "row" }, el("p", { class: "own" }, label), SYN.chips(ids)) : null);

  // Every link of a person, grouped by kind; the link with the person in the middle of the circle comes first
  const linkRows = (id, from) => {
    const joins = (link, other) => link.a === other || link.b === other;
    const own = links.filter((link) => joins(link, id));
    if (!own.length) return null;
    const first = from && from !== id ? own.filter((link) => joins(link, from)) : [];
    const rest = Object.keys(SYN.kinds).flatMap((kind) => own.filter((link) => link.kind === kind && !first.includes(link)));
    const line = (link) => el("li", { style: { "--c": `var(--c-${SYN.kinds[link.kind].color})` } }, SYN.chip(link.a === id ? link.b : link.a), el("span", {}, link.text));
    return el("div", { class: "row" }, el("p", { class: "own" }, "Връзки"), el("ul", { class: "links" }, [...first, ...rest].map(line)));
  };

  // The events of a place, a person or a topic, each one a way to the page where it is told
  const eventRows = (label, ids) => {
    const list = ids.map((id) => ({ id, href: SYN.eventHref(id) })).filter(({ href }) => href);
    if (!list.length) return null;
    return el(
      "div",
      { class: "row" },
      el("p", { class: "own" }, label),
      el(
        "ul",
        { class: "plain" },
        list.map(({ id, href }) => el("li", {}, el("a", { href }, events[id].title), events[id].when ? el("span", { class: "own" }, ` ${events[id].when}`) : null)),
      ),
    );
  };

  const whose = ({ group, woman }) => (group ? "им" : woman ? "ѝ" : "му");
  // from: whose circle or page the card was opened from
  const content = (id, from) => {
    const { type, data } = items.get(id);
    if (type === "work") return SYN.workCard(id).filter(Boolean);
    const around = [...near.get(id)];
    const ofType = (wanted) => around.filter((other) => items.get(other).type === wanted);
    const parts = [];

    // a label only where the name does not say what it is
    if (type === "topic" && data.type === "Ерес") parts.push(el("p", { class: "own" }, "Ерес"));
    if (data.tag) parts.push(el("p", { class: "own tag" }, data.tag));
    parts.push(el("h2", { id: "card-title", tabindex: "-1" }, type === "feast" ? data.title || data.name : type === "place" ? SYN.placeName(id) : SYN.title(id)));
    const role = data.tag ? SYN.parts(id).rest : data.role;
    if (role) parts.push(el("p", { class: "role" }, role));

    const dates = type === "person" ? SYN.dates(id) : type === "feast" ? [SYN.feastDate(id)] : type === "fast" ? [SYN.fastDate(id)] : type === "place" ? [] : [data.when].filter(Boolean);
    if (dates.length) parts.push(el("p", { class: "dates" }, dates.map((text) => el("span", {}, text))));
    if (type === "place" && data.country) parts.push(el("p", { class: "own" }, data.country));

    const picture = SYN.picture(id);
    if (picture) parts.push(el("div", { class: type === "person" ? "card-picture small" : "card-picture" }, picture));
    // on the page of a saint the circle can show the connections of anyone else
    const circle = type === "person" && SYN.circle && SYN.circle.centre() !== id && links.some((link) => link.a === id || link.b === id);
    const buttons = [
      id in lives && el("a", { class: "button strong", href: SYN.href(id) }, type === "feast" ? "Виж празника" : `Виж живота ${whose(data)}`),
      circle && el("button", { type: "button", class: "button", onclick: () => SYN.circle.turn(id) }, `Връзките ${whose(data)}`),
    ].filter(Boolean);
    if (buttons.length) parts.push(el("div", { class: "card-buttons" }, buttons));

    if (data.known) parts.push(el("ul", { class: "known" }, data.known.map((text) => el("li", {}, text))));
    if (data.text) parts.push(el("p", {}, data.text));
    if (data.keep && typeof data.keep === "string") parts.push(el("p", {}, data.keep));
    if (data.verse) parts.push(el("p", { class: "own" }, `Срв. ${data.verse}`));
    if (data.approx) parts.push(el("p", { class: "own" }, "Мястото на картата е приблизително."));
    if (data.note) parts.push(el("p", { class: "own" }, data.note));
    parts.push(SYN.srcLine(data.src));

    if (type === "person") parts.push(linkRows(id, from), eventRows("Събития", id in lives ? [] : ofType("event")), row("Гонения, ереси и събори", ofType("topic")), row("Празници", ofType("feast")), ...SYN.workRows(id));
    else if (type === "place") parts.push(eventRows("Събития тук", ofType("event")), row("Събори", ofType("topic")));
    else parts.push(row("Място", ofType("place")), row("Хора", data.people || []), row("Гонения, ереси и събори", ofType("topic")), eventRows("Събития", type === "feast" && id in lives ? [] : ofType("event")), row("Празник", ofType("feast")), ...(type === "topic" ? SYN.workRows(id) : []));
    return parts.filter(Boolean);
  };

  // The pictures light up what the card describes: they listen for "card" with the id, or null when it is closed
  const tell = (id) => document.dispatchEvent(new CustomEvent("card", { detail: id }));
  SYN.onCard = (box, react) =>
    document.addEventListener("card", function listen({ detail }) {
      if (box.isConnected) react(detail);
      else document.removeEventListener("card", listen); // its page is closed
    });
  const isOpen = () => card.classList.contains("open");
  SYN.isCardOpen = isOpen;

  let origin;
  SYN.card = (id, from) => {
    if (!items.has(id)) return;
    if (!isOpen()) opener = document.activeElement;
    origin = from;
    body.replaceChildren(...content(id, from));
    body.scrollTop = 0;
    card.dataset.id = id;
    card.hidden = false;
    requestAnimationFrame(() => {
      if (card.hidden) return;
      card.classList.add("open");
      document.getElementById("card-title").focus({ preventScroll: true });
      tell(id);
      if (pressed && !card.contains(pressed)) reveal(pressed);
    });
  };
  SYN.closeCard = (back) => {
    if (!isOpen()) return;
    card.classList.remove("open");
    page.style.marginBottom = "";
    setTimeout(() => (card.hidden = !isOpen()), SYN.calm.matches ? 0 : 250);
    if (back && opener && opener.isConnected) opener.focus({ preventScroll: true });
    tell(null);
  };
  document.getElementById("card-close").addEventListener("click", () => SYN.closeCard(true));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !document.querySelector("dialog[open]")) SYN.closeCard(true);
  });
  // The open card shows a date, so it is written again when the year or the style changes
  SYN.refreshCard = () => {
    if (isOpen()) body.replaceChildren(...content(card.dataset.id, origin));
  };

  // A press on an empty place outside closes the card. Buttons and links outside keep doing their own work,
  // and a finger or a mouse that moves is scrolling or dragging.
  let press = null;
  document.addEventListener("pointerdown", ({ target, clientX, clientY, isPrimary }) => {
    const empty = isPrimary && isOpen() && !card.contains(target) && !target.closest("a, button, input, label, summary, dialog, [role=button]");
    press = empty ? [clientX, clientY] : null;
  });
  document.addEventListener("pointerup", ({ clientX, clientY }) => {
    if (press && Math.hypot(clientX - press[0], clientY - press[1]) < 6) SYN.closeCard();
    press = null;
  });
  document.addEventListener("pointercancel", () => (press = null));

  // On a wide screen the open card covers the right side. SYN.covered(box) tells how much of a box is under it.
  SYN.covered = (box) => {
    if (!isOpen() || SYN.narrow.matches) return 0;
    return Math.max(0, box.getBoundingClientRect().right - (window.innerWidth - card.offsetWidth));
  };
  // Moves a picture to the left, and makes it a little smaller if it must be, so that what lies between left and right stays free.
  // at: the height that stays in its place
  SYN.aside = (box, [left, right], at) => {
    const start = box.parentNode.getBoundingClientRect().left;
    const room = window.innerWidth - card.offsetWidth - 14;
    const needed = isOpen() && !SYN.narrow.matches && start + right > room;
    const scale = needed ? Math.max(0.8, Math.min(1, (room - 8) / (right - left))) : 1;
    box.style.transformOrigin = `0 ${at}px`;
    box.style.transform = needed ? `translateX(${Math.max(8 - start - left * scale, room - start - right * scale)}px) scale(${scale})` : "";
  };
  // On a narrow screen it covers the lower part: the page goes up until the pressed name is seen above it.
  // The room under the page is needed when the name is near its end.
  const page = document.getElementById("page");
  const reveal = (node) => {
    if (!SYN.narrow.matches || !node.isConnected) return;
    page.style.marginBottom = `${card.offsetHeight}px`;
    const hidden = node.getBoundingClientRect().bottom + 20 - (window.innerHeight - card.offsetHeight);
    if (hidden > 0) window.scrollBy({ top: hidden, behavior: SYN.calm.matches ? "auto" : "smooth" });
  };
})();
