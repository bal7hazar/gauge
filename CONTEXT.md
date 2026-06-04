# Gauge — Project Context

> Context document for coding agents. Read this fully before working on the repo.
> Written in English to match agent-tooling conventions; the product owner (bal7hazar) communicates in French — ask if a French version is preferred.

## 1. What we are building

A **full-client** (no backend, no smart contract) **solo, score-chasing** number game called **Gauge**, as a playable web prototype.

- **Scope of this phase:** single-player, client-only. All randomness (the number draws and the gauge sizes) is generated client-side. There is **no** on-chain logic, server, or persistence yet.
- **One-line pitch:** each turn you place one of the numbers in your hand into a gauge; fill a gauge to **exactly** its target to clear it for points and replace it with a fresh gauge of a new size; you may never overshoot; you lose when nothing in your hand fits anywhere.
- **Part of a wider suite:** Gauge belongs to a planned family of small, hypercasual, fully-on-chain, number-themed games (alongside Nums, Rumm, and the Skyjo Solo prototype). This phase is a client-first prototype; the game logic is kept pure so it can later be ported to an on-chain/Dojo context (validation is trivial on-chain — just sums and comparisons).
- **The eventual competitive frame** (out of scope here): a run's score is meant to be compared against the **average** of all runs (for a later reward layer). For now we only produce a single-run score.

## 2. Why this design (filters it satisfies)

The suite is designed against three filters; Gauge is a deliberate, accepted profile:
1. **Fair** ✓ — the loss is always **self-inflicted**: you lose because your own past placements left every gauge with too little slack, never because of an unpreventable draw. There is no "dead on arrival" generation; it is a score game, so a bad streak just ends the run sooner.
2. **Luck-dominated** ✓ — the draws dominate the outcome; the hand of 3 hands back *some* agency (choose which number goes where) but is the only lever — the reserve was removed (see below) because it made the game too easy.
3. **Anti-bot** ~ (modest, accepted) — the core skill (managing "awkward remainders" / slack across gauges) resists a naïve one-line greedy but is not bot-proof; a strong bot plays it well. This is an **accepted limitation** — do **not** add anti-bot machinery.

## 3. Core mechanic

- **Gauges:** a small set of gauges (v1: **3**). Each gauge has a **target** (v1: a random integer in **[10, 30]**) and a **current sum** starting at **0**.
- **Hand:** the player holds a **hand of 3 numbers**, each a random integer (v1: **uniform `[1, 9]`**, independent). The hand **refills to 3** only once it is **completely empty** (you work through a batch of 3 before getting 3 new ones).
- **No reserve.** There is no side store and no way to defer a number — the only thing you control is *which gauge* receives each number. (An earlier reserve mechanic was removed: it gave too much deferral and made lockout too rare.)
- **Placement rule:** the player adds a number from the **hand** to **one** gauge where `current + n ≤ target`. Overshooting is **never allowed**.
- **Clear → fresh gauge:** if `current + n == target` (an **exact** hit), the gauge **clears**: it scores points, and it is **replaced by a brand-new gauge with a new random target** (v1: a fresh integer in **[10, 30]**), its current sum reset to **0**. The number of gauges stays constant; their sizes keep changing as you clear them.
- **Lockout (loss):** the game ends when **no number in the hand fits any gauge** (every placement would overshoot). Since there is no reserve, there is no deferral — no legal placement means the run is over.

## 4. Turn structure

Start of game: score = **0**. All gauges at 0 with random targets. The hand is filled with 3 numbers.

Each turn the player performs **exactly one** action:
- **Place** one number from the **hand** onto a gauge where it fits (`current + n ≤ target`). The number leaves play. An exact hit **clears** the gauge (+points) and **replaces it with a fresh gauge of a new random size**.

After the action, if the **hand is empty**, it immediately **refills to 3** new numbers.

**Lockout (game over):** when **no hand number fits any gauge**. (No reserve, so no deferral is possible.)

There is **no turn cost** and **no win state**: the game is **endless survival**; surviving longer means more chances to clear gauges for more points.

> Note: immediately after a clear there is always a gauge at 0 (the fresh one), which accepts any draw — so you can never be locked out right after clearing. Lockout only happens when **all** gauges are partially filled with too little slack for every number in hand. That tightening is the whole skill.

## 5. Scoring

