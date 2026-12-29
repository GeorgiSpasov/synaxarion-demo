// The timeline: rulers, persecutions, heresies, works, councils and saints under each other.
// From afar only the most important names are shown; the others appear when there is room for them.
// The names of people and councils are in two rows: "св. Василий" and under it "Велики".
(() => {
  const { el, svg, people, topics, feasts, works, near, links } = SYN;

  const byType = (type) => Object.keys(topics).filter((id) => topics[id].type === type);
  const lanes = [
    { name: "Царе", color: "violet", ids: Object.keys(people).filter((id) => people[id].ruler && people[id].from), rows: 3, seen: "видим" },
    { name: "Гонения", color: "red", ids: byType("Гонение"), rows: 3, seen: "видимо" },
    { name: "Ереси", color: "gray", ids: byType("Ерес"), rows: 4, seen: "видима" },
    { name: "Творби", color: "green", ids: Object.keys(works).filter((id) => works[id].from), undated: Object.keys(works).filter((id) => !works[id].from), rows: 3, seen: "видима" },
    { name: "Събори", color: "blue", ids: byType("Събор"), rows: 3, seen: "видим" },
    { name: "Светии", color: "gold", ids: Object.keys(people).filter((id) => people[id].saint && people[id].from && !people[id].ruler), rows: 8, seen: "видим" },
  ];
  const dataOf = (id) => people[id] || topics[id] || works[id];
  const nameOf = (id) => (id in works ? works[id].title : dataOf(id).name);
  const isPoint = (id) => topics[id]?.type === "Събор" || dataOf(id).from === dataOf(id).to;
  const FIRST = 30;
  const END = Math.ceil(Math.max(...lanes.flatMap(({ ids }) => ids.map((id) => dataOf(id).to))) / 100) * 100;

  // the name, and under it what comes after it
  const label = (id) => {
    if (id in people) return SYN.lines(id);
    if (id in works) return [works[id].short || works[id].title, SYN.nameIn(works[id].by)];
    const { type, name, short } = topics[id];
    if (type === "Събор") return (short || name).split(", ");
    return [short || name.replace("Гонението на ", "")];
  };
  const yearsOf = (id) => {
    const data = dataOf(id);
    if (id in topics || id in works) return data.when;
    if (data.ruler) return SYN.dates(id).join(", ");
    return SYN.dates(id).join(", ") || `${data.from}–${data.to} г.`;
  };

  // The saints with their own page and the ecumenical councils come first, then those with most connections
  const count = new Map();
  for (const { a, b } of links) for (const id of [a, b]) count.set(id, (count.get(id) || 0) + 1);
  const ecumenical = (id) => topics[id]?.type === "Събор" && /вселенски/.test(topics[id].name);
  const others = (id) => [...near.get(id)].filter((one) => !(one in works)).length;
  const weight = (id) => (id in works ? (works[id].main ? 2 : 0) : 0) + (SYN.saints.includes(id) ? 30 : 0) + (ecumenical(id) ? 100 : 0) + (count.get(id) || 0) + others(id) / 4;

  const themes = {
    all: { name: "Всичко" },
    persecutions: { name: "Гоненията", ids: byType("Гонение"), range: [40, 400] },
    councils: { name: "Седемте вселенски събора", short: "Съборите", ids: byType("Събор").filter(ecumenical), range: [300, 800] },
    heresies: { name: "Ересите", ids: byType("Ерес"), range: [40, 860] },
    works: { name: "Творбите", ids: [...Object.keys(works), ...byType("Ерес")], range: [310, 440] },
  };

  let number = 0;

  // saint: the timeline stands on the page of this saint and begins with his own connections
  SYN.timeView = (root, { saint } = {}) => {
    const key = `time-${++number}`;
    let base = saint || null; // who is lit when no card is open
    let selected = base;
    let only = Boolean(saint);
    let onlyBefore = only; // what was shown before the line was moved away from the saint
    let theme = "all";
    let zoom = 1;
    let fit = 1;
    let [first, end] = [FIRST, END];
    if (saint) {
      const own = [saint, ...near.get(saint)].filter((id) => (id in people || id in topics) && dataOf(id).from);
      const year = people[saint].from;
      const close = own.map(dataOf).filter(({ from, to }) => to > year - 110 && from < people[saint].to + 110);
      first = Math.floor((Math.min(...close.map(({ from }) => from)) - 8) / 10) * 10;
      end = Math.ceil((Math.max(...close.map(({ to }) => to)) + 18) / 10) * 10;
    }
    // On the page of a saint zoom 1 shows the years of the saint; farther away are the epoch and the whole history
    const ownYears = [first, end];
    const span = end - first;
    const views = new Map(); // zoom → the years that fill the width
    if (saint) {
      const whole = [Math.min(FIRST, first), Math.max(END, end)];
      const half = Math.sqrt(span * (whole[1] - whole[0])) / 2;
      const centre = (first + end) / 2;
      const epoch = [Math.max(whole[0], Math.floor((centre - half) / 10) * 10), Math.min(whole[1], Math.ceil((centre + half) / 10) * 10)];
      const names = ([from, to]) => lanes.flatMap(({ ids }) => ids).filter((id) => dataOf(id).from <= to && dataOf(id).to >= from).length;
      views.set(span / (whole[1] - whole[0]), whole);
      if (names(epoch) > names(ownYears)) views.set(span / (epoch[1] - epoch[0]), epoch);
    }
    const zooms = saint ? [...views.keys(), 1, 1.6, 2.5] : [1, 1.8, 3.2, 5.5, 9, 14, 21];

    const band = el("div", { class: "band", hidden: true });
    const inner = el("div", { class: "time-inner" }, band);
    const scroller = el("div", { class: "time", tabindex: "0", role: "group", "aria-label": "Времева линия" }, inner);
    // The years stay under the menu while the page is scrolled. A sticky row cannot leave a part that scrolls sideways,
    // so they stand before that part and follow it.
    const axis = el("div", { class: "axis" });
    const years = el("div", { class: "time-years", "aria-hidden": "true" }, axis);
    const box = el("div", { class: "time-box" }, years, scroller);
    const said = el("div", { class: "said", "aria-live": "polite" });

    // ---------- elements, made once ----------

    const items = new Map();
    const laneNodes = lanes.map((lane) => {
      const rows = el("div", { class: "lane-rows" });
      const more = el("p", { class: "own more" });
      for (const id of lane.ids) {
        const point = isPoint(id);
        const bar = el("span", { class: `bar${point ? " point" : ""}${lane.color === "gray" ? " hatched" : ""}` });
        const [first, second] = label(id);
        const text = el("span", { class: "bar-text" }, el("span", {}, first), second ? [" ", el("small", { class: dataOf(id).tag ? "tag" : null }, second)] : null);
        const button = el(
          "button",
          { type: "button", class: "span", style: { "--c": `var(--c-${lane.color})`, "--t": `var(--t-${lane.color})` }, title: `${nameOf(id)}, ${yearsOf(id)}`, onclick: () => SYN.card(id) },
          bar,
          text,
          el("span", { class: "hidden-text" }, `, ${yearsOf(id)}`),
        );
        items.set(id, { id, point, button, bar, text });
      }
      const node = el("div", { class: `lane${lane.ids.some((id) => label(id).length > 1) ? " two" : ""}` }, el("div", { class: "lane-head" }, el("h3", {}, lane.name), more), rows);
      return { lane, rows, more, node };
    });
    inner.append(...laneNodes.map(({ node }) => node));

    // ---------- layout ----------

    const scale = () => fit * zoom;
    const x = (year) => (year - first) * scale();

    // the ids that may be shown now; null: all
    const allowed = () => {
      const { ids } = themes[theme];
      if (only && selected) return new Set([selected, ...near.get(selected)]);
      if (!ids) return null;
      return new Set([...ids, ...ids.flatMap((id) => [...near.get(id)])]);
    };

    const layout = () => {
      const style = getComputedStyle(inner);
      const size = parseFloat(style.fontSize) * 0.9;
      const wide = Math.max(scroller.clientWidth, x(end));
      inner.style.width = axis.style.width = `${wide}px`;
      // the card covers the right side; with some room after the line the last names can come out from under it
      const covered = selected && SYN.isCardOpen() ? SYN.covered(scroller) : 0;
      inner.style.setProperty("--covered", `${covered}px`);
      box.classList.toggle("wide", wide > scroller.clientWidth + 1);
      inner.style.setProperty("--seen", `${scroller.clientWidth}px`);

      const step = [5, 10, 20, 25, 50, 100, 200].find((years) => years * scale() >= 56) || 200;
      axis.replaceChildren();
      for (let year = Math.ceil(first / step) * step; year < end; year += step) if (x(year) > 14 && x(year) < wide - 20) axis.append(el("span", { style: { left: `${x(year)}px` } }, String(year)));
      box.style.setProperty("--tick", `${step * scale()}px`);
      box.style.setProperty("--tick-from", `${x(Math.ceil(first / step) * step)}px`);

      const allow = allowed();
      let more = false; // is there anything that comes out only nearer
      long = [];
      const around = selected ? near.get(selected) : null;
      const value = (id) => weight(id) + (id === selected ? 1e6 : 0) + (around?.has(id) ? 1e4 : 0) + (themes[theme].ids?.includes(id) ? 1e5 : 0);

      for (const { lane, rows, more: note, node } of laneNodes) {
        const rowHeight = parseFloat(getComputedStyle(node).getPropertyValue("--row")) || 34;
        const ids = lane.ids.filter((id) => (!allow || allow.has(id)) && dataOf(id).to >= first && dataOf(id).from <= end);
        const limit = only || zoom === zooms[zooms.length - 1] ? Infinity : Math.round(lane.rows * (1 + (Math.max(zoom, 1) - 1) * 0.35));

        // 1. the most important first, as long as there is room for them
        const taken = [];
        const chosen = [];
        const free = (index, left, right) => !(taken[index] || []).some(([a, b]) => left < b + 8 && right > a - 8);
        for (const id of [...ids].sort((a, b) => value(b) - value(a))) {
          const { from: start, to } = dataOf(id);
          const { point } = items.get(id);
          const from = x(Math.max(first, start));
          const bar = Math.max(point ? 0 : 5, x(Math.min(end, to)) - from);
          const [name, more] = label(id);
          const words = Math.max(SYN.textWidth(name, size), more ? SYN.textWidth(more, size * 0.87) : 0) + 14;
          const inside = !point && bar >= words;
          // a name that does not fit in its bar stands after it, or before it when that saves a row
          const sides = [
            { left: from - (point ? 10 : 0), right: inside ? from + bar : from + bar + words + (point ? 10 : 2) },
            { left: from - words - (point ? 10 : 4), right: from + bar + (point ? 10 : 0), before: true },
          ].filter((side) => (!side.before || !inside) && side.right <= wide - 2 && side.left >= 0);
          let best = null;
          for (const side of sides) {
            let index = 0;
            while (!free(index, side.left, side.right)) index++;
            if (!best || index < best.index) best = { ...side, index };
          }
          if (!best || best.index >= limit) continue;
          (taken[best.index] = taken[best.index] || []).push([best.left, best.right]);
          chosen.push({ id, from, bar, inside, words, ...best });
        }

        // 2. those that stay go down like a staircase, by time
        const ends = [];
        for (const item of chosen.sort((a, b) => a.left - b.left)) {
          let index = ends.findIndex((right) => right + 8 <= item.left);
          if (index < 0) index = ends.length;
          ends[index] = item.right;
          const { button, bar, text, point } = items.get(item.id);
          Object.assign(button.style, { left: `${item.left}px`, width: `${item.right - item.left}px`, top: `${index * rowHeight}px`, height: `${rowHeight}px` });
          Object.assign(bar.style, point ? { left: `${item.from - item.left - 7}px` } : { left: `${item.from - item.left}px`, width: `${item.bar}px` });
          text.classList.toggle("inside", item.inside);
          text.style.transform = "";
          if (item.inside && item.bar > item.words + 40) long.push({ text, left: item.left, room: item.bar - item.words });
          Object.assign(text.style, item.inside ? { marginLeft: "0" } : { marginLeft: `${item.before ? 0 : item.from - item.left + item.bar + (point ? 8 : 0)}px` });
          // an uncertain beginning or end fades out
          const data = dataOf(item.id);
          const part = (year) => ((year - data.from) / (data.to - data.from || 1)) * 100;
          const mask = data.fadeFrom || data.fadeTo ? `linear-gradient(90deg, ${data.fadeFrom ? `transparent, #000 ${part(data.fadeFrom)}%` : "#000 0%"}, ${data.fadeTo ? `#000 ${part(data.fadeTo)}%, transparent` : "#000 100%"})` : "";
          bar.style.setProperty("-webkit-mask-image", mask);
          bar.style.setProperty("mask-image", mask);
        }
        rows.replaceChildren(...chosen.map(({ id }) => items.get(id).button));
        rows.style.height = `${ends.length * rowHeight}px`;
        const hidden = ids.length - chosen.length;
        const undated = (lane.undated || []).filter((id) => (!allow || allow.has(id)) && (!saint || works[id].by === saint)).length;
        if (hidden || ends.length > 1) more = true;
        note.textContent = [hidden && `още ${hidden}, ${hidden === 1 ? lane.seen : "видими"} при приближаване`, undated && `${SYN.count(undated, "творба е", "творби са")} без известна година`].filter(Boolean).join(" · ");
        node.hidden = !ids.length && !undated;
      }
      larger.disabled = zoom === zooms[zooms.length - 1] || (zoom >= 1 && !more);
      smaller.disabled = zoom === zooms[0];
      light();
      follow();
    };
    // The name of a long bar that begins before the visible part stays at its left edge
    let long = [];
    const keepNames = () => {
      for (const { text, left, room } of long) {
        const by = Math.max(0, Math.min(room, scroller.scrollLeft - left));
        text.style.transform = by ? `translateX(${by}px)` : "";
      }
    };
    const follow = () => {
      axis.style.transform = `translateX(${-scroller.scrollLeft}px)`;
      keepNames();
    };
    scroller.addEventListener("scroll", follow, { passive: true });

    // ---------- choosing ----------

    const light = () => {
      const around = selected ? near.get(selected) : null;
      const some = Boolean(selected) && !only;
      inner.classList.toggle("focus", some);
      for (const [id, { button }] of items) {
        button.classList.toggle("near", Boolean(some && (id === selected || around.has(id))));
        button.classList.toggle("on", id === selected);
        if (id === selected) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      }
      band.hidden = !selected;
      if (selected) {
        const { from, to } = dataOf(selected);
        band.style.left = `${x(Math.max(first, from))}px`;
        band.style.width = `${Math.max(2, x(Math.min(end, to)) - x(Math.max(first, from)))}px`;
      }
    };

    const say = () => {
      if (!selected) return said.replaceChildren(el("p", { class: "own" }, "Изберете име и свързаните с него ще останат ярки."));
      said.replaceChildren(
        el("p", {}, el("strong", {}, nameOf(selected)), " ", el("span", { class: "dates" }, yearsOf(selected))),
        SYN.isCardOpen() ? "" : el("button", { type: "button", class: "chip", onclick: () => SYN.card(selected) }, "Повече"),
      );
    };

    const middle = (year) => (scroller.scrollLeft = x(year) - scroller.clientWidth / 2);

    const select = (id) => {
      selected = id;
      for (const input of switches) input.disabled = !selected;
      if (!selected && only) return setOnly(false);
      say();
      const was = selected && items.get(selected).button.isConnected;
      const at = was ? items.get(selected).button.getBoundingClientRect().left : 0;
      layout();
      const button = selected && items.get(selected).button;
      if (!button?.isConnected) return;
      // the chosen name stays where it was under the finger, but not under the card
      if (was) scroller.scrollLeft += button.getBoundingClientRect().left - at;
      const frame = scroller.getBoundingClientRect();
      const [low, high] = [frame.left + 8, frame.right - SYN.covered(scroller) - 12];
      const { left, right } = button.getBoundingClientRect();
      const by = right > high ? Math.min(right - high, left - low) : left < low ? left - low : 0;
      if (Math.abs(by) > frame.width) middle((dataOf(selected).from + dataOf(selected).to) / 2);
      else if (by) scroller.scrollBy({ left: by, behavior: SYN.calm.matches ? "auto" : "smooth" });
    };
    // The name whose card is open is lit. On the page of a saint the saint is lit again when the card is closed.
    SYN.onCard(scroller, (id) => select(items.has(id) ? id : base));
    // A press on an empty place leaves nothing lit
    box.addEventListener("click", (event) => {
      if (saint || !selected || event.target.closest(".span")) return;
      base = null;
      select(null);
    });
    // The timeline is opened from the page of someone else: he is lit from the beginning
    const begin = (id) => {
      if (!items.has(id)) return;
      base = id;
      select(id);
      items.get(id).button.scrollIntoView({ block: "center", inline: "nearest" });
    };

    // ---------- dragging ----------

    // With the mouse the line is moved by dragging; fingers and trackpads scroll it by themselves, but not over the years
    let drag = null;
    box.addEventListener("pointerdown", (event) => {
      drag = null;
      const onBar = event.clientY > scroller.getBoundingClientRect().top + scroller.clientTop + scroller.clientHeight;
      const drags = event.pointerType === "mouse" ? event.button === 0 && !onBar : years.contains(event.target);
      if (drags && box.classList.contains("wide")) drag = { from: event.clientX, left: scroller.scrollLeft, moved: false };
    });
    box.addEventListener("pointermove", (event) => {
      if (!drag || !(event.buttons & 1)) return;
      const by = event.clientX - drag.from;
      if (!drag.moved) {
        if (Math.abs(by) < 4) return;
        drag.moved = true;
        box.setPointerCapture(event.pointerId);
        box.classList.add("dragged");
      }
      scroller.scrollLeft = drag.left - by;
    });
    for (const done of ["pointerup", "pointercancel"]) box.addEventListener(done, () => box.classList.remove("dragged"));
    years.addEventListener(
      "wheel",
      (event) => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
        event.preventDefault();
        scroller.scrollLeft += event.deltaX;
      },
      { passive: false },
    );
    // a drag that ends over a name does not choose it
    box.addEventListener(
      "click",
      (event) => {
        if (drag?.moved && event.detail) event.stopPropagation();
        drag = null;
      },
      true,
    );

    // ---------- controls ----------

    const radio = (name, value, text, checked, onchange) => el("label", {}, el("input", { type: "radio", name: `${key}-${name}`, value, checked, onchange }), el("span", {}, text));
    const onlyChoice = el("fieldset", { class: "switch" }, el("legend", { class: "hidden-text" }, "Какво се вижда"), radio("only", "all", "Всички", !only, () => setOnly(false)), radio("only", "near", "Само свързаните", only, () => setOnly(true)));
    const switches = [...onlyChoice.querySelectorAll("input")];
    const themeChoice = el(
      "fieldset",
      { class: "switch wrap" },
      el("legend", { class: "hidden-text" }, "Тема"),
      Object.entries(themes).map(([id, { name, short }]) => radio("theme", id, short ? [el("span", { class: "long" }, name), el("span", { class: "short" }, short)] : name, id === theme, () => setTheme(id))),
    );
    function setOnly(value) {
      only = value;
      switches.forEach((input) => (input.checked = (input.value === "near") === value));
      say();
      layout();
    }
    // A theme shows its own topics with the people around them and moves to their years
    function setTheme(id) {
      theme = id;
      selected = base = null;
      only = false;
      SYN.closeCard();
      switches.forEach((input) => {
        input.checked = input.value === "all";
        input.disabled = true;
      });
      const { range } = themes[id];
      if (range) setZoom(zooms.reduce((best, value, index) => ((range[1] - range[0]) * fit * value <= scroller.clientWidth * 1.05 ? index : best), 0), (range[0] + range[1]) / 2);
      else setZoom(start(), first);
      say();
    }

    const larger = el("button", { type: "button", class: "button", onclick: () => setZoom(zooms.indexOf(zoom) + 1) }, "Приближи");
    const smaller = el("button", { type: "button", class: "button", onclick: () => setZoom(zooms.indexOf(zoom) - 1) }, "Отдалечи");
    function setZoom(index, year) {
      const chosen = selected && dataOf(selected);
      const centre = year ?? (chosen ? (chosen.from + chosen.to) / 2 : (scroller.scrollLeft + scroller.clientWidth / 2) / scale() + first);
      const was = zoom;
      zoom = zooms[Math.max(0, Math.min(zooms.length - 1, index))];
      [first, end] = views.get(zoom) || ownYears;
      // far from the years of the saint the others show what time it is
      if (zoom < 1 && was >= 1) onlyBefore = only;
      const mode = zoom < 1 && was >= 1 ? false : zoom >= 1 && was < 1 ? onlyBefore : only;
      if (mode === only) layout();
      else setOnly(mode);
      middle(centre);
    }
    // The whole line has few names, so it opens nearer: about 110 pixels for a century, on a phone a sixth of the width
    const start = () => (saint ? zooms.indexOf(1) : Math.max(0, zooms.findIndex((value) => value * fit * 100 >= Math.min(110, scroller.clientWidth / 6))));
    smaller.disabled = true;
    switches.forEach((input) => (input.disabled = !selected));

    const listOf = el(
      "details",
      {},
      el("summary", {}, "Времевата линия като списък"),
      lanes.map((lane) => {
        const ids = lane.ids.filter((id) => !saint || id === saint || near.get(saint).has(id)).sort((a, b) => dataOf(a).from - dataOf(b).from);
        return ids.length ? [el("h3", {}, lane.name), el("ul", {}, ids.map((id) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(id) }, nameOf(id)), el("span", { class: "own" }, ` ${id in works ? `${SYN.nameIn(works[id].by)}, ` : ""}${yearsOf(id)}`))))] : null;
      }),
    );
    root.append(el("div", { class: "bar start" }, saint ? null : themeChoice, onlyChoice, el("div", { class: "pair" }, smaller, larger)), box, said, listOf);
    say();

    SYN.onWidth(scroller, (width) => {
      const before = fit;
      fit = width / span;
      if (before === 1) setZoom(start(), first);
      else layout();
    });
    SYN.onFont(layout);
    return { begin };
  };

  // ---------- the small picture on the first page ----------

  // What stands on the line for an entry of the day: the life of a saint, the lives of those whose feast it is,
  // or the dated events of the feast
  const rowsOf = (id) => {
    if (id in people) {
      const { name, rest } = SYN.parts(id);
      return people[id].from ? [{ owner: id, name: `${SYN.mark(id)} ${name}`, rest, from: people[id].from, to: people[id].to, data: people[id] }] : [];
    }
    const main = [feasts[id].main].flat().filter((one) => people[one]?.from);
    if (main.length) return main.map((one) => ({ ...rowsOf(one)[0], owner: id }));
    const years = [...new Set(SYN.steps(id).filter(({ year }) => year).flatMap(({ year }) => year))].sort((a, b) => a - b);
    return years.length ? [{ owner: id, name: SYN.full(id), rest: "", from: years[0], to: years[years.length - 1], years, data: {} }] : [];
  };

  // ids: the entries of the day
  SYN.timePreview = (box, ids) => {
    const picture = svg("svg", { "aria-hidden": "true" });
    box.replaceChildren(picture);
    const rows = ids.flatMap(rowsOf);
    const single = rows.length === 1;
    const around = new Set(single ? near.get(ids.find((id) => rowsOf(id).length)) : []);
    let nodes = [];

    const draw = (width) => {
      const x = (year) => 8 + ((year - FIRST) / (END - FIRST)) * (width - 16);
      const parts = [];
      let top = 24;
      for (let year = 100; year < END; year += 100) {
        parts.push(svg("line", { x1: x(year), x2: x(year), y1: 20, y2: 1000, class: "tick" }));
        if (width > 700 || year % (width > 420 ? 200 : 400) === 0) parts.push(svg("text", { x: x(year), y: 13, "text-anchor": "middle", class: "year" }, String(year)));
      }

      // the saints of the day, each with the name beside the bar and the title under the name
      const stripes = [];
      nodes = rows.map(({ owner, name, rest, from, to, years, data }, i) => {
        const [left, right] = [x(from), Math.max(x(to), x(from) + 4)];
        const longest = Math.max(SYN.textWidth(name, 15), SYN.textWidth(rest, 13, "Sofia Sans"));
        const after = width - right - 18 >= Math.min(left - 14, longest) || width - right > left;
        const room = (after ? width - right : left) - 18;
        const words = [...SYN.wrap(name, room, 15).map((text) => ({ text })), ...(rest ? SYN.wrap(rest, room, 13, "Sofia Sans").map((text) => ({ text, small: true })) : [])];
        const heights = words.map(({ small }) => (small ? 16 : 18));
        const y = top;
        top += Math.max(22, heights.reduce((sum, high) => sum + high, 0) + 7);
        const middle = y + 8;
        // an uncertain beginning or end fades out
        const key = `fade-${ids[0]}-${i}`;
        const part = (year) => `${((year - from) / (to - from || 1)) * 100}%`;
        const fade = data.fadeFrom || data.fadeTo;
        const stops = [[data.fadeFrom ? 0 : 1, "0%"], [1, data.fadeFrom ? part(data.fadeFrom) : "0%"], [1, data.fadeTo ? part(data.fadeTo) : "100%"], [data.fadeTo ? 0 : 1, "100%"]];
        const stripe = svg("rect", { x: left, y: middle, width: right - left, height: 1000, class: `stripe${single ? " on" : ""}` });
        stripes.push(stripe);
        const node = svg(
          "g",
          { class: "day-row" },
          fade ? svg("linearGradient", { id: key }, stops.map(([opacity, offset]) => svg("stop", { offset, "stop-color": "var(--c-gold)", "stop-opacity": opacity }))) : null,
          svg("rect", { x: left, y: middle - (years ? 1 : 4), width: right - left, height: years ? 2 : 8, class: "day-bar-line", fill: fade ? `url(#${key})` : "var(--c-gold)" }),
          years ? years.map((year) => svg("circle", { cx: x(year), cy: middle, r: 4, class: "day-dot" })) : null,
          svg("text", { "text-anchor": after ? "start" : "end", class: "name" }, words.map(({ text, small }, n) => svg("tspan", { x: after ? right + 8 : left - 8, y: middle + 5 + heights.slice(1, n + 1).reduce((sum, high) => sum + high, 0), class: small ? "more-name" : null }, text))),
        );
        return { owner, node, stripe };
      });
      if (rows.length) top += 6;

      // the others are small and without names; those connected with a single saint are stronger
      for (const lane of lanes) {
        const ends = [];
        const limit = lane.color === "gold" ? 10 : 5;
        const main = new Set(ids);
        for (const one of lane.ids.filter((id) => !main.has(id)).sort((a, b) => around.has(b) - around.has(a) || dataOf(a).from - dataOf(b).from)) {
          const { from, to } = dataOf(one);
          const [left, right] = [x(from), Math.max(x(to), x(from) + 3)];
          let index = ends.findIndex((row) => row.every(([a, b]) => b + 3 <= left || right + 3 <= a));
          if (index < 0) index = ends.length;
          if (index >= limit) continue;
          (ends[index] = ends[index] || []).push([left, right]);
          parts.push(svg("rect", { x: left, y: top + index * 6, width: right - left, height: 3.5, class: `bit${around.has(one) ? " near" : ""}`, style: { "--c": `var(--c-${lane.color})` } }));
        }
        top += Math.max(1, ends.length) * 6 + 9;
      }

      parts.unshift(...stripes);
      parts.push(...nodes.map(({ node }) => node));
      const height = top + 2;
      picture.setAttribute("viewBox", `0 0 ${width} ${height}`);
      picture.setAttribute("width", width);
      picture.setAttribute("height", height);
      picture.replaceChildren(...parts);
    };
    let width = 0;
    SYN.onWidth(box, (now) => draw((width = now)));
    SYN.onFont(() => width && draw(width));
    return {
      light(id) {
        for (const { owner, node, stripe } of nodes) {
          node.classList.toggle("faint", id !== null && owner !== id);
          if (!single) stripe.classList.toggle("on", owner === id);
        }
      },
    };
  };
})();
