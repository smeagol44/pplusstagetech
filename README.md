# Project+ Stage Atlas

[Open the interactive viewer](https://smeagol44.github.io/pplusstagetech/) · [Download the data ZIP](https://smeagol44.github.io/pplusstagetech/ProjectPlus-3.2.1-Stage-Data.zip) · [Build and deployment](https://github.com/smeagol44/pplusstagetech/actions)

Explore the collision geometry of every Versus selection in Project+ 3.2.1. Search by stage name, switch alternates, compare up to four outlines at the same scale or measure the distance from a platform to a blast line. The viewer works without a game installation. Open **Downloads** to save a standalone HTML copy.

| What's counted | Total |
| --- | ---: |
| Base icons | 61 |
| L, R and Z alternates | 183 |
| L+Start and R+Start submenu entries | 55 |
| All selectable versions | 299 |
| Distinct reference outlines | 172 |
| Distinct combinations of outline and blast lines | 174 |

**Try it** — [Battlefield](https://smeagol44.github.io/pplusstagetech/#Battlefield) has 12 other choices with the same outline. [Transforming Pokémon Stadium 2](https://smeagol44.github.io/pplusstagetech/#Pokemon_Stadium_2_L) lets you inspect each form. Use **All data** to sort the roster or export a filtered CSV.

## Compare stages

[Try Battlefield and Final Destination side by side](https://smeagol44.github.io/pplusstagetech/#Battlefield,Final_Destination?layout=split) or [overlay Battlefield, Dream Land and Smashville](https://smeagol44.github.io/pplusstagetech/#Battlefield,Dream_Land,Smashville).

1. Choose **Compare**, search the full list and add up to three more stages. Choose **Overlay** for a shared plot or **Side by side** for panels with linked scale, pan and ruler.
2. Click a colored stage name to make it the baseline. Select its phase, hazard bounds or collision object. Each stage retains its selected pose while you switch between them.
3. **Table** jumps to the measurements. Changes are measured against the first column. **Differences only** hides equal rows. The platform table sorts runs by their lowest Y and then by left X, so the same row can represent different structures on each stage.
4. **Export comparison CSV** saves the full set of measurements and signed changes. **Copy link** preserves the stages, selected poses and layout. Zoom, playback position and ruler marks stay local.

## Measurements and sources

The [data archive](data/ProjectPlus-3.2.1-Stage-Data.zip) contains 28 CSVs, the full JSON dataset and a guide to every table. Start with `Versus.csv`, then join on `parameter` to `Reference_surfaces.csv` for platform coordinates. All distances use game units.

The atlas groups reference poses by matching segment types, endpoints and ledge flags rounded to 0.01 units. A group can contain stages with different animations, phases or hazards. The viewer labels inferred placements and unresolved objects. The motion controls play sampled paths. Some terrain is controlled by game logic and the data has not been verified in live gameplay.

Sources include the [Project+ Wii release](https://github.com/Project-Plus-Development-Team/PPlusReleases/releases/tag/v3.2.1), [BrawlCrate](https://github.com/soopercool101/BrawlCrate), [Brawl scenes indexed by noclip.website](https://github.com/magcius/noclip.website/blob/main/src/rres/Scenes_SuperSmashBrosBrawl.ts) and [mawwwk’s stage stats](https://docs.google.com/spreadsheets/d/1XVq9SqC3Qv20h4zdbcaSTlC5CBX0cGNDDQCOPQ9CRYA/edit?gid=1772413120). The archive includes per-file provenance, field definitions and 80 comparisons against the spreadsheet. This is an independent fan project. The repository contains measurements and viewer code only.

## Local build

Run `python3 build.py` with Python 3.10 or newer. Open `dist/index.html` directly or run `python3 -m http.server 8000 --directory dist` and visit [localhost](http://localhost:8000/). No third-party Python packages are needed.

Edit `viewer.html`, `comparison.js` and `comparison.css` to change the interface. After building, run `node test-comparison.js` to check the comparison features against the embedded dataset. The build checks the dataset in `data/`, embeds the measurements in the viewer and copies the download archive into `dist/`. GitHub Actions runs these checks and a JavaScript syntax check on pushes to `main`, then publishes only the built files to GitHub Pages.
