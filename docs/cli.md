# LaTale CLI and Codex skill

In Codex, use [`$stats`](../.agents/skills/stats/SKILL.md) with a screenshot of a passive, buff, gear roll, or other stat bonus. You can also ask in plain language, like “My passive goes from 20 to 70 CDMG. Is that better than gaining 5% ATK?” The agent compares the changes against your saved build.

The CLI accepts structured data and works offline with Node 24, without a dev server or API key. Run the examples from the repository root.

```sh
./lt help
./lt compare --demo '{"options":{"A":{"cdmg":50},"B":{"atk":"5%"}}}'
```

`--demo` uses the calculator's current example build for one command. It never creates or edits player data.

## Set up a character

Import a snapshot link or one build from a calculator JSON backup. Paste the full snapshot link in place of the example. The CLI decodes the fragment locally. A backup uses its active build unless you select another with `--from`.

```sh
./lt import 'https://example.org/#snapshot=v1.…' --name Main
./lt import - --from Archer --name Alt < backup.json
./lt list
./lt use Main
./lt show
./lt copy 'Boss test'
./lt show --build Main
```

Import, create and copy each select the new build. Names are unique ignoring case. `--build NAME` selects a build for a single operation. Site imports are copies. They preserve calculator inputs and clear A/B, with no access to browser storage or Jazz.

For an unbuffed character sheet, `create` needs all displayed stats and their multipliers. `./lt catalog` lists stat keys, classes, targets, settings and available buffs. These example numbers are illustrative.

```sh
./lt create - <<'JSON'
{
  "name": "Caster",
  "class": "Archmage",
  "focus": "magical",
  "settings": {"target":"sLv5","bossWeight":0.5},
  "stats": {
    "strength":[5549394,438], "attack":[58140,374], "critical":[8811,38],
    "minimum":[7300,34], "maximum":[7544,31], "static":[861135,105],
    "normalAdded":[1078171,13], "bossAdded":[1052579,14],
    "normalAmp":75.1, "bossAmp":60.8, "ratio":19, "back":929, "melee":340, "abnormal":92
  }
}
JSON
```

New sheets start with buffs off and the calculator's default settings unless overridden. A class applies its preset factors. Focus records which column the agent should read. It does not convert a physical sheet into a magical one.

## Compare and follow up

```sh
./lt compare '{"options":{"left":{"cdmg":50},"right":{"atk":"5%"},"third":{"atk":[20,3],"max":40}}}'
./lt rerun '{"options":{"right":{"atk":"6%"}},"settings":{"bossWeight":1}}'
./lt last
./lt compare '{"options":{"net":{"atk":400,"cdmg":-30}}}'
./lt compare '{"totals":{"new sheet":{"atk":60350,"cdmg":[8930,39]}}}'
./lt equiv '{"cdmg":100}'
./lt equiv '{"percent":1}'
./lt equiv '{"delta":{"cdmg":50,"atk":"2%"}}'
```

- `options` holds labeled bonuses or signed changes. `totals` compares displayed values to the saved sheet. Use `[20,3]` to set both flat and multiplier components explicitly. Single values follow the tooltip rules below. Amp, ratio, back, melee and status have one value. Omitted bonus components are zero. Omitted total components retain their saved values.
- `ranking` is ordered by weighted buffed gain. `gainPct` is in percent. The engine weights normal and boss percentage gains individually, so dividing absolute average damage totals can give a different answer. `winners` handles display ties. `keepCurrent` means no option materially improves the weighted gain.
- Each build remembers its last comparison across processes. `rerun` keeps the other options, replaces each supplied label in full and merges settings. Pass `"id"` from `comparison.id` to guard against a different chat replacing the comparison. `last` recalculates using the checked-out engine.
- `equiv` gives the calculator's flat and multiplier alternatives for a given weighted gain, flat CDMG or signed change. The CLI checks the site's estimates against the forward damage calculation and refines them when needed. A dash marks an unavailable or unreachable change. Values are rounded to two decimals.

### Terror Knight live damage tests

For **Terror Knight only**, `$stats` and the CLI use estimates from live damage tests. These should be more accurate than the website's original formula for similar runs. The website can rank the same items differently because it gives these bonuses their full formula value.

| Live TK test | Bonus | Estimated flat CDMG |
| --- | --- | ---: |
| Nova, 50% normal and 50% boss | +6 Status Effect Damage | 1 |
| Fight Arena | +1% STR Ratio | 8.4 |

Enter both stats at their full values. For example, going from 34% to 35% STR Ratio adds one percentage point. STR Ratio and the regular STR multiplier are separate stats. The CLI checks each bonus against flat CDMG on the buffed build and only reduces its value if the formula puts it above the live estimate.

Status contributes only against normal enemies. For dungeons with more mobbing, the weighted estimate requires **at least 5 Status per flat CDMG**. That limit is provisional until tested with other dungeons and stronger builds.

