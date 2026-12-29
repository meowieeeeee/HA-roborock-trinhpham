# Roborock Buddy Card

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5?logo=homeassistantcommunitystore&logoColor=white)](https://hacs.xyz/) [![Validate](https://github.com/spikey1965/ha-roborock-buddy-card/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/spikey1965/ha-roborock-buddy-card/actions/workflows/validate.yml) [![Release](https://img.shields.io/github/v/release/spikey1965/ha-roborock-buddy-card)](https://github.com/spikey1965/ha-roborock-buddy-card/releases/latest) [![Downloads](https://img.shields.io/github/downloads/spikey1965/ha-roborock-buddy-card/total)](https://github.com/spikey1965/ha-roborock-buddy-card/releases) [![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/bobgreggr)

A dashboard card for Roborock robot vacuums in Home Assistant. It shows a picture of your robot and its dock that follows what it's doing, plus the live map, tap-to-pick rooms, all the controls, dock and brush status, and a cleaning schedule you set up on the card itself.

[Step-by-step guide and live demo](https://mymediabuild.uk/home-assistant-roborock-buddy-card/) · [Leave a review](https://mymediabuild.uk/leave-a-review/?about=roborock) · [Buy me a coffee](https://buymeacoffee.com/bobgreggr)

Made by Bob at [My Media Build](https://mymediabuild.uk). If the card is useful to you, an honest review really helps.

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=spikey1965&repository=ha-roborock-buddy-card&category=plugin)

![Roborock Buddy Card: the robot on its dock with dock and care status on the left, controls and the schedule on the right](images/card.png)

> **1.1.2:** the battery ring and the charging bolt work when Home Assistant isn't in English. Those two sensors get their names in your language (`sensor.x_bateria`, `sensor.x_akku`), so the card now finds them by their type. You can also set it yourself with `battery:`. Thanks to @Jerotron for the report and the fix idea ([#3](https://github.com/spikey1965/ha-roborock-buddy-card/issues/3)).
>
> **1.1.1:** the right dock picture for wash docks that Home Assistant gives no dock entities for (such as some Qrevo S docks). The card used to draw a plain charger; now it learns the dock the first time the robot washes its mops, and remembers it.
>
> **Version 1.0.0: a new look and layout.** It has been tested with a pretend robot; earlier versions run on my Qrevo S and Q7 L5+. Coming from 0.5? Your settings carry on working; `split: false`, `map_popup: false` and `acts_top: false` give the older layout. If something looks wrong, please [open an issue](https://github.com/spikey1965/ha-roborock-buddy-card/issues).

## What it does

- Follows your Home Assistant theme, light or dark.
- A picture of your robot and dock that follows what it's doing: on the dock, charging, out cleaning, heading home, paused, stuck (a red warning triangle), washing or drying the mops, and dust clouds while the dock empties the bin.
- Water tank warnings: if your dock reports it, an empty clean water tank or a full dirty water tank is marked on the picture.
- It follows your Home Assistant theme, light or dark.
- A map pop-up: press **Map, rooms & zones** for the live map, your rooms, and the Zone, Wall and No-go tools.
- Four robot types, picked for you from your robot's own entities: mop-wash dock, self-empty dock, charger only, or no dock. If your dock has no entities of its own, the card learns it the first time the robot washes its mops or empties its bin (new in 1.1.1).
- Name your robot: tap the name tag and pick a name from the list (Dustbin Hoffman, Moptimus Prime, Jeeves…) or type your own.
- A status line that says what it's doing ("Cleaning · Kitchen", "Charging", "Drying the mops"), with a progress bar, and a red banner when it's stuck ("Main brush jammed").
- The live map in 3D: clean rooms with low walls, doorways left open, the path it cleaned, and the robot and dock where they really are. Drag to turn it, pinch or scroll to zoom, two fingers (or the right mouse button) to move it, double-tap to put it back. The **2D** button switches to the flat picture. While you draw a zone, wall or no-go zone it looks straight down.
- Tap rooms to clean them, numbered in the order you tap them, or one big **Clean all / Pause / Resume** button, plus Dock and Find.
- Picked rooms show on the map: they stay bright and the rest fade. The first time, the card asks you to tap that room on the map.
- Clean just a zone (new in 0.2.0): open the map, press **Zone**, tap the map for a 1 m box or drag one over the bit you want cleaned (up to five boxes), and press Clean. There's nothing to set up.
- Walls and no-go zones (new in 0.4.0): open the map, press **Wall** (an invisible wall) or **No-go**, tap the map for a 1 m wall or box (or drag to draw one), drag it to move it, drag the white dots to resize or turn it, then **Save to robot**. Up to 10 of each. Saving replaces all walls and no-go zones on the robot, including any drawn in the Roborock app (Home Assistant can't read those).
- Clean with, suction, mop water and cleaning pattern are icon buttons. The options that only make sense in the Roborock app (Custom, Smart mode) are left out. Robots that have no cleaning-mode setting in Home Assistant (for example the Saros 20) still get **Clean with: Vacuum / Vac + mop**: Vacuum turns the mop water off, and Vac + mop puts back the water level you last used. Schedules do the same.
- Cleaning pattern (new in 0.3.0): Standard, Deep, Deep+ or Fast, the same setting as the route in the Roborock app. It's always on the card and greys out while the robot only hoovers, because the pattern is for mopping.
- Dock and care status: dock errors, mop drying, clean water, water box and mop pads, and rings for the main brush, side brush, filter, sensors and dock strainer.
- A schedule on the card, with programmes like "07:00 weekdays: hoover the living room" or "12:00 every day: hoover the kitchen, then mop it". Each programme is a list of steps run one after another.
- English, Spanish, German, French, Polish, Hungarian, Italian or Vietnamese (French thanks to @Akilarounet, Polish thanks to @Krzysztonek, Hungarian thanks to @tommykaa92; Italian new in 1.2.0, thanks to @Edsol): the card follows your Home Assistant language. Room names and your robot's name stay as they are.
- It works on phones, tablets and wall panels.

![The map pop-up with a no-go zone and an invisible wall](images/map.png)

![The four robot types: mop-wash dock, self-empty dock, charger only and no dock](images/robot-types.png)

![An empty clean water tank and a full dirty water tank, marked in red](images/tanks.png)

![The card on a phone in a dark and a light theme](images/themes.png)

## The schedule

Each programme you make is saved as a normal Home Assistant automation (named "Robot: …"). It runs at its time even when no dashboard is open, it survives restarts, and you can see it in **Settings → Automations**.

- Pick the time, the days, and one or more steps. For each step: the rooms, hoover / hoover + mop / mop, suction, mop water, cleaning pattern and once or twice.
- Steps run one after another: it loads the right map, sets the mode, sends the rooms, waits for the robot to finish and settle on its dock, then starts the next step.
- If the robot isn't on its dock at the time (say it's been carried to another floor), the programme is skipped and you get a notification.
- Start from a suggestion (Morning, Lunchtime, Weekend) or press **New**. Each programme has an on/off switch, **Run now** and **Delete**.
- Automations you made yourself can show in the same list with their own switch (`also_show`).
- Saving, changing and deleting programmes needs a Home Assistant admin login. Anyone can see them.

<p align="center"><img src="images/schedule.png" alt="The schedule editor: name, time, days and steps with rooms, clean with, suction and passes" width="420"> &nbsp; <img src="images/name.png" alt="Name your robot: a list of name ideas or type your own" width="420"></p>

## What you need

- A Roborock robot vacuum on Home Assistant's own **Roborock** integration (Settings → Devices & services → Add integration → Roborock).
- Home Assistant 2025.1 or newer. The Q7 M5 family needs a recent version (2026.10 has it).

| Robot | Status |
|---|---|
| Qrevo, QV, S and Saros series | Tested on a Qrevo S (mop-wash dock) |
| Q7 M5 / M5+ / L5 family | Tested on a real Q7 L5+ (add `dock: empty`). Different room-clean command, no "emptying" status |
| Other Q-series | Should work if the Roborock integration supports your robot |

## Install

### Marketplace (easiest)

Roborock Buddy Card is in the default Marketplace (HACS) list, so you can search for it:

1. Go to **Settings → Marketplace** and search for **Roborock Buddy Card**.
2. Open it and click **Install**. Refresh your browser.

Or click the button above, which opens the card in Marketplace for you.

Marketplace installs version 1.2.2.

The first time you use Marketplace, tick **I understand the risks and agree** and click **Continue**.

On a version older than 2026.11, Marketplace is still called HACS: search there and use **Download** in place of Install. If your HACS doesn't find it yet, add it by link instead: **⋮ → Custom repositories**, paste `https://github.com/spikey1965/ha-roborock-buddy-card` and choose the type **Dashboard**.

### By hand

1. Download `roborock-buddy-card.js` from the [latest release](https://github.com/spikey1965/ha-roborock-buddy-card/releases) and copy it to `config/www/roborock-buddy-card/`.
2. **Settings → Dashboards → ⋮ → Resources → Add resource**: `/local/roborock-buddy-card/roborock-buddy-card.js?v=1.1.6`, type **JavaScript module**.
3. Refresh your browser.

## Add the card

With one robot, this is all you need:

```yaml
type: custom:roborock-buddy-card
```

With two robots, or a robot that has a map for each floor:

```yaml
type: custom:roborock-buddy-card
name: Downstairs
entity: vacuum.dusty
map: Map 0
also_show:
  - automation.my_evening_clean
notify: notify.mobile_app_my_phone
```

## Options

Every option is optional.

| Option | What it does | Example |
|---|---|---|
| `entity` | The vacuum to show. Leave it out if you have only one Roborock. | `vacuum.dusty` |
| `find` | Instead of `entity`: pick the robot by a word in its entity ID, name or model. | `"q7\|upstairs"` |
| `name` | The card's title. | `Downstairs` |
| `style` | `native` makes the card flat, without the inner boxes. | `native` |
| `compact` | `true` makes the card shorter. It works with any `style`. | `true` |
| `robot_name` | The name on the name tag, if you don't want to rename the robot in Home Assistant. | `Dusty` |
| `map` | Pin the card to one of the robot's maps (rooms and picture), and load that map before cleaning. For robots with a map per floor. | `Map 1` |
| `map_height` | The smallest height of the map, in pixels (default 300). | `260` |
| `vac_then_mop` | `false` hides **Vac, then mop** (vacuum everywhere first, then mop). See [below](#vac-then-mop). | `false` |
| `camera` | The robot's camera entity, if the card doesn't find it. `false` hides the Camera button. | `camera.dusty_camera` |
| `map_3d` | `false` always shows the flat map picture, without the 2D / 3D button. | `false` |
| `wall_height` | How high the walls are on the 3D map, in centimetres (5 to 250, default 45). | `30` |
| `map_areas` | Places the robot can't see into (a bed, a wardrobe, the kitchen units), so the 3D map draws the walls around them. See [below](#filling-in-the-3d-map). | |
| `zones` | `false` hides the Zone button. | `false` |
| `no_go` | `false` hides the Wall and No-go tools (the plain Zone button comes back). | `false` |
| `map_popup` | On normally: the map and rooms open in a pop-up. `false` puts the map on the card. | `false` |
| `split` | On normally: status and battery at the top of the right-hand column. `false` gives a title strip across the top. | `false` |
| `acts_top` | On normally: Clean all, Dock and Find under the status. `false` puts them lower down. | `false` |
| `map_rotate` | Turn the map clockwise: `90`, `180` or `270`. | `90` |
| `carry` | `true` for a robot you carry to this floor: it won't start while it's on its dock, and the picture shows no dock. | `true` |
| `mode` | Set the cleaning mode before every clean from this card. | `vacuum` |
| `skip` | Room IDs to leave out of the room list and "Clean all". | `[19]` |
| `battery` | The battery sensor, if the card picks the wrong one or none. Normally found for you. | `sensor.dusty_bateria` |
| `dock` | Force the picture: `wash`, `empty`, `charger` or `none`. Normally picked for you, or learned from what the robot does. | `empty` |
| `pictures` | Other photos than the built-in ones: `dock` (the robot in its dock) and `robot` (out cleaning). One path uses the same photo for both, `false` shows the drawing. See [below](#your-own-photo). | `/local/robot/dock.webp` |
| `schedule` | `false` hides the schedule. | `false` |
| `also_show` | Your own automations to list (with a switch) in the schedule. | `[automation.evening_clean]` |
| `notify` | A notify service to tell you when a programme is skipped. | `notify.mobile_app_phone` |
| `dock_hours` | Shown in the reminder on mop steps if your dock only has power at certain times. | `00:30-07:30` |
| `bin_helper`, `bin_every` | For robots without a self-empty dock: an `input_number` helper that remembers when you last emptied the bin, and how many runs between emptying (default 2). An **Emptied** button appears on the card. | `input_number.bin_emptied`, `3` |
| `where` | Shown in the "no map yet" message. | `upstairs` |
| `language` | The card's language: `en`, `es`, `de`, `fr`, `pl`, `hu`, `it` or `vi`. Normally it follows your Home Assistant language. | `es` |

## Vac, then mop

The Roborock app can vacuum the whole job first and mop it afterwards. Home Assistant's Roborock integration doesn't list that mode yet, so the card adds it: it sets the robot to Vac + mop and sends the app's own command for the order (`app_set_clean_sequence_type`) just before each clean. If the robot refuses the command, nothing starts and the card says so. Once the integration offers the mode itself, the card uses that. It isn't shown for the Q7 and Q10 families.

## Robot camera

If the robot has a camera entity in Home Assistant, a **Camera** button appears next to Find and shows the live picture under the picture of the robot. Press it again, or the ×, to close it. The built-in Roborock integration doesn't make one; [roborock-camera](https://github.com/pickeld/roborock-camera) (a separate HACS integration, for robots with remote viewing) does. The stream only runs while the camera is open.

## Your own photo

This version comes with a photo of the robot in its dock and one of it on the floor, so there is nothing to set up. To use others, put `dock` and `robot` (`.webp`, `.png` or `.jpg`, with the background removed) in `src/pictures/` and run `python3 build.py`. Or leave the card as it is and point it at files in `config/www/`, which `/local/` stands for:

```yaml
pictures:
  dock: /local/robot/dock.webp     # the robot in its dock
  robot: /local/robot/robot.webp   # the robot on the floor
```

The photo gets a light behind it in the colour of the robot's state and a shadow under it. Charging, washing, drying, emptying and errors show above it, and a tank that needs attention as a badge in the corner. If a file can't be loaded, the card uses its built-in photo. `pictures: false` shows the drawing. After replacing a file with the same name, add `?v=2` to its path so the browser fetches the new one.

## Filling in the 3D map

The robot can't see under a bed or behind the kitchen units, so those places are holes in its map. List them in `map_areas` and the 3D map fills them in:

```yaml
map_areas:
  - name: Bed
    type: bed
    cm: [-190, -595, 215, 210]
  - name: Kitchen
    type: kitchen
    cm: [[245, -55, 185, 75], [365, 20, 65, 125]]   # L-shaped: two boxes
  - name: Bathroom
    type: room
    cm: [165, -185, 265, 130]
```

- `cm` is `[left, top, width, depth]` in centimetres, measured from the middle of the dock on the map as Home Assistant draws it (before `map_rotate`). Left of or above the dock is negative.
- `type` is `bed`, `wardrobe`, `fridge`, `kitchen` or `block` (a plain box), `floor` (fills the hole without drawing anything; with a `name` it's a label on the floor), `room` (squares a room off to that box), `wall` (a partition the robot's map doesn't show: `[left, top, length, 0]`, or `[left, top, 0, length]` for one that runs down the map), `door` (written like `wall`; it goes into the nearest wall) or `open` (written like `wall`; takes the nearest wall away along that line).
- This only changes the 3D picture, not the robot's own map. If you move the dock, the numbers need changing too.

## Good to know

- **Renaming** from the card changes the robot's name in Home Assistant (the device name). The Roborock app keeps its own name, and entity IDs don't change.
- **Room names** come from the Roborock app. Name your rooms there; if new names don't show, reload the Roborock integration.
- **Mopping on a schedule** needs the dock to have power so it can wash the pads afterwards.
- **Zones** line up by themselves: the card finds the robot on Home Assistant's map and asks it where it is. Press Zone while the robot is standing still (on its dock is fine). The Q7 family can't clean zones from Home Assistant, so there's no Zone, Wall or No-go for it.
- **Walls and no-go zones** use the same line-up as zones. The card remembers what it saved for each Home Assistant user; another user starts with an empty list, and saving from there replaces what's on the robot.

## Languages

The card speaks English, Spanish (*español*), German (*Deutsch*), French (*français*), Polish (*polski*), Hungarian (*magyar*), Italian (*italiano*) and Vietnamese (*tiếng Việt*), and follows the language set in your Home Assistant profile. To pick one for a single card, add `language: es` (or `de`, `fr`, `pl`, `hu`, `it`, `vi`, `en`). Anything without a translation stays in English.

The card isn't taking new languages at the moment. If a word came out wrong in one of these, open an issue with the correction. Each language has its own file in [src/locales](src/locales). Thanks to @pater79 for asking for Spanish.

## Support

This is a free card I make in my own time. I fix faults when I can, but I'm not taking feature requests at the moment. If something is broken, please open an issue.

Using this card? [Leave a review](https://mymediabuild.uk/leave-a-review/?about=roborock) or give the project a star. Both help other people find it.

If the card saves you time, you can [buy me a coffee](https://buymeacoffee.com/bobgreggr). Thank you!

## Thanks

Thanks to the Home Assistant Roborock integration and python-roborock developers, who make all of this possible. The robot pictures are made for this card; Roborock is a trademark of its owner and this project isn't connected to them.

## Licence

GPL-3.0-or-later, see [LICENSE](LICENSE). Copyright (C) 2026 My Media Build. Up to and including v1.1.1 it was released under the MIT licence.
