# Gates of Biringan — Master Spec (Baseline v2.1)

Dec 1, 2026 · @Chief Alta

## 1. Status and precedence

This is the master specification (SPEC.md) for Gates of Biringan, baseline v2.1. It incorporates the director's final decisions D1–D12; Phase 0 may begin once the director approves.

- **Precedence:** this spec overrides v1 wherever they differ; v1 stands for anything not covered here. Approved decisions are never reopened.
- **Companion records:** Decisions (DECISIONS.md), Roster and Risk register (RISK\_REGISTER.md) are tabs of this doc. DEVLOG.md, CHANGELOG.md, ART\_BIBLE.md and TEST\_PLANS.md are created in the repo at Phase 0 (§6.11).
- **Labels:** \[Approved — Dn\] = decided; \[Clarification\] = fills a gap without changing intent; \[Pending — Un\] = open, and the stated default applies until decided.
- **Blockers:** Claude Code reports what is blocked, why, the options, a recommendation and each option's impact, then waits for the director whenever design or scope would change.
- **Verification levels:** every report marks each feature Implemented, Automated tested, Browser tested, Device tested (Redmi 14C) or Not yet verified. Writing code is not completion.

## 2. Design gaps resolved in review

The review found fourteen gaps in v1. Eleven are now closed by approved decisions or clarifications, two were superseded by the roster and release plan, and one remains open (G3 → U3).

| # | v1 location | Gap | Resolution | Status |
| --- | --- | --- | --- | --- |
| G1 | §10 vs §15 | In-battle gold recruitment vs. campaign recruitment queues | Army roster = battle reserve; deploy with Command (§4) | Approved — D1 |
| G2 | §9, §24 | No autoresolve | Same simulation as manual battles, run headless (§4.4) | Approved |
| G3 | §9 | No step for battles triggered during AI/Aswang phases | Queue and resolve at turn start (§4.5) | Pending — U3 |
| G4 | §12 | Corruption both global and per-hex | Gate Corruption 0–100 + Taint 0–3 (§5.7) | Approved |
| G5 | §12 | No way to reduce corruption | Cleanse, Destroy Nest, Shrine, rites (§5.7) | Approved; C1 applied |
| G6 | §10, §13 | Food global or per army undefined | Shared faction stockpile (§5.4) | Approved |
| G7 | §10, §18 | Starvation morale undefined outside battle | Campaign Cohesion 0–100 (§5.4) | Approved |
| G8 | §8 vs §29 | Territory types vs. settlement types | Settlement tier separate from terrain | Clarification |
| G9 | §6 vs §16 | Faction rosters vs. shared roster | Five shared classes + Special slot (Roster tab) | Approved — D8 |
| G10 | §6 | Royal Command and War Council overlap | Moro trait → Veteran Corps | Approved — D9 |
| G11 | §22–23 vs §29 | Alliances needed but diplomacy excluded | War / Truce / Alliance, scripted offers | Approved — D10 |
| G12 | §29 | Four rosters of art needed for V1.0 | Release ladder: one playable faction in Release 0.5 | Superseded by release plan |
| G13 | §15 | Win conditions and battle length vague | Per-type win conditions; 3–6 min (§4.2) | Clarification |
| G14 | §7, §16 | No counter to flyers or spirits | Blessed tag on the Support class; air layer unscheduled | Superseded by roster; U2 |

**Also missing from v1, now specified in later sections:** campaign length and session-length targets (§5), day/night rule for Aswang night bonuses (§5), single-lane battlefield geometry and unit caps (§4), seeded randomness (§6), and where saves live on Android (§6).

## 3. Lore, history and cultural respect

The setting's strength is that it is anchored in real history and living cultures; that same anchoring means a few v1 choices need tightening so the game reads as made with care rather than borrowed.

### 3.1 Point of divergence \[Approved — D7\]

v1 places the Lapu-Lapu vs. Magellan confrontation on Biringan. Historically it was the Battle of Mactan, 27 April 1521, and Lapu-Lapu was a datu of Mactan. Moving it silently conflicts with v1's own rule "do not present fictional events as historical fact", because players will notice.

Recommended framing (keeps every v1 story beat):

1. History holds up to March 1521: the fleet reaches the Visayas.
2. **Divergence:** Magellan secretly detours to Biringan, the hidden city of Samar's folklore, breaches the Gates and takes a fragment of what he seeks.
3. History resumes, darkened: Magellan falls at Mactan to Lapu-Lapu's warriors, as in the record — but the Gates are already open.
4. Lapu-Lapu goes to Biringan to close what was opened, and is not seen again. His fate stays the central mystery.