```sh
./lt equiv '{"cdmg":1}'
./lt equiv '{"cdmg":1,"settings":{"bossWeight":0.4}}'
./lt equiv '{"delta":{"STR Ratio":"1%"}}'
```

When a discount applies, `statusEstimate.statusPerCdmg` reports Status per flat CDMG (`null` for bosses only), and `ratioEstimate.cdmgPerRatio` reports flat CDMG per STR Ratio point. Rankings, `gainPct` and equivalences use the estimates. Equips, `avgDamage`, combat power and site snapshots preserve the original stats.

## Tooltip labels

Use labels as written in the game, including **Final**. The CLI treats capitalization and common abbreviations alike. Explicit `[flat, multiplier]` pairs bypass wording. In a character sheet, enter the displayed value and the Additional Details multiplier as a pair.

| Input on an item | Calculator change |
| --- | --- |
| `"Critical Damage":"50%"` | +50 flat crit |
| `"final CDMG":"3%"` | +3 crit multiplier |
| `"Dual Max Damage":"10%"` | +10 flat maximum only |
| `"Damage":"20%"` or `"Dual Damage":20` | +20 flat minimum and +20 flat maximum |
| `"Final Minimum Damage":"2%"` | +2 minimum multiplier |
| `"Static Damage":2000` | +2,000 flat static |
| `"Dual Static Damage":"5%"` | +5 static multiplier |
| `"Lv. 1 Dual Static Damage":"1500%"` | +1,500 flat static |
| `"ATK":"5%"` | +5 attack multiplier |

Ordinary critical, minimum and maximum rolls add points regardless of a printed percent sign. Use Final for their multipliers. Use generic Damage as shorthand for a min/max gear roll only when the surrounding text supports that reading. For a desired overall damage increase use `equiv '{"percent":1}'` instead.

## Equipment and edits

```sh
./lt update '{"slots":{"gloves":{"cdmg":60,"atk":"3%"}}}'
./lt compare '{"slot":"gloves","options":{"A":{"cdmg":100},"B":{"atk":"5%","cdmg":40}}}'
./lt equip COMPARISON_ID B
./lt undo
./lt update '{"stats":{"attack":60000},"focus":"physical"}'
./lt update '{"delta":{"cdmg":20}}'
./lt update '{"slots":{"gloves":null}}'
```

Recording a slot only remembers item lines already included in your totals. Supply complete bonuses for the worn item and each replacement. For a one-off swap you can include `"current":{"cdmg":60,"atk":"3%"}` directly in `compare`. A slot without known current stats needs that field. Omit both `current` and `slot` for a net change.

`equip` requires the comparison ID and original label. It applies the net change once and records the new item if a slot was specified. Temporary settings stay temporary. `update` patches displayed totals with `stats` or applies signed changes with `delta`. Refresh or clear obsolete slot records when replacing a character sheet. Each edit clears the last comparison. `undo` restores up to ten earlier versions per build.

## Settings and buffs

Use `class`, `settings` and `buffs` temporarily with `compare`, `rerun` or `equiv`. Use `update` to save them. Weights run from 0 to 1. Buff selections accept `"none"`, `"default"`, a list of tiers to enable from a cleared selection, or a patch to the saved selection. Use `"None"` to clear a single choice group.

```sh
./lt rerun '{"settings":{"target":"7k"},"buffs":"none"}'
./lt update '{"buffs":["Minimal","Midterm","Maxed"]}'
./lt update '{"buffs":{"Minimal":{"Food":"Fried Eel","single":{"Richiring":false}}}}'
```

## Portability and maintenance

```sh
./lt backup > main.json
./lt snapshot
./lt snapshot '{"last":true,"url":"https://example.org/"}'
./lt snapshot '{"labels":["right","left"]}'
```

`snapshot` emits a fragment by default. Provide a calculator `url` or set `LTDC_SITE_URL` for a full link. The site accepts two alternatives. Use `labels` to select their A/B order. Snapshots and backups contain calculator data, so share them only with intended readers. The site formats exclude slot memory, history, focus and CLI comparison metadata.

Each checkout keeps its library in `.ltdc/builds.json` beside the `lt` script, even when you run it from another directory. Git ignores `.ltdc/`. Copy the file outside the checkout for a complete backup before deleting the checkout or running `git clean -fdx`. Set `LTDC_HOME` to use another directory.

To migrate an older library, copy `$XDG_DATA_HOME/lt-damage-calculator/builds.json` (usually `~/.local/share/lt-damage-calculator/builds.json`) into `.ltdc/` once, if the destination is empty. Run `./lt list` to check the active build. The CLI leaves the old file untouched.

A forcibly stopped write can leave `builds.json.lock`. Remove the lock only after confirming that no CLI writer is running.

The CLI imports the same model, formulas, buffs, targets and snapshot code as the site. It warns when the saved formula revision differs. Saved factors stay unchanged until the class is reapplied. To verify after an update, run `node --import ./cli/register.mjs --test cli/*.test.ts` and, with development dependencies installed, `./node_modules/.bin/tsc -p cli`.
