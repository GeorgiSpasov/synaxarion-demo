# Synaxarion demo

A sketch of an interactive encyclopedia of the Orthodox saints, feasts and events, in Bulgarian, for the Holy Synod. It shows how the encyclopedia would look: the saints of the day, their lives on a map, their works, a timeline, the connections between people, and the church calendar.

It is not an official publication, and the texts have not been reviewed by theologians yet.

## Open

Open `sketch/index.html` with a double click. There is nothing to install or build, and it needs no server.

## Publish on Vercel

The page is plain HTML, CSS and JavaScript in the folder `sketch`, so it is published as it is.

1. On vercel.com choose Add New → Project and import this repository.
2. At "Root Directory" press Edit and choose `sketch`. Leave the other settings as they are, and press Deploy.

After that every push to `master` publishes a new version. The free plan [doesn't deploy](https://vercel.com/docs/git#using-hobby-teams) commits by anyone but the owner of the Vercel account, so check that `git config user.email` is a verified email of your GitHub account.

Search engines are asked not to list the page (`robots` in `sketch/index.html`). Remove that line when the encyclopedia is approved.

## Where things are

- `sketch/js/data/`: the texts, one file for each group of saints. Every text has its source: `src: ["1:671"]` is volume 1, page 671. Edit them by hand.
  - `works.js`: the works of the saints, with the page in „Патрология“
  - `days.js`: the saints and feasts of each day
  - `pictures.js`: the icons, where they come from and their rights
- `sketch/js/`: one file for each part of the page
- `sketch/style.css`: the colors and the layout, light and dark
- `sketch/img/`, `sketch/fonts/`: icons and fonts

Two folders are only on the computer, because they are big (see `.gitignore`):

- `books/`: the PDFs of the volumes
- `versions/`: a copy and the pictures of every version of the sketch, to compare them

## Sources

The texts are short retellings of „Жития на светиите“ (Zograf monastery, 12 volumes, 2006), and of „Патрология“ by Prof. Илия Цоневски (Synodal publishing house, 1986) for the works. All sources, and the rights of every icon, are on the page „За енциклопедията“.