The opening must state on screen that the game is alternate history and fantasy (D7).

### 3.2 Faction naming \[Approved — D8\]

| Faction | Naming rule |
| --- | --- |
| Cordillera Highland Alliance | Replaces "Ifugao Confederate" |
| Visayan Pintados | Display name kept; in-world, characters name themselves by island or datu. Playable faction for Release 0.5 |
| Moro Sultanate | Kept. Islam is a living faith: no religious caricature, no "juramentado" mechanics, no destruction of mosques as a gameplay action |
| Tagalog Rajahnate | Kept |
| Supernatural Forces | Name used for the enemy roster; "Aswang" remains the in-world umbrella term (U1) |

> **Official faction names (renamed).** The factions were officially renamed: Tagalog Rajahnate is now **The Kingdom of Lusong**, Visayan Pintado(s) **The Pintado Confederacy**, Moro Sultanate **The Sultanates of the South**, Cordillera Highland Alliance **The Highland Clans**; the Aswang keep the name **Aswang**. The table above is the original naming record and keeps its wording for the audit trail; the internal faction ids (`tagalog`, `pintado`, `moro`, `cordillera`, `aswang`) are unchanged. Everywhere else this spec uses the official names.

### 3.3 Unit names \[Approved — D8\]

- The director's roster (Roster tab) is authoritative and replaces all v1 and v2 placeholder names, including Headtaker Elite.
- Special slots stay undecided; no names or mechanics are invented for them.
- Babaylan is the Visayan Support unit, not a shared unit (C1, C2).
- Every name goes in the glossary with meaning and source tradition; names needing review first are flagged in the Roster tab.

### 3.4 Folklore usage \[Clarification\]

Aswang lore varies strongly by region (Capiz and the western Visayas are most associated with it). Treat each creature as "inspired by", document the source tradition in the Art Bible, and let regional variants differ rather than flattening them into one bestiary.

### 3.5 Biringan as a place \[Clarification\]

Biringan is the invisible city of the engkanto in Samar folklore — a far better fit for a sealed supernatural realm than a real province, and it removes any risk of casting real residents as cursed. Two consequences: (1) v1 §5 and §8 describe it as a "forbidden island"; v2 treats it as a hidden realm reached through Samar, shown on the campaign map as a veiled hex cluster off Samar that is revealed in Act V. (2) Magellan's first Philippine landfall in March 1521 was Homonhon, off Samar, which gives the divergence in §3.1 a natural, historically anchored route. Treat engkanto lore with the same "inspired by" care as the Aswang (§3.4).

### 3.6 Cultural and linguistic validation \[Approved — non-blocking\]

Names, costumes and lore are reviewed by people from each represented community (Tagalog, Visayan, Moro, Cordillera) before the content using them goes public, starting with Release 0.5. Validation never blocks prototype work; open flags are tracked in the Roster tab and risk R10.

## 4. Revised core loop: campaign ↔ battle

The army you build on the map is exactly the army you get in battle, and every soldier who dies there is gone from the map. That one rule makes campaign decisions matter in battle and battle play matter on the campaign, and it removes the double-economy in v1. \[Approved — D1\]

### 4.1 Soldiers, not abstract units

- One campaign "unit" = one soldier figure on the battlefield (Stick War readability). An army holds up to **24 soldiers** plus its commander (config: `army.maxSoldiers`).
- Settlements recruit soldiers into a queue (1 turn for basic, 2 for elite). Finished soldiers join the settlement garrison; an army in that hex absorbs them.
- Soldiers carry XP and veterancy (0–3 chevrons) between battles. This feeds the Moro trait and gives losses emotional weight.

### 4.2 Inside the battle

| Element | Rule | Default (config) |
| --- | --- | --- |
| Field | Single horizontal lane, 3 screens wide; camera pans, minimap strip at top | 2400 × 540 world units |
| Reserve | The attacking army's soldiers wait in the staging area at the player base | All soldiers start in reserve |
| Command | Battle-only resource spent to deploy; regenerates over time. Replaces v1's in-battle gold | Start 4, +1 per 3 s, cap 10 |
| Deploy cost | Per archetype | Infantry 1, Spearman 1, Archer 1, Heavy 3, Support 2 |
| Emergency Levy | Defense battles at an owned settlement only: spend campaign gold for militia who disband afterward | 40 gold each, max 6 |
| On-field cap | Soldiers per side on screen at once (performance) | 30 |
| Commands | HOLD / ADVANCE / RETREAT apply to all deployed soldiers; a per-archetype override is a Phase 2 stretch | — |
| Commander | Deploys free; one active ability on cooldown | 45 s cooldown |
| Withdraw | Ends the battle: soldiers within 300 units of your base escape, others each have a 50% loss chance; army retreats to an adjacent owned hex | — |
| Length target | Typical field battle | 3–6 minutes |

