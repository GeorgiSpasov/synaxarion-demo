// Pictures, and the window that shows an icon large. The vita icon of St Nicholas also has its 20 scenes and the parts of the middle picture.
(() => {
  const { el, pictures, events } = SYN;

  SYN.picture = (id, props) => {
    const picture = pictures[id];
    return picture ? el("img", { src: `img/${picture.img}`, width: picture.w, height: picture.h, alt: picture.alt || "", loading: "lazy", ...props }) : null;
  };

  // "Охрид, XI век. Уикимедия Комънс, обществено достояние", with links where the licence asks for them
  SYN.source = ({ name, links = {} }) => {
    const words = Object.keys(links).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return words.length ? name.split(new RegExp(`(${words.join("|")})`)).map((part) => (links[part] ? el("a", { href: links[part], target: "_blank", rel: "noopener" }, part) : part)) : name;
  };
  const credit = (picture) => (picture.name ? el("p", { class: "own" }, SYN.source(picture)) : null);
  SYN.credit = credit;

  // The scenes of the icon that show an event: [{ index, title }]
  SYN.scenesOf = (id) => (SYN.vita ? SYN.vita.scenes.map((scene, index) => ({ ...scene, index })).filter((scene) => scene.event === id) : []);
  SYN.sceneFile = (index) => `img/scene-${String(index + 1).padStart(2, "0")}.webp`;

  const open = (...kids) => {
    const dialog = el("dialog", { class: "viewer", "aria-label": "Икона" }, el("button", { type: "button", class: "close", "aria-label": "Затвори", onclick: () => dialog.close() }, "×"), kids);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  };

  // Any picture, large
  const openPicture = (id) => {
    const picture = pictures[id];
    open(el("div", { class: "large" }, el("img", { src: `img/${picture.big || picture.img}`, alt: picture.alt || "" })), el("div", { class: "side" }, el("h2", {}, SYN.items.has(id) ? SYN.title(id) : picture.alt), credit(picture)));
  };

  const openVita = (first) => {
    const { scenes, parts, size } = SYN.vita;
    const box = el("div", { class: "icon-box" }, el("img", { src: `img/${pictures.nikolay.big}`, width: size[0], height: size[1], alt: "Житийна икона на свети Николай: светителят с Евангелие в средата и двадесет сцени около него" }));
    const text = el("div", { class: "scene-text", "aria-live": "polite" });
    const count = el("p", { class: "dates" });
    let current = -1;

    const titleOf = (scene) => scene.title || events[scene.event].title;
    const frame = ([left, top, width, height]) => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });
    const buttons = scenes.map((scene, index) => el("button", { type: "button", class: "scene", style: frame(scene.at), "aria-label": `Клеймо ${index + 1}: ${titleOf(scene)}`, title: titleOf(scene), onclick: () => choose(index) }));
    const lamp = el("span", { class: "lamp", hidden: true });
    box.append(...buttons, lamp);

    const mark = (index) => {
      current = index;
      lamp.hidden = true;
      box.classList.toggle("lit", index >= 0);
      buttons.forEach((button, i) => button.classList.toggle("on", i === index));
      names.forEach((name) => name.classList.remove("strong"));
      count.textContent = index >= 0 ? `Клеймо ${index + 1} от ${scenes.length}` : `${scenes.length} клейма`;
    };
    function choose(index) {
      const next = (index + scenes.length) % scenes.length;
      const scene = scenes[next];
      const event = events[scene.event];
      mark(next);
      text.replaceChildren(
        ...[
          el("h2", {}, titleOf(scene)),
          scene.text ? el("p", { class: "inscription" }, el("span", { class: "own" }, "Надпис на иконата: "), scene.text) : null,
          el("p", {}, event.text),
          event.iconOnly ? el("p", { class: "own" }, "Томовете не разказват това. Описанието следва изображението и надписа на иконата.") : SYN.srcLine(event.src),
          event.iconOnly ? null : el("a", { class: "button", href: SYN.href("nikolay", scene.event), onclick: () => box.closest("dialog").close() }, "Виж в живота му"),
        ].filter(Boolean),
      );
    }

    // The names of the parts light up their place on the icon
    const show = (part, button) => {
      mark(-1);
      lamp.hidden = false;
      for (const [key, value] of Object.entries(frame(part.at))) lamp.style[key] = value;
      button.classList.add("strong");
      text.replaceChildren(el("h2", {}, part.name), el("p", {}, part.text), ...(part.src ? [SYN.srcLine(part.src)] : []), ...(part.web ? [el("p", { class: "own" }, el("a", { href: part.web.url, target: "_blank", rel: "noopener" }, part.web.name))] : []));
    };
    const names = parts.map((part) => el("button", { type: "button", class: "chip", onclick: (event) => show(part, event.currentTarget), onmouseenter: (event) => show(part, event.currentTarget) }, part.short || part.name));

    open(
      el("div", { class: "large" }, box),
      el(
        "div",
        { class: "side" },
        count,
        el("div", { class: "bar start" }, el("button", { type: "button", class: "button", onclick: () => choose(current < 0 ? scenes.length - 1 : current - 1) }, "Предишно"), el("button", { type: "button", class: "button", onclick: () => choose(current + 1) }, "Следващо")),
        text,
        el("p", { class: "own" }, "Средният образ"),
        el("div", { class: "chips" }, names),
        credit(pictures.nikolay),
      ),
    );
    if (first !== undefined) choose(first);
    else {
      mark(-1);
      text.replaceChildren(el("p", {}, "Двадесетте сцени около светителя разказват живота и чудесата му. Четат се от горния ред, после отляво и отдясно наред, и завършват с долния ред."), el("p", { class: "own" }, "Изберете сцена на иконата."));
    }
  };

  SYN.openIcon = (id, scene) => (id === "nikolay" && SYN.vita ? openVita(scene) : openPicture(id));
})();
