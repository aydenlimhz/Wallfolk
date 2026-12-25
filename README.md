# Wallfolk

**Your desktop wallpaper is an office. Your AI agents work there.**

![The office on a winter night, with three projects and their agents](docs/images/night.png)

When an agent starts working on your computer, someone walks in through the door, sits down in their project's
corner and gets typing. A speech bubble says what they are doing. When the job is done they stretch, say bye and go home.
If an agent needs an answer from you, it raises a hand.

- **One corner per project**, with a desk for every agent, subagents included.
- **A mini window** in the corner of your screen whenever other windows cover the desktop. Click its bar for a list of who is doing what.
- **Your time of day**: sunrise, daylight, sunset, city lights. The last one out turns off the lights.
- **Seasons and weather**: blossom, summer rain, falling leaves, snow. The air conditioner heats in winter.
- **A cat.** Also a robot vacuum.

![The office at sunset in autumn](docs/images/autumn.png)

## Install

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/aydenlimhz/Wallfolk.git
cd Wallfolk
npm install
npm start
```

No agents running? `npm run demo` fills the office with made-up ones.

Everything else is in the tray icon: the mini window, the season, hiding what agents are working on (for screen sharing),
starting when you sign in, and quitting, which brings your own wallpaper back.

## Which agents it sees

| Agent | How |
| --- | --- |
| Claude Code (terminal, desktop app, editors) | Automatic, with subagents |
| Codex CLI | Automatic |
| Anything else | [Write a small JSON file](docs/connect-an-agent.md) |

## Where it runs

| System | Wallpaper | Mini window |
| --- | --- | --- |
| Windows 11 | Yes, behind the desktop icons | Appears when the desktop is covered |
| Windows 10 | Should work, not tested yet | Same |
| macOS, Linux (X11) | Should work, not tested yet | Always shown, or off |

Reports and fixes for the untested ones are very welcome.

## Privacy

Wallfolk only reads files that your agents already keep on your computer. It makes no network requests, collects nothing
and never asks for your location: the season comes from your calendar and time zone.

## Working on it

```sh
npm test                 # agent detection and the office simulation
npm run dist             # build an installer for your system
npx electron scripts/screenshot.js shots "evening?time=19.30&season=summer"
```

| Folder | What is in it |
| --- | --- |
| `src/detect` | Finds agents and turns them into one plain list |
| `src/renderer` | The office: art, layout, walking, light. Every sprite is drawn in code, so there are no image files to edit |
| `src/main` | Windows, tray, settings, and the Windows calls that put a window behind the icons |

## License

[MIT](LICENSE). The pixel font is [Tiny5](https://github.com/Gissio/font_tiny5), under the [Open Font License](src/renderer/fonts/OFL.txt).