**Win conditions \[Clarification\]:** Field — enemy reserve empty and no enemy on field, or enemy army morale Broken. Siege — enemy stronghold HP to 0. Defense — survive N waves or a timer while base HP > 0. Escort — protected target reaches the right edge alive. Loss — the mirror of each.

**Supernatural side:** no Command economy. A monster army has a Brood budget; the Aswang AI spends it in waves whose size scales with Frenzy and night. This is how "mechanically different" (v1 §19) is achieved in battle.

### 4.3 Writing results back to the campaign

After every battle (fought or autoresolved) the result object updates: soldiers killed (removed), survivors' XP, commander XP and wound roll, army Cohesion (+10 win, −20 loss, −10 withdraw), territory ownership, and loot gold. The results screen (v1 §21) shows exactly these numbers.

### 4.4 Autoresolve \[Approved\]

The battle simulation runs headless, without Phaser, at fixed timestep and seeded RNG. Autoresolve = the same sim with both sides driven by the battle AI, capped at 10 simulated minutes. Consequences:

- AI-vs-AI and Aswang-vs-AI fights resolve in milliseconds with the real rules, so there is no separate formula to balance.
- The player may autoresolve any non-story battle. Results match what the AI would do, so playing manually is usually better but never required.
- The same harness powers balance testing: run 1,000 seeded battles and compare win rates (§6).

### 4.5 Turn order v2 \[Autosave approved; pending-battle step Pending — U3\]

v1's ten steps are kept in order. Two steps are added, marked ★:

1. ★ **Resolve pending battles** — attacks on the player queued during the last AI/Aswang phases are fought or autoresolved now, before the player acts.
2. Player actions (attacks the player starts are fought immediately).
3. Income collection.
4. Army food consumption.
5. Recruitment completion.
6. Building and upgrade completion.
7. AI faction actions (AI-vs-AI autoresolves; attacks on the player are queued).
8. Aswang movement and attacks (same rule).
9. Corruption spread.
10. Campaign events.
11. ★ **Autosave** (rolling 3 slots).
12. New player turn.

Queuing attacks avoids pausing the AI phase mid-loop to open a battle scene, which would be the most fragile code in the project.

## 5. Revised systems, with starting numbers

Every number below is a first-pass default that lives in `src/data/*.json`, never in code; the point is to give Claude Code a coherent starting economy instead of v1's placeholders, which did not fit together (10 food upkeep per soldier vs. 50 food per village would need five villages per army).

### 5.1 Pacing targets \[Clarification\]

| Target | Value |
| --- | --- |
| Campaign map | Prototype and Release 0.5: 12 hexes. Full campaign: \~30 hexes (25–35 band) |
| Full campaign | 50–70 turns, 6–10 hours |
| One campaign turn on mobile | ≤ 90 seconds of player input |
| One field battle | 3–6 minutes |
| Mobile play session | 15–20 minutes = one battle + 3–5 turns; the game must be resumable at any turn boundary |

### 5.2 Unit classes \[Approved — D8\]

Five shared classes carry all combat stats; the sixth slot, Special, is reserved and undecided. Each faction unit is a class + a modifier block + its own name, ability and art (Roster tab). Armor is flat reduction per hit, minimum 1 damage.

| Class | HP | Dmg | Atk/s | Move | Range | Armor | Gold | Food/turn | Deploy | Tags |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Infantry | 100 | 10 | 1.0 | 45 | 24 | 0 | 40 | 2 | 1 | melee |
| Spearman | 110 | 9 | 0.9 | 40 | 40 | 1 | 50 | 2 | 1 | ×2 vs Large |
| Archer | 60 | 8 | 0.8 | 45 | 320 | 0 | 55 | 2 | 1 | ranged, ×0.5 in melee |
| Heavy | 260 | 24 | 0.6 | 28 | 28 | 4 | 140 | 4 | 3 | cleaves 2 |
| Support | 70 | 12 | 0.7 | 40 | 160 | 0 | 90 | 2 | 2 | Blessed, −Terror, faction ability (Babaylan: heals 6 HP/s in 120 radius) |

