// The store of the encyclopedia. Every file in this folder adds its own part with SYN.add({ … }),
// so a new Life is one new file. The models are described in electron-bible-reader/Zhitiya.md.
//
// src      ["12:231-233"] = „Жития на светиите“, volume 12, printed pages 231–233
// note     another version, or something the reader should know about the source
// ids      people have a plain id; e- event, t- topic (persecution, heresy, council), p- place, f- feast, q- fast
//
// people   { name, short, full, role, born, died, years, at, from, to, fadeFrom, fadeTo, saint, ruler, known, note, src }
//          from, to: years for the timeline (of a ruler: the reign); fadeFrom, fadeTo: where the certainty begins and ends
//          full: the name with the title; years: birth and death as one short text; at: one place for the map of the day
//          tag, parts, line, unnamed: how the name is written in lists, see names.js
// places   { name, now, country, lon, lat, approx, sea, text, src }   now: today's name, only when it is different
// events   { title, place, people, when, year: [from, to], reign, text, verse, note, way, img, src }
//          year only when the volumes give it; reign: only the ruler is known; way: how the saint came here (see ways)
// lives    { saint: [{ part, events: ["e-…", { id, text, src }] }] }   the same event can have its own text in every Life
// works    { by, title, kind, … } see works.js, where the old Bulgarian translations are too
// links    [{ a, b, kind, label, text, src }]   label: 2–5 words that are true for both, such as „учение в Атина“
// topics   { type, name, short, from, to, when, place, text, people, topics, feasts, src }
// feasts   { name, short, title, month, day | offset, kind, main, people, twelve, minor, text, src }   offset: days from Pascha
// days     { "1-30": [{ id } | { id, name, at } | { name }] }   who is remembered on the day, in the order of the volumes
window.SYN = {
  people: {},
  places: {},
  events: {},
  lives: {},
  links: [],
  topics: {},
  feasts: {},
  fasts: {},
  pictures: {},
  days: {},
  works: {},
  add(parts) {
    for (const [part, items] of Object.entries(parts)) {
      if (Array.isArray(items)) SYN[part].push(...items);
      else for (const [id, item] of Object.entries(items)) SYN[part][id] = Array.isArray(item) ? item : { ...SYN[part][id], ...item };
    }
  },
};

SYN.kinds = {
  family: { name: "Семейство", color: "green" },
  teacher: { name: "Учители и ученици", color: "ink" },
  church: { name: "Църковно служение", short: "Служение", color: "gold" },
  faith: { name: "Съратници във вярата", short: "Съратници", color: "blue" },
  help: { name: "Помощ и подкрепа", short: "Помощ", color: "violet" },
  against: { name: "Гонители и противници", short: "Противници", color: "red" },
};

SYN.ways = {
  study: { name: "За учение", color: "blue" },
  pilgrim: { name: "Поклонническо пътуване", color: "gold" },
  service: { name: "По служение", color: "green" },
  exile: { name: "Изгнание", color: "red", dash: "10 6" },
  wonder: { name: "Помощ отдалече", color: "violet", dash: "1 7" },
  relics: { name: "Пренасяне на мощите", color: "ink", dash: "4 6" },
  travel: { name: "Друго пътуване", color: "gray" },
};
