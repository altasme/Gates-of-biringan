# GATES OF BIRINGAN — UNIT CLASS & ROSTER REVAMP

## Objective

Revamp the game's unit class and faction roster data using the new standardized classes and unit names below.

This is a roster and class architecture update. It is NOT a combat-system redesign.

## Standard unit classes

Every faction follows these five standard classes:

1. Infantry
2. Archer
3. Spearman
4. Heavy
5. Support

Each faction will also have a Special unit slot, which is currently undefined.

Do not invent Special units yet.

## Faction Rosters

### 1. Tagalog

- Infantry — Tagalog Warrior — 8
- Archer — Tagalog Bowman — 5
- Spearman — Tagalog Spearman — 3
- Heavy — Tagalog Champion — 1
- Support — Tagalog Conjurer — 1
- Special — TBD

### 2. Visayan Pintado

- Infantry — Pintado Warrior — 8
- Archer — Pintado Marksman — 5
- Spearman — Pintado Spearman — 3
- Heavy — Pintado Berserker — 1
- Support — Pintado Shaman — 1
- Special — TBD

### 3. Moro Sultanate

- Infantry — Moro Infantry — 8
- Archer — Moro Ranger — 5
- Spearman — Moro Spearguard — 3
- Heavy — Moro Executioner — 1
- Support — Moro Mystic — 1
- Special — TBD

### 4. Cordillera Highland Alliance

- Infantry — Bontoc Warrior — 8
- Archer — Kalinga Sharpshooter — 5
- Spearman — Ifugao Pikeman — 3
- Heavy — Ifugao Aristocrat — 1
- Support — Ibaloi Healer — 1
- Special — TBD

### 5. Aswang

- Infantry — Corrupted Soul — 10
  - Zombie-like corrupted creature.
- Archer — Manananggal — 3
  - Aerial skirmisher.
  - Hovers in the upper lane above standard melee units.
  - Launches a long, thread-like tongue diagonally downward to pierce enemies.
- Spearman — Tikbalang — 1
  - Tall, muscular humanoid.
  - Horse head and hooves.
  - Towering above regular units.
  - Wields a massive wooden spear.
- Heavy — Kapre — 1
  - Towering, bearded forest giant.
  - Smokes a glowing cigar (tabako).
  - Carries a sharpened ironwood tree trunk used as a spear.
- Support — Mangkukulam — 1
  - Support-class supernatural unit.
  - Abilities are not yet defined.
- Special — TBD

## Implementation requirements

1. Inspect the existing unit definitions, faction data, class/type enums, deployment UI, battle logic, and any hardcoded unit names.
2. Replace the existing roster definitions with this roster.
3. Ensure the five standard class types are represented consistently across all factions.
4. Keep Special as an unimplemented placeholder. Do not create abilities, names, stats, or behavior for it.
5. Update references to old unit names where necessary.
6. Ensure deployment interfaces display the correct unit names and class labels.
7. Keep unit quantities configurable through data, rather than hardcoding quantities into combat logic.
8. Preserve the existing architecture and working systems.
9. Do not invent unit abilities or faction mechanics based solely on names.
10. The Manananggal aerial behavior is a specific requirement, but inspect the current movement/rendering architecture first and implement it in a way that does not break the existing combat simulation.
11. Do not change the battle view as part of this task.
12. Do not change campaign systems, balance, economy, or unrelated mechanics.
13. Check for broken references, tests, type errors, and build failures after implementation.

## Deliverables

- Updated faction roster data.
- Updated unit class/type definitions where required.
- Updated UI labels and deployment references.
- Manananggal aerial lane behavior support, if compatible with the current architecture.
- Summary of files changed.
- List of any decisions or implementation details that require director approval instead of being assumed.

## Scope

Implement only this roster revamp and its necessary technical dependencies.

Do not expand the scope.

Before making architectural changes, explain the proposed approach and identify any decisions that cannot be safely inferred from this specification.