| Enemy unit | Class | Starting stats | First built |
| --- | --- | --- | --- |
| Balbal | Infantry | HP 90, Dmg 12, 1.2/s, Move 60, Armor 0; Frenzy | Phase 1 (as D5's Aswang, U1) |
| Kapre | Encounter unit outside the six slots (U1) | HP 600, Dmg 40, 0.5/s, Move 25, Armor 3; Large, Terror, cleaves 3 | Phase 1 |
| Pasatsat | Archer | Class defaults + Frenzy; tuned when scheduled | Release 0.8 |
| Tikbalang | Spearman | Class defaults + Frenzy (C8) | Release 0.8 |
| Kumao | Heavy | Class defaults + Frenzy | Release 0.8 |
| Mambabarang | Support | Class defaults; ability designed when scheduled | Release 0.8 |

**Phase 1 enemies \[Approved — D5; mapping Pending — U1\]:** D5 names Aswang and Kapre, but the enemy roster's Infantry is Balbal and Kapre is not a roster unit. Until U1 is decided, Balbal stands in as D5's Aswang and Kapre is an encounter unit. Manananggal, Tiyanak and Wraith from v1 are unscheduled (U2), so the air layer is deferred (C7).

### 5.3 Factions \[Approved — D8, D9\]

| Faction | Trait (battle) | Trait (campaign) | Cost of the trait |
| --- | --- | --- | --- |
| The Kingdom of Lusong | **Royal Command:** soldiers within 200 units of the commander deal +15% damage and cannot drop below Shaken | +1 recruitment slot in Towns | No unit above Heavy tier except Rajah's Guard (max 4) |
| The Pintado Confederacy | **Blood Momentum:** each kill +1 Momentum (max 10); each point +3% attack and move speed; −1 per 4 s without a kill | +1 movement the turn after a victory | −10% HP on all soldiers |
| The Sultanates of the South | **Veteran Corps** (replaces War Council): soldiers gain XP 50% faster; recruits from Towns start at 1 chevron (+8% HP and damage per chevron) | Captured commanders ransom at half cost | +20% recruit cost, +1 turn recruit time |
| The Highland Clans | **Homeland Advantage:** in Forest/Mountain hexes +2 armor and 2 free hidden ambushers at battle start | Fortress in Mountain hexes: +50% base HP | −1 movement on Plains; no pursuit bonus after victories |

Unit names per faction are in the Roster tab. Traits are data-driven and tunable; only Blood Momentum (Visayan) is needed for Release 0.5.

### 5.4 Economy \[Approved — Gold and Food only\]

- **Food is one faction-wide stockpile.** Armies in or adjacent to owned territory draw from it; outside supply they consume carried supply (3 turns).
- **Starvation:** each turn an army cannot be fed, its Cohesion drops 15. At 0 Cohesion it loses 10% of soldiers per turn (rounded up). Never instant destruction (v1 §10).
- **Cohesion (0–100)** is the campaign-side army morale. It sets the starting value of the battle morale bar and recovers +10/turn in supply.

| Source | Gold/turn | Food/turn | Notes |
| --- | --- | --- | --- |
| Village | 20 | 50 | Recruits Infantry, Spear, Archer |
| Town | 75 | 25 | + Heavy, Babaylan; 2 building slots |
| Fortress | 30 | 10 | 6 free garrison soldiers in defense; + Heavy |
| Coast terrain (port) | +40 | +10 | Modifier on any settlement |
| Rice Fields L1/L2/L3 | — | +40 / +80 / +120 | 80 / 160 / 320 gold; 2 / 3 / 4 turns |
| Marketplace L1/L2/L3 | +40 / +80 / +120 | — | 100 / 200 / 400 gold; 2 / 3 / 4 turns |
| Fortifications L1/L2/L3 | — | — | Base HP +25 / +50 / +100%; adds a wall in defense battles; 120 / 240 / 480 gold |

Forge and iron stay out of V1.0, as v1 already allows.

### 5.5 Battle morale and Frenzy \[Clarification\]

Morale is **one bar per side**, not per soldier — readable at a glance on a phone. Steady ≥ 50; Shaken 20–49 (−15% damage, −10% speed); Broken < 20 (soldiers under 50% HP flee to base, ADVANCE ignored). Changes: ally death −1, commander death −25, within a Terror monster's range −2/s, kill +1, Rally +20.

Aswang use **Frenzy (0–100)** instead: starts at 20 (50 at night), +5 per kill, decays 1/s. Every 25 Frenzy = +10% attack and move speed. At 100: immune to knockback. Monsters never flee; they can only be destroyed.

### 5.6 Day and night \[Approved default\]

Every third campaign turn is Night. At night: monster armies get +1 movement, battles start with Frenzy 50, and battles render with the night palette. This gives "night bonuses" (v1 §7) a rule the player can plan around.

### 5.7 Corruption \[Approved\]

- **Gate Corruption (global, 0–100)** drives the v1 §12 stage table unchanged. Gains: +1/turn from turn 5, +1 per 3 Tainted hexes, +5 when monsters take a settlement.
- **Taint (per hex, 0–3):** 1 = −25% income; 2 = −50% income and monster spawns; 3 = Cursed (Aswang-owned, contains a Nest). Spread: each Taint-3 hex has a 25% chance per turn to raise one neighbour by 1.
- **Counter-actions (G5):** Cleanse (army with a Support-class unit spends its turn in the hex: Taint −1); Destroy Nest (win a battle in a Cursed hex: Taint to 1, Gate Corruption −8); Shrine building (Town slot, 150 gold: Gate Corruption −0.5/turn, max 3 shrines); Rites events (story choices that trade gold or food for −5; "Babaylan rites" for the Visayans, named after each faction's Support unit elsewhere, C1).
- **Fairness target:** with no player response, Gate Corruption reaches 100 near turn 60; competent play holds it at 40–60 until Act V. Tune with the headless sim.

### 5.8 Minimal diplomacy \[Approved — D10\]

Relations are War, Truce (10 turns) or Alliance, with a hidden −100 to +100 relation score moved by events, shared enemies and border clashes. Offers arrive as event cards; there is no trading screen. From Gate Corruption 61 (Act IV), AI factions above +20 relations offer alliance. This is enough to support Act IV and the Unification route without "complex diplomacy".

### 5.9 Endings for V1.0 \[Approved — D10\]

Three endings: **Seal the Gates** (default heroic), **Claim the Apple** (Dominion), **Destroy the Apple** (unknown consequences). Unification becomes a route into the finale (allied factions send armies to Biringan) rather than a separate ending, which saves a fourth ending's content.

### 5.10 Commanders \[Clarification; Release 0.5 scope Pending — U6\]

XP thresholds 0 / 100 / 250 / 500 for Recruit → Legendary. Each level: +10% to the passive trait and −10% ability cooldown. If a commander dies in battle: 60% Wounded (out 3 turns), 25% Captured (200-gold ransom or rescue event), 15% Killed. The army survives under a temporary Captain with no trait.

### 5.11 Monetization \[Approved — D11\]

Act I is free; one purchase unlocks the rest of the game. No energy system, no pay-to-win, no forced ads, no paid gameplay advantages. Release 0.5 is Act I only, so billing is first needed in Release 0.8. The unlock entitlement comes from Google Play Billing and is restorable on reinstall; it is never stored only in the save file.

## 6. Revised technical architecture

The biggest technical change: game rules live in a pure TypeScript simulation that never imports Phaser, and Phaser only draws what the simulation says. That single boundary is what makes autoresolve, AI, automated tests, balance runs and safe saves possible.

### 6.1 Engine version \[Approved — D2\]

v1 specifies Phaser 3. Phaser 4.0.0 shipped on 10 April 2026 with a rebuilt WebGL renderer ([changelog](https://raw.githubusercontent.com/phaserjs/phaser/HEAD/changelog/v4/4.0/CHANGELOG-v4.0.0.md)), and its release candidates focused on mobile performance and memory ([RC4 notes](https://phaser.io/news/2025/05/phaser-v4-release-candidate-4)). The 4.x line is already on point releases ([4.1.0](https://phaser.io/news/2026/04/phaser-4-1-0-salusa-release)), and the v4 release ships a `skills/` folder intended for AI coding agents ([release notes mirror](https://sourceforge.net/projects/phaser.mirror/files/v4.0.0)).

**Decision:** use the latest Phaser 4.x, validated in Phase 0 and then pinned to an exact version. Phaser 3 is used only if a documented blocking issue makes Phaser 4 unsuitable, raised in the blocker format (§1). Because most tutorials and model training data target Phaser 3, Claude Code reads the v4 migration guide and `skills/` folder in Phase 0 and logs API differences in DEVLOG.md.

### 6.2 Code structure \[Clarification — refines v1 §30\]

```text
src/
  sim/            # pure TS, no Phaser, no DOM. Unit-tested.
    battle/       # BattleState, step(dt), CombatSystem, MoraleSystem, BattleAI
    campaign/     # CampaignState, TurnManager, Economy, Corruption, CampaignAI, Diplomacy
    core/         # RNG (seeded), EventBus, actions/commands, ids
  data/           # JSON: units, factions, buildings, commanders, map, events, balance
  render/         # Phaser views that read sim state: UnitRig, HexMapView, Effects
  scenes/         # Boot, MainMenu, FactionSelect, Campaign, Battle, Results, Settings
  ui/             # touch components: Button, Panel, Toast, ConfirmDialog
  platform/       # SaveStorage, Lifecycle, Haptics: web and Capacitor implementations
  assets/         # replaceable art and audio, referenced by key only
tools/            # sim-runner CLI, data validator
docs/             # ART_BIBLE.md, DEVLOG.md, DECISIONS.md, GLOSSARY.md, TEST_PLANS.md
```

An ESLint `no-restricted-imports` rule blocks `phaser` inside `src/sim/`, so the boundary cannot erode silently.

### 6.3 Determinism

- Battle sim runs at a fixed 20 Hz step; the renderer interpolates between steps at display rate.
- All randomness comes from one seeded RNG (a \~10-line mulberry32, no dependency). The seed is stored in the save and battle record.
- Same seed + same inputs = same result. This makes bug reports reproducible: "seed 48213, turn 17".

### 6.4 Data and validation

All balance values live in `src/data/*.json` with TypeScript types beside them. `npm run validate-data` checks every file (required fields, value ranges, unknown ids) and runs in CI, so a typo in a JSON file fails the build instead of crashing on a phone.

### 6.5 Testing \[Clarification of v1 §32\]

| Layer | Tool | What it proves |
| --- | --- | --- |
| Sim unit tests | Vitest (Vite-native, no extra build tooling) | Damage, morale, recruitment, income, starvation, corruption spread, save round-trip |
| Balance runs | `npm run sim -- --scenario=X --runs=1000` | Win rates and battle length per matchup stay inside target bands |
| Smoke tests | Playwright at 1280×720 and 1640×720 viewports, added in Phase 2 | Game boots, a battle can be won, no console errors |
| Device tests | Redmi 14C via the CI preview URL (from Phase 0) and APK (from Phase 2) | Touch, performance, app-switch recovery (v1 mobile checklist) |

v1's manual checklists stay; each item maps to an automated test wherever it can.

### 6.6 Rendering units \[Approved — D12\]

Build soldiers as **part-based rigs**: a container of head, torso, limbs, weapon, shield and headgear sprites, animated by code. One rig + swappable parts and palette = every faction variant. This matches the Stick War look, satisfies v1's asset-replacement rule, and avoids drawing hundreds of animation frames. Monsters with unusual shapes (Manananggal, Kapre) get their own rigs.

### 6.7 Performance budget \[Approved — D4\]

| Budget | Target |
| --- | --- |
| Baseline test device | Redmi 14C: Helio G81-Ultra, Mali-G52 MC2 GPU, 4–8 GB RAM, eMMC 5.1, 1640×720 display up to 120 Hz ([specs](https://www.mi.com/ke/product/redmi-14-c/specs/), [display](https://www.mi.com/uk/product/redmi-14-c/specs/)). Baseline, not minimum (D4) |
| Frame rate | 60 fps target, 30 fps floor in a full battle on the baseline device |
| Render cap | 60 fps even on 120 Hz screens (C10) |
| On-field units | ≤ 30 soldiers per side, plus pooled projectiles and effects |
| Initial download (web) | ≤ 15 MB before first playable screen |
| Memory | ≤ 300 MB in a full battle, so the 4 GB variant stays safe |

### 6.8 Screen, input and orientation \[Approved — D3, D4\]

- **Landscape everywhere**, including menus (D3).
- Logical height fixed at 720; logical width flexes from 1280 (16:9) to 1640 (about 20.5:9) to fill the screen. UI anchors to screen edges; the battle camera shows more of the lane on wider screens (C3).
- Safe-area padding for notches and gesture bars.
- Touch targets ≥ 48 dp. Every pinch or drag action has a button alternative.
- Minimum Android version and WebView requirement: Pending — U5.

### 6.9 Saves \[Approved — non-negotiable\]

- Versioned JSON: `{ schemaVersion, seed, savedAt, state }`, with a migration function per version bump and validation on every load.
- A `SaveStorage` interface with two implementations: IndexedDB in the browser, the Capacitor Filesystem plugin on Android. No localStorage.
- Autosave at every turn boundary into 3 rolling slots, plus 3 manual slots.
- Write to a temp key, verify, then swap. Never overwrite the only recoverable state: the oldest autosave rotates out only after the new one verifies, and saving over an occupied manual slot asks for confirmation.
- A save that fails validation is kept as a backup and the player is offered the newest valid save. No silent loss.
- Save on app pause where supported (Capacitor `App` pause event, browser `visibilitychange`).
- The interface and round-trip tests ship in Phase 0; full campaign saves in Phase 3.

### 6.10 Cloud-first pipeline \[Approved\]

1. **Develop** in GitHub Codespaces with Claude Code; preview through the forwarded Vite port.
2. **Every push to `main`:** GitHub Actions runs typecheck, lint, data validation and tests, then deploys the web build to GitHub Pages for browser testing on the Redmi 14C.
3. **From Phase 2** (C4): a second Actions job runs Capacitor sync + Gradle and uploads a debug APK for installing on the Redmi 14C, so Gate A is measured inside the real Android wrapper.
4. Release signing keys go in Actions secrets at Phase 12; check the current Google Play target-API requirement then.

### 6.11 Project records

The repo keeps seven records (C5): `docs/SPEC.md` (this tab, exported), `docs/DECISIONS.md` (Decisions tab), `docs/RISK_REGISTER.md` (Risk register tab), `docs/DEVLOG.md` (per session), `CHANGELOG.md` (per implementation change), `docs/ART_BIBLE.md` (art direction, cultural references, asset rules, glossary) and `docs/TEST_PLANS.md` (manual and automated tests). This doc stays the source of truth for the first three; the repo copies are refreshed at each phase checkpoint. Git tags mark each approved phase: `phase-0`, `phase-1`, and so on.

## 7. Roadmap \[Approved — release ladder\]

Development runs as a release ladder: Release 0.5 must pass all three gates before anything expands, then Releases 0.8 and 1.0 follow. Only one major phase is in progress at a time, and each approved phase ends with a commit and tag.

&#91;embedded content: Release ladder · 3 releases, 3 gates\]

Gate A matters most: if battles are not fun on the Redmi 14C after Phase 2, expansion stops and only battle gameplay is improved.

### 7.1 Phase plan

Phase names follow v1; Phases 8 and 9 are split across releases (8a/8b, 9a/9b). Human faction AI (P6) moves after Release 0.5 (D6, C6).

| Phase | Release | Delivers | Ends with |
| --- | --- | --- | --- |
| P0 Foundation | 0.5 | Vite + TS + Phaser 4 validated and pinned; sim/render split; seeded RNG; data validator; SaveStorage + tests; strings file; CI + Pages; repo docs | Tag `phase-0` |
| P1 Battle prototype | 0.5 | One battlefield and bases; Batukan, Tigbangkaw, Tigpana vs. Balbal + Kapre (U1); Command deployment, Deploy all; Hold / Advance / Retreat; combat, health bars, death; win and loss; headless sim + CLI autoresolve | Tag `phase-1` |
| P2 Battle polish | 0.5 | Tamingan, Babaylan; commander with Rally (U6); morale and Frenzy bars; hit feedback, knockback, sound hooks; mobile UI refinement; APK build job (C4) | Gate A |
| P3 Campaign map | 0.5 | 12-hex map; territories, ownership, armies, movement limits, capture; battle launch and result write-back; campaign saves | Tag `phase-3` |
| P4 Economy | 0.5 | Gold, food, income, upkeep, starvation, Cohesion; settlements, buildings, upgrades, recruitment queues | Tag `phase-4` |
| P5 Aswang threat | 0.5 | Monster armies and their campaign AI; Gate Corruption, Taint, countermeasures; night rule; pending-battle step (U3) | Gate B |
| P9a Act I | 0.5 | Act I story and tutorial; one complete ending; Art Bible pass; cultural review of 0.5 names | Gate C, then Release 0.5 |
| P6 Rival AI | 0.8 | Human AI factions; War / Truce / Alliance; scripted offers | Tag |
| P7 Commanders | 0.8 | Traits, levels, wounds, capture | Tag |
| P8a Second faction | 0.8 | Second playable faction (U4); enemy Pasatsat, Tikbalang, Kumao, Mambabarang; Acts II–III; one-time unlock | Release 0.8 |
| P8b Remaining factions | 1.0 | The Sultanates of the South and The Highland Clans | Tag |
| P9b Endgame | 1.0 | Acts IV–V; Biringan; three endings | Tag |
| P10–P12 | 1.0 | Final art and audio; tuning across screen sizes; release prep and store listing | Release 1.0 |

### 7.2 Gate criteria

| Gate | After | Pass when | If it fails |
| --- | --- | --- | --- |
| A: battle fun | P2 | 10 battles played on the Redmi 14C; at least 3 army compositions tested; battles last 3–6 min; ≥ 30 fps floor; touch controls usable; battles understandable and enjoyable | Stop expansion; improve battle gameplay |
| B: vertical slice | P5 | Start a campaign; play 10 turns; fight 3 battles; autoresolve 1; recruit units; capture territory; save, close the app, relaunch and recover progress | Fix the core loop |
| C: Act I | P9a | 3–5 external testers finish Act I without developer help; no critical progression blockers; controls understood; balance within target ranges | Fix Act I before Release 0.5 ships and before expanding |

### 7.3 Release contents \[Approved\]

Each release is complete and finishable on its own. The main schedule risk remains content — story, balance and art — rather than code (R1).

1. **Release 0.5 — Act I (free):** The Pintado Confederacy only; about 12 hexes; campaign movement, recruitment, settlements and resources, army management; manual battles with autoresolve available; Aswang threat and Kapre encounters; save/load; campaign progression; one complete ending. Ships to Google Play closed testing after Gate C.
2. **Release 0.8:** second playable faction, expanded campaign, more enemy variety, additional story and systems, one-time unlock.
3. **Release 1.0:** full campaign, additional factions, Biringan endgame, remaining acts, three endings.

Each rung is a complete game players can finish, which keeps the project motivating and testable.

## 8. Open decisions and deferred scope

Seven decisions remain open (U1–U7). Each has a default that applies until decided, and only U1 blocks a phase (Phase 1 data). Options and impacts are in Decisions.

**Deferred scope** — not started unless a phase authorizes it: multiplayer, PvP, online accounts, cloud saves, a four-faction playable roster, all five acts at once, Special units, complex diplomacy, trading, equipment inventories, deep skill trees, daily missions, energy timers, live-service mechanics, paid gameplay advantages, and a large commissioned art package. Risks are never answered with new features.

## 9. Phase 0 kickoff prompt for Claude Code

Run this only after the director approves Phase 0. First export the Master spec, Decisions and Risk register tabs and commit them as `docs/SPEC.md`, `docs/DECISIONS.md` and `docs/RISK_REGISTER.md`.

```text
You are the lead developer for Gates of Biringan. Read docs/SPEC.md, docs/DECISIONS.md and
docs/RISK_REGISTER.md in full. Approved decisions are final: do not reopen them. Pending items
use their stated default; log each default you rely on in docs/DEVLOG.md.

Task: Phase 0 — Project Foundation only. Do not start Phase 1. Build no gameplay.

INSPECT
1. Report what exists in the repo before changing anything.
PLAN
2. List files to create, dependencies, risks and test cases, then proceed.
IMPLEMENT
3. Vite + TypeScript (strict) + latest Phaser 4.x. Read Phaser's v3->v4 migration guide and its
   skills/ folder first. Confirm Phaser 4 boots and renders, then pin the exact version.
   Log API surprises in docs/DEVLOG.md. A blocking issue is reported in the SPEC §1 format.
4. Folder structure from SPEC §6.2; ESLint rule forbidding phaser imports inside src/sim/.
5. Seeded RNG with tests; EventBus; SaveStorage interface + IndexedDB implementation with a
   versioned envelope, validation, temp-then-swap writes and a round-trip test;
   src/data/strings/en.json; npm run validate-data.
6. Scenes: Boot -> MainMenu with one working "Start Test Battle" button that opens an empty
   Battle scene: the lane, camera pan buttons, a back button. No units.
7. Scale: logical height 720, width flexing 1280-1640, landscape only, safe areas, 48 dp
   buttons, render capped at 60 fps, pause/resume handling.
8. CI on push to main: typecheck, lint, validate-data, vitest, build, deploy to GitHub Pages.
9. Docs: README (preview in Codespaces and on the Redmi 14C), docs/DEVLOG.md, CHANGELOG.md,
   docs/ART_BIBLE.md (stub with headings from SPEC v1 §4 and a glossary section),
   docs/TEST_PLANS.md.
VALIDATE
10. Run every check; open the Pages URL at 1280x720 and 1640x720 viewports. Ask the director
    to open it on the Redmi 14C and report back; you cannot device-test yourself.
REPORT
11. Mark every item Implemented / Automated tested / Browser tested / Device tested /
    Not yet verified. List files, test results, known issues, risk register changes, next task.
CHECKPOINT
12. Commit, tag phase-0, then stop and wait for approval.
```
