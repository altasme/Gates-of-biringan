# Gate A: is the battle fun on the Redmi 14C?

Master spec section 7.2. Gate A matters most: if battles are not fun on the phone, expansion stops and only the battle is improved.

**Pass when all of these are true**
- 10 battles played on the Redmi 14C (the installed APK, not the browser).
- At least 3 different army compositions or play styles tested.
- Battles last 3 to 6 minutes (the Lord ends them sooner; note how long yours take).
- At least 30 fps (the floor; 45 is what this phone showed).
- Touch controls are usable.
- Battles are understandable and enjoyable.

If it fails: stop expansion, improve the battle, test again.

## Before you start
1. Install the newest debug APK from the latest green CI run (Actions, then the `apk` artifact). Note the build on the main menu (bottom-left line: `build <commit> <date>`).
2. Main menu, SETTINGS, RUN DEVICE TEST. Tap COPY RESULT and paste it in the box below (or screenshot it).
3. Battery above 50%, no battery saver, screen brightness normal, other apps closed. Play in the same orientation (landscape).

```
Build: 
Device test result (paste): 

```

## What the battle screen shows
Bottom-left, next to DEBUG: `fps | soldiers on the field | battle time` (green 50 or more, yellow 30 or more, red below 30). Glance at it during the fight and when the field is crowded, and write the lowest you saw.

## The game as it is now (so the compositions make sense)
You have two groups of Pintado Warrior (8 each) and Marksman (5 each), and one group of the Commander, Spearman (3), Berserker (1) and Shaman (1). Command starts at 3 (cap 10) and builds +1 every 4 s; each enemy killed adds Command. Costs: Warrior 1, Marksman 2, Spearman 2, Shaman 3, Berserker 4, Commander free. The Aswang come in random swarms from the right, and the Aswang Lord waits at their gate: **killing the Lord is victory.** There is no army-building screen yet (that is the campaign), so "composition" here means what you deploy first and how you give orders.

Three play styles to test (use each at least three times; the rest as you like):
- **A. All-in:** deploy everything at once, CHARGE straight away, use RALLY when morale drops.
- **B. Hold and react:** deploy the Warriors, Spearmen and Marksmen, stay on HOLD until the first swarm arrives, then CHARGE; add the Berserker and Shaman when Command allows.
- **C. Commander and retreat:** deploy the Commander first, keep him alive, use RALLY on cooldown; when morale is Shaken, test RETREAT: your units should turn back and run to the base (the battle goes on); give CHARGE to send them out again.

## Battle log (fill one row per battle)
| # | Style (A/B/C) | Result (win / loss / withdraw) | Length (m:ss) | Lowest fps seen | Most soldiers on screen | Understood what happened? (y/n) | Fun 1 to 5 | Notes (lag, confusing, boring, great moment) |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |
| 6 | | | | | | | | |
| 7 | | | | | | | | |
| 8 | | | | | | | | |
| 9 | | | | | | | | |
| 10 | | | | | | | | |

## Touch and phone checks (tick as you go)
- [ ] Every button can be hit with a thumb without mis-taps (deploy row, HOLD / CHARGE / RETREAT, RALLY).
- [ ] The camera follows the fight; the arrow buttons and dragging pan it; it does not lurch.
- [ ] The whole interface is visible (nothing under the status bar, camera cut-out or navigation bar).
- [ ] The text on the deploy buttons is readable at normal holding distance.
- [ ] The Android Back button returns to the menu from a battle and exits from the menu.
- [ ] Switch to another app in the middle of a battle and come back: the battle resumes where it was, with no jump.
- [ ] Rotate the phone or lock and unlock the screen: the game recovers.
- [ ] No crash, freeze or black screen in 10 battles. Count: ___
- [ ] The phone does not get uncomfortably hot after 10 battles.

## Questions to answer at the end
1. Did you understand why you won or lost each battle?
2. Which moment was the most fun, and which was the most boring?
3. Did the Aswang swarms feel fair? (They are meant to be stronger; you decide how much.)
4. Was the first minute too slow? (The lane is 3600 units long, so the first contact takes about 27 s longer than before.)
5. Did Heavy and Support units feel worth their Command cost?
6. What one change would most improve the battle?

## Result
| Criterion | Pass? |
|---|---|
| 10 battles on the phone | |
| 3 or more styles | |
| Battles 3 to 6 minutes (median) | |
| 30 fps or better | |
| Touch controls usable | |
| Understandable and enjoyable | |

**Gate A: PASS** (director, 2026-12-02). Played on the Redmi 14C: a battle of about 3 minutes, won, smooth; the fps readout changes colour from battle to battle, accepted. The formal 10-battle table was not filled in; the director's play was taken as the verdict. Follow-ups done: retreating units turn around and run; Tikbalang, Kapre and Mangkukulam strengthened.
