// The calendar for choosing a day: one month at a time, with a dot under every day that has data.
(() => {
  const { el, svg } = SYN;
  const DAY = 864e5;
  const week = ["понеделник", "вторник", "сряда", "четвъртък", "петък", "събота", "неделя"];
  const short = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"];

  const keyOf = (time) => `${new Date(time).getUTCMonth() + 1}-${new Date(time).getUTCDate()}`;
  const weekday = (time) => (new Date(time).getUTCDay() + 6) % 7; // Monday is 0

  // The same day of another month, or the last day of a shorter one
  const addMonths = (time, by) => {
    const date = new Date(time);
    const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + by + 1, 0));
    return Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), Math.min(date.getUTCDate(), last.getUTCDate()));
  };

  SYN.calendarSign = () =>
    svg("svg", { width: 22, height: 22, viewBox: "0 0 22 22", "aria-hidden": "true", class: "calendar-sign" }, svg("path", { d: "M2.5 5h17v14.5h-17zM2.5 9.5h17M7 2.5v4.5M15 2.5v4.5" }));

  // button opens it; chosen: "1-30"; has(day): is there data for the day; choose(day): what follows
  SYN.picker = (button, { chosen, has, choose }) => {
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const [month, date] = chosen.split("-").map(Number);
    // the chosen day in the year in which it is closest to today
    const start = [-1, 0, 1, 2, 3, 4]
      .map((by) => Date.UTC(now.getFullYear() + by, month - 1, date))
      .filter((time) => keyOf(time) === chosen)
      .sort((a, b) => Math.abs(a - today) - Math.abs(b - today))[0];
    let at = start; // the day that has the focus; its month is shown

    const title = el("p", { class: "picker-title", "aria-live": "polite" });
    const grid = el("div", { class: "picker-days", role: "group", "aria-label": "Дни" });
    const step = (by, label, sign) => el("button", { type: "button", class: "button", "aria-label": label, onclick: () => show(addMonths(at, by)) }, sign);
    const box = el(
      "div",
      { class: "picker", role: "dialog", "aria-label": "Избор на ден", hidden: true },
      el("div", { class: "picker-head" }, step(-1, "Предишен месец", "‹"), title, step(1, "Следващ месец", "›")),
      el("div", { class: "picker-week", "aria-hidden": "true" }, short.map((name) => el("span", {}, name))),
      grid,
      el(
        "div",
        { class: "picker-foot" },
        el("span", { class: "own" }, el("i", { class: "has" }), "има данни"),
        el("button", { type: "button", class: "link", onclick: () => pick(today) }, "Днес"),
      ),
    );

    const show = (time, focus) => {
      at = time;
      const first = new Date(at);
      const [year, own] = [first.getUTCFullYear(), first.getUTCMonth()];
      title.textContent = `${SYN.months[own]} ${year}`;
      const begin = Date.UTC(year, own, 1);
      const days = new Date(Date.UTC(year, own + 1, 0)).getUTCDate();
      grid.replaceChildren(
        ...Array.from({ length: days }, (_, i) => {
          const day = begin + i * DAY;
          const key = keyOf(day);
          return el(
            "button",
            {
              type: "button",
              class: `picker-day${has(key) ? " has" : ""}${day === today ? " today" : ""}`,
              style: i ? null : { "grid-column-start": weekday(day) + 1 },
              tabindex: day === at ? "0" : "-1",
              "aria-label": `${week[weekday(day)]}, ${i + 1} ${SYN.months[own]}${has(key) ? ", има данни" : ""}`,
              "aria-current": day === today && "date",
              "aria-pressed": String(key === chosen),
              onclick: () => pick(day),
            },
            String(i + 1),
          );
        }),
      );
      if (focus) grid.querySelector('[tabindex="0"]').focus({ preventScroll: true });
    };

    const outside = (event) => {
      if (!box.contains(event.target) && !button.contains(event.target)) close();
    };
    const open = () => {
      box.hidden = false;
      button.setAttribute("aria-expanded", "true");
      show(start, true);
      document.addEventListener("pointerdown", outside);
    };
    const close = (back) => {
      box.hidden = true;
      button.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", outside);
      if (back) button.focus({ preventScroll: true });
    };
    const pick = (time) => {
      close(true);
      choose(keyOf(time));
    };

    const moves = { ArrowLeft: () => at - DAY, ArrowRight: () => at + DAY, ArrowUp: () => at - 7 * DAY, ArrowDown: () => at + 7 * DAY, PageUp: () => addMonths(at, -1), PageDown: () => addMonths(at, 1), Home: () => at - weekday(at) * DAY, End: () => at + (6 - weekday(at)) * DAY };
    grid.addEventListener("keydown", (event) => {
      if (!moves[event.key]) return;
      event.preventDefault();
      show(moves[event.key](), true);
    });
    box.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close(true);
    });
    // leaving it with the Tab key closes it
    box.addEventListener("focusout", (event) => {
      if (event.relatedTarget && !box.contains(event.relatedTarget) && event.relatedTarget !== button) close();
    });
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => (box.hidden ? open() : close(true)));
    return box;
  };
})();
