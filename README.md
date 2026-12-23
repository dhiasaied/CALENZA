# CALENZA

**A planner you can touch.** A tear-off calendar, a ring-bound week, a pinboard and a wind-up focus timer, together in one interactive 3D studio.

## Table of Contents

- [Project Name](#project-name)
- [Overview](#overview)
- [Project Objectives](#project-objectives)
- [Features](#features)
- [Technologies Used](#technologies-used)
- [UI/UX Design](#uiux-design)
- [Project Architecture](#project-architecture)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Screenshots & Preview](#screenshots--preview)
- [Video Presentation](#video-presentation)
- [Performance & Optimization](#performance--optimization)
- [Responsive Design](#responsive-design)
- [Security](#security)
- [Future Improvements](#future-improvements)
- [Author](#author)
- [License](#license)

## Project Name

**CALENZA** is an interactive 3D planner for the web.

## Overview

CALENZA replaces the usual grid of boxes and buttons with familiar desk objects. You pull a corner to tear off a month, tick tasks on a paper page, rearrange notes on a corkboard and turn a dial to start a focus session.

The four objects stand in one continuous 3D studio, and scrolling moves the camera from one to the next. They all share the same tasks: a task written once appears on the calendar and in the week planner, can be pinned to the board, and can be chosen for a focus session.

The scene is rendered in real time in the browser. Symfony serves the pages and saves each visitor's tasks through a JSON API. No account is required.

## Project Objectives

- Make planning feel tangible through objects people already know how to use.
- Keep one set of tasks consistent across four different views.
- Offer the same core actions on desktop, tablet and mobile.
- Keep a real-time 3D interface light by drawing only when something changes.
- Remain usable with a keyboard, a screen reader, reduced motion or no WebGL support.

## Features

### The four views

| View | Path | What you can do |
| --- | --- | --- |
| **Calendar** | `/` | Pull the lower-right corner to tear off a month, or use the arrows. Click a day to write a note. Follow the selected day in the side agenda. |
| **Week** | `/week` | Tick tasks directly on the page, click one to edit it, and turn the page to change week. |
| **Pinboard** | `/pinboard` | Drag notes to reorder them, tick them, and filter by state or project. |
| **Focus** | `/focus` | Turn the dial to set 1 to 60 minutes, or choose a preset. Link the session to a task and review recent sessions. |

### Across the studio

- **3D note editor:** the text appears on a sticky note as you type, with four colours, a date, a time, a project, details and an optional pin.
- **Search:** find any task by title, details or project.
- **Optimistic updates:** edits appear at once and are undone, with a message, if they cannot be saved.
- **Persistent timer:** a running session survives a page reload. When it ends, a bell rings and the session is logged.
- **Synthesised sound:** paper, pin and bell sounds are generated in the browser and can be muted.
- **Sample content:** a first visit opens on demo tasks arranged around the current date.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `N` | New task |
| `Ctrl` + `K` or `Cmd` + `K` | Search |
| `Enter` | Save the note |
| `Esc` | Close the editor or search |

## Technologies Used

| Layer | Technology | Role |
| --- | --- | --- |
| Back end | PHP 8.2+, Symfony 7.4 | Pages, validation and JSON API |
| Templates | Twig | Server-rendered HTML |
| 3D | Three.js 0.187 | WebGL scene, materials, lighting and shadows |
| Animation | GSAP 3.15 | Object, camera and page-turn animation |
| Scrolling | Lenis 1.3 | Smooth scrolling |
| Front end | JavaScript modules, CSS | Interface, without a front-end framework |
| Assets | Symfony AssetMapper | Import map and versioned assets, with no Node.js build |
| Storage | JSON files | One locked file per visitor, with no database |
| Tests | PHPUnit 11.5 | Page and API tests |

## UI/UX Design

- **Concept:** each function is an object whose shape suggests how to use it. The idea was inspired by a planner shown in a Build Index reel. The code, 3D models and illustrations are original.
- **Visual language:** warm paper tones, dark ink, a red accent, and yellow, pink, green and blue notes.
- **Illustration:** twelve month pictures drawn in code, one for each calendar sheet.
- **Typography:** Familjen Grotesk, Figtree and the handwritten Caveat, all self-hosted.
- **Navigation:** scrolling settles on one view at a time. Tabs and direct URLs lead to the same places.
- **Focus while writing:** the studio blurs behind a glass card so that only the note remains sharp.
- **Accessibility:** the calendar, week and pinboard have HTML equivalents for keyboards and screen readers. These take over when WebGL is unavailable. `prefers-reduced-motion` shortens or removes animation.

## Project Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[HTML panels and editor]
        World[Three.js studio]
        Store[Task store]
        Timer[Focus timer]
    end
    subgraph Symfony
        Pages[PlannerController]
        API[PlannerApiController]
        Rules[Workspace and Task rules]
        Files[WorkspaceStore]
    end
    Pages -->|Twig page| UI
    UI <--> Store
    World <--> Store
    Timer --> UI
    Timer --> World
    Store <-->|JSON| API
    API --> Files
    Files --> Rules
    Files --> JSON[(JSON file per visitor)]
```

- **One page, four routes.** Each URL opens the same studio at a different object.
- **CSS controls the layout.** The page contains empty `data-frame` elements. The camera measures them and moves so that each 3D object fills its frame.
- **Rules live on the server.** `Task` and `Workspace` validate every change. `WorkspaceStore` only loads, locks and saves.

### API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/workspace` | Read all tasks and focus sessions |
| `POST` | `/api/tasks` | Create a task |
| `PATCH` | `/api/tasks/{id}` | Update a task |
| `DELETE` | `/api/tasks/{id}` | Delete a task |
| `PUT` | `/api/board` | Save the pinboard order |
| `POST` | `/api/sessions` | Log a finished focus session |

## Installation

### Requirements

- PHP 8.2 or later with the `ctype` and `iconv` extensions
- [Composer](https://getcomposer.org/)
- A browser with WebGL 2 for the 3D studio
- OPcache, strongly recommended

Node.js and a database are not needed.

### Steps

```bash
git clone https://github.com/dhiasaied/CALENZA.git
cd CALENZA
composer install
```

Composer also downloads the JavaScript libraries listed in `importmap.php`, so an internet connection is required. If they are missing, run:

```bash
php bin/console importmap:install
```

## Getting Started

Start the development server from the project root:

```bash
php -d zend_extension=opcache -S 127.0.0.1:5223 -t public config/dev-router.php
```

Then open <http://127.0.0.1:5223>.

The first load prepares the assets and can take several seconds. If OPcache is already enabled in your `php.ini`, leave out `-d zend_extension=opcache`.

### Run the tests

```bash
php bin/phpunit
```

The suite covers page routes, demo data, the task life cycle, input validation, pinboard order, focus sessions and the JSON-only rule for writes.

## Project Structure

```text
CALENZA/
├── assets/
│   ├── app.js              Start-up, scrolling, navigation and wiring
│   ├── fonts/              Self-hosted typefaces
│   ├── styles/app.css      Layout, panels and breakpoints
│   └── js/
│       ├── core/           Dates, task store, timer, sound, quality tiers
│       ├── scene/          Renderer, camera, blur, pointer and note editor
│       │   ├── objects/    Calendar, planner, pinboard, dial, sticky notes
│       │   └── textures/   Canvas drawings printed on the paper
│       └── ui/             Agenda, editor form, focus card, search, lists
├── bin/                    Symfony console and PHPUnit launchers
├── config/                 Symfony configuration and development router
├── public/index.php        Web entry point
├── src/
│   ├── Controller/         Page and API controllers
│   └── Planner/            Tasks, workspaces, storage and demo data
├── templates/              Twig templates
├── tests/                  PHPUnit tests
├── composer.json           PHP dependencies
└── importmap.php           JavaScript dependencies
```

## Configuration

Default values are in `.env`. Put local or production values in `.env.local`, which Git ignores, or in real environment variables.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_ENV` | `dev` | Environment: `dev`, `test` or `prod` |
| `APP_SECRET` | empty | Symfony secret. Set a random value in production. |
| `APP_SHARE_DIR` | `var/share` | Symfony shared data directory |
| `DEFAULT_URI` | `http://localhost` | Base URL for links generated outside a web request |

Workspaces are saved in `var/workspaces/<environment>/`.

### Production

1. Set `APP_ENV=prod`, `APP_DEBUG=0` and a random `APP_SECRET`.
2. Point the web root to `public/` and send requests for missing files to `public/index.php`.
3. Make `var/` writable and keep `var/workspaces/` between deployments, because it holds the visitors' data.
4. Install the dependencies and compile the assets:

```bash
composer install --no-dev --optimize-autoloader
php bin/console asset-map:compile
```

If you compile the assets on a development machine, delete `public/assets/` afterwards. Otherwise, later edits will not appear.

## Screenshots & Preview

This repository does not contain screenshots yet. To preview the project, [start it locally](#getting-started) and open each view:

| View | Local address |
| --- | --- |
| Calendar | <http://127.0.0.1:5223/> |
| Week | <http://127.0.0.1:5223/week> |
| Pinboard | <http://127.0.0.1:5223/pinboard> |
| Focus | <http://127.0.0.1:5223/focus> |

## Video Presentation

No video presentation is available in this repository yet.

## Performance & Optimization

- **On-demand rendering:** frames are drawn only when something changes, so an idle scene draws none.
- **Prepared start:** shaders and textures are loaded behind the opening screen to prevent stutter later.
- **Quality tiers:** pixel ratio, shadow maps, paper geometry and texture sizes adapt to the device.
- **Controlled shadows:** the shadow map is refreshed only when an object or the light moves.
- **No downloaded 3D models or audio:** geometry, paper textures and sounds are created in code.
- **Separate 3D code:** the scene module is loaded only when WebGL 2 is available.

To compare the tiers, add `?quality=low`, `?quality=medium` or `?quality=high` to the address.

## Responsive Design

| Screen | Behaviour |
| --- | --- |
| Desktop and landscape tablet | Tabs at the top, 3D object beside its panel, full two-page planner |
| Phone and portrait tablet | Tabs at the bottom, object above its panel, one planner page at a time |
| Phone in landscape | Compact header and panels suited to a low screen |

On small screens, the 3D objects are rebuilt with larger type and different proportions instead of simply being scaled down. Touch gestures and page scrolling work together: the calendar corner and the dial respond immediately, while a note must be held briefly before it can be dragged.

## Security

- **Private workspaces:** each visitor is identified by a random 128-bit cookie. It is `HttpOnly`, `SameSite=Lax` and marked `Secure` over HTTPS.
- **Strict validation:** the server checks every field, limits text length and accepts only known colours and projects.
- **JSON-only writes:** create, update, reorder and session requests must be sent as JSON, which ordinary cross-site forms cannot do.
- **Safe file access:** workspace identifiers must match an exact pattern before they are used in a file name.
- **Safe concurrent writes:** a file lock prevents two requests from overwriting each other.
- **Bounded storage:** a workspace holds up to 500 tasks and the 40 most recent sessions.
- **No caching of personal data:** API responses are sent with `Cache-Control: no-store`.

CALENZA has no user accounts, encryption of stored files or request rate limiting. Clearing the cookie starts a new workspace, and the previous one can no longer be reached from that browser.

## Future Improvements

These ideas are not implemented yet:

- Optional accounts to use one workspace on several devices
- Custom projects in addition to the four built-in ones
- Recurring tasks and reminders
- Calendar import and export
- Additional interface languages
- Automated browser tests for the 3D interactions
- Rate limiting and automatic removal of inactive workspaces

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

## License

© Dhia Eddine Saied — All Rights Reserved.
