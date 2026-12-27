# Swapping the keyboard's button sounds: design

Date: 2026-12-27
Status: approved

Items marked **(my call)** were not discussed. Please check them.

## Intent

See the sounds under each of the GO:KEYS buttons, and put a JUNO sound in place of any
of them, so that picking it on the keyboard plays the JUNO sound.

## Approaches considered

| Way | Gain | Cost |
|---|---|---|
| **Swap while connected (chosen)** | The keyboard's own buttons play your picks | The app must be open and connected |
| Swap in the app only | No button detection | You pick on screen, not on the keyboard |
| Store on the keyboard | Works without the app | The manual shows no way to do it |

## Tried on a GO:KEYS

- Each sound picked on the keyboard is announced as bank MSB (CC 0), bank LSB (CC 32)
  and program change. Organ picks came on channel 2, piano picks on channel 1.
- Sending another sound back on the same channel, 150 ms later, replaced what was heard.

## Behaviour

- A **Buttons** screen with the eight groups: Piano, Organ, Strings, Brass, Drum, Bass,
  Synth, FX/Guitar. Each lists the built-in sounds in the manual's order.
- Two columns: the keyboard's sounds on the left, the sound list on the right. Tapping a
  sound on the right only plays it; its **Swap** button replaces the one chosen on the left.
   **Restore** removes the replacement, **Restore all** removes every one. A replaced sound
  shows both names.
- The app shows the sound last picked on the keyboard, with **Replace** next to it.
- While connected, picking a replaced sound on the keyboard sends your JUNO sound.
- The manual gives names, not numbers. Names are matched to `GO-sounds.md`. A sound
  with no match is marked, and is linked by picking it on the keyboard and tapping its
  name **(my call)**. 45 of 554 names have no match, 19 of them drum sounds. A wrongly
  matched name is corrected the same way, and a link can be removed with **Unlink**.
- Tapping a sound anywhere in the app sends it on the channel the keyboard last used,
  so that it is heard after a button press **(my call)**.
- Replacements are kept in the browser and included in Export and Import **(my call)**.
- The screen is kept awake while connected, where the browser allows it **(my call)**.

## Limits

- Only while the app is open and connected.
- The built-in sound may be heard for a moment before yours.
- The keyboard's display still shows the built-in sound.

## To check on the keyboard

- Which channel each of the other six buttons uses.
- Where **+** and **−** go after a replaced sound.
- Whether a phone notices presses as reliably as the laptop.

## Testing

Unit tests against the pretend keyboard, extended to announce picks; then the checks
above on the real keyboard.

## One sound per button, without a computer

Found later on a GO:KEYS: a tone button plays the sound its part holds (Organ is part 2),
and that survived switching off. Pressing − or + replaces it with a built-in sound.

- An **On buttons** tab shows what each button's part holds, puts a sound on it, and
  offers to send it again if it has changed.
- Channels for Strings, Brass, Bass, FX/Guitar and Drum are inferred, and only Organ was
  tested through switching off.
- Once you have put sounds on buttons, the app no longer sends a tapped sound to every
  part before the first button press, because that would overwrite them.
