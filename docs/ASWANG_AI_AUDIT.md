# Aswang / Human AI audit (BV-112)

Method: read the code and ran seeded Conquest games (4 humans, player Tagalog, fog on, Aswang start and horde at their data-file values, seeds 7/11/23, up to 60 rounds, the player passing every turn). The unit-test setup switches the AI, the Aswang start and the horde OFF by default, which is why earlier tests never showed these problems.

## The 12 questions

1. **Why are Aswang constructing buildings?** In the current code they cannot. No Aswang settlement or improvement existed in any probe run; `aiRecruit`/`aiSpend`/development are skipped for the Aswang and they own no settlement. The only path I can see is an Aswang army occupying a human settlement, after which the ordinary economy step (`progressConstruction`, recruitment queue) would run for it. I did not reproduce that, so I have NOT claimed a fix. Needs your playtest detail (which building, where).
2. **Human systems called by Aswang:** none by the AI. The generic economy step runs for the Aswang faction but has no settlements to process.
3. **Portal spawning:** `generateHorde` runs on the Aswang's economy step; every active Portal makes `squadsPerPortal` (1 Corrupted Soul squad) when `round - hordeLastRound >= intervalFor(round)` (3, then 2 from round 6, 1 from round 11). Fixed unit type, fixed size, no randomness.
4. **Independent spawn state per Portal:** no. Portals have only `active`; one shared `hordeLastRound` clock.
5. **Destroyed Portal stays off:** yes (`active=false`, saved, never reactivated, `portalsRebuildable:false`).
6. **Corruption:** spreads only from active Portals (region growth, 1 hex per Portal per Aswang turn, Blight after 3 turns). Confirmed in runs (4 to 8 hexes in 4 rounds). Not driven by settlement logic.
7. **Aswang intelligence:** none. The Aswang only know hexes they currently see or have explored; there is no last-known-enemy memory for any faction (`fogMemory` is the player's settlement sightings only).
8. **Independent Fog of War per faction:** exploration is per faction (`state.explored[faction]`, saved) and visibility is computed per faction. Enemy intelligence (last known positions) is not stored for anyone.
9. **Human AI expand / build / recruit / conquer:** builds and upgrades (yes, settlements reached Large Village); recruits through the spending priorities; conquers only targets it can see/knows; **never founds new settlements** (no expansion rule exists). In my runs it was also frozen by the bug below.
10. **Human response to Aswang:** treated as any hostile army, only when seen. Portals are not targets in `targetsFor`/`planObjectives`; no last-known tracking.
11. **Turn sequence / movement constraints:** the order (humans, then Aswang) and legal movement are respected. Two bugs, below, were the real constraints.
12. **Save/load:** Portals (with `active`), corruption, `hordeLastRound`, per-faction `explored` and `turnReport` persist. Nothing for Aswang intelligence yet (does not exist).

## Root causes found (fixed in this commit)

- **A. Aswang destroyed their own Portals.** `defendersAt` returned the Aswang as the defender of an active Portal hex for ANY attacker, so an Aswang army standing next to its Portal "attacked" it, won, and `finishBattle` deactivated it. Typically both Portals were gone by round 3-5 (all of `XX` in the probe), after which only the starting army roamed: exactly the playtest ("no Portal anywhere, Aswang already roaming"). Fix: an Aswang attacker never has its own Portal as a target, and a Portal can only be deactivated by a non-Aswang attacker.
- **B. Every AI faction froze after its first move.** `hexesWithin` omits its centre, so a faction never saw the hex its army stood on; "nearest unexplored hex" was then the army's own hex (distance 0) and it stayed there forever (exploration stopped growing at round 3). Fix: armies and settlements always see their own hex (vision radii unchanged).

## Proposals awaiting approval (they need numbers, so none is built)

1. Spawn variability: per-Portal army size range and a composition pool (today fixed 1 squad of Corrupted Soul). Need the ranges and whether the pool is the whole Aswang roster.
2. Escalation: today only the interval shrinks (3/2/1). Need which of size, frequency, composition escalates and the schedule.
3. Per-Portal spawn clocks (so Portals desynchronise) instead of one shared clock.
4. Last-known-enemy memory per faction (saved, updated only when seen), used by the Aswang to hunt and by humans to respond; Portals as human targets.
5. Human expansion: founding new settlements has no rule yet; need the rules (cost, placement, limits).
6. Visible Portal presentation: a destroyed Portal is not drawn at all and the inspect panel shows no Portal HP; proposed marker and panel.

## Update (BV-113)
Proposals 1, 2, 3 (spawn size, escalation, per-Portal state) and 5 (founding rules) are now implemented per the director addendum; see BV-113. Still open: last-known-enemy memory, Portals as human targets, destroyed-Portal marker and Portal HP panel, and the founding cost and population values.

## Update (BV-114)
Last-known-enemy memory, Portals as human targets and the destroyed-Portal marker / Portal panel are implemented (BV-114). Open: founding cost and population, horde balance.
