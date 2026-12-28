// The circle of connections: one person in the middle, the others around, grouped by the kind of connection.
// Thin lines show how the people around are connected with each other. A press on a name opens the card with the details,
// and as long as it is open, the connections of this name stay lit.
(() => {
  const { el, svg, people, links, kinds, lives } = SYN;
  const nameOf = SYN.nameIn;

  // The connections of one person: [{ id, kind, text }]
  const linksOf = (id) => links.filter((link) => link.a === id || link.b === id).map((link) => ({ id: link.a === id ? link.b : link.a, kind: link.kind, label: link.label, text: link.text }));
  SYN.linksOf = linksOf;

  // On a phone a very long word is divided after a vowel near its middle: Константи-нополски
  const divide = (text) =>
    text.replace(/[а-я]{15,}/gi, (word) => {
      const far = (i) => Math.abs(i - word.length / 2);
      const ends = [...word].map((_, i) => i).filter((i) => i > 2 && i < word.length - 2 && /[аеиоуъюя]/i.test(word[i - 1]) && /[^аеиоуъюяьй]/i.test(word[i]));
      const at = ends.sort((a, b) => far(a) - far(b))[0];
      return at ? `${word.slice(0, at)}\u00ad${word.slice(at)}` : word;
    });

  SYN.circleView = (root, start) => {
    const lines = svg("svg", { "aria-hidden": "true" });
    const nodes = el("div", { class: "people" });
    const box = el("div", { class: "circle" }, lines, nodes);
    const said = el("div", { class: "said centre-text", "aria-live": "polite" });
    const back = el("button", { type: "button", class: "button", hidden: true, onclick: () => show(start) }, `Обратно към ${people[start].back || nameOf(start)}`);
    const list = el("div");
    root.append(box, said, el("div", { class: "bar" }, back), el("details", {}, el("summary", {}, "Връзките като списък"), list));

    let centre = start;
    let width = 0;
    let stop = () => {};
    let places = new Map(); // where everyone stands now: id → [x, y]
    let follow = () => {}; // lights the person whose card is open

    const say = (text) => {
      const { name, role } = people[centre];
      said.replaceChildren(
        el("p", {}, text || [el("strong", {}, name), `${role ? `, ${role}` : ""}: ${SYN.count(linksOf(centre).length, "връзка", "връзки")}`]),
        centre !== start && centre in lives ? el("div", { class: "chips" }, el("a", { class: "chip strong", href: SYN.href(centre) }, "Отвори страницата")) : "",
      );
    };

    // The groups go to the left and to the right side so that both are about equally long
    const layout = () => {
      const small = width < 620;
      const own = linksOf(centre);
      const many = own.length > 18;
      const row = small ? 46 : many ? 41 : 46;
      const title = small ? 26 : 30;
      const gap = small ? 6 : many ? 8 : 12;
      const cx = width / 2;
      const wide = Math.max(small ? 61 : 130, Math.min(many ? 270 : 230, cx - (small ? 112 : 240)));
      // a name or a description on more lines needs a higher row
      const room = cx - wide - (small ? 21 : 28);
      const rowOf = ({ id, label }) => Math.max(row, 6 + (small ? SYN.wrap(divide(nameOf(id)).replace(/\u00ad/g, "- "), room, 14).length * 16.1 : SYN.wrap(nameOf(id), room, 17).length * 19.6 + SYN.wrap(label, room, 13, "Sofia Sans").length * 15.6));
      const groups = Object.keys(kinds)
        .map((kind) => ({ kind, members: own.filter((link) => link.kind === kind) }))
        .filter(({ members }) => members.length);
      const high = ({ members }) => title + members.reduce((total, member) => total + rowOf(member), 0) + gap;
      const sum = (some) => some.reduce((total, group) => total + high(group), 0);
      // every way to divide the groups is tried; the sides should be equally high
      let best = [groups, []];
      for (let choice = 0; choice < 2 ** groups.length; choice++) {
        const sides = [groups.filter((_, i) => choice & (1 << i)), groups.filter((_, i) => !(choice & (1 << i)))];
        const worst = (some) => Math.max(sum(some[0]), sum(some[1]));
        if (worst(sides) < worst(best) || (worst(sides) === worst(best) && sides[0][0] === groups[0] && best[0][0] !== groups[0])) best = sides;
      }
      const height = Math.max(small ? 240 : 320, ...best.map(sum)) + 20;
      const cy = height / 2;
      const tall = height / 2 + (small ? 60 : 24);
      const away = (y) => wide * Math.sqrt(Math.max(0.12, 1 - ((y - cy) / tall) ** 2));

      const titles = [];
      const members = [];
      best.forEach((side, right) => {
        let y = cy - sum(side) / 2;
        const turn = right ? 1 : -1;
        for (const { kind, members: group } of side) {
          titles.push({ kind, right, x: cx + turn * away(y + title / 2), y: y + title / 2 });
          y += title;
          for (const member of group) {
            const own = rowOf(member);
            members.push({ ...member, right, x: cx + turn * away(y + own / 2), y: y + own / 2 });
            y += own;
          }
          y += gap;
        }
      });
      return { small, height, cx, cy, titles, members };
    };

    const draw = (animated) => {
      stop();
      const { small, height, cx, cy, titles, members } = layout();
      const size = small ? 15 : 20;
      box.style.height = `${height}px`;
      box.classList.toggle("small", small);
      lines.setAttribute("viewBox", `0 0 ${width} ${height}`);
      lines.setAttribute("width", width);
      lines.setAttribute("height", height);

      const middle = el("button", { type: "button", class: "person centre", onclick: () => SYN.card(centre) }, SYN.face(centre), el("span", { class: "who" }, nameOf(centre)));
      const widest = (member) => (member.right ? width - member.x : member.x) + size + (small ? 14 : 0);
      // on a phone a name with a very long word is written a little smaller, so that the word is not broken
      const letters = (member) => {
        const long = Math.max(...SYN.tie(divide(nameOf(member.id))).split(/[ \u00ad]/).map((word) => SYN.textWidth(word, 14)));
        const most = widest(member) - 38;
        return small && long > most ? `${Math.max(11, (14 * most) / long).toFixed(1)}px` : "";
      };
      const buttons = members.map((member) =>
        el(
          "button",
          {
            type: "button",
            class: `person ${member.right ? "right" : "left"} ${member.id in lives ? "page" : SYN.side(member.id)}`,
            style: { "--c": `var(--c-${kinds[member.kind].color})`, "max-width": `${widest(member)}px`, "font-size": letters(member) },
            onclick: () => SYN.card(member.id, centre),
            ...SYN.pointing(() => light(member), () => light(chosen)),
          },
          SYN.face(member.id),
          el("span", { class: "who" }, small ? divide(nameOf(member.id)) : nameOf(member.id), el("small", {}, member.label)),
          el("span", { class: "hidden-text" }, `. ${kinds[member.kind].name}. ${member.text}`),
        ),
      );
      const heads = titles.map(({ kind, right, x, y }) =>
        el(
          "p",
          { class: `kind ${right ? "right" : "left"}`, style: { top: `${y}px`, [right ? "left" : "right"]: `${(right ? x : width - x) - size}px`, "--c": `var(--c-${kinds[kind].color})` } },
          (small && kinds[kind].short) || kinds[kind].name,
        ),
      );
      nodes.replaceChildren(middle, ...heads, ...buttons);

      // a heading beside the name in the middle steps aside, and goes on two lines if it must
      const own = middle.querySelector(".who");
      const half = own.offsetWidth / 2 + 4;
      const [top, bottom] = [middle.offsetHeight / 2, middle.offsetHeight / 2 + 4 + own.offsetHeight].map((down) => cy + down);
      titles.forEach(({ right, x, y }, i) => {
        const high = heads[i].offsetHeight / 2;
        if (Math.abs(x - cx) - size >= half || y + high <= top || y - high >= bottom) return;
        Object.assign(heads[i].style, { [right ? "left" : "right"]: `${cx + half}px`, maxWidth: `${cx - half}px`, whiteSpace: "normal" });
      });

      // the people around, connected with each other
      const at = new Map(members.map((member) => [member.id, member]));
      const web = links
        .filter(({ a, b }) => at.has(a) && at.has(b))
        .map(({ a, b, kind }) => ({ a, b, node: svg("path", { class: "web", style: { "--c": `var(--c-${kinds[kind].color})` } }) }));
      const paths = members.map((member) => svg("path", { class: "link", style: { "--c": `var(--c-${kinds[member.kind].color})` } }));
      lines.replaceChildren(...web.map(({ node }) => node), ...paths);
      let chosen = null;
      const light = (member) => {
        box.classList.toggle("lit", Boolean(member));
        members.forEach((one, i) => {
          paths[i].classList.toggle("on", one === member);
          buttons[i].classList.toggle("on", one === member);
        });
        for (const { a, b, node } of web) node.classList.toggle("on", Boolean(member) && (a === member.id || b === member.id));
        say(member ? member.text : "");
      };
      follow = (id) => {
        chosen = members.find((member) => member.id === id) || null;
        light(chosen);
        const all = [middle, ...buttons];
        SYN.aside(box, [Math.min(...all.map((node) => node.offsetLeft)), Math.max(...all.map((node) => node.offsetLeft + node.offsetWidth))], chosen ? chosen.y : cy);
      };

      // everyone moves from the old place to the new one; new people come out of the middle
      const from = [...members, { id: centre, x: cx, y: cy }].map(({ id, x, y }) => {
        const old = places.get(id);
        return { id, x, y, ox: animated && old ? old[0] : animated ? cx : x, oy: animated && old ? old[1] : animated ? cy : y, isNew: !old };
      });
      places = new Map(from.map(({ id, x, y }) => [id, [x, y]]));
      const step = (t) => {
        const now = new Map();
        from.forEach(({ id, x, y, ox, oy, isNew }, i) => {
          const node = i < members.length ? buttons[i] : middle;
          const px = ox + (x - ox) * t;
          const py = oy + (y - oy) * t;
          now.set(id, [px, py]);
          const left = members[i] && !members[i].right;
          node.style.left = left ? "auto" : `${px}px`;
          node.style.right = left ? `${width - px}px` : "auto";
          node.style.top = `${py}px`;
          node.style.opacity = animated && isNew ? t : 1;
          if (i < members.length) paths[i].setAttribute("d", `M${cx} ${cy}C${cx + (px - cx) * 0.55} ${cy} ${cx + (px - cx) * 0.45} ${py} ${px} ${py}`);
        });
        for (const { a, b, node } of web) {
          const [[ax, ay], [bx, by]] = [now.get(a), now.get(b)];
          const pull = 0.45;
          node.setAttribute("d", `M${ax} ${ay}C${ax + (cx - ax) * pull} ${ay} ${bx + (cx - bx) * pull} ${by} ${bx} ${by}`);
        }
        for (const head of heads) head.style.opacity = animated ? t : 1;
        lines.style.opacity = animated ? t : 1;
      };
      step(animated ? 0 : 1);
      stop = animated ? SYN.animate(450, step) : () => {};

      back.hidden = centre === start;
      say("");
      list.replaceChildren(
        ...Object.keys(kinds)
          .map((kind) => ({ kind, own: members.filter((member) => member.kind === kind) }))
          .filter(({ own }) => own.length)
          .flatMap(({ kind, own }) => [el("h3", {}, kinds[kind].name), el("ul", {}, own.map((member) => el("li", {}, el("button", { type: "button", class: "link", onclick: () => SYN.card(member.id) }, people[member.id].name), ` – ${member.text}`)))]),
      );
    };

    function show(id) {
      if (id === centre) return;
      centre = id;
      if (width) draw(true);
    }
    // „Връзките му“ in the card of anyone on this page
    SYN.circle = {
      centre: () => centre,
      turn(id) {
        SYN.closeCard();
        show(id);
        box.scrollIntoView({ block: "center", behavior: SYN.calm.matches ? "auto" : "smooth" });
      },
    };
    SYN.onCard(box, (id) => follow(id));

    SYN.onWidth(box, (now) => {
      width = now;
      draw(false);
    });
    SYN.onFont(() => width && draw(false));
    return { show };
  };

  // ---------- everyone together ----------

  // All saints with a page and the people who connect them, around one circle. The order follows time, so the neighbours lived together.
  SYN.webView = (root) => {
    const said = el("div", { class: "said centre-text", "aria-live": "polite" });
    const picture = svg("svg", { role: "group", "aria-label": "Връзките между светиите" });
    const box = el("div", { class: "web-box" }, picture);
    const line = (color) => svg("svg", { width: 26, height: 10, "aria-hidden": "true" }, svg("path", { d: "M1 5H25", class: "route now", style: { "--c": `var(--c-${color})` } }));
    const dot = (side) => svg("svg", { width: 12, height: 12, viewBox: "-6 -6 12 12", class: `rim ${side}`, "aria-hidden": "true" }, svg("circle", { r: 5 }));
    root.append(
      box,
      said,
      el("ul", { class: "legend own centred" }, [["saint", "Светии"], ["against", "Еретици и гонители"], ["other", "Други хора"]].map(([side, name]) => el("li", {}, dot(side), name))),
      el("ul", { class: "legend own centred" }, Object.values(kinds).map(({ name, color }) => el("li", {}, line(color), name))),
    );

    const main = new Set(SYN.saints);
    const degree = (id) => linksOf(id).filter(({ id: other }) => main.has(other)).length;
    const year = (id) => people[id].to ?? people[id].from ?? 340;
    let chosen = null;
    let follow = () => {};
    // "св. Василий Велики" on two lines, but "св. Елена" on one
    const twoLines = (id) => nameOf(id).replace(/^(\S+\.) /, "$1\u00a0").split(/ (?=\S+$)/);

    const draw = (width) => {
      const small = width < 700;
      const ids = Object.keys(people)
        .filter((id) => main.has(id) || (!small && degree(id) >= 4))
        .sort((a, b) => year(a) - year(b));
      const font = small ? 11.5 : 15;
      // on a phone every name takes two lines, so that more room is left for the circle
      const rows = new Map(ids.map((id) => [id, small ? twoLines(id) : [nameOf(id)]]));
      const words = Math.max(...[...rows.values()].flat().map((text) => SYN.textWidth(text, font)));
      const radius = Math.min(width / 2 - words - 16, small ? 200 : 320);
      const height = Math.round(2 * (radius + words * 0.94 + 22));
      const [cx, cy] = [width / 2, height / 2];
      const angle = new Map(ids.map((id, i) => [id, ((i + 0.5) / ids.length) * 2 * Math.PI]));
      const point = (id, r) => [cx + r * Math.sin(angle.get(id)), cy - r * Math.cos(angle.get(id))];

      const chords = links
        .filter(({ a, b }) => angle.has(a) && angle.has(b))
        .map((link) => {
          const [[ax, ay], [bx, by]] = [point(link.a, radius), point(link.b, radius)];
          const gap = Math.abs(angle.get(link.a) - angle.get(link.b));
          const near = Math.min(gap, 2 * Math.PI - gap) / Math.PI; // neighbours are joined close to the edge
          const pull = 1 - 0.72 * near - 0.12;
          const [mx, my] = [cx + ((ax + bx) / 2 - cx) * pull, cy + ((ay + by) / 2 - cy) * pull];
          return { ...link, node: svg("path", { d: `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`, class: "chord", style: { "--c": `var(--c-${kinds[link.kind].color})` } }) };
        });
      const light = (id) => {
        picture.classList.toggle("lit", Boolean(id));
        const own = new Set([id]);
        for (const { a, b, node } of chords) {
          const on = a === id || b === id;
          node.classList.toggle("on", on);
          if (on) own.add(a).add(b);
        }
        for (const [one, node] of names) node.classList.toggle("on", own.has(one));
        if (!id) said.replaceChildren(el("p", { class: "own" }, `${SYN.count(ids.length, "човек", "души")} и ${SYN.count(chords.length, "връзка", "връзки")} между тях. Изберете име.`));
        else said.replaceChildren(el("p", {}, el("strong", {}, people[id].name), `: ${SYN.count(own.size - 1, "връзка", "връзки")} в кръга`));
      };
      const side = radius + words + 16;
      follow = (id) => {
        light((chosen = angle.has(id) ? id : null));
        SYN.aside(box, [cx - side, cx + side], chosen ? point(chosen, radius)[1] : cy);
      };
      const names = new Map(
        ids.map((id) => {
          const turn = (angle.get(id) * 180) / Math.PI;
          const left = turn > 180;
          const [x, y] = point(id, radius + 11);
          const node = svg(
            "g",
            {
              class: `rim ${SYN.side(id)}`,
              tabindex: "0",
              role: "button",
              "aria-label": people[id].name,
              onclick: () => SYN.card(id),
              onkeydown: (event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                SYN.card(id);
              },
              ...SYN.pointing(() => light(id), () => light(chosen)),
            },
            svg("circle", { cx: point(id, radius)[0], cy: point(id, radius)[1], r: small ? 4 : 5 }),
            svg("text", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(left ? turn + 90 : turn - 90).toFixed(1)})`, "text-anchor": left ? "end" : "start", "font-size": font }, rows.get(id).map((text, row, { length }) => svg("tspan", { x: 0, y: `${(0.32 + (row - (length - 1) / 2) * 0.95).toFixed(3)}em` }, text))),
          );
          return [id, node];
        }),
      );
      picture.setAttribute("viewBox", `0 0 ${width} ${height}`);
      picture.setAttribute("width", width);
      picture.setAttribute("height", height);
      picture.replaceChildren(svg("circle", { cx, cy, r: radius, class: "rim-line" }), ...chords.map(({ node }) => node), ...names.values());
      light(chosen && angle.has(chosen) ? chosen : null);
    };
    let width = 0;
    SYN.onCard(box, (id) => follow(id));
    SYN.onWidth(box, (now) => draw((width = now)));
    SYN.onFont(() => width && draw(width));
  };
})();
