# Backlog (parked by the director, not scheduled)

Parked on 2026-12-02. None of these is started.

| Item | Why it is parked / what is needed |
|---|---|
| Rebalance after the 3600-unit lane | The battle AI's sample win rate fell from about 13.4% to 5.5%. Options: earlier first swarm, smaller Aswang army, other timing. Needs the target win rate. |
| Smooth Aswang Frenzy | The bonus jumps at 25 points (first player death takes it from 20 to 25). Make it continuous, start lower, or leave. |
| Build stamp on the main menu | Commit and date, so the director can tell whether a device runs the newest build. |
| Commander choice | Which faction's commander the player gets (army faction or menu). May already be handled by the art chat (see BV decisions). |
| Special class | "Special TBD" per faction in the master art bible; needs the director's definition. |
| Animation test with an image/video tool | Two units through SpriteCook, Agent Sprite Forge or sprite-gen versus the current frame animation, at 75 px on the phone (needs the director's account). |
| Real Aswang strength, matchup multipliers, the Heavy counter problem | Gameplay numbers awaiting the director (BV-20, BV-15). |
| Withdraw details | Open details of the RETREAT rule (BV decisions). |
| Lag on the phone: lower unit atlas density | Atlases are at 2x (about 90 MB of units in a battle); try 1.25x or 1x via `tools/art/sprites.mjs` once the fps readout shows the real frame rate. |
| Gate A device test | Needs the director on the Redmi 14C (see SPEC section 7.2). |

Next on the master roadmap (SPEC section 7.1): Gate A, then P3 Campaign map.

Done: the lower-density option (see BV-34).

Parked by the director (2026-12-02): the Special class, the commander choice, the animation-tool test, Frenzy smoothing, the Siege Attack and Siege Defense battles (BUILT, see DECISIONS BV-62; launching them from the campaign map is still to do).

Campaign map redesign: owned by the design chat (see docs/ART_HANDOFF.md); the first slice stays as the working placeholder until then.
