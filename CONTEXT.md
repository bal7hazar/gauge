# Gauge — Project Context

> Context document for coding agents. Read this fully before working on the repo.
> Written in English to match agent-tooling conventions; the product owner (bal7hazar) communicates in French — ask if a French version is preferred.

## 1. What we are building

A **full-client** (no backend, no smart contract) **solo, score-chasing** number game called **Gauge**, as a playable web prototype.

- **Scope of this phase:** single-player, client-only. All randomness (the number draws) is generated client-side. There is **no** on-chain logic, server, or persistence yet.
- **One-line pitch:** you juggle a small hand of numbers (plus a reserve) and drop them into gauges; fill a gauge to **exactly** its target to clear it for points; you may never overshoot; you lose when nothing you hold fits anywhere.
- **Part of a wider suite:** Gauge belongs to a planned family of small, hypercasual, fully-on-chain, number-themed games (alongside Nums, Rumm, and the Skyjo Solo prototype). This phase is a client-first prototype; the game logic is kept pure so it can later be ported to an on-chain/Dojo context (validation is trivial on-chain — just sums and comparisons).
- **The eventual competitive frame** (out of scope here): a run's score is meant to be compared against the **average** of all runs (for a later reward layer). For now we only produce a single-run score.

## 2. Why this design (filters it satisfies)

The suite is designed against three filters; Gauge is a deliberate, accepted profile:
1. **Fair** ✓ — the loss is always **self-inflicted**: you lose because your own past placements left every gauge with too little slack, never because of an unpreventable draw. There is no "dead on arrival" generation; it is a score game, so a bad streak just ends the run sooner.
2. **Luck-dominated** ~ — the draws still dominate, but the hand-of-3 + reserve deliberately hand agency back to the player (to fix a "too lucky" playtest), so luck is dialed down in exchange for control/fun.
3. **Anti-bot** ~ (modest, accepted) — the core skill (managing "awkward remainders" / slack across gauges) resists a naïve one-line greedy but is not bot-proof; a strong bot plays it well. This is an **accepted limitation** — do **not** add anti-bot machinery.

## 3. Core mechanic

- **Gauges:** a small set of gauges (v1: **3**). Each gauge has a **target** (v1: a random integer in **[10, 30]**, fixed for the run) and a **current sum** starting at **0**.
- **Hand:** the player holds a **hand of 3 numbers**, each a random integer (v1: **uniform `[1, 9]`**, independent). The hand **refills to 3** only once it is **completely empty** (you work through a batch of 3 before getting 3 new ones).
- **Reserve:** a side store holding **up to 3 numbers**. The player may move a number from the hand into the reserve to defer it.
- **Placement rule:** the player adds a number (from hand or reserve) to **one** gauge where `current + n ≤ target`. Overshooting is **never allowed**.
- **Clear:** if `current + n == target` (an **exact** hit), the gauge **clears**: it scores points and resets to **0**, free to be filled again.
- **Lockout (loss):** the game ends when **no available number (hand + reserve) fits any gauge** and the player **cannot defer** (reserve full / hand empty) — i.e. no legal move remains.

## 4. Turn structure

Start of game: score = **0**. All gauges at 0. The hand is filled with 3 numbers; the reserve is empty.

Each turn the player performs **exactly one** action:
- **(A) Place** one number (from the **hand** or the **reserve**) onto a gauge where it fits (`current + n ≤ target`). An exact hit **clears** the gauge (+points, reset to 0). The number leaves play.
- **(B) Stash** one number from the **hand** into the **reserve** (only if the reserve has room). The number is deferred for later.

After the action, if the **hand is empty**, it immediately **refills to 3** new numbers.

**Lockout (game over):** when the player has **no legal action** — no hand-or-reserve number fits any gauge, and no stash is possible (reserve full or hand empty).

There is **no turn cost** and **no win state**: the game is **endless survival**; surviving longer means more chances to clear gauges for more points.

> Note: the hand (3) + reserve (3) give up to **6 numbers** of flexibility. This is the main lever that fights the "too lucky / blocked too fast" feel — but watch for the opposite failure (lockout becomes too rare → game too easy). Tune via gauge count / targets / reserve size.

## 5. Scoring

- **Score = the sum of the targets of all gauges cleared during the run.** (Clearing a harder/bigger gauge is worth more.)
- The run ends at lockout. Residual (uncleared) sums in the gauges at game over **do not** score.
- Higher score is better. (Later: a run "wins" if its score beats the average of all runs — not implemented in this phase.)

## 6. Concrete v1 parameters (these are the ~50% difficulty tuning knobs)

The target difficulty is roughly a **50% chance of a "short/bad" run**. The three levers below are set to plausible starting values and **must be tuned by playtest**:

| Parameter        | v1 value             | Effect on difficulty |
|------------------|----------------------|----------------------|
| Number of gauges | **3**                | More gauges = more placement flexibility = easier |
| Targets          | **random in [10, 30]** per gauge, fixed for the run | Bigger/varied targets = more depth; varied targets help exact-hits |
| Draw range       | **uniform `[1, 9]`** | Max draw (9) < min target (10) → every gauge has depth; small (~10) gauges still a bit coarse |
| Hand size        | **3** (refill when empty) | More = more choice = easier |
| Reserve size     | **3**                | More = more deferral = easier (main over-easy risk) |

> History: earlier configs felt too lucky / blocked too fast — `30/50/70` draws `[1,15]`, then `5-10` draws `[1,9]` (ratio ≈ 1, too coarse). The fix: (a) keep max draw below the smallest target, and (b) add hand+reserve agency.

## 7. Rules decisions & open questions

### Decided (v1)
- **Hand of 3 + reserve of up to 3.** The player chooses which number to place and may stash awkward numbers; the hand refills only when empty. (Added to fix the "too lucky / blocked too fast" playtest feedback.)
- **Gauge targets random in [10, 30]; draws uniform [1, 9].** Max draw kept below the smallest target for depth/control.
- **Overshoot is illegal, not "grilling".** A number that would exceed a gauge simply cannot go there; you lose only when no legal move remains. (Alternative rejected: overshooting "grills"/locks a gauge.)
- **Draws are i.i.d. uniform**, no depletion (unlike Skyjo's deck).
- **Endless survival**, no turn cost, no win condition.
- **Score = Σ cleared targets.**

### Open (confirm)
1. **Hand/reserve interaction model** (as specified in §4): place-from-hand-or-reserve vs. stash-from-hand; refill when hand empty; lockout = no legal move. Confirm this is the intended model.
2. **Difficulty after adding flexibility** — main risk is the game becoming **too easy** (lockout too rare). Tune gauge count / targets / reserve size by playtest to land ~50%.
3. **Score formula** — assumed `Σ cleared targets`. Alternatives: count of clears, or survival turns. Confirm.
4. **Number of gauges / exact target range** — `3` gauges, targets `[10,30]`; revisit by playtest.
5. **Deterministic seeding** — seedable RNG for reproducible runs/tests; live game uses a fresh seed.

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
