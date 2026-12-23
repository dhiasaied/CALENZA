# CALENZA

A planner you can touch. One 3D studio holds a tear-off calendar, a ring-bound week, a pinboard and a wind-up focus timer. A task written once appears on all of them.

Built with Symfony 7.4, Three.js, GSAP and Lenis. There is no Node build step: Symfony AssetMapper serves the JavaScript modules.

## Run it

```powershell
php -d zend_extension=opcache -S 127.0.0.1:5223 -t public config/dev-router.php
```

Open <http://127.0.0.1:5223>. The first load compiles the assets, so it takes several seconds. Without `opcache` it takes much longer.

On a fresh clone, first run:

```powershell
composer install
```

## What you can do

| Stop | Interactions |
| --- | --- |
| **Calendar** `/` | Pull the lower-right corner to tear off a month, or use the arrows. Going back makes the sheet fly on again. Click a day to write a note. |
| **Week** `/week` | Tick tasks on the page, click a line to edit it, turn the page to change week. Phones show one page at a time. |
| **Pinboard** `/pinboard` | Drag notes to reorder them (hold first on touch), tick them, filter by state or project. |
| **Focus** `/focus` | Turn the red dial to set 1 to 60 minutes. The knob creeps back as time runs. Finished sessions are saved. |

Scroll, swipe or use the tabs to travel between stops. Shortcuts: `N` new task, `Ctrl K` search, `Enter` save, `Esc` close.

## Structure

```
src/Planner/        Task, Workspace (rules), WorkspaceStore (locked JSON files), DemoWorkspace
src/Controller/     PlannerController (pages), PlannerApiController (JSON API)
templates/planner/  The page, with one empty "frame" per 3D object
assets/js/core/     Dates, task store, timer, sound, quality tiers
assets/js/scene/    World, CameraRig, BlurPass, NoteEditor, Pointer, Studio
  objects/          WallCalendar, Planner, Pinboard, FocusDial, StickyNote, bend (paper maths)
  textures/         Canvas drawings: twelve month pictures, calendar sheet, planner page, notes
assets/js/ui/       Agenda, editor form, focus card, search, accessible lists
```

Layout lives in CSS. The camera measures each `data-frame` element and moves so that the 3D object fills it, which is how one scene fits every screen.

### API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/workspace` | All tasks and focus sessions |
| POST | `/api/tasks` | Create a task |
| PATCH / DELETE | `/api/tasks/{id}` | Change or remove a task |
| PUT | `/api/board` | Save the pinboard order |
| POST | `/api/sessions` | Log a finished focus session |

Each visitor gets a private workspace, identified by a random HTTP-only cookie and stored in `var/workspaces/`. There are no accounts, so clearing cookies starts a new workspace.

## Performance and accessibility

- Frames are drawn only when something moves. An idle page draws none.
- Shaders and textures are prepared behind the loading screen.
- Pixel ratio, shadows and texture sizes follow the device. Force a tier with `?quality=low`, `medium` or `high`.
- The calendar, week and pinboard have HTML twins for keyboards and screen readers. They also take over when WebGL is missing.
- `prefers-reduced-motion` shortens or removes the animations.

## Tests

```powershell
php -d zend_extension=opcache -d opcache.enable_cli=1 bin/phpunit
```

## Deploy

On the server, set `APP_ENV=prod`, `APP_DEBUG=0` and a random `APP_SECRET` (in the environment or in `.env.local`), point the web root at `public/`, and make `var/` writable: it holds the cache and every visitor's workspace. Then build the assets:

```powershell
php bin/console asset-map:compile
```

Delete `public/assets` afterwards if you go back to development, or the old files keep being served.

## Credits

The concept follows a planner shown in a Build Index reel. The code, 3D models, illustrations and name are original. Fonts: Familjen Grotesk, Figtree and Caveat (SIL Open Font License).
