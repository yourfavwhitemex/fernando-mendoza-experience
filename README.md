# The Fernando Mendoza Experience

A Sega-style pixel-art QB life sim set in Las Vegas. You're the rookie starting quarterback, and every week the media, Mom, the playbook, your teammates and the Strip all want your time. On Sunday, your week turns into a game.

> **Unofficial fan game.** Not affiliated with, sponsored by or endorsed by the NFL, the Las Vegas Raiders or Fernando Mendoza. All in-game dialogue, social posts and nightlife characters are fictional.

## Press kit

The media kit (trailer, screenshots, logo, key art, banner, app icon and ready-to-use copy) is at `/press/`, for example `https://mendozaexperience.victorianuestra.com/press/`.

## Play it

- **Local:** serve the folder with any static web server, then open it in a browser:
  ```sh
  python3 -m http.server 8000
  # open http://localhost:8000
  ```
  Opening `index.html` by double-clicking won't work, because the game loads its data files.
- **One file:** `dist/the-fernando-mendoza-experience.html` has everything (code, data, art, music) built in. Open it directly or upload it to any host.

## What's in it

- **Weekly loop:** 3 time slots a day, Monday to Saturday, then a simulated Sunday game.
- **Mom:** calls, missed calls, remembering her news, promises.
- **Media:** timed press questions, follow-ups, misquotes, headlines.
- **Study:** Playbook Recall, Know Your Team, Read the Situation.
- **Phone feed:** fans, critics and trolls; like, reply, repost, mute, delete.
- **Vegas nights out:** walkable venues, a circle of friends, rides home, public attention.
- **Vegas Circle:** fictional nightlife contacts, some supportive and some bad influences.
- **Faith & Reflection:** optional routine with a private journal (no scores).
- **Sunday:** a seeded game you watch and steer. It stops on big downs so you can read the defense and call the play. Skip lets Coach call the rest. Real 2026 schedule.
- **Variety:** rookie styles, weekly twists, road weather.
- **Extras:** How to Play guide, pause menu, settings, theme music, autosave.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html` | Page, styles and layout |
| `js/game.js` | Core engine: week loop, Mom, media, study, Sunday scenes |
| `js/gameday.js` | Sunday: the seeded simulation, your play calls, on-field playback |
| `js/fx.js` | Scene effects, transitions, weather, week strip, label fitting |
| `js/social.js` | Phone feed |
| `js/nights.js` | Nights out |
| `js/faith.js` | Faith & Reflection |
| `js/circle.js` | Vegas Circle contacts |
| `data/*.json` | All editable content: dialogue, roster, schedule, events, scene layouts |
| `img/`, `audio/` | Art, portraits, icons, theme music |
| `fonts/` | Silkscreen, Pixelify Sans, VT323 (digits) and Work Sans, each under the SIL Open Font License |
| `press/` | Press page, trailer, screenshots, logo and the press kit ZIP |
| `tools/bundle.py` | Rebuilds the one-file version in `dist/` |
| `media/` | Video ad |

## Editing

Almost everything players read lives in `data/`:

- `config.json`: season schedule, stats, time slots
- `roster.json`: players, numbers, positions
- `mom.json`, `media.json`, `social.json`, `events.json`, `nights.json`, `circle.json`, `faith.json`, `variety.json`, `guide.json`
- `scenes.json`: overlay positions on each background image

After editing, rebuild the one-file version:

```sh
python3 tools/bundle.py
```

## Notes

- The roster and schedule were entered from NFL.com and ESPN in November 2026. Players can paste a fresh roster from NFL.com in Settings.
- Bible passages are from the World English Bible (public domain).
- Some art includes NFL marks, and the theme song's rights should be confirmed before publishing.
