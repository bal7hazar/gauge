# Gauge — Project Context

> Context document for coding agents. Read this fully before working on the repo.
> Written in English to match agent-tooling conventions; the product owner (bal7hazar) communicates in French — ask if a French version is preferred.

## 1. What we are building

A **full-client** (no backend, no smart contract) **solo, score-chasing** number game called **Gauge**, as a playable web prototype.

- **Scope of this phase:** single-player, client-only. All randomness (the number draws) is generated client-side. There is **no** on-chain logic, server, or persistence yet.
- **One-line pitch:** each turn you get a random number and drop it into one of several gauges; fill a gauge to **exactly** its target to clear it for points; you may never overshoot; you lose when the drawn number fits nowhere.
- **Part of a wider suite:** Gauge belongs to a planned family of small, hypercasual, fully-on-chain, number-themed games (alongside Nums, Rumm, and the Skyjo Solo prototype). This phase is a client-first prototype; the game logic is kept pure so it can later be ported to an on-chain/Dojo context (validation is trivial on-chain — just sums and comparisons).
- **The eventual competitive frame** (out of scope here): a run's score is meant to be compared against the **average** of all runs (for a later reward layer). For now we only produce a single-run score.

## 2. Why this design (filters it satisfies)

The suite is designed against three filters; Gauge is a deliberate, accepted profile:
1. **Fair** ✓ — the loss is always **self-inflicted**: you lose because your own past placements left every gauge with too little slack, never because of an unpreventable draw. There is no "dead on arrival" generation; it is a score game, so a bad streak just ends the run sooner.
2. **Luck-dominated** ✓ — the draw sequence dominates the outcome, which compresses the skill gap.
3. **Anti-bot** ~ (modest, accepted) — the core skill (managing "awkward remainders" / slack across gauges) resists a naïve one-line greedy but is not bot-proof; a strong bot plays it well. This is an **accepted limitation** — do **not** add anti-bot machinery.

## 3. Core mechanic

- **Gauges:** a small set of gauges (v1: **3**). Each gauge has a fixed **target** value and a **current sum** that starts at **0**.
- **Draw:** each turn, a single random integer **n** is produced from a fixed distribution (v1: **uniform over `[1, 15]`**, independent each turn — no deck/depletion).
- **Placement rule:** the player adds **n** to **exactly one** gauge, and only to a gauge where `current + n ≤ target`. Overshooting is **never allowed**.
- **Clear:** if `current + n == target` (an **exact** hit), the gauge **clears**: it scores points and its current sum resets to **0**, free to be filled again.
- **Lockout (loss):** if **n cannot be legally placed on any gauge** (every gauge would overshoot), the game **ends**.

## 4. Turn structure

Start of game: score = **0**. All gauges at 0.

Each turn:
1. A number **n** is drawn from the distribution.
2. If **at least one** gauge can legally accept it (`current + n ≤ target`), the player **must** add **n** to one such gauge of their choice.
   - If that placement hits the target exactly → the gauge **clears** (+points, reset to 0).
3. If **no** gauge can accept it → **game over**.

There is **no turn cost** and **no win state**: the game is **endless survival**, and surviving longer means more chances to clear gauges for more points.

## 5. Scoring

- **Score = the sum of the targets of all gauges cleared during the run.** (Clearing a harder/bigger gauge is worth more.)
- The run ends at lockout. Residual (uncleared) sums in the gauges at game over **do not** score.
- Higher score is better. (Later: a run "wins" if its score beats the average of all runs — not implemented in this phase.)

## 6. Concrete v1 parameters (these are the ~50% difficulty tuning knobs)

The target difficulty is roughly a **50% chance of a "short/bad" run**. The three levers below are set to plausible starting values and **must be tuned by playtest**:

| Parameter        | v1 value             | Effect on difficulty |
|------------------|----------------------|----------------------|
| Number of gauges | **3**                | More gauges = more placement flexibility = easier |
| Targets          | **30 / 50 / 70**     | Larger/odder targets = harder to hit exactly |
| Draw range       | **uniform `[1, 15]`**| Bigger numbers vs. small remaining slack = more lockouts |

> Reference config used in design examples (smaller/faster, for tests): 3 gauges `10 / 15 / 20`, draws `[1, 9]`.

## 7. Rules decisions & open questions

### Decided (v1)
- **Overshoot is illegal, not "grilling".** A number that would exceed a gauge simply cannot go there; you lose only when it fits **nowhere**. (Alternative considered and rejected for v1: overshooting "grills"/locks a gauge.)
- **Draws are i.i.d. uniform**, no depletion (unlike Skyjo's deck).
- **Endless survival**, no turn cost, no win condition.
- **Score = Σ cleared targets.**

### Open (minor — sensible defaults assumed; confirm)
1. **Exact v1 numbers** (gauge count / targets / draw range) — placeholders above; settle by playtest to hit ~50%.
2. **Score formula** — assumed `Σ cleared targets`. Alternatives: count of clears, or survival turns. Confirm.
3. **Non-uniform draw distribution** as an extra tuning lever — assumed **not** needed for v1 (uniform). Confirm.
4. **Deterministic seeding** — for reproducible runs/tests we will support a seedable RNG; the live game uses a fresh seed.

## 8. Tech direction (proposed — confirm)

- **Full client**, web. Proposed stack: **React + Vite + TypeScript** (consistent with the owner's other repos), client-side seedable RNG. No backend/contract.
- Keep game logic **pure and isolated** (an RNG/draw module + a game-state reducer) so it is easy to unit-test and could later be ported to an on-chain/Dojo context.
- UI: the set of gauges with their current/target values, the current drawn **number**, the running score, and a control to choose which gauge receives the number.
- Suggested first slices: (1) seedable draw module with tests; (2) pure game-state reducer (placement legality, clear, lockout, scoring) with tests; (3) minimal React UI on top.

### Visual direction (hard requirement)
- **Pure number aesthetic**, consistent with the suite. No skeuomorphic gimmicks.
- Present each gauge as a **filling bar / meter** that shows `current / target` and visibly approaches its target; clearing it **empties the bar** (a satisfying reset), not a "card" or token flip.
- The draw is a **single incoming number**, shown clearly; placement is choosing a gauge.
- Make the **slack** legible (how much room each gauge has left) since managing slack is the whole skill — e.g. show remaining capacity per gauge.
- Code may use any internal naming, but the player only ever sees **numbers, bars, and the running score**.

## 9. Status

- Initial spec. **No code yet.** Core rules are **locked** (Section 7 → "Decided"); only v1 number-tuning and the minor points remain open.
- Next step: confirm the proposed tech stack (Section 8), then scaffold (draw module → pure reducer → minimal React UI), each slice with tests, and playtest to tune the ~50% difficulty.
