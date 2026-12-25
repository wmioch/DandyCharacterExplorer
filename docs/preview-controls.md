# Local preview controls

The September 22 controls below were approved for release after the Waxwell portrait correction. The reusable local preview remains isolated from production feedback. The October 16 Flower candidate has its own release boundary.

## Gumballs observed result

With Boxten selected, add Gumballs under Items. Use Enter or Space on the focused Gumballs tile to add or remove it. In **State Toggles** below **Team Abilities**, leave **Observed Gumballs result** clear to keep base stats. Select **Movement Speed** for 16.5 Walk and 27.5 Run, **Max Stamina** for 165, or **Skill Check** for 35% Chance, 165 Size, and unchanged Amount 2. The other choices affect only Stealth or Extraction. Select **Remove Gumballs** or remove it from Items. Adding it again resets the selection. Use Machine Stats calculation details to check that a selected Extraction roll ends after five seconds, or nine with Glazed Fondant Bag.

The snapshot represents one observed use. The Explorer neither rolls a random result nor combines multiple Gumballs uses. Sources checked November 22. [Items revision 280510](https://dandys-world-robloxhorror.fandom.com/wiki/Items?oldid=280510) · [Multipliers revision 278271](https://dandys-world-robloxhorror.fandom.com/wiki/Multipliers?oldid=278271) · [Glazed Fondant Bag revision 280375](https://dandys-world-robloxhorror.fandom.com/wiki/Glazed_Fondant_Bag?oldid=280375)

## Star Pillow extraction

Equip Star Pillow with Poppy and no other effects. Stamina Regeneration reads 2.4/s. Select **Extracting or rewiring** in **State Toggles** below **Team Abilities** to see 4.8/s, then clear it to return to 2.4/s. Select it again, unequip Star Pillow and equip it again. The checkbox starts clear. Select the same checkbox while comparing a Labs Rewire panel. Both activities use the same regeneration bonus.

The standalone bonus follows the [Star Pillow wiki entry](https://dandys-world-robloxhorror.fandom.com/wiki/Star_Pillow?oldid=284913). Astro’s range and pillow pickup bonuses remain outside this control. The Astro and Whispering Flower combination is still under source review.

## Whispering Flower inventory

`PREVIEW-SRC-WHISPERING-FLOWER-INVENTORY` has an isolated candidate on `codex/flower-inventory-review-20261016`, based on main without the unrelated Gumballs, Alarm/Pull Toy, random-outcome, custom-content or Soul Shield bundles. The reusable preview remains separate; publication still requires named-feature approval.

Equip Flower as Boxten. Items held starts at zero: select 0, 1 and 3 to see 2.4/s, 2.8/s and 3.5/s regeneration (underlying 2.4, 2.76 and 3.48). Select a consumed Item effect: the held count and Flower bonus stay unchanged. Remove and reselect Flower: it toggles once, has no tile count badge and preserves the three-item snapshot. Select Bassie and choose four items: 3.8/s (underlying3.84); switch to Boxten: count clamps to three and the fourth option is disabled. Machine calculation clones retain this inventory value.

The selector is a manual snapshot: gifts, drops, theft and consumption are not tracked automatically. The same per-held-item bonus applies once; duplicate Flower stacking is not established. Waxwell with three items retains intrinsic Tired II while Ignite is off (underlying1.74/s), and Ignite on gives3.48/s. Astro/Star Pillow/Flower compound stacking remains disputed and is not verified by these standalone checks.

Source scopes checked October16: [Whispering Flower254343](https://dandys-world-robloxhorror.fandom.com/wiki/Whispering_Flower?oldid=254343), August8, states15% per held item and Bassie's60% four-item bonus; [Bassie269067](https://dandys-world-robloxhorror.fandom.com/wiki/Bassie?oldid=269067), October14, retains the extra-slot passive. Current unchanged source revisions do not imply fresh in-game measurement.

## Current preview controls (September 22)

- Reel In and Problem Solver use independent white, checkbox-sized counters. Left click increments, right click decrements; keyboard +/Up and -/Down are also supported. Zero is off, maximum 25. Changing Toon resets player ability counters. The shared completed-machine input is removed.
- Finn retains the existing 35% per-stack movement modifier. The wiki Changelog for June12,2026 (0.22.1), rechecked September22, explicitly records the increase from33% to35%; the older Multipliers value is superseded. This resolves the multiplier discrepancy, not separate star-rating questions.
- Razzle & Dazzle's existing floor choice gates Clown Horn/Ribbon Spool. For other Toons either or both gives one 10% movement modifier. There is no separate floor selector.
- Vanity Mirror leaves normal FINAL speeds unchanged and adds bracketed Panic values. Normal Twisted comparisons use normal player speeds; both Panic columns use Panic player speeds. Sorting preserves this behavior.
- Cards & Debuffs share one tab after Twisted Speed and Machine Stats. Left/right click increases/decreases debuff levels, displayed as 0/I/II/III. Symbols are typographic interface icons. Applied levels are constant snapshots; automatic expiry and simultaneous-source stacking are not simulated.
- Cards show actual faces for Tech Savvy, Well-Paced, Endurance, TIME’S UP and Suppression. Click to toggle each once. Source borders are cropped consistently, then every card receives the same complete white CSS frame. Artwork provenance is in `assets/images/cards/SOURCES.md`. Tech Savvy reduces machine work by five units. TIME’S UP adds 50 stamina after earning its floor reward. Suppression selects existing suppressed Panic speeds. See [card-scope.md](card-scope.md) for all 23 reviewed card names.
- Advanced turns green and enables in-place BASE editing. Invalid values are rejected; empty fields restore defaults. Disabling asks for confirmation: Cancel preserves mode and custom numbers; OK clears them. Changing Toon or reloading clears overrides. The first activation shows tutorial slide six, immediately before Feedback.
- Dandy and Dyle have pale red portraits, a DEV badge and developer-only descriptions. They have five stars in every stat and 99 internal health (displayed compactly as heart × 99). Sources distinguish this from the game's three visible hearts. Their passives have no invented stat effect.

## Alarm and Pull Toy

Select Boxten with no other buffs. Alarm keeps normal Walk and Run at 15/25 and shows (18.75)/(31.25) for the first ten seconds of Panic. Equip Vanity Mirror and remove Alarm to compare the rest of Panic with Vanity Mirror's Run bonus still active. Pull Toy gives [18.75]/[31.25] for the first ten seconds of the floor and adds the Start 10s column to Twisted Speed. Equip both trinkets to see the floor-opening and opening Panic values side by side. Sort by name and speed and toggle Suppression. Start 10s stays visible until Pull Toy is removed. These are static comparisons.

The [Alarm entry](https://dandys-world-robloxhorror.fandom.com/wiki/Alarm?oldid=259672) and [Pull Toy entry](https://dandys-world-robloxhorror.fandom.com/wiki/Pull_Toy?oldid=268016) document the 25% Walk and Run bonuses and their ten-second durations.

## Twisted Connie and Squirm

Open Twisted Speed and sort by name to find Connie and Squirm. Both rows show neutral N/A. Hover a speed cell for Connie’s possessed-Machine attack or Squirm’s ceiling grab. Squirm uses the [game render](https://dandys-world-robloxhorror.fandom.com/wiki/File:Twisted_Squirm_Render.png). Sort by speed, change Toon and toggle Suppression to confirm the visible cells keep their explanations. Waxwell retains its own avoidance tooltip, and numeric chase comparisons remain available for other Twisteds. The table compares chase speeds; Connie’s roaming speed and Squirm’s relocation have no comparison value.

## Twisted Dyle maximum-speed tooltip

Twisted profile notes also appear on other records. Hover Glisten's name, portrait and speed cells: his24.0 Normal,28.8 Panic and27.6 suppressed chase comparisons are qualified as enraged; he cannot attack while passive. Gourdy's existing notes qualify his enraged profile and stationary passive state. Change Toon, toggle Suppression and sort the table; the visible speed-cell qualification should persist. This does not add passive-state controls or change speeds.

Hover Dyle's name, portrait and each visible speed cell: the tooltip identifies these as his highest speeds. The comparison remains 40.0 Normal, 48.0 Panic and 46.0 Panic + Suppression. Change Toon, toggle Suppression and sort the table in both directions; the qualification should remain on the visible cells. His lower-speed profile and accelerating meter are not simulated. The stored suppressed walking value remains unchanged while source precision is disputed.

## Negative Stealth modifier color

Select Shrimpo with no effects, then select one Stealth Candy. MOD remains +25%, FINAL remains the existing -123.8 display, and MOD should be red because Stealth became more negative. Remove the candy: MOD returns to a neutral dash. Select Coal instead: the existing -10% modifier should be green because its result is less negative; Walk and Run penalties remain red. On Poppy, Stealth Candy's +25% should remain green. This changes color only, not the percentage or stat calculation.

## Manual review

1. Boxten, Clown Horn + Ribbon Spool: 16.5 walk / 27.5 run, not 18.2 / 30.3. Remove either: unchanged. Razzle & Dazzle: only the trinket matching his selected floor applies.
2. Boxten + only Vanity Mirror: normal run 25.0 with (32.5) Panic. Normal Twisted colors should remain unchanged; Panic columns should reflect the faster player. Sort both ways and verify again.
3. Finn/Shelly: counter starts 0; left clicks apply successive existing passive multipliers, right clicks remove them. Verify clamping at both 0 and 25 and unchanged control dimensions.
4. Poppy: Slow II gives displayed 11.3/18.8; Tired II gives 1.2/s; Confused I gives extraction 0.75; Illness III gives skill-check size 75. Right click down to zero. Ribecca disables and ignores applied debuffs while retaining trinket drawbacks.
5. Enable Advanced: first activation opens its slide, subsequent activations do not. Change Poppy's base walk to18; Dog Plush gives19.8. Click Advanced then Cancel: edited values and green mode remain. Click again then OK: defaults return. Reject fractional hearts and chance over100. Other tutorial slides remain reachable.
6. Poppy: Tech Savvy changes base machine time45→40s. Well-Paced plus Endurance gives170 stamina; TIME’S UP alone gives200 and all three stamina cards give220. Suppression changes Twisted Poppy Panic21.6 to20.7 and hides the duplicate reference column; deselect to restore the three original columns. Repeat after sorting and with Vanity Mirror. All five cards show their own artwork with complete, consistent white frames.
7. Dandy/Dyle: correct portraits, pale red background, DEV label, 20/30 speed,200 stamina,20 stealth,1.5 extraction,3 skill-check amount and250 size. Health shows99 without overflowing the table.

Validation is limited to manual source/diff inspection, JSON parsing and `git diff --check`, per repository instructions. No builds, tests, lint or automated browser checks.

The preview changes share calculation/UI plumbing with earlier preview commits. Release only explicitly approved features; isolate unapproved changes if the approved set is smaller than the complete preview.

## Developer Toon evidence and assets

Checked 2026-09-21; publication dates are not established:

- https://dandys-world-robloxhorror.fandom.com/wiki/Statistics — all-five-star spread,99 internal health with three visible hearts.
- https://dandys-world-robloxhorror.fandom.com/wiki/Health —99 hearts for both developer Toons.
- https://dandys-world-robloxhorror.fandom.com/wiki/Abilities — passive names and description.
- https://dandysworld.org/toons/dandy and https://dandysworld.org/toons/dyle — individual numeric stat tables. The three-heart summary is a display value, not the internal health value established above.
- Portraits: https://dandysworld.org/wiki/images/toons/dandy-render.webp and https://dandysworld.org/wiki/images/toons/dyle-render.webp. Downloaded unchanged and visually identified; original artwork belongs to its rights holders, including BlushCrunch Studio, and is not CC0.

## Waxwell — APP-SRC-WAXWELL-IGNITED-TRAIL

The core Toon bundle includes the sourced portrait and stats, permanent Tired II and the standard Ignite checkbox. The user controls activation manually.

- Select Waxwell:20/30 movement,100 stamina,5 stealth,0.85 extraction,3 skill-check amount,250 size,3 hearts. Unbuffed regeneration is1.2/s due to intrinsic Tired II.
- Toggle Ignite on: regeneration becomes2.4/s and intrinsic Tired II becomes0. Toggle off:1.2/s and Tired II return. Change Toon and return: Ignite starts off.
- Add teammate Waxwell to another Toon: no Team Abilities checkbox or cooldown control appears. Cooldown statistics are explicitly deferred by the user. All previous Waxwell time and cooldown controls are removed.
- Additional selected Tired sources remain unsupported; his debuff icon reflects the checkbox-controlled intrinsic state rather than a combined effective level. Stamina Candy still applies its separate +50% regeneration modifier: with Ignite off,1.2/s becomes1.8/s, while the intrinsic icon stays II. Machine estimates use the same selected stat snapshot.

The Candy interaction was rechecked October3 against [Status Effects revision265604](https://dandys-world-robloxhorror.fandom.com/wiki/Status_Effects?oldid=265604), dated October2,2026. Its Trivia describes Waxwell with Stamina Candy as Tired I; the app's rate agrees, while the icon intentionally reports intrinsic fatigue. This does not add other Tired sources or time the Candy's expiry.

Sources rechecked2026-09-21: https://wikiwiki.jp/dandys-world/Waxwell and https://bloxodes.com/articles/dandys-world-waxwell-toon-guide (updated2026-08-19). Portrait updated September 23: https://media.bloxodes.com/wiki/5569032992/toons/waxwell-9b8f2561ea5d2304.webp, labelled at https://bloxodes.com/wiki/dandys-world/toons. Downloaded unchanged and visually inspected: square transparent head portrait matches the other Toon render portraits, replacing the full-body screenshot. Original artwork belongs to its rights holders; not CC0.

Twisted Waxwell is listed with neutral N/A chase values because his research description says he avoids Toons. Unverified roaming values remain null, not zero. Speed sorting places him after numeric rows; name sorting remains available. Check that his sourced portrait appears. Research description checked September 22 at https://wikiwiki.jp/dandys-world/ツイステッド, corroborated by https://bloxguidesgg.com/games/dandys-world/toons/waxwell (synced August 14). The portrait was downloaded unchanged from the labelled September 2 reference at https://bloxodes.com/wiki/dandys-world/twisteds via https://media.bloxodes.com/wiki/5569032992/twisteds/twisted-waxwell-d4de6f68c264d531.webp and visually inspected. Original game artwork belongs to its rights holders; not CC0. That guide lists roaming states, but its lit Suppression value is inconsistent; those numeric values are not implemented without verification.

Cherished Blanket is intentionally absent from visible trinkets because it affects no currently displayed stat.

## Local custom content — PREVIEW-FB75-CUSTOM-CONTENT

The footer's **Custom Content** button opens a JSON template editor for Toons, Trinkets, percentage buffs and Twisteds. Definitions stay in this browser and refresh the Explorer after saving, editing or deleting. Custom records use letter placeholders and independent IDs. **Custom Buffs** appears below **Team Abilities** after creating a buff. Reload a stale tab before modifying definitions saved from another tab.

Unreadable saved JSON or a malformed saved collection blocks saves and deletion, preserving the stored content until it is repaired. Individual invalid definitions remain stored but are excluded from the loaded list.

Toons accept bounded numeric base stats, separate 1–5 star ratings and up to two simple active/passive percentage abilities. Supported ability targets are Movement Speed, Extraction Speed, Skill Check Chance and Stamina Regeneration; skill-check size follows the authored skill-check star rating. Trinkets accept up to three supported stat effects and optional stacking; flat decreases are limited to Stealth. Buffs are independently toggled percentage modifiers, included in both player and machine snapshots. Twisteds accept Normal, Panic and Panic + Suppression walk/run values. Images, arbitrary mechanic scripting, teammate effects, imported external files and cloud sharing are outside this initial editor scope.

Manual checks:

1. Open Custom Content, choose Toons and save the template. Select My Toon in the grid: base values match the template; its active ability changes 15/25 speeds to 16.5/27.5 when checked. Refresh and confirm the definition persists. Built-in Boxten remains available.
2. Create the default My Trinket, select Poppy and equip it: movement rises by 10%. Edit its name/value, save and confirm the updated local definition appears. Deleting it removes only that custom record.
3. Create My Buff and check its new Custom Buffs checkbox: movement rises by 10%. Uncheck to restore. For a custom Extraction Speed buff, verify Machine Stats also changes; refreshing retains the definition but resets its selection.
4. Create the default custom Twisted: its row shows 20/24/23 Run values and a letter placeholder. Sort by name and speed. Edit/delete it and confirm game Twisteds remain unchanged.
5. Enter malformed JSON, a chance above 1, a fractional heart value, an unsupported effect target or a negative flat stamina effect: saving reports a useful error and does not refresh or replace the last saved definition. Existing local definitions remain intact.
6. If a saved collection is unreadable while another valid definition is listed, trying to save or delete reports the preservation error. Neither action rewrites the stored content.

The starter templates demonstrate the supported fields with example values. For extreme settings, Machine Stats can report that the average forecast is unavailable while keeping Base Time available when finite.

To check a flat Stealth effect, create a Trinket with one effect: `{"targetStat":"stealth","value":10,"applicationType":"additive"}`. Brightney shows BASE 0, a dash in MOD and FINAL 10. Poppy shows BASE 10, MOD +100% and FINAL 20.

## September 25 production correction: Bobette Festive Aura

When two Bobette teammates have Festive Aura selected, its 50% Stamina Regeneration and 25% Movement Speed team modifiers apply once. The explorer still represents a manually selected aura snapshot; it does not track proximity or the five-second lingering speed effect. Bobette's local two-heart value remains unchanged because public sources disagree about whether she now has three hearts.

Manual check: select Boxten as the player and add two Bobettes as teammates. Check one Festive Aura: Walk/Run becomes 18.75/31.25 and Stamina Regeneration becomes 3.6/s. Check the second: the values remain the same. Uncheck one: the remaining selected aura still applies. Uncheck both: values return to 15/25 and 2.4/s. Other team ability selections continue to apply normally.

Sources checked September 25: [Bobette Fandom revision 263138](https://dandys-world-robloxhorror.fandom.com/wiki/Bobette?oldid=263138) (revised September 20, 2026) explicitly says the effects cannot stack across multiple Bobettes. [Bobette's guide](https://www.dandysworld.org/toons/bobette) supports the individual 50% and 25% effects. The guide claims three hearts, while current [Fandom Health](https://dandys-world-robloxhorror.fandom.com/wiki/Health) and [Statistics](https://dandys-world-robloxhorror.fandom.com/wiki/Statistics) say Main Toons have two, so no health edit was made.

## Bounded corrections — September27

Manual checks: Poppy with SlowII and ConfusedI uses Eject Button: Slow clears, Confused remains, speed40/50. Removing the item gives15/25 without restoring Slow; later Slow selections still apply. At the item cap, an unaccepted extra click does not clear Slow.

Poppy with no other effects at0% Great Rate: Average Time equals Base Time52.9s and successful checks0. Stress Ball receives no successful-check stacks;100% restores the expected-value improvement.

Eclipse Blackout off/on:150/240 capacity and17.5/27.5 versus21/33 speeds. With Blackout on, Cooler alone gives320 capacity. Well-Paced, Endurance and an earned TIME'S UP reward, without trinkets, give352. Cooler plus Friendship Bracelet with eight living Toons and no cards gives384; adding all three stamina cards gives496. Clear the preceding effects before editing the Advanced base to100, which gives160 with Blackout on.

Twisted Soulvester Normal/Panic/Suppression Walk/Run:8/16,9.6/19.2,9.2/18.4. Twisted Dyle maximum values:22.5/40,27/48,25.88/46. Check sorting and Suppression columns. No new acceleration, roaming-state or live timer model is introduced.

Currency descriptions retain base5, with10 only during the respective event's active2x bonus. These pickups remain outside player-stat effects; the data does not assert an active event today.

Select Goob and inspect Hug!: it now states that the pulled Toon is protected during the pull, while retaining direct line of sight and the 30-second cooldown. This is description-only behavior; the explorer does not simulate the pull or protection. The [Goob wiki revision 263078](https://dandys-world-robloxhorror.fandom.com/wiki/Goob?oldid=263078) (September 20) and [Goob guide](https://www.dandysworld.org/toons/goob), checked September 27, both support this detail.

Sources checked September27: [Eclipse revision263654](https://dandys-world-robloxhorror.fandom.com/wiki/Eclipse?oldid=263654) (September24); [Twisted Soulvester revision250928](https://dandys-world-robloxhorror.fandom.com/wiki/Twisted_Soulvester?oldid=250928) (July16); [Twisted Dyle revision264128](https://dandys-world-robloxhorror.fandom.com/wiki/Twisted_Dyle?oldid=264128) (September25); [Items revision264293](https://dandys-world-robloxhorror.fandom.com/wiki/Items?oldid=264293) (September26). Ornament/Pumpkin descriptions additionally follow their dedicated currency pages checked September27. The0% correction follows the valid slider input through the existing state clone; it changes no game value.

## Astro and Nap Time

1. Select Astro. Stamina reads 125, Extraction Speed reads 1.20, and Well Rested gives 3.6 Stamina Regeneration per second.
2. Select Poppy, add two Astros to the team, and check Nap Time under Team Abilities. The single checkbox represents one received pulse. Regeneration rises from 2.4/s to 3.6/s, while maximum Stamina stays at 150.
3. Uncheck Nap Time or clear the team. Regeneration returns to 2.4/s. The checkbox models the ten-second buff while active. Current Stamina, range, and pillow pickups are explained in the ability text.
4. In Twisted Speed, inspect Twisted Astro's standard-chase tooltip and Twisted Dandy's Labs cover-limit tooltip.

### Recommended trinkets

Choose **Recommended** in the trinket filter. Select another player Toon to refresh the pair and its trade-off. Equip either tile normally. Switch to **All Trinkets** to see the whole collection again. Filtering never changes equipment.

These are starter builds drawn from the strategy sections of the [Toon entries](https://dandys-world-robloxhorror.fandom.com/wiki/Toons) and the supported [trinket effects](https://dandys-world-robloxhorror.fandom.com/wiki/Trinkets). Dandy and Dyle have illustrative Explorer builds. Custom Toons have no preset. The suggestions stay fixed when you change team, items or custom stats.

### Twisted chase speed

In Twisted Speed or Twisted Group, enter the total percentage change and choose Slower or Faster. For example, 9% slower takes Astro from 19 to 17.29. Enter a decimal percentage such as 2.5 for 2.5%. The adjustment applies once to each chase profile, including custom Twisteds, Panic and suppressed Panic. It leaves patrol speeds, non-chasers and player stats alone. Card stacking and cornering are manual scenarios. Adjusted values display up to three decimals. Reset restores the original speeds and retains your group.

### Lab cards

In Cards & Debuffs, expand a category and choose currently active effects. On Boxten, Fast Feet changes Walk from 15 to 16.2 and Pop Quiz raises chance from 25% to 30%. Clear Lab cards restores manual chase and leaves ordinary cards alone. TIME’S UP excludes Lab cards. Select remaining Head Start seconds for the machine forecast. Set conditions, streaks and lost temporary Hearts manually. Item and chase comparisons each represent one card, without automated pickups or enemy behavior. Gold Star is excluded because its value table and gameplay note disagree. Don’t Panic remains excluded pending a clear Panic formula.

[Card descriptions and item tables](https://dandys-world-robloxhorror.fandom.com/wiki/Cards?oldid=294191)