- **Score = the sum of the targets of all gauges cleared during the run.** (Clearing a bigger gauge is worth more; the target scored is the one in effect at the moment of the clear.)
- The run ends at lockout. Residual (uncleared) sums in the gauges at game over **do not** score.
- Higher score is better. (Later: a run "wins" if its score beats the average of all runs — not implemented in this phase.)

## 6. Concrete v1 parameters (these are the ~50% difficulty tuning knobs)

The target difficulty is roughly a **50% chance of a "short/bad" run**. The levers below are set to plausible starting values and **must be tuned by playtest**:

| Parameter        | v1 value             | Effect on difficulty |
|------------------|----------------------|----------------------|
| Number of gauges | **3**                | More gauges = more placement flexibility = easier |
| Targets          | **random in [10, 30]** per gauge, redrawn on each clear | Bigger/varied targets = more depth; varied targets help exact-hits |
| Draw range       | **uniform `[1, 9]`** | Max draw (9) < min target (10) → every gauge has depth; small (~10) gauges still a bit coarse |
| Hand size        | **3** (refill when empty) | More = more choice = easier |

> History: earlier configs felt too lucky / blocked too fast — `30/50/70` draws `[1,15]`, then `5-10` draws `[1,9]` (ratio ≈ 1, too coarse). Then a hand + reserve were added for agency, but the **reserve made it too easy** (lockout too rare), so the reserve was removed and clears now spawn a **new, differently-sized gauge** to keep the slack puzzle fresh.

## 7. Rules decisions & open questions

### Decided (v1)
- **Hand of 3, no reserve.** The player chooses which number to place; the hand refills only when empty. (The reserve was removed because it made lockout too rare.)
- **Gauge targets random in [10, 30]; draws uniform [1, 9].** Max draw kept below the smallest target for depth/control.
- **Clear spawns a fresh gauge.** On an exact hit the gauge is replaced by a new gauge with a new random target (not reset to the same target).
- **Overshoot is illegal, not "grilling".** A number that would exceed a gauge simply cannot go there; you lose only when no placement is legal. (Alternative rejected: overshooting "grills"/locks a gauge.)
- **Draws are i.i.d. uniform**, no depletion (unlike Skyjo's deck).
- **Endless survival**, no turn cost, no win condition.
- **Score = Σ cleared targets.**

### Open (confirm)
1. **Difficulty after removing the reserve** — main risk now is the game becoming **too hard / short** (lockout too frequent). Tune gauge count / target range / hand size by playtest to land ~50%.
2. **New-gauge target distribution** — assumed the same `[10, 30]` uniform as the initial gauges. Could differ (e.g. scale up over time) — confirm.
3. **Score formula** — assumed `Σ cleared targets`. Alternatives: count of clears, or survival turns. Confirm.
4. **Number of gauges / exact target range** — `3` gauges, targets `[10,30]`; revisit by playtest.
5. **Deterministic seeding** — seedable RNG for reproducible runs/tests; live game uses a fresh seed.

## 8. Tech direction (proposed — confirm)

- **Full client**, web. Proposed stack: **React + Vite + TypeScript** (consistent with the owner's other repos), client-side seedable RNG. No backend/contract.
- Keep game logic **pure and isolated** (an RNG/draw module + a game-state reducer) so it is easy to unit-test and could later be ported to an on-chain/Dojo context.
- UI: the set of gauges with their current/target values, the hand of numbers, the running score, and a control to choose which gauge receives a chosen number.
- Suggested first slices: (1) seedable draw module with tests; (2) pure game-state reducer (placement legality, clear + fresh gauge, lockout, scoring) with tests; (3) minimal React UI on top.

### Visual direction (hard requirement)
- **Pure number aesthetic**, consistent with the suite. No skeuomorphic gimmicks.
- Present each gauge as a **filling bar / meter** that shows `current / target` and visibly approaches its target; clearing it **empties the bar and shows the new target** (a satisfying reset), not a "card" or token flip.
- The hand is a small set of **numbers**; placement is choosing which number goes on which gauge.
- Make the **slack** legible (how much room each gauge has left) since managing slack is the whole skill — e.g. show remaining capacity per gauge.
- Code may use any internal naming, but the player only ever sees **numbers, bars, and the running score**.

## 9. Status

- Playable client-only prototype. Core rules are **locked** (Section 7 → "Decided"); only v1 number-tuning and the minor points remain open.
- Next step: playtest to tune the ~50% difficulty now that the reserve is gone and clears spawn fresh gauges.
