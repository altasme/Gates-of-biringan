# Decisions (placeholder)

The Decisions tab export (D1–D12, U1–U7) was not supplied in Phase 0. Replace this file with the export. Decisions referenced by SPEC.md are treated as approved and final.


## Director decisions recorded in Phase 3-4 work (2026-12-01)
| Id | Decision | Source |
| --- | --- | --- |
| Battle v3.1 | Battle System v3.1 (regiments on an angled 2D battlefield, `docs/BATTLE_SYSTEM_v3.1.md`) supersedes the single-lane battle of SPEC §4.2. | Director upload |
| BV-1 | The lane battle (Phases 1-2) is replaced, not kept as a second mode. It stays playable until the new battle reaches B5, then its scene and lane sim are removed. Shared pieces (RNG, Command, morale, Frenzy/Brood, autoresolve, goldens, saves, CI, APK) are kept. | Director answer |
| BV-2 | A campaign unit is a regiment; the army cap is counted in regiments (about 6 plus the commander). On-screen soldier total stays around 60 (v3.1 §28). Exact regiment sizes and army cap are tunable data, pending the director's numbers. | Director answer |
| BV-3 | Visayan Pintados keep the approved roster names (Batukan, Tigbangkaw, Tigpana, Tamingan, Babaylan). The v3.1 examples (Kawal, Arkero, Tagasibat, Bagani, Salamangkero) are not used for Release 0.5. | Director answer |
| BV-4 | Engine stays Phaser 4.x (D2). The "Phaser 3" line in v3.1 is read as a header carry-over that the director will correct; if it was meant as a switch, raise it as a blocker. | Director answer "Will re write", interpreted by Claude |

| v3.4 | Battle System v3.4 (`docs/BATTLE_SYSTEM_v3.4.md`) corrects the battlefield orientation of v3.1: player on the LEFT advancing right, enemy on the RIGHT advancing left. It forbids a top-versus-bottom field, a free-roaming two-axis RTS without explicit approval, and tactical mechanics beyond the spec. Engine is stated as Phaser 4, which settles BV-4. | Director upload |
| BV-5 | Suspended by v3.4 until approved: depth-axis movement, tap-to-move, flanking and rear attacks, placement-style deployment, free camera. The v3.1 sections on them are not implemented. | Claude, from v3.4 §13-14 |
| v4.0 | **Final Battle System Build Specification v4.0 (`docs/BATTLE_SYSTEM_v4.0.md`) is the FINAL BASELINE** and supersedes v3.1, v3.4 and v3.5: classic Stick War-style army battle, 2D side view, player LEFT / enemy RIGHT, existing test layout refined not replaced. Discarded and not to be built: crowd-based frontline simulation, surrounding, gap-seeking, pushing, loose-formation combat, custom frontline physics, free-roaming RTS, flanking, top-down/isometric/vertical views, new tactical controls or resources. | Director upload |
| BV-6 | When a mechanic is undefined in v4.0, Claude inspects the existing implementation or asks; a plausible idea is never treated as approved. | v4.0 §23 |
| BV-7 | **Director update to v4.0: remove the regiment line style.** The battle is the original Stick War-style line fight: every unit is its own soldier in one fighting line, with no formation blocks, ranks or bands, and **all units join the front-line fight instead of waiting in a queue to attack**. This deliberately overrides v4.0 §4.3's discard of "overlapping melee". Deploy buttons still bring in a group of soldiers (the campaign regiment) for Command; the group is a deployment and casualty-accounting unit only. | Director message |
| BV-8 | **Battle view restored to the original Stick War-style presentation** (director instruction): one horizontal lane 2400 units wide (master spec §4.2: about three screens), seen from the side; soldiers stand on a single ground line at full size; player base LEFT, Aswang base RIGHT; the camera follows the front line, with pan buttons, drag-to-pan and a minimap strip. The experimental view (whole field squeezed onto one screen, depth band with perspective scaling, tiny soldiers) was removed, not kept alongside. Simulation, units, factions, deployment, Command, orders and the HUD are unchanged. | Director message |
