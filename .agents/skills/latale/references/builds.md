# Character sheets and saved builds

Use `./lt show` when you need the build's focus, settings or equipped lines. If no build exists, use a calculator snapshot or backup with `./lt import -` via stdin, or [create a build](../../../../docs/cli.md#set-up-a-character) from a complete unbuffed sheet and class. A crop can patch an existing build. Never substitute demo stats for missing player data.

## Read a character sheet

Use the saved physical (STR/attack) or magical (INT/intensity) column. Resolve the focus if unclear. Take displayed values and Normal/Boss totals from Detailed Stats, using the upper endpoint of a range. Pair each with the matching Additional Details multiplier **after the slash**, even without “Final”. The bonus before the slash is already included. The Strength/Magic ratio row is separate from STR/INT multipliers. Check for buffs already included in the sheet.

```sh
./lt compare '{"totals":{"after":{"critical":[9001,41],"attack":62000}}}'
./lt update '{"stats":{"critical":[9001,41],"attack":62000}}'
```

The first previews and the second saves. Both preserve omitted components. Here the attack multiplier stays unchanged. Use `delta` instead of `stats` to save a signed bonus.

## Record a change

- `./lt update '{"slots":{"gloves":{"cdmg":40,"atk":"3%"}}}'` remembers all bonuses on the worn piece without adding them again. Refresh or clear obsolete slots with `null` when changing gear.
- `./lt equip ID B` applies the net change once and replaces the recorded slot. Match the comparison ID and original label to the player's intended item, regardless of rank. If unsure, inspect `./lt last`. Temporary settings stay temporary.
- `./lt undo` restores the previous build and equipment. Edits clear the last comparison. Confirm what changed from the command result.
