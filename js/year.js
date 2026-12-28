// The church year: Pascha, the dates of the feasts in both styles, and the wheel.
// Fixed feasts stand outside, movable ones inside and turn with Pascha. A press on a month opens it as an ordinary calendar (month.js).
(() => {
  const { el, svg, feasts, fasts } = SYN;
  const DAY = 864e5;
  const utc = (year, month, day) => Date.UTC(year, month - 1, day);

  // Pascha by the Julian paschalion, as a date in the civil calendar. Correct from 1900 to 2099.
  const pascha = (year) => {
    const d = (19 * (year % 19) + 15) % 30;
    const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
    const n = d + e + 114;
    return utc(year, Math.floor(n / 31), (n % 31) + 1) + 13 * DAY;
  };

  const months = ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"];
  const shortMonths = ["ян.", "февр.", "март", "апр.", "май", "юни", "юли", "авг.", "септ.", "окт.", "ноем.", "дек."];
  const say = (time) => `${new Date(time).getUTCDate()} ${months[new Date(time).getUTCMonth()]}`;
  SYN.months = months;
  SYN.dayName = (day, short) => {
    const [month, date] = day.split("-");
    return `${date} ${(short ? shortMonths : months)[month - 1]}`;
  };

  // ---------- the chosen year and style ----------

  const now = new Date();
  const today = utc(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const LOW = 1950;
  const HIGH = 2099;
  // the church year is named after the year of its Pascha
  let year = Math.min(HIGH, Math.max(LOW, now.getFullYear() + (now.getMonth() >= 8 ? 1 : 0)));
  let old = false;

  const begin = () => utc(year - 1, 9, 1);
  const days = () => (utc(year, 9, 1) - begin()) / DAY;
  const fixed = ([month, day], of = year) => utc(month >= 9 ? of - 1 : of, month, day);
  const dateOf = (id) => {
    const feast = feasts[id];
    return feast.offset === undefined ? fixed([feast.month, feast.day]) + (old && !feast.stay ? 13 : 0) * DAY : pascha(year) + feast.offset * DAY;
  };
  const fastDates = (id, of = year, julian = old) => {
    const fast = fasts[id];
    const move = julian ? 13 * DAY : 0;
    return [fast.from ? fixed(fast.from, of) + move : pascha(of) + fast.fromOffset * DAY, fast.to ? fixed(fast.to, of) + move : pascha(of) + fast.toOffset * DAY];
  };
  const fastLength = (id) => Math.max(0, (fastDates(id)[1] - fastDates(id)[0]) / DAY + 1);
  const count = (number) => SYN.count(number, "ден", "дни");

  SYN.feastDate = (id) => {
    const feast = feasts[id];
    if (feast.offset !== undefined) return `Подвижен празник, през ${year} г. на ${say(dateOf(id))}`;
    if (feast.stay) return `${say(dateOf(id))} (23 април по стария стил)`;
    return old ? `${say(dateOf(id))} (${say(dateOf(id) - 13 * DAY)} по стария стил)` : say(dateOf(id));
  };
  SYN.fastDate = (id) => {
    const [from, to] = fastDates(id);
    if (to < from) return `През ${year} г. няма такъв пост: Вси светии е след 28 юни`;
    return `${from === to ? say(from) : `${say(from)} – ${say(to)}`}${fasts[id].from ? "" : ` ${year} г.`}, ${count(fastLength(id))}`;
  };
  // What is eaten on a day: "" (no fast), "milk", "fish", "oil", "strict" or "none".
  // From the calendar of the Holy Synod (bg-patriarshia.bg). Lent day by day is from pravoslaven-kalendar.com, because the
  // Synod's calendar has no rule for it. "oil" on an ordinary Wednesday or Friday is our conclusion, to be confirmed.
  SYN.fastKinds = { strict: "Строг пост", oil: "Пост с олио", fish: "Разрешава се риба", milk: "Млечна храна, яйца и риба", none: "Не се яде и не се пие" };
  SYN.fastKind = (time, julian = old) => {
    const own = new Date(time).getUTCFullYear();
    const from = Math.round((time - pascha(own)) / DAY); // days after Pascha
    const [month, day] = keyOf(julian ? time - 13 * DAY : time).split("-").map(Number);
    const on = month * 100 + day;
    const weekday = new Date(time).getUTCDay();
    if (from === -2) return "none";
    if (from >= -6 && from <= -4) return "strict";
    if (on === 325 && from < 0) return "fish"; // Annunciation
    if (from === -7) return "fish"; // Palm Sunday
    if (from >= -48 && from <= -44) return "strict"; // the first week of Lent
    if (from >= -48 && from < 0) return "oil";
    if (from >= -55 && from <= -49) return "milk";
    // the eve of Theophany, the Beheading of the Baptist and the Exaltation of the Cross; on a Saturday or a Sunday not strict
    if (on === 105 || on === 829 || on === 914) return weekday % 6 ? "strict" : "oil";
    // weeks without a fast: after the Nativity, the Publican and the Pharisee, Pascha and Pentecost
    if (on >= 1225 || on <= 104 || (from >= -70 && from <= -64) || (from >= 0 && from <= 6) || (from >= 49 && from <= 55)) return "";
    if (on === 806 || on === 1121 || on === 1206) return "fish";
    const fasting = (on >= 1115 && on <= 1224) || (on >= 801 && on <= 814) || (from >= 57 && on <= 628);
    if (fasting) return "oil";
    if (weekday !== 3 && weekday !== 5) return "";
    return on === 815 ? "fish" : "oil";
  };
  // The Saturdays of the departed: before Meatfare Sunday, before Pentecost and before the day of the Archangel Michael
  SYN.departed = (time) => {
    const own = new Date(time).getUTCFullYear();
    const from = Math.round((time - pascha(own)) / DAY);
    const before = (fixed([11, 8], own + 1) + (old ? 13 : 0) * DAY - time) / DAY;
    return from === -57 || from === 48 || (new Date(time).getUTCDay() === 6 && before >= 1 && before <= 7);
  };

  // The days of one kind that follow each other: [first, after the last]
  const runs = (found, kind) => {
    const result = [];
    for (let i = 0; i < found.length; i++) {
      if (found[i] !== kind) continue;
      const first = i;
      while (found[i + 1] === kind) i++;
      result.push([first, i + 1]);
    }
    return result;
  };
  // The kinds of the days on a wheel that begins on `start`: the long fasts and the week before Lent, and with `single` also
  // the three fasts of one day. The ordinary Wednesdays and Fridays are only in the months, here they would be too many.
  const ringDays = (start, julian, single) => {
    const ranges = [...Object.keys(fasts).map((id) => fastDates(id, year, julian)), [pascha(year) - 55 * DAY, pascha(year) - 49 * DAY]];
    const shown = (time) => ranges.some(([from, to]) => time >= from && time <= to) || (single && ["1-5", "8-29", "9-14"].includes(keyOf(julian ? time - 13 * DAY : time)));
    return Array.from({ length: days() }, (_, i) => start + i * DAY).map((time) => (shown(time) ? SYN.fastKind(time, julian) : ""));
  };
  // What the first page says about the fast of a day ("1-30"), in the year of the wheel. Nothing for 29 February of a common year.
  SYN.fastOf = (key, isToday) => {
    if (isToday && old) return null; // today is a day of the new style
    const time = isToday ? today : fixed(key.split("-").map(Number)) + (old ? 13 : 0) * DAY;
    if (!isToday && keyOf(old ? time - 13 * DAY : time) !== key) return null;
    const own = `${new Date(time).getUTCFullYear()} г.`;
    const weekday = ["неделя", "понеделник", "вторник", "сряда", "четвъртък", "петък", "събота"][new Date(time).getUTCDay()];
    return { kind: SYN.fastKind(time), departed: SYN.departed(time), long: SYN.dayAt(time).fasts[0], when: old ? `${weekday}, ${say(time)} ${own} по новия стил` : isToday ? weekday : `${weekday}, ${own}` };
  };

  // A day of the civil calendar in the chosen style: its place in the church calendar ("1-30"), the feasts and the fasts
  const keyOf = (time) => `${new Date(time).getUTCMonth() + 1}-${new Date(time).getUTCDate()}`;
  SYN.dayAt = (time) => {
    const civil = keyOf(time);
    const church = old ? keyOf(time - 13 * DAY) : civil;
    const own = new Date(time).getUTCFullYear();
    return {
      church,
      old,
      feasts: Object.keys(feasts).filter((id) => {
        const { month, day, offset, stay } = feasts[id];
        return offset === undefined ? `${month}-${day}` === (stay ? civil : church) : pascha(own) + offset * DAY === time;
      }),
      // a fast before 1 January belongs to the next church year
      fasts: Object.keys(fasts).filter((id) =>
        [own, own + 1].some((of) => {
          const [from, to] = fastDates(id, of);
          return time >= from && time <= to;
        }),
      ),
    };
  };
  // The name of a feast in the calendar: on the day of a saint it is the name of the saint
  SYN.feastName = (id) => {
    const { main, kind, short, name } = feasts[id];
    if (typeof main === "string") return SYN.nameIn(main);
    return kind === "s" ? (short || name).replace(/^(Свети|Света|Св\.) /, "св. ") : short || name;
  };
  // Whose card is opened from the calendar: on the day of a saint it is the card of the saint
  SYN.feastCard = (id) => (typeof feasts[id]?.main === "string" ? feasts[id].main : id);
  // short text for a button: the day of a saint, otherwise the name of the feast
  SYN.feastChip = (id) => (feasts[id].kind === "s" && feasts[id].month ? say(dateOf(id)) : feasts[id].short || feasts[id].name);

  // ---------- pieces of the wheel ----------

  // The mark of a feast: gold with a cross, blue, a gold ring or gray
  const sizeOf = (kind, big, small) => (big ? 12 : kind === "o" ? 4.5 : kind === "s" ? (small ? 4.5 : 6) : small ? 6.5 : 8);
  const mark = (kind, big, small) => {
    const r = sizeOf(kind, big, small);
    const arm = r * 0.55;
    return [svg("circle", { r, class: `mark ${kind}` }), kind === "g" ? svg("path", { d: `M0 ${-arm}V${arm}M${-arm * 0.8} ${-arm * 0.15}H${arm * 0.8}`, class: "cross" }) : null];
  };
  const pointOn = (cx, cy) => (angle, radius) => [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)];
  const arcOn = (cx, cy) => (from, to, radius, back) => {
    const point = pointOn(cx, cy);
    const [a, b] = back ? [to, from] : [from, to];
    const [ax, ay] = point(a, radius);
    const [bx, by] = point(b, radius);
    return `M${ax.toFixed(1)} ${ay.toFixed(1)}A${radius} ${radius} 0 ${Math.abs(to - from) > Math.PI ? 1 : 0} ${back ? 0 : 1} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  };
  const angleOf = (day) => (day / days()) * 2 * Math.PI;

  // The ring with the names of the months. press("2027-1", event) opens one of them
  const monthRing = (cx, cy, R, key, short, press) => {
    const point = pointOn(cx, cy);
    const arc = arcOn(cx, cy);
    const rings = [svg("circle", { cx, cy, r: R - 15, class: "month-ring" })];
    const letters = [];
    for (let i = 0; i < 12; i++) {
      const month = (i + 8) % 12;
      const from = angleOf((utc(i < 4 ? year - 1 : year, month + 1, 1) - begin()) / DAY);
      const to = angleOf((utc(i < 3 ? year - 1 : year, ((month + 1) % 12) + 1, 1) - begin()) / DAY);
      const [ax, ay] = point(from, R - 30);
      const [bx, by] = point(from, R);
      const turned = Math.cos((from + to) / 2) < 0;
      rings.push(svg("line", { x1: ax, y1: ay, x2: bx, y2: by, class: "month-line" }), svg("path", { id: `${key}-${i}`, d: arc(from, to, turned ? R - 10 : R - 20, turned), class: "guide" }));
      const name = svg("text", { class: "month", "text-anchor": "middle" }, svg("textPath", { href: `#${key}-${i}`, startOffset: "50%" }, short ? shortMonths[month] : months[month]));
      const wanted = `${i < 4 ? year - 1 : year}-${month + 1}`;
      letters.push(svg("g", { class: "month-press", "data-month": wanted, onclick: (event) => press(wanted, event) }, svg("title", {}, `Отвори месец ${months[month]}`), svg("path", { d: arc(from, to, R - 15), class: "month-area" }), name));
    }
    return { rings, letters };
  };

  // Moves labels apart as little as possible, keeping their order; gap is the least distance
  const spread = (wanted, gap, low, high) => {
    const groups = [];
    wanted.forEach((value, i) => {
      groups.push({ sum: value - i * gap, size: 1 });
      while (groups.length > 1 && groups[groups.length - 2].sum / groups[groups.length - 2].size > groups[groups.length - 1].sum / groups[groups.length - 1].size) {
        const top = groups.pop();
        groups[groups.length - 1].sum += top.sum;
        groups[groups.length - 1].size += top.size;
      }
    });
    const result = groups.flatMap(({ sum, size }) => Array(size).fill(sum / size)).map((value, i) => value + i * gap);
    const last = result.length - 1;
    return result.map((value, i) => Math.min(high - (last - i) * gap, Math.max(low + i * gap, value)));
  };

  // Marks on a circle that would cover each other go to a farther row. marks: [{ angle, r }], the most important first;
  // away: 1 outwards, -1 inwards. Returns how far each one moves.
  const apart = (marks, radius, row, away = 1) => {
    const point = pointOn(0, 0);
    const placed = [];
    return marks.map(({ angle, r }) => {
      const tries = [0, 1, 2, 3, 4].flatMap((n) => (n ? [n * row, n * row + 2.5] : [0])).map((out) => ({ out, r, at: point(angle, radius + away * out) }));
      const free = tries.find(({ at }) => placed.every((other) => Math.hypot(at[0] - other.at[0], at[1] - other.at[1]) >= r + other.r - 0.5)) || tries[tries.length - 1];
      placed.push(free);
      return free.out;
    });
  };

  // ---------- the wheel ----------

  SYN.wheelView = (root) => {
    const yearText = el("output", {});
    const radio = (value, text) => el("label", {}, el("input", { type: "radio", name: "style", value, checked: value === "new", onchange: () => setStyle(value === "old") }), el("span", {}, text));
    const box = el("div", { class: "wheel" });
    const said = el("div", { class: "said centre-text", "aria-live": "polite" });
    const line = el("p", { class: "own centre-text" });
    const list = el("ul", { class: "dates-list" });
    root.append(
      el(
        "div",
        { class: "bar start" },
        el(
          "div",
          { class: "stepper", role: "group", "aria-label": "Църковна година" },
          el("button", { type: "button", class: "button", "aria-label": "Предишна година", onclick: () => setYear(year - 1) }, "−"),
          yearText,
          el("button", { type: "button", class: "button", "aria-label": "Следваща година", onclick: () => setYear(year + 1) }, "+"),
        ),
        el("fieldset", { class: "switch" }, el("legend", { class: "hidden-text" }, "Календар"), radio("new", "Нов стил"), radio("old", "Стар стил")),
      ),
      el("p", { class: "own" }, "Църковната година започва горе, на 1 септември, и върви по часовниковата стрелка. Неподвижните празници са по външния кръг, а подвижните са по вътрешния и се завъртат с Пасха, когато смените годината. Цветният пръстен показва постите без обикновените сряди и петъци. Изберете месец, за да видите дните му."),
      box,
      el("div", { class: "bar" }, el("button", { type: "button", class: "button", onclick: () => walk(-1) }, "Предишен"), said, el("button", { type: "button", class: "button", onclick: () => walk(1) }, "Следващ")),
      line,
      el(
        "ul",
        { class: "legend own centred" },
        [["g", "Господски празник"], ["b", "Богородичен празник"], ["s", "Памет на светии"]].map(([kind, name]) => el("li", {}, svg("svg", { width: 20, height: 20, viewBox: "-10 -10 20 20", "aria-hidden": "true" }, ...mark(kind).filter(Boolean)), name)),
        [...Object.entries(SYN.fastKinds).map(([kind, name]) => [`eat ${kind}`, name]), ["hand", "Подвижни дни около Пасха"]].map(([kind, name]) => el("li", {}, svg("svg", { width: 28, height: 14, "aria-hidden": "true" }, svg("path", { d: "M2 7H26", class: kind })), name)),
        el("li", {}, svg("svg", { width: 10, height: 18, "aria-hidden": "true" }, svg("path", { d: "M5 1V17", class: "today" })), "Днес"),
      ),
      el("details", {}, el("summary", {}, "Празниците като списък"), list),
    );

    const picture = svg("svg", { role: "group", "aria-label": "Колело на църковната година" });
    box.append(picture);
    const wheel = [...root.children].slice(1); // everything under the year; an open month stands in its place
    const month = SYN.monthView({ open: (time) => openMonth(time, true) });
    root.append(month.node);

    let chosen = null;
    let shown = null; // the first day of the open month
    let width = 0;
    let R = 0; // the outer edge of the ring with the months
    let [cx, cy] = [0, 0];
    let height = 0;
    let wide = false;
    const nodes = new Map();
    const arcs = new Map();
    const instead = new Map(); // a feast without its own mark → the second mark of the same day
    let hand;
    let eats; // the days of fasting, one path for every kind
    let todayMark;
    let middle;

    const onKey = (act) => (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      act();
    };
    const button = (id, label) => ({
      tabindex: "0",
      role: "button",
      "aria-label": label,
      onclick: () => SYN.card(SYN.feastCard(id)),
      onkeydown: onKey(() => SYN.card(SYN.feastCard(id))),
    });
    const inner = () => R - 66; // the circle of the movable feasts
    const point = (angle, radius) => pointOn(cx, cy)(angle, radius);
    const arc = (...args) => arcOn(cx, cy)(...args);
    // the names of the movable feasts stand on the left, so the date of Pascha is a little to the right
    const centre = () => (wide ? cx + 70 : cx);
    // on a narrow screen only the great feasts are large enough to touch; the others are in the list and by the buttons
    const great = (id) => feasts[id].kind !== "s" || feasts[id].big;

    // Which marks are shown, how large they are and in which row they stand. More than two on one day are only in the list.
    const small = (id) => !wide || feasts[id].offset !== undefined || Boolean(feasts[id].minor);
    const rank = (id) => (feasts[id].big ? 0 : great(id) ? 1 : feasts[id].minor ? 3 : 2);
    const arrange = () => {
      const same = new Map();
      instead.clear();
      for (const [id, feast] of Object.entries(feasts)) {
        const day = feast.offset !== undefined ? id : `${feast.month}-${feast.day}`;
        same.set(day, [...(same.get(day) || []), id]);
        if (same.get(day).length > 2) instead.set(id, same.get(day)[1]);
      }
      const marks = Object.keys(feasts)
        .filter((id) => !instead.has(id))
        .map((id) => ({ id, angle: angleOf((dateOf(id) - begin()) / DAY), r: sizeOf(feasts[id].kind, feasts[id].big, small(id)) }))
        .sort((a, b) => rank(a.id) - rank(b.id) || a.angle - b.angle);
      const row = wide ? 12 : 9;
      const outs = new Map();
      const put = (some, radius, away) => apart(some, radius, row, away).forEach((out, i) => outs.set(some[i].id, { out, r: some[i].r }));
      put(marks.filter(({ id }) => feasts[id].offset === undefined), R + 7, 1);
      put(marks.filter(({ id }) => feasts[id].offset !== undefined), inner(), -1);
      return outs;
    };

    const build = () => {
      wide = width >= 760;
      R = wide ? Math.min(292, width / 2 - 190) : Math.min(230, width / 2 - 20);
      let outs = arrange();
      const edge = () => 7 + Math.max(...[...outs].filter(([id]) => feasts[id].offset === undefined).map(([, { out, r }]) => out + r));
      if (!wide) {
        R = Math.min(230, Math.floor(width / 2 - edge() - 3));
        outs = arrange();
      }
      height = Math.round(2 * R + (wide ? 100 : 2 * edge() + 8));
      [cx, cy] = [width / 2, height / 2];
      picture.setAttribute("viewBox", `0 0 ${width} ${height}`);
      picture.setAttribute("width", width);
      picture.setAttribute("height", height);
      nodes.clear();
      arcs.clear();
      const { rings, letters } = monthRing(cx, cy, R, "month", R < 200, (wanted) => (location.hash = `#kalendar/${wanted}`));
      for (const letter of letters) {
        const name = letter.querySelector("title").textContent;
        for (const [key, value] of Object.entries({ tabindex: "0", role: "button", "aria-label": name })) letter.setAttribute(key, value);
        letter.addEventListener("keydown", onKey(() => (location.hash = `#kalendar/${letter.dataset.month}`)));
      }
      rings.push(svg("circle", { cx, cy, r: inner(), class: "inner-ring" }));
      for (const id of Object.keys(fasts)) arcs.set(id, svg("path", { class: "fast", ...button(id, fasts[id].name) }, svg("title", {}, fasts[id].name)));
      hand = svg("path", { class: "hand" });
      eats = Object.keys(SYN.fastKinds).map((kind) => svg("path", { class: `eat ${kind}` }));
      todayMark = svg("line", { class: "today" });
      middle = svg("text", { x: centre(), y: cy - 14, class: "middle", "text-anchor": "middle" });

      for (const [id, feast] of Object.entries(feasts)) {
        if (instead.has(id)) continue;
        const movable = feast.offset !== undefined;
        const text = SYN.feastName(id);
        const label = wide && !feast.minor ? svg("text", { class: `feast-name${great(id) ? " great" : ""}` }, text) : null;
        const leader = label ? svg("path", { class: "leader" }) : null;
        const spot = svg("g", {}, svg("circle", { r: wide ? 11 : 13, class: "touch" }), svg("circle", { r: feast.big ? 16 : 11, class: "ring" }), ...mark(feast.kind, feast.big, small(id)).filter(Boolean));
        const group = svg("g", { class: "feast", ...button(id, `${feast.name}, ${SYN.feastDate(id)}`) }, svg("title", {}, feast.name), leader, label, spot);
        nodes.set(id, { group, label, leader, spot, movable, text, ...outs.get(id) });
      }
      picture.replaceChildren(...rings, ...arcs.values(), ...eats, hand, ...letters, todayMark, middle, ...[...nodes.values()].map(({ group }) => group));
      for (const node of nodes.values()) node.wide = SYN.textWidth(node.text, 14);
    };

    // state: the day of Pascha and the days of difference between the styles, both may be between two whole numbers
    let state = null;
    const place = ({ easter, moved }) => {
      state = { easter, moved };
      const start = begin();
      const dayOf = (id) => {
        const feast = feasts[id];
        if (feast.offset !== undefined) return easter + feast.offset;
        return (fixed([feast.month, feast.day]) - start) / DAY + (feast.stay ? 0 : moved);
      };
      for (const [id, node] of arcs) {
        const fast = fasts[id];
        const from = fast.from ? (fixed(fast.from) - start) / DAY + moved : easter + fast.fromOffset;
        const to = (fast.to ? (fixed(fast.to) - start) / DAY + moved : easter + fast.toOffset) + 1;
        node.style.display = to > from ? "" : "none";
        if (to > from) node.setAttribute("d", arc(angleOf(from), angleOf(to), R - 44));
      }
      // the days themselves are drawn when the wheel stands still
      const still = easter === target().easter && moved === target().moved;
      const found = still ? ringDays(start, old, true) : [];
      Object.keys(SYN.fastKinds).forEach((kind, n) => eats[n].setAttribute("d", runs(found, kind).map(([from, to]) => arc(angleOf(from), angleOf(to), R - 44)).join("")));
      hand.setAttribute("d", arc(angleOf(easter - 49), angleOf(easter + 56), inner()));

      const outside = [];
      const inside = [];
      for (const [id, node] of nodes) {
        const angle = angleOf(dayOf(id));
        const [x, y] = point(angle, node.movable ? inner() - node.out : R + 7 + node.out);
        node.spot.setAttribute("transform", `translate(${x} ${y})`);
        if (node.label) (node.movable ? inside : outside).push({ node, angle, x, y });
      }

      for (const right of [true, false]) {
        const side = outside.filter(({ angle }) => Math.sin(angle) >= 0 === right).sort((a, b) => (right ? a.angle - b.angle : b.angle - a.angle) || (right ? b : a).node.out - (right ? a : b).node.out);
        const gap = Math.min(23, (height - 20) / Math.max(1, side.length));
        const ys = spread(side.map(({ angle }) => point(angle, R + 20)[1]), gap, 12, height - 10);
        side.forEach(({ node, angle }, i) => {
          const y = ys[i];
          const turn = right ? 1 : -1;
          const x = cx + turn * Math.max(26, Math.sqrt(Math.max(0, (R + 36) ** 2 - (y - cy) ** 2)));
          const [ax, ay] = point(angle, R + 8 + node.out + node.r);
          node.leader.setAttribute("d", `M${ax} ${ay}L${x} ${y}`);
          node.label.setAttribute("x", x + turn * 4);
          node.label.setAttribute("y", y + 5);
          node.label.setAttribute("text-anchor", right ? "start" : "end");
        });
      }

      // The names of the movable feasts stand inside the circle, to the right of their marks.
      // At the bottom there is no room beside the mark, so the name goes above it.
      const room = inner() - 14;
      const half = (top) => Math.sqrt(Math.max(0, room ** 2 - top ** 2));
      inside.sort((a, b) => a.y - b.y);
      const wanted = inside.map(({ node, x, y }) => (x - cx + 18 + node.wide > half(y - cy) ? y - 26 : y));
      const ys = spread(wanted, 21, cy - room, cy + room);
      inside.forEach(({ node, x, y }, i) => {
        const left = cx + Math.max(-half(ys[i] - cy), Math.min(x - cx + 18, half(ys[i] - cy) - node.wide));
        node.label.setAttribute("x", left);
        node.label.setAttribute("y", ys[i] + 5);
        const [lx, ly] = left > x + 10 ? [left - 2, ys[i]] : [x, ys[i] + 9];
        node.leader.setAttribute("d", Math.abs(ys[i] - y) > 4 ? `M${x} ${y}L${lx} ${ly}` : "");
      });

      const here = today >= start && today < start + days() * DAY;
      todayMark.style.display = here ? "" : "none";
      if (here) {
        const angle = angleOf((today - start) / DAY + 0.5);
        const [ax, ay] = point(angle, R - 34);
        const [bx, by] = point(angle, R);
        for (const [key, value] of Object.entries({ x1: ax, y1: ay, x2: bx, y2: by })) todayMark.setAttribute(key, value);
      }
    };

    const target = () => ({ easter: (pascha(year) - begin()) / DAY, moved: old ? 13 : 0 });
    let stop = () => {};
    const turn = () => {
      stop();
      yearText.textContent = `${year - 1}/${year}`;
      if (!width) return;
      const from = state || target();
      const to = target();
      build();
      texts();
      stop = SYN.animate(700, (t) => place({ easter: from.easter + (to.easter - from.easter) * t, moved: from.moved + (to.moved - from.moved) * t }));
    };

    // ---------- texts around the wheel ----------

    const order = () => Object.keys(feasts).sort((a, b) => ((dateOf(a) - begin() + days() * DAY) % (days() * DAY)) - ((dateOf(b) - begin() + days() * DAY) % (days() * DAY)));
    const texts = () => {
      if (middle) middle.replaceChildren(svg("tspan", { x: centre(), class: "middle-name" }, "Пасха"), svg("tspan", { x: centre(), dy: 24 }, say(pascha(year))), svg("tspan", { x: centre(), dy: 20 }, `${year} г.`));

      // the length of the Apostles' fast in both styles
      const style = old;
      old = false;
      const newStyle = fastLength("q-apostolski");
      old = true;
      const oldStyle = fastLength("q-apostolski");
      old = style;
      line.textContent = SYN.tie(`През ${year} г. ${newStyle ? `Апостолският пост е ${count(newStyle)}` : "няма Апостолски пост по новия стил"}, а по стария стил – ${count(oldStyle)}.`);

      list.replaceChildren(
        ...order().map((id) => el("li", {}, el("span", { class: "dates" }, say(dateOf(id))), el("button", { type: "button", class: "link", onclick: () => SYN.card(SYN.feastCard(id)) }, feasts[id].title || feasts[id].name), feasts[id].offset === undefined ? null : el("span", { class: "own" }, " подвижен"))),
        ...Object.keys(fasts).map((id) => el("li", {}, el("span", { class: "dates" }, SYN.fastDate(id)), el("button", { type: "button", class: "link", onclick: () => SYN.card(id) }, fasts[id].name))),
      );
      light();
    };

    const light = () => {
      const lit = instead.get(chosen) || chosen;
      for (const [id, { group }] of nodes) {
        group.classList.toggle("on", id === lit);
        if (id === lit && group !== document.activeElement) group.parentNode.append(group); // on top of its neighbours
      }
      for (const [id, node] of arcs) node.classList.toggle("on", id === chosen);
      if (!chosen) return said.replaceChildren(el("p", { class: "own" }, "Изберете празник"));
      const feast = feasts[chosen];
      said.replaceChildren(
        el("p", {}, feast ? SYN.feastName(chosen) : fasts[chosen].name, " ", el("span", { class: "dates" }, feast ? say(dateOf(chosen)) : count(fastLength(chosen)))),
        SYN.isCardOpen() ? "" : el("button", { type: "button", class: "chip", onclick: () => SYN.card(SYN.feastCard(chosen)) }, "Повече"),
      );
    };
    // The feast whose card is open is lit, and the wheel goes aside when the card would cover it
    const choose = (id) => {
      chosen = id;
      light();
      if (!width || box.hidden) return;
      const frame = picture.getBBox();
      SYN.aside(box, [frame.x, frame.x + frame.width], cy);
    };
    SYN.onCard(box, (id) => choose([...Object.keys(feasts), ...Object.keys(fasts)].find((one) => SYN.feastCard(one) === id) || null));

    // ---------- the year, the style and the open month ----------

    // An open month stays open in another year or in the other style
    const again = () => {
      if (!shown) return;
      const at = new Date(shown).getUTCMonth() + 1;
      openMonth(utc(at >= 9 ? year - 1 : year, at, 1), true);
    };
    const setYear = (value) => {
      year = Math.min(HIGH, Math.max(LOW, value));
      turn();
      SYN.refreshCard();
      again();
    };
    const setStyle = (value) => {
      old = value;
      turn();
      SYN.refreshCard();
      again();
    };
    // time: the first day of a month. remember: also in the address, when it was not opened from there
    const openMonth = (time, remember) => {
      const at = new Date(time);
      const [own, number] = [at.getUTCFullYear(), at.getUTCMonth() + 1];
      const church = number >= 9 ? own + 1 : own;
      if (church < LOW || church > HIGH) return;
      if (church !== year) {
        year = church;
        turn();
        SYN.refreshCard();
      }
      shown = time;
      for (const part of wheel) part.hidden = true;
      month.show(time);
      if (remember) SYN.remember(`#kalendar/${own}-${number}`);
    };
    // wanted: "2027-1", or nothing for the whole year
    const show = (wanted) => {
      const [, own, number] = /^(\d{4})-(\d{1,2})$/.exec(wanted || "") || [];
      if (number >= 1 && number <= 12) openMonth(utc(Number(own), Number(number), 1));
      else {
        const from = shown;
        shown = null;
        month.hide();
        for (const part of wheel) part.hidden = false;
        // back to the month in the wheel from which it was opened
        if (from) requestAnimationFrame(() => picture.querySelector(`[data-month="${new Date(from).getUTCFullYear()}-${new Date(from).getUTCMonth() + 1}"]`)?.focus({ preventScroll: true }));
      }
    };
    // „Предишен“ and „Следващ“ go through the feasts without a card, but an open one follows them
    const walk = (by) => {
      const all = order();
      const at = all.indexOf(chosen);
      // the first step begins from today
      const here = Math.max(0, all.findIndex((id) => dateOf(id) >= today));
      const next = all[at < 0 ? (by > 0 ? here : (here - 1 + all.length) % all.length) : (at + by + all.length) % all.length];
      if (SYN.isCardOpen()) SYN.card(SYN.feastCard(next));
      else choose(next);
    };

    const redraw = () => {
      stop();
      build();
      texts();
      place(target());
    };
    SYN.onWidth(box, (value) => {
      width = value;
      redraw();
    });
    SYN.onFont(() => width && redraw());
    turn();
    return { show };
  };

  // ---------- the small picture on the first page ----------

  // Pascha and the twelve great feasts, and the other days on which the saints of the day are remembered.
  // ids: the entries of the day
  SYN.wheelPreview = (box, day, ids) => {
    const [month, date] = day.split("-").map(Number);
    const start = begin();
    const dayOf = (id) => {
      const feast = feasts[id];
      return Math.round(((feast.offset === undefined ? fixed([feast.month, feast.day]) : pascha(year) + feast.offset * DAY) - start) / DAY);
    };
    const now = Math.round((fixed([month, date]) - start) / DAY);

    // the days of an entry: of a saint, or of everyone whose feast it is
    const daysOf = (id) => (id in feasts ? [id, ...[feasts[id].main].flat().filter(Boolean).flatMap(SYN.daysOf)] : SYN.daysOf(id));
    const owners = new Map(ids.map((id) => [id, new Set(daysOf(id))]));
    const own = new Set([...owners.values()].flatMap((some) => [...some]));
    const marks = Object.keys(feasts)
      .filter((id) => (feasts[id].twelve || id === "f-pasha" || own.has(id)) && dayOf(id) !== now)
      .map((id) => {
        const when = new Date(dateOf(id));
        const short = `${when.getUTCDate()} ${shortMonths[when.getUTCMonth()]}`;
        return { id, own: own.has(id), day: dayOf(id), text: SYN.feastName(id), short };
      })
      .sort((a, b) => a.day - b.day);

    const picture = svg("svg", { "aria-hidden": "true" });
    const list = el("ul", { class: "wheel-names", hidden: true }, marks.map((one) => (one.row = el("li", { class: one.own ? "own-day" : "" }, svg("svg", { width: 14, height: 14, viewBox: "-7 -7 14 14", "aria-hidden": "true" }, svg("circle", { r: one.id === "f-pasha" ? 6 : 4.5, class: `mark ${one.own ? "s" : feasts[one.id].kind}` })), el("span", {}, one.text, " ", el("span", { class: "when" }, one.short))))));
    box.replaceChildren(picture, list);

    let turn = 0;
    const draw = (width) => {
      const named = width >= 460;
      list.hidden = named;
      const middleOf = (one) => angleOf(one.day + 0.5);

      // the mark of the day itself comes first, the great feasts are next
      const angle = angleOf(now + 0.5);
      const sized = marks.map((one) => ({ one, angle: middleOf(one), r: one.id === "f-pasha" ? 7 : one.own ? 4.5 : 5 })).sort((a, b) => b.r - a.r);
      const outs = (radius) => apart([{ angle, r: 7 }, ...sized], radius + 7, 9).slice(1);
      // The names decide how large the wheel can be, and whether it stands in the middle or a little to the side
      const sides = [true, false].map((right) => marks.filter((one) => Math.sin(middleOf(one)) >= 0 === right).sort((a, b) => (right ? a.day - b.day : b.day - a.day)));
      const measure = (R) => {
        const half = R + 38;
        const spots = [{ x: Math.sin(angle), y: -Math.cos(angle), out: 0, r: 7 }, ...outs(R).map((out, i) => ({ x: Math.sin(sized[i].angle), y: -Math.cos(sized[i].angle), out, r: sized[i].r }))].map(({ x, y, out, r }) => ({ x: x * (R + 7 + out), y: y * (R + 7 + out), r }));
        const labels = sides.map((side, left) => {
          const ys = spread(side.map((one) => -(R + 16) * Math.cos(middleOf(one))), Math.min(19, (2 * half - 18) / Math.max(1, side.length)), 11 - half, half - 9);
          // a name begins after the ring and after the marks beside it
          const beside = (y) => spots.filter((spot) => spot.x > 0 === !left && Math.abs(spot.y - y) < spot.r + 7).map((spot) => Math.abs(spot.x) + spot.r + 3);
          return side.map((one, i) => ({ one, y: ys[i], x: Math.max(20, Math.sqrt(Math.max(0, (R + 24) ** 2 - ys[i] ** 2)), ...beside(ys[i])) }));
        });
        return { labels, need: labels.map((side) => Math.max(R + 14, ...side.map(({ one, x }) => x + 4 + one.wide))) };
      };
      for (const one of marks) one.wide = SYN.textWidth(one.text, 14) + (one.own || one.id === "f-pasha" ? SYN.textWidth(one.short, 13, "Sofia Sans", 700) + 5 : 0);
      let R = named ? 150 : Math.min(130, width / 2 - 16);
      let fit = measure(R);
      while (named && R > 84 && fit.need[0] + fit.need[1] > width - 4) fit = measure((R -= 4));
      const edge = Math.max(14, ...outs(R).map((out, i) => 7 + out + sized[i].r)) + 3; // how far the marks go outside
      if (!named) R = Math.min(130, width / 2 - edge);

      const height = 2 * R + (named ? 76 : 2 * edge);
      const spare = (width - fit.need[0] - fit.need[1]) / 2;
      const cx = named ? Math.min(width - fit.need[0] - Math.min(spare, 2), Math.max(fit.need[1] + Math.min(spare, 2), width / 2)) : width / 2;
      const cy = height / 2;
      const point = pointOn(cx, cy);
      const arc = arcOn(cx, cy);
      // the picture stands in a link to the calendar; a month opens the calendar at this month
      const { rings, letters } = monthRing(cx, cy, R, `small-${++turn}`, true, (wanted, event) => {
        event.preventDefault();
        location.hash = `#kalendar/${wanted}`;
      });

      outs(R).forEach((out, i) => {
        const { one, r } = sized[i];
        const [x, y] = point(middleOf(one), R + 7 + out);
        one.edge = R + 8 + out + r;
        one.node = svg("g", { class: `day-mark${one.own ? " own-day" : ""}` }, svg("circle", { cx: x, cy: y, r, class: `mark ${one.own ? "s" : feasts[one.id].kind}` }));
      });
      if (named)
        fit.labels.forEach((side, left) => {
          for (const label of side) {
            const { one } = label;
            const sign = left ? -1 : 1;
            const [x, y] = [cx + sign * label.x, cy + label.y];
            const [ax, ay] = point(middleOf(one), one.edge);
            one.node.append(
              svg("path", { d: `M${ax.toFixed(1)} ${ay.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`, class: "leader" }),
              svg("text", { x: x + sign * 4, y: y + 5, "text-anchor": left ? "end" : "start" }, one.own || one.id === "f-pasha" ? [one.text, svg("tspan", { class: "when", dx: 5 }, one.short)] : one.text),
            );
          }
        });

      const [ax, ay] = point(angle, R - 32);
      const [bx, by] = point(angle, R + 2);
      const [hx, hy] = point(angle, R + 7);
      const easter = (pascha(year) - start) / DAY;
      const found = ringDays(start, false);
      picture.setAttribute("viewBox", `0 0 ${width} ${height}`);
      picture.setAttribute("width", width);
      picture.setAttribute("height", height);
      picture.replaceChildren(
        ...rings,
        svg("path", { d: arc(angleOf(easter - 49), angleOf(easter + 56), R - 48), class: "hand thin" }),
        // only the long fasts and the week before Lent; single days would be too small here
        ...Object.keys(SYN.fastKinds).map((kind) => svg("path", { d: runs(found, kind).map(([from, to]) => arc(angleOf(from), angleOf(to), R - 38)).join(""), class: `eat thin ${kind}` })),
        ...letters,
        svg("line", { x1: ax, y1: ay, x2: bx, y2: by, class: "needle" }),
        svg("circle", { cx: hx, cy: hy, r: 7, class: "needle-head" }),
        ...marks.map(({ node }) => node),
        svg("text", { x: cx, y: cy + 2, "text-anchor": "middle", class: "day-number" }, String(date)),
        svg("text", { x: cx, y: cy + 22, "text-anchor": "middle", class: "day-month" }, months[month - 1]),
      );
    };
    let width = 0;
    SYN.onWidth(box, (now) => draw((width = now)));
    SYN.onFont(() => width && draw(width));
    return {
      light(id) {
        const lit = owners.get(id);
        for (const one of marks) for (const node of [one.node, one.row]) {
          node?.classList.toggle("on", Boolean(lit?.has(one.id)));
          node?.classList.toggle("faint", Boolean(lit) && one.own && !lit.has(one.id));
        }
      },
    };
  };
})();
