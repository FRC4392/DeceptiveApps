# Deceivers App Dashboard

Static GitHub Pages dashboard for team apps and tools. There is no build step.

## Edit The App List

Update `apps.md`. Keep exactly these three columns:

```md
| name | url | description |
| --- | --- | --- |
| Scouting Portal | https://example.com/scouting | Match data and event scouting tools. |
```

- `name`: app name shown on the card.
- `url`: full `https://` or `http://` link.
- `description`: short card description.
- Use `\|` if a cell needs a literal pipe character.

## Run Locally

Start a static server from this folder:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Opening `index.html` directly from the file system will not reliably load `apps.md`, because browsers restrict local file fetches.

## Deploy On GitHub Pages

1. Push these files to the repository.
2. In GitHub, open Settings > Pages.
3. Set the source to the default branch and the repository root.
4. Save, then use the Pages URL GitHub provides.
