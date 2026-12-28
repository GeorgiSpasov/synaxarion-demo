// The map. One component for three uses, and all of them can be moved and zoomed by hand:
//   life     the way of one saint, step by step, beside the list of events
//   world    all places; the way of a chosen saint is run through quickly
//   preview  a small picture for the first page: the whole way of one saint, or one place for each of several
(() => {
  const { el, svg, places, events, ways } = SYN;

  // ---------- projection ----------

  const RAD = Math.PI / 180;
  const X = (lon) => lon * 200;
  const Y = (lat) => (-Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD) * 200;
  const lonOf = (x) => x / 200;
  const [WEST, SOUTH, EAST, NORTH] = [-10.8, 21.4, 55.6, 59.6]; // the coastline ends here

  // low, high: between which scales (pixels for a degree) the name is shown
  const names = [
    ["Мала Азия", 32.2, 39.0, 16, 90],
    ["Кападокия", 34.9, 38.35, 60, 400],
    ["Понт", 37.4, 40.75, 60, 400],
    ["Ликия", 29.75, 36.72, 75, 900],
    ["Армения", 41.6, 39.9, 26, 200],
    ["Месопотамия", 41.4, 35.4, 24, 160],
    ["Персия", 50.6, 33.2, 10, 160],
    ["Сирия", 38.1, 34.9, 30, 220],
    ["Палестина", 35.55, 32.42, 34, 300],
    ["Египет", 30.2, 28.6, 10, 160],
    ["Тракия", 26.6, 41.9, 40, 260],
    ["Гърция", 21.9, 39.4, 26, 200],
    ["Мизия", 25.2, 43.5, 40, 260],
    ["Италия", 14.2, 41.9, 14, 160],
    ["Галия", 3.0, 46.6, 9, 120],
    ["Испания", -4.2, 40.0, 9, 120],
    ["Африка", 5.5, 33.6, 9, 90],
    ["Арабия", 43.5, 27.2, 9, 90],
    ["Кипър", 33.15, 35.02, 30, 420],
    ["Крит", 24.9, 35.2, 26, 300],
    ["Сицилия", 14.2, 37.55, 26, 260],
    ["Средиземно море", 20.5, 34.3, 9, 60, true],
    ["Средиземно море", 31.6, 33.9, 60, 300, true],
    ["Егейско море", 25.4, 38.4, 34, 200, true],
    ["Черно море", 34.4, 43.2, 12, 130, true],
    ["Адриатическо море", 16.0, 42.9, 26, 160, true],
    ["Каспийско море", 50.9, 41.6, 12, 90, true],
    ["Червено море", 36.2, 25.4, 14, 120, true],
  ].map(([text, lon, lat, low, high, sea]) => ({ text, at: [lon, lat], low, high, sea }));

  // ---------- lines ----------

  // Points halfway along a smooth curve through the given ones
  const smooth = (points) =>
    points.flatMap((point, i) => {
      if (i === points.length - 1) return [point];
      const [a, b, c, d] = [points[i - 1] || point, point, points[i + 1], points[i + 2] || points[i + 1]];
      return Array.from({ length: 12 }, (_, n) => {
        const t = n / 12;
        return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3));
      });
    });

  // A gentle arc between two places; there and back do not cover each other
  const bow = ([ax, ay], [bx, by]) => {
    const [mx, my] = [(ax + bx) / 2 + (by - ay) * 0.13, (ay + by) / 2 - (bx - ax) * 0.13];
    return Array.from({ length: 25 }, (_, n) => {
      const t = n / 24;
      return [(1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by];
    });
  };

  const length = (points) => points.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0), 0);

  // The first part of a line, t from 0 to 1
  const cut = (points, t) => {
    let left = length(points) * t;
    const result = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
      const step = Math.hypot(bx - ax, by - ay);
      if (step >= left) {
        const part = step ? left / step : 0;
        result.push([ax + (bx - ax) * part, ay + (by - ay) * part]);
        break;
      }
      left -= step;
      result.push([bx, by]);
    }
    return result;
  };

  // A way drawn by hand along the coast (St Nicholas)
  const drawn = ({ sea, from = 0, to = 1, land = [], landFirst = [], curve }) => {
    const line = sea ? SYN.map.sea[sea] : [];
    const at = (part) => Math.round((line.length - 1) * part);
    const points = [...landFirst, ...line.slice(at(from), at(to) + 1), ...land];
    return curve ? smooth(points) : points;
  };

  // The ways of a Life: [{ step, way, points }]
  const cache = new Map();
  const routesOf = (id) => {
    if (cache.has(id)) return cache.get(id);
    const list = [];
    let last = null;
    SYN.steps(id).forEach((event, step) => {
      const here = places[event.place];
      if (event.route) list.push({ step, way: event.way, points: drawn(event.route) });
      else if (here && last && event.way && last !== here) list.push({ step, way: event.way, points: bow([last.lon, last.lat], [here.lon, here.lat]) });
      if (here) last = here;
    });
    cache.set(id, list);
    return list;
  };
  SYN.waysOf = (id) => new Set(routesOf(id).map(({ way }) => way));

  SYN.wayLegend = (kinds) =>
    el(
      "ul",
      { class: "legend own" },
      [...kinds].map((way) =>
        el("li", {}, svg("svg", { width: 34, height: 10, "aria-hidden": "true" }, svg("path", { d: "M1 5H33", class: "route now", "stroke-dasharray": ways[way].dash, style: { "--c": `var(--c-${ways[way].color})` } })), ways[way].name),
      ),
    );

  // ---------- the component ----------

  // onplace(id): a place is pressed; onpress(): the map itself is pressed
  SYN.mapView = (box, { mode, label, onplace, onpress }) => {
    const ground = svg("g", {}, svg("path", { d: SYN.map.land, class: "land" }), svg("path", { d: SYN.map.lakes, class: "lake" }), svg("path", { d: SYN.map.rivers, class: "river" }));
    const nameLayer = svg("g", { class: "names" });
    const routeLayer = svg("g", { class: "routes" });
    const placeLayer = svg("g", {});
    const spotLayer = svg("g", {});
    const picture = svg("svg", mode === "preview" ? { "aria-hidden": "true" } : { role: "group", "aria-label": label }, ground, nameLayer, routeLayer, placeLayer, spotLayer);
    const zoomButton = (name, sign, by) => el("button", { type: "button", class: "button", "aria-label": name, onclick: () => flyTo(bound({ ...camera, k: camera.k * by }), true) }, sign);
    const [closer, farther] = [zoomButton("Приближи картата", "+", 1.6), zoomButton("Отдалечи картата", "−", 1 / 1.6)];
    const hint = el("p", { class: "map-hint own", hidden: true }, "С два пръста картата се мести и приближава");
    box.append(picture, el("div", { class: "map-buttons" }, closer, farther), hint);

    let width = 0;
    let height = 0;
    let camera = null; // { k, x, y }: scale and the point of the map in the middle
    let life = null; // whose way is drawn; null: nobody's, only the places
    let step = 0;
    let run = null; // while the way is run through: { step, seen, place }
    let spots = []; // preview only: the places of several saints
    let extra = null; // the place whose card is open; it may be outside the way
    let progress = 1; // how much of the last way is drawn
    let stopMoving = () => {};

    const least = () => Math.max(width / (X(EAST) - X(WEST)), height / (Y(SOUTH) - Y(NORTH)));
    const MOST = 6;
    const clamp = (value, min, max) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, value)));
    const bound = ({ k, x, y }) => {
      const scale = clamp(k, least(), MOST);
      return { k: scale, x: clamp(x, X(WEST) + width / 2 / scale, X(EAST) - width / 2 / scale), y: clamp(y, Y(NORTH) + height / 2 / scale, Y(SOUTH) - height / 2 / scale) };
    };
    // The camera that shows a box of degrees: west, south, east, north. The buttons + and − stand on the right, so the box is a little to the left.
    const BUTTONS = 56;
    const cameraFor = ([west, south, east, north]) => {
      const k = Math.min((width - BUTTONS) / (X(east) - X(west)), height / (Y(south) - Y(north)));
      return bound({ k, x: (X(west) + X(east) + BUTTONS / k) / 2, y: (Y(south) + Y(north)) / 2 });
    };
    const project = ([lon, lat], { k, x, y } = camera) => [(X(lon) - x) * k + width / 2, (Y(lat) - y) * k + height / 2];

    // The box around some places, with room for their names and not closer than `least` degrees
    const around = (ids, small = 5) => {
      const spots = ids.map((id) => places[id]).filter(Boolean);
      let [west, east] = [Math.min(...spots.map(({ lon }) => lon)), Math.max(...spots.map(({ lon }) => lon))];
      let [south, north] = [Math.min(...spots.map(({ lat }) => lat)), Math.max(...spots.map(({ lat }) => lat))];
      const [wide, tall] = [Math.max(small, (east - west) * 1.35), Math.max(small * 0.62, (north - south) * 1.4)];
      const [cx, cy] = [(west + east) / 2, (south + north) / 2];
      return [cx - wide / 2, cy - tall / 2, cx + wide / 2, cy + tall / 2];
    };

    // ---------- places ----------

    const weight = new Map(); // how many events each place has
    for (const event of Object.values(events)) if (event.place) weight.set(event.place, (weight.get(event.place) || 0) + 1);

    const marks = new Map();
    for (const [id, place] of Object.entries(places)) {
      if (mode !== "life" && place.sea) continue;
      const text = svg("text", {}, place.name);
      const mark = svg(
        "g",
        mode === "preview"
          ? { class: "place" }
          : {
              class: "place",
              tabindex: "0",
              role: "button",
              "aria-label": SYN.placeName(id),
              onclick: () => onplace(id),
              onkeydown: (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onplace(id);
                }
              },
            },
        svg("circle", { r: 18, class: "touch" }),
        svg("circle", { r: 11, class: "ring" }),
        svg("circle", { r: 5, class: "spot" }),
        text,
      );
      placeLayer.append(mark);
      marks.set(id, { mark, text, place });
    }

    const list = () => (life ? SYN.steps(life) : []);
    const active = () => {
      if (extra) return extra;
      if (mode !== "life") return run?.place || null;
      for (let i = step; i >= 0; i--) if (list()[i].place) return list()[i].place;
      return list().find(({ place }) => place)?.place || null;
    };
    let own = new Set(); // the places of this Life
    let seen = new Set(); // the places up to this step
    const shown = (id) => {
      if (id === active()) return true;
      if (places[id].sea) return false;
      return own.has(id) || (mode === "world" && weight.has(id));
    };

    // Chooses the side of every name so that they do not cover each other: the active place first, then those with most events
    const sides = [
      { dx: 14, dy: 5, anchor: "start" },
      { dx: -14, dy: 5, anchor: "end" },
      { dx: 0, dy: -14, anchor: "middle" },
      { dx: 0, dy: 25, anchor: "middle" },
    ];
    const labels = new Map();
    const size = mode === "preview" ? 13 : 15;
    const corner = () => [width - BUTTONS - 6, 0, width, 106]; // the buttons + and − cover it
    const placeLabels = (target) => {
      if (spots.length) return nameSpots(target);
      const taken = [corner()];
      const free = (rect) => rect[0] >= 4 && rect[2] <= width - 4 && rect[1] >= 4 && rect[3] <= height - 4 && !taken.some((other) => rect[0] < other[2] && rect[2] > other[0] && rect[1] < other[3] && rect[3] > other[1]);
      labels.clear();
      const now = active();
      const value = (id) => (id === now ? 1000 : 0) + (own.has(id) ? 100 : 0) + (weight.get(id) || 0);
      const ids = [...marks.keys()].filter(shown).sort((a, b) => value(b) - value(a));
      const points = new Map(ids.map((id) => [id, project([places[id].lon, places[id].lat], target)]));
      for (const id of ids) {
        const [x, y] = points.get(id);
        if (life && !own.has(id)) continue; // faint marks may be covered by a name
        taken.push([x - 6, y - 6, x + 6, y + 6]);
      }
      for (const id of ids) {
        if (mode === "preview" && !own.has(id)) continue;
        if (mode === "world" && life && !own.has(id) && id !== now) continue;
        const [x, y] = points.get(id);
        const wide = SYN.textWidth(places[id].name, id === now ? 17 : size);
        for (const side of sides) {
          const left = x + side.dx - (side.anchor === "end" ? wide : side.anchor === "middle" ? wide / 2 : 0);
          const rect = [left - 3, y + side.dy - 14, left + wide + 3, y + side.dy + 5];
          if (free(rect)) {
            labels.set(id, side);
            taken.push(rect);
            break;
          }
        }
      }
      // names of lands and seas only where there is room for them
      const degree = target.k * 200;
      nameLayer.replaceChildren(
        ...(mode === "preview" ? [] : names)
          .filter(({ text, low, high }) => degree >= low && degree <= high && !ids.some((id) => labels.has(id) && places[id].name === text))
          .map((name) => ({ ...name, node: svg("text", { class: name.sea ? "sea" : "country", "text-anchor": "middle" }, name.text) }))
          .filter((name) => {
            const [x, y] = project(name.at, target);
            const half = SYN.textWidth(name.text, 15) / 2 + 3;
            const rect = [x - half, y - 13, x + half, y + 5];
            if (!free(rect)) return false;
            taken.push(rect);
            name.node.at = name.at;
            return true;
          })
          .map((name) => name.node),
      );
    };

    // ---------- painting ----------

    const path = (points) => "M" + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
    const paint = () => {
      const { k, x, y } = camera;
      closer.disabled = k > MOST * 0.999;
      farther.disabled = k < least() * 1.001;
      ground.setAttribute("transform", `translate(${width / 2 - x * k} ${height / 2 - y * k}) scale(${k})`);
      for (const node of nameLayer.children) {
        const [px, py] = project(node.at);
        node.setAttribute("x", px);
        node.setAttribute("y", py);
      }
      const now = active();
      for (const [id, { mark, text, place }] of marks) {
        const visible = shown(id);
        mark.style.display = visible ? "" : "none";
        if (!visible) continue;
        const [px, py] = project([place.lon, place.lat]);
        mark.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
        mark.classList.toggle("on", id === now);
        mark.classList.toggle("seen", mode === "life" ? seen.has(id) : own.has(id) && (!run || run.seen.has(id)));
        mark.classList.toggle("faint", Boolean(life) && !own.has(id) && id !== now);
        const side = labels.get(id);
        text.style.display = side ? "" : "none";
        if (side) {
          text.setAttribute("x", side.dx * (id === now ? 1.25 : 1));
          text.setAttribute("y", side.dy);
          text.setAttribute("text-anchor", side.anchor);
        }
      }
      const last = mode === "life" ? step : run ? run.step : Infinity;
      routeLayer.replaceChildren(
        ...(life ? routesOf(life).filter((route) => route.step <= last) : []).flatMap(({ step: at, way, points }) => {
          const now = at === last;
          const line = points.map((point) => project(point));
          const part = now && progress < 1 ? cut(line, progress) : line;
          const style = { "--c": `var(--c-${ways[way].color})` };
          const node = svg("path", { d: path(part), class: now || mode !== "life" ? "route now" : "route", style, "stroke-dasharray": ways[way].dash });
          const [hx, hy] = part[part.length - 1];
          return now && progress < 1 ? [node, svg("circle", { cx: hx, cy: hy, r: 6, class: "head", style })] : [node];
        }),
      );
      for (const { node, at } of spots) {
        const [px, py] = project([places[at].lon, places[at].lat]);
        node.setAttribute("transform", `translate(${px.toFixed(1)} ${py.toFixed(1)})`);
      }
    };

    // ---------- several saints with one place each ----------

    // The name of the saint and under it the place. Every name is tried on all sides of its mark, and again after
    // the others have moved. This is repeated from several beginnings, and the arrangement in which the names cover
    // each other and the marks least stays. When they are too many for a narrow map, the places are left out.
    const nameSpots = (target) => {
      nameLayer.replaceChildren();
      const [big, small] = width < 460 ? [14, 12] : [15, 13];
      const points = spots.map(({ at }) => project([places[at].lon, places[at].lat], target));
      const marked = [corner(), ...points.map(([x, y]) => [x - 7, y - 7, x + 7, y + 7])];
      const common = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
      const area = ([l, t, r, b]) => (r - l) * (b - t);
      const frame = [4, 4, width - 4, height - 4];

      const arrange = (where) => {
        const [above, below] = where ? [-27, 19] : [-13, 5];
        const tries = spots.map(({ name, at }, i) => {
          const [x, y] = points[i];
          const wide = Math.max(SYN.textWidth(name, big), where ? SYN.textWidth(places[at].name, small, "Sofia Sans") : 0);
          return [
            [13, where ? -3 : 5, "start"], [-13, where ? -3 : 5, "end"], [0, above, "middle"], [0, 23, "middle"],
            [10, above + 8, "start"], [-10, above + 8, "end"], [10, 15, "start"], [-10, 15, "end"],
            [-wide / 4, above, "start"], [wide / 4, above, "end"], [-wide / 4, 23, "start"], [wide / 4, 23, "end"],
          ].map(([aside, dy, anchor], order) => {
            const from = x + aside - (anchor === "end" ? wide : anchor === "middle" ? wide / 2 : 0);
            // near the edge of the map a name above or below its mark moves inwards
            const left = order < 2 ? from : Math.max(8, Math.min(width - 8 - wide, from));
            const dx = aside + left - from;
            const rect = [left - 3, y + dy - 12, left + wide + 3, y + dy + below];
            // what does not depend on the other names: outside the map, over a mark, and the first sides are better
            const own = (area(rect) - common(rect, frame)) * 40 + marked.reduce((sum, mark) => sum + common(rect, mark) * 5, 0);
            return { dx, dy, anchor, rect, own, order };
          });
        });
        let best = null;
        for (let start = 0; start < 12; start++) {
          const chosen = tries.map((sides, i) => sides[(start * (i + 1)) % sides.length]);
          const cost = (side, i) => side.own + chosen.reduce((sum, other, n) => sum + (n === i ? 0 : common(side.rect, other.rect)), 0);
          for (let round = 0; round < 6; round++) tries.forEach((sides, i) => (chosen[i] = sides.map((side) => [cost(side, i) + side.order, side]).sort((a, b) => a[0] - b[0])[0][1]));
          const rough = chosen.reduce((sum, side, i) => sum + cost(side, i), 0);
          const total = rough + chosen.reduce((sum, { order }) => sum + order, 0);
          if (!best || total < best.total) best = { total, rough, chosen, where };
        }
        return best;
      };
      let best = arrange(true);
      if (best.rough > 250) best = [best, arrange(false)].sort((a, b) => a.rough - b.rough)[0];

      spots.forEach(({ name, at, text }, i) => {
        const { dx, dy, anchor } = best.chosen[i];
        text.setAttribute("text-anchor", anchor);
        text.replaceChildren(svg("tspan", { x: dx, y: dy, "font-size": big }, name), best.where ? svg("tspan", { x: dx, y: dy + 14, class: "where", "font-size": small }, places[at].name) : "");
      });
    };

    // ---------- moving ----------

    // then: what follows when the camera has arrived; it returns the function that stops it
    const flyTo = (target, animated, then) => {
      stopMoving();
      const start = camera || target;
      placeLabels(target);
      if (!animated || SYN.calm.matches) {
        camera = target;
        progress = 1;
        paint();
        return;
      }
      const far = Math.abs(Math.log(target.k / start.k)) + (Math.hypot(target.x - start.x, target.y - start.y) * target.k) / 900;
      const drive = far > 0.01 ? Math.min(900, 300 + far * 450) : 0;
      progress = then ? 0 : 1;
      if (then && mode === "world") run = { step: -1, seen: new Set(), place: null };
      let cancel = () => {};
      const arrived = () => {
        if (then) cancel = then();
      };
      if (drive)
        cancel = SYN.animate(
          drive,
          (t) => {
            camera = { k: start.k * (target.k / start.k) ** t, x: start.x + (target.x - start.x) * t, y: start.y + (target.y - start.y) * t };
            paint();
          },
          arrived,
        );
      else {
        camera = target;
        paint();
        arrived();
      }
      stopMoving = () => {
        cancel();
        run = null;
        progress = 1;
      };
    };
    const drawWay = () =>
      SYN.animate(1300, (t) => {
        progress = t;
        paint();
      });

    // The whole way of the chosen saint, from place to place, in a few seconds
    const runThrough = () => {
      const moves = [];
      let last = null;
      list().forEach(({ place }, at) => {
        const way = routesOf(life).some((route) => route.step === at);
        if (way || (place && place !== last)) moves.push({ at, place, way });
        if (place) last = place;
      });
      const time = Math.min(450, 6000 / moves.length);
      let cancel = () => {};
      const next = () => {
        const move = moves.shift();
        if (!move) {
          run = null;
          progress = 1;
          paint();
          return;
        }
        run.step = move.at;
        progress = move.way ? 0 : 1;
        const arrive = () => {
          progress = 1;
          if (move.place) run.seen.add((run.place = move.place));
          paint();
          cancel = SYN.animate(move.way ? 90 : time / 2, () => {}, next);
        };
        if (!move.way) return arrive();
        cancel = SYN.animate(
          time,
          (t) => {
            progress = t;
            paint();
          },
          arrive,
        );
      };
      next();
      return () => cancel();
    };

    // The view of a step: its place and the one before it. The map stays still while both are comfortably inside,
    // but not when it has to come back after it was moved by hand.
    const viewOf = (back) => {
      const all = list();
      const event = all[step];
      if (event.view) return cameraFor(event.view);
      const now = active();
      if (!now) return cameraFor(around([...own]));
      const route = routesOf(life).find((one) => one.step === step);
      let before = null;
      if (route) for (let i = step - 1; i >= 0 && !before; i--) if (all[i].place && all[i].place !== now) before = all[i].place;
      const wanted = [now, before].filter(Boolean);
      const target = cameraFor(around(wanted, 7.5));
      if (camera && !back) {
        const inside = wanted.every((id) => {
          const [x, y] = project([places[id].lon, places[id].lat]);
          return x > width * 0.12 && x < width * 0.88 && y > height * 0.12 && y < height * 0.88 && (x < corner()[0] - 10 || y > corner()[3] + 10);
        });
        if (inside && camera.k > target.k * 0.42 && camera.k < target.k * 1.6) return camera;
      }
      return target;
    };

    const everywhere = () => {
      if (spots.length) return cameraFor(around(spots.map(({ at }) => at), 14));
      const ids = [...marks.keys()].filter((id) => shown(id) && !places[id].sea);
      if (!ids.length) return cameraFor([5, 27, 47, 48]);
      return cameraFor(around(own.size ? [...own].filter((id) => !places[id].sea) : ids, mode === "preview" ? 14 : 9));
    };

    const api = {
      // the way of a saint, or null for all places without ways
      life(id, animated = true) {
        life = id;
        extra = null;
        own = new Set(id ? SYN.steps(id).map(({ place }) => place).filter(Boolean) : []);
        for (const place of own) if (marks.has(place)) placeLayer.append(marks.get(place).mark); // above the others
        if (!width) return;
        flyTo(mode === "life" ? viewOf() : everywhere(), animated, mode === "world" && id && runThrough);
      },
      again: () => flyTo(everywhere(), true, runThrough),
      // several saints: [{ id, name, at }]
      spots(some) {
        spots = some.map((spot) => {
          const text = svg("text", {});
          return { ...spot, text, node: svg("g", { class: "place seen spot-of" }, svg("circle", { r: 11, class: "ring" }), svg("circle", { r: 5.5, class: "spot" }), text) };
        });
        spotLayer.replaceChildren(...spots.map(({ node }) => node));
        if (width) flyTo(everywhere(), false);
      },
      // one of them is lit; null: all are the same
      light(id) {
        for (const spot of spots) {
          spot.node.classList.toggle("on", spot.id === id);
          spot.node.classList.toggle("faint", id !== null && spot.id !== id);
          if (spot.id === id) spotLayer.append(spot.node);
        }
      },
      step(index, animated = true) {
        step = index;
        extra = null;
        seen = new Set(list().slice(0, index + 1).map(({ place }) => place));
        if (width) flyTo(viewOf(), animated, routesOf(life).some((one) => one.step === step) && drawWay);
      },
      // to the view of the step after the map was moved by hand
      back() {
        extra = null;
        if (width) flyTo(viewOf(true), true);
      },
    };

    // The place whose card is open is lit, and it does not stay under the card
    if (onplace)
      SYN.onCard(box, (id) => {
        const place = marks.has(id) ? id : null;
        if (!width || (!place && !extra)) return;
        extra = place;
        if (!place) return flyTo(camera, false);
        const [x, y] = project([places[place].lon, places[place].lat]);
        const seen = width - SYN.covered(box); // the part of the map that is not covered
        const inside = x > 30 && x < seen - 60 && y > 30 && y < height - 30;
        flyTo(inside ? camera : bound({ ...camera, x: X(places[place].lon) + (width - Math.max(seen, 120)) / 2 / camera.k, y: Y(places[place].lat) }), true);
      });

    // ---------- moving by hand ----------

    // The mouse drags the map, and the wheel with Ctrl or a pinch on the trackpad changes its size.
    // One finger scrolls the page as everywhere else; two fingers move the map and change its size.
    const pointers = new Map(); // id → where it is on the picture
    let start = [0, 0]; // where the first one was put down
    let moved = false; // a small shake of the hand is still a press
    const on = (event) => {
      const frame = picture.getBoundingClientRect();
      return [event.clientX - frame.left, event.clientY - frame.top];
    };
    const middle = (points) => [0, 1].map((q) => points.reduce((sum, point) => sum + point[q], 0) / points.length);
    const spread = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // another scale, with the point of the map under the pointer in its place
    const scaled = ([px, py], wanted) => {
      const k = clamp(wanted, least(), MOST);
      const [mx, my] = [camera.x + (px - width / 2) / camera.k, camera.y + (py - height / 2) / camera.k];
      return bound({ k, x: mx - (px - width / 2) / k, y: my - (py - height / 2) / k });
    };
    // The names of several saints need more time to be arranged, so they wait for the end of the movement
    let later;
    const moveTo = (target) => {
      camera = target;
      clearTimeout(later);
      if (spots.length) later = setTimeout(() => placeLabels(camera), 150);
      else placeLabels(camera);
      paint();
    };
    let hiding;
    const showHint = () => {
      hint.hidden = false;
      clearTimeout(hiding);
      hiding = setTimeout(() => (hint.hidden = true), 1800);
    };

    picture.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.isPrimary) {
        pointers.clear();
        start = on(event);
        moved = false;
      } else moved = true;
      pointers.set(event.pointerId, on(event));
    });
    picture.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId) || !camera) return;
      const before = [...pointers.values()];
      const now = on(event);
      const touch = event.pointerType === "touch";
      if (event.isPrimary && Math.hypot(now[0] - start[0], now[1] - start[1]) > (touch ? 10 : 3)) moved = true;
      if (!moved) return;
      if (touch && before.length === 1) return showHint(); // sideways; up and down the browser scrolls the page and tells nothing here
      if (!picture.hasPointerCapture(event.pointerId)) picture.setPointerCapture(event.pointerId);
      stopMoving();
      hint.hidden = true;
      pointers.set(event.pointerId, now);
      const after = [...pointers.values()];
      const [a, b] = [middle(before), middle(after)];
      camera = bound({ ...camera, x: camera.x - (b[0] - a[0]) / camera.k, y: camera.y - (b[1] - a[1]) / camera.k });
      moveTo(after.length === 2 && spread(before) ? scaled(b, (camera.k * spread(after)) / spread(before)) : camera);
      box.classList.add("dragged");
    });
    for (const end of ["pointerup", "pointercancel"])
      picture.addEventListener(end, (event) => {
        pointers.delete(event.pointerId);
        box.classList.remove("dragged");
      });
    // with two fingers the browser would make the whole page larger
    for (const kind of ["touchstart", "touchmove"]) picture.addEventListener(kind, (event) => event.touches.length > 1 && event.cancelable && event.preventDefault(), { passive: false });
    // a movement that ends over a place does not press it
    picture.addEventListener("click", (event) => moved && event.detail && event.stopImmediatePropagation(), true);
    if (onpress) picture.addEventListener("click", onpress);
    else
      picture.addEventListener("dblclick", (event) => {
        if (!event.target.closest(".place")) flyTo(scaled(on(event), camera.k * 1.6), true);
      });
    picture.addEventListener(
      "wheel",
      (event) => {
        if (!event.ctrlKey && !event.metaKey) return; // the wheel alone scrolls the page
        event.preventDefault();
        stopMoving();
        moveTo(scaled(on(event), camera.k * Math.exp(-event.deltaY * 0.01)));
      },
      { passive: false },
    );
    // Safari on a computer tells about the trackpad in its own way
    let first = 1;
    picture.addEventListener("gesturestart", (event) => {
      event.preventDefault();
      stopMoving();
      first = camera.k;
    });
    picture.addEventListener("gesturechange", (event) => {
      event.preventDefault();
      if (!pointers.size) moveTo(scaled(on(event), first * event.scale));
    });

    const resize = (now) => {
      width = now;
      height = mode === "life" ? box.clientHeight : mode === "preview" ? Math.round(now * (now < 460 ? 0.82 : 0.66)) : Math.round(Math.min(Math.max(360, window.innerHeight * 0.68), now * 1.15));
      picture.setAttribute("viewBox", `0 0 ${width} ${height}`);
      picture.setAttribute("width", width);
      picture.setAttribute("height", height);
      stopMoving();
      camera = null;
      if (mode === "life" && life) {
        camera = viewOf();
        placeLabels(camera);
        paint();
      } else api.life(life, false);
    };
    SYN.onWidth(box, resize, mode === "life"); // the height of this one follows the window
    SYN.onFont(() => {
      if (!width || !camera) return;
      placeLabels(camera);
      paint();
    });
    return api;
  };
  SYN.lonOf = lonOf;
})();
