# Button swaps: plan

Spec: ../specs/2026-12-27-button-swaps-design.md. Test first for each task; `npm test` in `web/`.

1. `catalog/buttons.ts`: the eight groups' tone names from the manual, each matched to a
   sound in `GO-sounds.md` by name (ignoring case, spaces, punctuation and a leading "88").
2. `swaps/swaps.ts`: replacements and hand-made links, kept in browser storage, part of
   the Export file; an older file without them still imports.
3. `device/picks.ts`: read CC 0, CC 32 and program change into a pick; 150 ms after a
   replaced pick, send the replacement on the same channel; a newer pick cancels it.
4. `ui/ButtonsPanel.tsx`: lists, last picked, Replace, Restore, Restore all, link a name.
5. App taps go on the last used channel; screen wake lock while connected.
