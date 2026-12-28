# Synaxarion demo

A sketch of an interactive encyclopedia of the Orthodox saints, feasts and events, in Bulgarian, for the Holy Synod. It shows how the encyclopedia would look: the saints of the day, their lives on a map, their works, a timeline, the connections between people, and the church calendar.

It is not an official publication, and the texts have not been reviewed by theologians yet.

## Open

- Online: https://georgispasov.github.io/synaxarion-demo/
- On a computer: open `index.html` with a double click. There is nothing to install or build, and it needs no server.

## Publish a new version

GitHub Pages publishes the files as they are, a few minutes after every push to `master`.

It is turned on once, in the repository under Settings → Pages: source "Deploy from a branch", branch `master`, folder `/ (root)`. On GitHub's free plan the repository has to be public for it.

Search engines are asked not to list the page (`robots` in `index.html`). Remove that line when the encyclopedia is approved.

## Where things are

- `js/data/`: the texts, one file for each group of saints. Every text has its source: `src: ["1:671"]` is volume 1, page 671. Edit them by hand.
  - `works.js`: the works of the saints, with the page in „Патрология“
  - `days.js`: the saints and feasts of each day
  - `pictures.js`: the icons, where they come from and their rights
- `js/`: one file for each part of the page
- `style.css`: the colors and the layout, light and dark
- `img/`, `fonts/`: icons and fonts

Two folders are only on the computer, because they are big (see `.gitignore`):

- `books/`: the PDFs of the volumes
- `versions/`: a copy and the pictures of every version of the sketch, to compare them

## Sources

The texts are short retellings of „Жития на светиите“ (Zograf monastery, 12 volumes, 2006), and of „Патрология“ by Prof. Илия Цоневски (Synodal publishing house, 1986) for the works. All sources, and the rights of every icon, are on the page „За енциклопедията“.
