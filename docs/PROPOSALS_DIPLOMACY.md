# Diplomacy: proposals awaiting approval (BV-121)

Nothing here is enabled or final. Every number lives in `src/data/diplomacy.json` under `proposed` (or will, once approved) and is configurable. Send Gift stays disabled and the AI war policy stays off until you approve them.

## 1. Trade Pact fractional income (spec 8.3, pending)

Today each resource's income is `round(income × 1.05)`. Effective bonus by income:

| Income per turn | Today (round half up) | A: carry the fraction | B: round up (min +1) | C: floor |
|---|---|---|---|---|
| 5 | 5 (0%) | 5.25: +1 every 4th turn (5% long run) | 6 (+20%) | 5 (0%) |
| 10 | 11 (+10%) | +1 every 2nd turn (5%) | 11 (+10%) | 10 (0%) |
| 15 | 16 (+6.7%) | 5% long run | 16 (+6.7%) | 15 (0%) |
| 20 | 21 (+5%) | 5% long run | 21 (+5%) | 21 (+5%) |
| 40 | 42 (+5%) | 5% long run | 42 (+5%) | 42 (+5%) |

- **A (recommended):** exact 5% over time for every income size, deterministic. Costs one saved field (`tradeRemainder` per faction and resource), added to the save as optional, no version bump. Must be reset when the pact ends so no leftover bonus survives.
- **B:** simple, no new state, but small incomes get up to +20% and the bonus grows unevenly.
- **C:** simple, but the +5% only appears at 20+ income and never at today's starting income.
- Today's behaviour is uneven (0% at 5, +10% at 10). I have not changed it.

## 2. Gift formula (spec 10.1, pending)

Proposed pieces, all configurable:

| Piece | Proposal | Rationale |
|---|---|---|
| Gift value | Gold 1.0, Food 1.0, Lumber 1.5, Iron 3.0 gold-equivalents per unit | Iron and Lumber are scarcer in early income than Gold and Food |
| Cost | the resources named, deducted only after the receiver processes the gift | spec 7 |
| Base gain | gift value ÷ 50 relationship points (50 gold-equivalents = +1 at Neutral) | keeps a meaningful gift to a few points, never a swing to ±100 |
| Attitude factor (receiver's current score) | ≤ -75: ×0.4, -74..-40: ×0.6, -39..-10: ×0.8, -9..24: ×1.0, 25..49: ×1.2, 50..74: ×1.0, ≥ 75: ×0.6 | hostile factions need far more; friendly ones respond well; near the top the gains fade |
| Diminishing returns | each earlier gift from the same giver within 10 rounds multiplies the gain by 0.5 (1, 0.5, 0.25 …) | stops spam gifting |
| Caps | +10 per gift, +20 per 10 rounds per giver and receiver | anti-exploit ceiling |
| Minimum | a gift worth under 20 gold-equivalents has no effect | no free relationship from crumbs |
| AI acceptance | refuses gifts from a faction it is at war with, and if its score toward the giver is ≤ -90 (the gift is treated as an insult, score -2 instead) | gifts never buy peace by themselves |
| AI giving | an AI may gift a faction it wants as partner (a Trade Pact or Alliance target) when it can spare 10% of its stock | spec 11.2 |

Example: 100 Gold to a Neutral faction = 100 ÷ 50 × 1.0 = +2; to a Hostile one = 100 ÷ 50 × 0.4 = +0.8, which rounds to +1. These numbers are untested placeholders.

## 3. AI war declaration policy (spec 11.3, pending, currently OFF)

Proposed rule (all parameters configurable), evaluated once per AI turn per faction, deterministic, using only knowledge the faction legitimately has:

| Parameter | Proposal |
|---|---|
| Candidate | a met faction whose settlement the AI has seen, with no NAP, truce or alliance |
| Strength condition | own soldiers (armies + garrisons it knows of) ≥ 1.5 × the target's *visible* soldiers |
| Reach | nearest target settlement within 12 hexes of one of its settlements |
| Exposure | no known Aswang army within the existing threat radius of its own settlements |
| Relationship | score toward the target ≤ 0, or a border incident within the last 10 rounds |
| Pace | at most one war at a time, 10 rounds between declarations |
| Order | it declares first; its armies move only afterwards |

Open questions for you: should a very weak AI ever seek a truce first, and may a faction join a war to help an ally (not proposed)?

## 4. Treaty thresholds and bonuses (pending)

| Treaty | Min score to accept (placeholder) | Score bonus on signing (placeholder) |
|---|---|---|
| Non-Aggression Pact | -10 | +3 |
| Military Access | +25 | +5 |
| Trade Pact | +10 | +8 |
| Alliance | +50 | +15 |
| Truce | none | +5 |

Other placeholders: unjust war -40 owner / -10 other met factions, treaty breach -30, border warning -3 then -2 every 3 rounds, alliance broken -35, migration score -40. AI acceptance additionally weighs strength, economy and shared threats; the AI never accepts only because the score passes the minimum.

## 5. What is already approved and built
New pairs at 0 and peace; saves keep their wars; NAP 20, Access 20, Truce 10 turns; Trade ×1.05 once regardless of partners; one-turn Military Access grace (built and tested this session).
