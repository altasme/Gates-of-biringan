# GATES OF BIRINGAN
# UNIT CLASS SYSTEM
**Version:** 2.0  
**Status:** New class system

## 1. Overview

The unit class system defines the battlefield roles, strengths, weaknesses, and counter relationships of every combat unit.

The system consists of five core combat classes and one unchanged Special category.

The design is built around:
- A three-class core combat triangle.
- A Tank and Magic specialist axis.
- Meaningful counter relationships.
- Combined-arms army composition.
- No universally unbeatable army composition.

## 2. Class Conversion

The existing classes are replaced as follows:

| Previous Class | New Class |
|---|---|
| Infantry | **Melee** |
| Archer | **Ranged** |
| Spearman | **Polearm** |
| Heavy | **Tank** |
| Support | **Magic** |
| Special | **Special** (unchanged) |

These are class identity changes. Existing unit names, faction rosters, and individual unit identities should be preserved.

## 3. Core Combat Triangle

The three primary combat classes form the core counter system.

### Melee
**Strong against:** Ranged  
**Weak against:** Polearm and Tank

Melee units are fast-moving frontline fighters designed to close distances and overwhelm fragile ranged units in close combat.

Their strengths:
- Close distance quickly.
- Pressure and overwhelm Ranged units.
- Threaten lightly protected Magic units.

Their weaknesses:
- Vulnerable to Polearm reach.
- Struggle against heavily armoured Tank units.

### Ranged
**Strong against:** Polearm and Magic  
**Weak against:** Melee and Tank

Ranged units deal damage from a distance. They are particularly effective against slower Polearm formations and vulnerable Magic units.

Their strengths:
- Attack before slower formations can close distance.
- Punish exposed Polearm units.
- Eliminate vulnerable Magic units from range.

Their weaknesses:
- Vulnerable when Melee units close the distance.
- Standard ranged attacks struggle against Tank protection.

### Polearm
**Strong against:** Melee  
**Weak against:** Ranged and Tank

Polearm units use weapon reach to control space and stop aggressive Melee advances.

Their strengths:
- Hold off Melee charges.
- Strike opponents before they enter close combat.

Their weaknesses:
- Vulnerable to Ranged attacks.
- Struggle against heavily armoured Tank units.

## 4. Specialist Axis

### Tank
**Strong against:** Melee, Ranged, and Polearm through defensive resistance.  
**Weak against:** Magic

Tank units are heavily armoured frontline defenders designed to absorb conventional physical attacks.

Their strengths:
- High defensive durability.
- Resist conventional physical damage.
- Protect vulnerable units behind the frontline.
- Force enemies to commit resources to removing them.

Their weakness:
- Magic bypasses conventional physical protection and is their primary counter.

### Magic
**Strong against:** Tank  
**Weak against:** Melee and Ranged  
**Neutral against:** Polearm

Magic units use supernatural attacks that can bypass heavy physical armour.

Their strengths:
- Counter heavily armoured Tank units.
- Provide a specialist damage option against defensive formations.

Their weaknesses:
- Vulnerable to Melee pressure.
- Vulnerable to Ranged attacks.
- Require protection from frontline units.

## 5. Complete Counter Matrix

**Interpretation:** Each row represents the attacking class. Each column represents the defending class.

| Attacker ↓ / Defender → | Melee | Ranged | Polearm | Tank | Magic |
|---|---|---|---|---|---|
| **Melee** | — | Strong | Weak | Weak | Strong |
| **Ranged** | Weak | — | Strong | Weak | Strong |
| **Polearm** | Strong | Weak | — | Weak | Neutral |
| **Tank** | Neutral | Neutral | Neutral | — | Weak |
| **Magic** | Neutral | Weak | Neutral | Strong | — |

### Relationship definitions

- **Strong:** The attacking class has a favourable matchup against the defending class.
- **Weak:** The attacking class has an unfavourable matchup against the defending class.
- **Neutral:** No special class advantage or disadvantage is assigned.
- **—:** Same-class matchup; no cross-class relationship is defined here.

These are qualitative relationships. No numerical multipliers are established by this specification.

## 6. Combined-Arms Strategy

The class system encourages players to build armies with complementary roles.

A possible formation:

**Frontline**
- Tank units absorb conventional attacks.
- Polearm units protect against Melee advances.

**Damage line**
- Melee units pressure exposed Ranged and Magic units.
- Ranged units attack Polearm and Magic targets.
- Magic units target heavily armoured Tanks.

No single class should be treated as a universal answer to every opposing army.

## 7. Design Principles

1. Every class must have meaningful strengths and weaknesses.
2. No class should become universally dominant.
3. Army composition should matter more than simply recruiting the most expensive unit.
4. Counter relationships must be consistent across all factions.
5. Faction identity should come from individual unit design, abilities, and faction characteristics—not from silently changing the global class matchup matrix.
6. Special units remain outside this five-class matrix unless a separate rule explicitly defines their interactions.

## 8. Implementation Requirements

The implementation must:

- Replace the old Infantry, Archer, Spearman, Heavy, and Support class identifiers in gameplay-facing class logic with Melee, Ranged, Polearm, Tank, and Magic.
- Update combat matchup evaluation to use the new matrix.
- Update unit class labels, descriptions, tooltips, and relevant UI.
- Update AI tactical evaluation so it recognizes the new class relationships.
- Update tests to cover every defined matchup.
- Preserve existing unit identities, faction rosters, unit statistics, and abilities unless separately approved.
- Preserve compatibility with existing saved games and historical class identifiers through an explicit migration or mapping.
- Avoid introducing numerical damage multipliers or other balance changes without approval.

## 9. Out of Scope

This class system does not independently define:
- New unit statistics.
- Damage multipliers.
- Armour or penetration values.
- Attack-speed modifiers.
- Movement-speed modifiers.
- Class-specific recruitment costs.
- Class-specific recruitment durations.
- New unit abilities.
- Changes to faction rosters.
- Special-class matchup rules.

These require separate design and balance decisions.

---

**End of Unit Class System Specification**