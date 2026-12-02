# ADDENDUM — CLASS MATCHUP & COUNTER SYSTEM

Integrate the following class matchup relationships into the Gates of Biringan combat system.

## Classes

- Infantry
- Archer
- Spearman
- Heavy
- Support

## 1. Infantry — Aggressive Vanguard

**Strong against:**
- Support
- Spearman

Reason:
Infantry are fast/aggressive close-combat units capable of slipping past spear reach, outmaneuvering defensive units, and overwhelming vulnerable support units.

**Weak against:**
- Archer
- Heavy

Reason:
Infantry are vulnerable to ranged volleys and lack the armor penetration or durability to effectively defeat heavily armored units.

---

## 2. Archer — Ranged Sniper

**Strong against:**
- Infantry
- Support

Reason:
Archers can eliminate unarmored frontline troops and fragile support units from range before they reach them.

**Weak against:**
- Spearman
- Heavy

Reason:
Spearmen and heavily armored units counter archers through defensive protection, armor resistance, and their ability to threaten or close distance.

---

## 3. Spearman — Defensive Wall

**Strong against:**
- Archer
- Heavy

Reason:
Spearmen use defensive formations, shields, and reach to resist ranged attacks and prevent Heavy units from freely approaching.

**Weak against:**
- Infantry
- Support

Reason:
Infantry can outmaneuver them in close combat, while Support can disrupt spear formations through magic and debuffs.

---

## 4. Heavy — Armored Juggernaut

**Strong against:**
- Infantry
- Archer

Reason:
Heavy units possess substantial armor and melee power, allowing them to withstand arrows and overpower standard infantry.

**Weak against:**
- Spearman
- Support

Reason:
Long-reach weapons can threaten heavy units, while Support can bypass or weaken armor through magic, debuffs, and armor disruption.

---

## 5. Support — Tactical Specialist

**Strong against:**
- Heavy
- Spearman

Reason:
Support units use magic, debuffs, armor disruption, and tactical abilities to counter heavily armored targets and rigid defensive formations.

**Weak against:**
- Infantry
- Archer

Reason:
Support units are fragile in direct combat and vulnerable to aggressive infantry and ranged focus fire.

---

## Implementation requirements

- Implement these matchup relationships as a centralized, data-driven combat matchup system.
- Do not duplicate matchup logic individually inside each unit.
- All faction units should inherit their class matchup relationships by default.
- Faction-specific abilities may modify these relationships later, but must not silently override the base matchup system.
- Ensure the combat AI can take class matchups into account when choosing targets, when appropriate.
- Matchup advantages should influence combat effectiveness without making a favorable matchup an automatic victory.
- Preserve unit-specific identities and behaviors.
- The Aswang faction must also use this class framework as its baseline unless a future explicitly approved supernatural mechanic overrides it.
- Do not invent exact damage multipliers, armor values, speed changes, or status effects without reviewing the existing balance architecture and reporting the proposed values for approval.
- Keep matchup data configurable for future balancing.
- Add tests covering every listed strong and weak relationship and ensuring unspecified matchups remain neutral unless existing mechanics determine otherwise.

## Required deliverable

Provide:
1. The centralized matchup data structure.
2. Explanation of how matchups affect combat.
3. Files modified.
4. Tests added and results.
5. Any balance values that require director approval before finalizing.

Do not expand into unrelated battle, campaign, or faction redesign.