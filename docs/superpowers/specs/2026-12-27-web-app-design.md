# GO:Plus web app: design

Date: 2026-12-27
Status: awaiting approval

Items marked **(my call)** were not discussed. Please check them.

## Intent

Pick and swap the sounds on a Roland GO:KEYS or GO:PIANO at home, from a laptop or
a phone, by name instead of by typing `87,64,4` on a command line.

## Goals

- See which sound each part of the keyboard holds now.
- Tap a part, then pick its new sound.
- Save setups and send one back with one tap.
- Run in a browser on a laptop and on an Android phone.

## Non-goals

- iPhone and iPad. Safari cannot talk to MIDI devices.
- Loop mixes and system settings. `goplus.py` keeps doing these.
- Editing what a sound is made of.
- Storing sounds on the keyboard. This is a separate test after swapping works.

## Anti-goals

- A screen that shows something other than what the keyboard holds, without saying so.
- Anything that needs a server, an account or an install.

## Approaches considered

| Way | Gain | Cost |
|---|---|---|
| Laptop as hub: the phone uses a page served by the laptop | Any phone, reuses the Python code | The laptop must be on |
| **Web app (chosen)** | No server; the phone works without the laptop | No iPhone; the protocol is rewritten |
| Installed app per device | Android and iPhone, standalone | Most work; a Mac to build for iPhone |

The laptop as hub was recommended. The web app was chosen.

For the layout, "Parts first" was chosen over "Sounds first" (browse sounds, then
send one to a part). Mockups: `.superpowers/brainstorm/` (not committed).

## Behaviour

### Connecting

- A **Connect** button asks the browser for MIDI access, including SysEx.
- The app identifies the keyboard itself (GO:KEYS or GO:PIANO) and then reads all
  16 parts.
- With several MIDI devices, the app lists them to pick from **(my call)**.
- **Try without keyboard** runs against a built-in pretend keyboard **(my call)**.
- Every screen shows whether a keyboard is connected. Unplugging it says so.

### Parts screen

- Parts 1 to 4 are shown; **Show more** reveals 5 to 16.
- Each part shows its sound name and category, whether it is on, and its key range.
- A sound that is not in the list is shown by its three numbers.
- Part controls: on/off, volume (0-127), octave (-3 to +3), lowest and highest key.
- Part 1 cannot be switched off: the keyboard keeps it active (see README).
- **Refresh** reads the keyboard again, for changes made on the keyboard itself.

### Picking a sound

- Search by name, or filter by category. Categories get readable names
  ("Strings" for `STR`) **(my call)**.
- Tapping a sound puts it on the part immediately.
- **▶** puts that sound on the part and plays the keyboard's demo of it. The demo
  plays what a part holds, so it cannot audition without assigning.
- **Undo** restores the sound the part had before the last change, one step **(my call)**.

### Setups

- **Save setup** stores, for all 16 parts: sound, on/off, volume, octave and key
  range, under a name **(my call: all 16, so that applying is repeatable)**.
- Tapping a setup sends it to the keyboard. Setups can be renamed and deleted.
- Setups are kept in the browser, on that device only. **Export** and **Import**
  move them between laptop and phone as a JSON file with a version number. An
  imported setup never overwrites one with the same name; it gets a suffix **(my call)**.
- Clearing the browser's site data deletes setups that were not exported.

### Layout

- Phone: the parts list; tapping a part opens the sound picker. **Setups** is a tab.
- Laptop: parts on the left, picker on the right, both at once.

### When something goes wrong

- Every read gives up after 2 seconds and offers to retry **(my call)**.
  `goplus.py` waits forever.
- A browser without MIDI support is told which browsers work.
- A refused MIDI permission explains how to allow it.
- After a change, the app reads the part back; the screen shows what the keyboard
  answers **(my call)**.

## How it is built

A new app in `web/`; `goplus.py` is not changed. React, TypeScript, Vite and
Vitest **(my call: the same as your pedal editor)**.

Four units, each testable alone:

| Unit | Does | Depends on |
|---|---|---|
| `protocol/` | Builds and parses Roland SysEx; encodes part and zone blocks | nothing |
| `midi/` | Web MIDI transport, and the pretend keyboard with the same interface | browser |
| `device/` | Identify, read a part, change a part, play demo, apply a setup | the two above |
| `ui/` | Screens and saved setups | `device/` |

### Protocol facts to port from `goplus.py`

- Model IDs: GO:KEYS `0000003C`, GO:PIANO `0000003D`. Identity reply byte 6 is
  `3C` or `3D`.
- Part block: `0x10002000 + (n-1) * 0x100`, 49 bytes (`PART_MODEL`). Bytes 4, 5, 6
  are bank MSB, bank LSB and program (0-based); byte 7 is volume.
- Zone block: `0x10005000 + (n-1) * 0x100`, 27 bytes (`ZONE_MODEL`). Byte 0 is
  octave (offset 64), byte 1 on/off, bytes 12 and 13 lowest and highest key.
- Demo: write the part number to `0x0F002000`; write 0 to stop.
- Changes are read-modify-write of the whole block, as `goplus.py` does.
- The octave control uses the zone's octave shift, as the README's split example
  does, not the part's **(my call)**.

- Found on a GO:KEYS: setup byte 0 (`0x01000000`) is 1 in single-sound mode. The keys then
  play the keyboard patch at bytes 4-6, not part 1; writing those three bytes loads it
  at once. In that mode the app shows and changes it as part 1.
- Sounds are grouped by the keyboard's eight buttons: Piano, Organ, Strings, Brass, Drum,
  Bass, Synths, FX/Guitar. Which category falls in which group is **(my call)**.

### Sound list

`GO-sounds.md` stays the only source; the build turns its table into data. It has
1,384 sounds. Its program numbers start at 1; the keyboard's start at 0. Two different rows share the numbers `121,3,40` ("Clavi Bass" and
"Attack Pulse"), so one is wrong. Until it is checked on a keyboard, the app lists
both **(my call)**.

### Publishing

Vercel, building `web/` from `velizartodorov/goplus` (settings in `vercel.json`). This
replaces GitHub Pages, at the user's choice. GitHub Actions runs the tests and the build.
Anyone with the link can open the app. This repository is a fork of `waldt/goplus`;
nothing is sent upstream **(my call)**. The Apache 2.0 licence stays.

## Connection

USB cable is the supported route; a phone needs a USB adapter. Bluetooth MIDI is
tried during testing and promised only if it works on your devices.

## Testing

- Unit tests for `protocol/`, with expected bytes produced by `goplus.py`.
- `device/` tests against the pretend keyboard.
- A short checklist on the real keyboard, on laptop and phone. The app is not
  done until this passes: the pretend keyboard only repeats our own assumptions.
- First on that checklist, before the screens are built: change a part and confirm
  you hear it when playing the keys, without switching any mode on the keyboard.
  This is the biggest unproven assumption.
- A setup that only partly applies reports which parts failed.

## Left to the builder

Visual styling, component breakdown inside `ui/`, and the pretend keyboard's
starting contents.

## Later

Test whether the keyboard can store a swapped sound after power-off.
