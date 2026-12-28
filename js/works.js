// The works of the saints: the list on the page of a saint, the details of a work and the page „Творби“.
(() => {
  const { el, works, workKinds, people, topics, pages } = SYN;
  const all = Object.keys(works);
  const SVG = "http://www.w3.org/2000/svg";

  const signs = {
    book: "M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h12M12 6v8M9.5 8.7h5",
    open: "M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14",
    scroll: "M8 4h10a2.5 2.5 0 0 1 2.500 2.500V8H16M8 4a2.500 2.500 0 0 0-2.500 2.500V16M16 6.500V17.500a2.500 2.500 0 0 1-2.500 2.500H6a2.500 2.500 0 0 1-2.500-2.500V16H11v1.500a2.500 2.500 0 0 0 2.500 2.500M8.500 8.500h4.500M8.500 12h4.500",
    letter: "M3 6h18v12.500H3zM3.500 6.500 12 13l8.500-6.500",
    speech: "M4 4.500h16v11.500h-8.500L7 20v-4H4zM8 8.500h8M8 12h5",
    cup: "M6.500 3.500h11c0 5-1.800 8-5.500 8s-5.500-3-5.500-8zM12 11.500V18M8 20.500h8M9.500 18h5",
  };
  const signOf = (kind) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "work-sign");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", signs[workKinds[kind].sign]);
    svg.append(path);
    return svg;
  };

  const first = (text) => text.split(/(?<=[.!?])\s/)[0];
  const small = (text) => text[0].toLowerCase() + text.slice(1);
  // "Арианство" → "арианството", "Гностицизъм" → "гностицизма"
  const theHeresy = (id) => small(topics[id].name).replace(/ство$/, "ството").replace(/изъм$/, "изма");
  const nameOf = (id) => (id in people ? SYN.nameIn(id) : theHeresy(id));

  // What stands under the title: when it is written and against whom, to whom or about what
  const short = (id, withAuthor) => {
    const { by, title, kind, when, against, for: to, bible } = works[id];
    if (withAuthor) return [SYN.nameIn(by), when?.replace(/–/g, "\u2060–\u2060")].filter(Boolean).join(" · ");
    const named = /против|срещу|^До /i.test(title); // the title already says it
    const why = kind === "exegesis" ? bible : named || kind === "homily" ? "" : against ? `срещу ${nameOf(against[0])}` : to ? `до ${nameOf(to[0])}` : "";
    return [when, why].filter(Boolean).join(" · ");
  };
  const oldBooks = (id) => SYN.translations.filter((book) => book.works?.includes(id));
  const row = (id, withAuthor, plain) =>
    el(
      "li",
      {},
      el(
        "button",
        { type: "button", class: "work", onclick: () => SYN.card(id) },
        signOf(works[id].kind),
        el("span", {}, el("span", { class: "work-title" }, works[id].title), el("span", { class: "own" }, short(id, withAuthor) || workKinds[works[id].kind].one, !plain && oldBooks(id).length ? el("span", { class: "old-book" }, " · на старобългарски") : null)),
      ),
    );
  const rows = (ids, withAuthor, plain) => el("ul", { class: "works" }, ids.map((id) => row(id, withAuthor, plain)));

  // ---------- on the page of a saint ----------

  const FEW = 6;
  SYN.worksBy = (id) => all.filter((one) => works[one].by === id);
  SYN.worksSection = (id) => {
    const own = SYN.worksBy(id);
    if (!own.length) return null;
    const { woman, group } = people[id];
    const box = el("div");
    const main = own.filter((one) => works[one].main).slice(0, FEW);
    const some = own.length <= FEW ? own : main;
    const button = el("button", { type: "button", class: "button", "aria-expanded": "false", onclick: () => show(button.getAttribute("aria-expanded") === "false") });
    const show = (whole) => {
      button.setAttribute("aria-expanded", String(whole));
      button.textContent = whole ? "Само главните" : `Всички ${own.length}`;
      box.replaceChildren(
        ...(whole
          ? Object.keys(workKinds).flatMap((kind) => {
              const these = own.filter((one) => works[one].kind === kind);
              return these.length ? [el("h3", {}, workKinds[kind].name), rows(these)] : [];
            })
          : [rows(some)]),
      );
    };
    show(false);
    return el(
      "section",
      { class: "own-works", "aria-labelledby": "works-title" },
      el("div", { class: "life-bar" }, el("h2", { id: "works-title" }, `Творбите ${group ? "им" : woman ? "ѝ" : "му"}`), some.length < own.length ? button : null),
      box,
    );
  };

  // ---------- in the details ----------

  const line = (label, content) => el("div", { class: "row" }, el("p", { class: "own" }, label), content);
  const chips = (label, ids) => (ids && ids.length ? line(label, SYN.chips(ids)) : null);
  const tagChip = (tag) => el("a", { class: "chip", href: `#tvorbi/temi/${encodeURIComponent(tag)}` }, tag);

  // Similar works: they answer the same heresy or share themes; at most two by the same saint, so that the others are seen too
  const similar = (id, without) => {
    const { by, against = [], tags = [], kind } = works[id];
    const shared = (one) => [...against.filter((x) => works[one].against?.includes(x)), ...tags.filter((x) => works[one].tags?.includes(x))];
    const score = (one) => shared(one).length + (works[one].kind === kind ? 0.5 : 0) + (works[one].main ? 0.25 : 0);
    const found = all.filter((one) => one !== id && !without.includes(one) && shared(one).length).sort((a, b) => score(b) - score(a));
    const same = found.filter((one) => works[one].by === by).slice(0, 2);
    const writers = new Set();
    const others = found.filter((one) => works[one].by !== by && !writers.has(works[one].by) && writers.add(works[one].by));
    return [...same, ...others.slice(0, 5 - same.length)];
  };

  SYN.workCard = (id) => {
    const work = works[id];
    const back = all.flatMap((other) => (works[other].links || []).filter((link) => link.id === id).map((link) => ({ id: other, text: link.back })));
    const linked = [...(work.links || []), ...back];
    const alike = similar(id, linked.map((link) => link.id));
    return [
      el("p", { class: "own work-kind" }, signOf(work.kind), workKinds[work.kind].one),
      el("h2", { id: "card-title", tabindex: "-1" }, work.title),
      el("div", { class: "chips" }, SYN.chip(work.by)),
      work.when ? el("p", { class: "dates" }, el("span", {}, work.when)) : null,
      el("p", {}, work.text),
      work.bible ? el("p", { class: "own" }, `Тълкува ${work.bible}`) : null,
      work.doubt ? el("p", { class: "own" }, work.doubt) : null,
      work.note ? el("p", { class: "own" }, work.note) : null,
      chips("Срещу", work.against),
      chips("До", work.for),
      chips("Разказва за", work.about),
      linked.length ? line("Свързани творби", el("ul", { class: "links" }, linked.map((link) => el("li", {}, SYN.chip(link.id, works[link.id].title), el("span", {}, `${SYN.nameIn(works[link.id].by)}. ${link.text || ""}`))))) : null,
      alike.length ? line("Подобни творби", el("ul", { class: "plain" }, alike.map((one) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(one) }, works[one].title), el("span", { class: "own" }, ` ${works[one].by === work.by ? "от същия автор" : SYN.nameIn(works[one].by)}`))))) : null,
      oldBooks(id).length ? line("На старобългарски", el("div", {}, oldBooks(id).map(({ name, when, text }) => el("p", { class: "old-text" }, `„${name}“, ${when.replace(/\.$/, "")}. ${text}`)), el("a", { class: "chip", href: "#tvorbi/prevodi" }, "Други стари преводи"))) : null,
      work.tags ? line("Теми", el("div", { class: "chips" }, work.tags.map(tagChip))) : null,
      work.sample ? line("Страници от книгата (пример)", el("div", { class: "book-pages" }, [1, 2, 3].map(() => el("span", { "aria-hidden": "true" })), el("p", { class: "own" }, "Тук ще се отварят сканираните страници."), el("button", { type: "button", class: "button", disabled: true }, "Към книгата"))) : null,
      el("p", { class: "own src" }, [work.orig, `„Патрология“, с. ${work.page}`].filter(Boolean).join(" · ")),
    ];
  };
  // In the details of a saint, a heretic, a heresy or a council
  SYN.workRows = (id) => {
    const list = (label, ids) => (ids.length ? line(label, el("ul", { class: "plain" }, ids.map((one) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(one) }, works[one].title), works[one].by === id ? null : el("span", { class: "own" }, ` ${SYN.nameIn(works[one].by)}`))))) : null);
    const own = SYN.worksBy(id);
    return [
      list("Творби", own.length > FEW ? own.filter((one) => works[one].main) : own),
      list(id in topics ? "Творби, които я опровергават" : "Творби срещу него", all.filter((one) => works[one].against?.includes(id))),
      list("Творби за него", id in people ? all.filter((one) => works[one].about?.includes(id) && works[one].by !== id) : []),
    ];
  };

  // ---------- the page „Творби“ ----------

  const start = (id) => Number((topics[id].when.match(/\d{3}/) || [])[0]) || { t_gnosticizam: 100, t_savelianstvo: 250, t_maniheystvo: 270 }[id.replace("-", "_")] || 340;
  const byTime = (ids) => [...ids].sort((a, b) => (works[a].from || people[works[a].by].to || 999) - (works[b].from || people[works[b].by].to || 999));
  const heresies = Object.keys(topics).filter((id) => topics[id].type === "Ерес" && all.some((one) => works[one].against?.includes(id))).sort((a, b) => start(a) - start(b));

  const answer = (title, when, text, ids, kind = "") =>
    el("section", { class: `answer ${kind}` }, el("div", { class: "asked" }, title, el("p", { class: "dates" }, when), el("p", {}, text)), rows(byTime(ids), true));
  const views = {
    eresi: {
      name: "Срещу ересите",
      draw: () => [
        answer(el("h2", {}, "Всички ереси"), "до края на IV век", "Свети Епифаний Кипърски описва осемдесет ереси.", all.filter((one) => works[one].tags?.includes("Ересите"))),
        ...heresies.map((id) => answer(el("h2", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(id) }, topics[id].name)), topics[id].when, first(topics[id].text), all.filter((one) => works[one].against?.includes(id)))),
        answer(el("h2", {}, "Езичество"), "IV век", "Светителите защитават вярата пред езичниците и пред император Юлиан Отстъпник.", all.filter((one) => works[one].kind === "apology" || works[one].against?.includes("yulian")), "pagan"),
      ],
    },
    temi: {
      name: "По теми",
      draw: (wanted) => {
        const tags = new Map();
        for (const id of all) for (const tag of works[id].tags || []) tags.set(tag, [...(tags.get(tag) || []), id]);
        const names = [...tags.keys()].sort((a, b) => tags.get(b).length - tags.get(a).length || a.localeCompare(b, "bg"));
        const chosen = tags.has(wanted) ? wanted : names[0];
        return [el("div", { class: "chips tags" }, names.map((tag) => el("a", { class: "chip", href: `#tvorbi/temi/${encodeURIComponent(tag)}`, "aria-current": tag === chosen && "true" }, `${tag} `, el("span", { class: "own" }, tags.get(tag).length)))), el("h2", {}, chosen), rows(byTime(tags.get(chosen)), true)];
      },
    },
    avtori: {
      name: "По автори",
      draw: () =>
        [...new Set(all.map((id) => works[id].by))]
          .sort((a, b) => people[a].to - people[b].to)
          .map((id) => el("section", { class: "answer author" }, el("div", { class: "asked" }, el("a", { class: "author-name", href: SYN.href(id) }, SYN.face(id), el("h2", {}, SYN.nameIn(id))), el("p", { class: "dates" }, people[id].years || SYN.dates(id).at(-1)), el("p", { class: "own" }, SYN.count(SYN.worksBy(id).length, "творба", "творби"))), rows(SYN.worksBy(id).filter((one) => works[one].main)))),
    },
  };
  // The old Bulgarian books: beside each of them the works in it, or the writer when the source does not name the works
  const writer = (id) => el("li", {}, el("a", { class: "work", href: SYN.href(id) }, SYN.face(id), el("span", {}, el("span", { class: "work-title" }, SYN.nameIn(id)), el("span", { class: "own" }, people[id].role))));
  views.prevodi = {
    name: "На старобългарски",
    draw: () =>
      SYN.translations.map(({ name, when, text, works: ids = [], people: writers = [], page, src }) => {
        const list = rows(ids, true, true);
        list.append(...writers.map(writer));
        const from = [page && `„Патрология“, с. ${page}`, src].filter(Boolean).join("; ");
        return el("section", { class: "answer old" }, el("div", { class: "asked" }, el("h2", {}, name), el("p", { class: "dates" }, when), el("p", {}, text), el("p", { class: "own src" }, from)), list);
      }),
  };
  let box = null;
  const show = (view = "eresi", wanted) => {
    const now = views[view] ? view : "eresi";
    for (const link of box.menu.children) link.toggleAttribute("aria-current", link.dataset.view === now);
    box.list.replaceChildren(...views[now].draw(wanted));
    return true;
  };
  pages.tvorbi = {
    title: () => "Творби на светиите",
    open(root, view, wanted) {
      box = { menu: el("div", { class: "chips views" }, Object.entries(views).map(([id, { name }]) => el("a", { class: "button", href: `#tvorbi/${id}`, "data-view": id }, name))), list: el("div", { class: "answers" }) };
      root.replaceChildren(el("header", { class: "page-head" }, el("h1", { tabindex: "-1" }, "Творби на светиите"), el("p", { class: "own" }, `${all.length} творби на ${new Set(all.map((id) => works[id].by)).size} светии, по „Патрология“ на проф. Илия Цоневски (Синодално издателство, 1986).`)), box.menu, box.list);
      show(view, wanted);
    },
    change: (view, wanted) => (SYN.closeCard(), show(view, wanted)),
  };
})();
