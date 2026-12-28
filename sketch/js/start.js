// The addresses of the pages: #dnes, #dnes/1-30, #svetii, #svetii/В (a letter or a search), #svetiya/vasiliy, #svetiya/vasiliy/e-vas-atina,
// #praznik/f-obrezanie, #karta, #karta/vasiliy, #vreme, #vreme/vasiliy, #kalendar, #kalendar/2027-1, #za
(() => {
  const { pages } = SYN;
  const root = document.getElementById("page");
  const menu = [...document.querySelectorAll("nav a")];
  let open = null;

  const route = (first) => {
    let [name = "", id, extra] = location.hash.slice(1).split("/").map(decodeURIComponent);
    let page = pages[name] ? name : "dnes";
    if (pages[page].has && !pages[page].has(id)) [page, id] = ["svetii"];
    if (open === page && pages[page].change && pages[page].change(id, extra)) return;

    if (open && pages[open].close) pages[open].close();
    SYN.closeCard();
    SYN.circle = null; // the circle belongs to the page that is closed
    open = page;
    pages[page].open(root, id, extra);
    root.dataset.page = page;
    document.title = `${pages[page].title(id)} – Синаксар`;
    const group = page === "svetiya" || page === "praznik" ? "svetii" : page;
    for (const link of menu) {
      if (link.getAttribute("href") === `#${group}`) {
        link.setAttribute("aria-current", "page");
        link.scrollIntoView({ block: "nearest", inline: "center" });
      } else link.removeAttribute("aria-current");
    }
    if (first) return;
    window.scrollTo(0, 0);
    root.querySelector("h1")?.focus({ preventScroll: true });
  };
  window.addEventListener("hashchange", () => route());
  route(true);
})();
