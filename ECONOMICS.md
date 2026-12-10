# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: Langfuse project `My Project`, session (broadcast) ids `96948c10-82f0-4066-a07c-c23266d51cfd` (Fenrir) and `2396c266-bd5e-4df4-978f-95d487edfca0` (Puck).
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Fenrir`. Persona: `Kevin`.

| Number                                   | Value   | Where I found it                                            |
| ---------------------------------------- | ------- | ----------------------------------------------------------- |
| Lines in the broadcast                   | 18      | Langfuse: generations in the trace                          |
| Cost per line (average)                  | $0.0102 | Langfuse: trace cost / lines ($0.1836 / 18)                 |
| Cost per game (one 2-minute broadcast)   | $0.1836 | Langfuse: the trace's total cost                            |
| Latency (update to first audio, average) | 770 ms  | Langfuse: the generations' latency (591 to 962 ms)          |
| Audio seconds per game                   | 148.8 s | Langfuse metadata `audioSeconds`, summed                    |
| Cost per viewer-hour                     | $4.35   | Cost per game x (60 / game minutes) = $0.1836 x (60 / 2.53) |

The game took 2.53 minutes from the first update to the last line (152 s, first `startTime` to last `endTime` in the trace).

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Audio in costs the most: $0.108 of $0.184 (59%), because the model hears all of its own past lines again on every new line. A line's input grew from 903 tokens on the first line to 6,516 on the last, so the last line cost $0.016 against $0.005 for the first. Audio out is $0.046 (25%), text in $0.020 (11%), thinking $0.009 (5%).

## 2. Two voices or two personas

I compared: two voices, Fenrir and Puck, with the same Kevin persona, on the same game (`r01-s01`).

|                               | Option A: Fenrir                                                                                                                                    | Option B: Puck                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Cost per game                 | $0.1836                                                                                                                                             | $0.1672                                                                                             |
| Cost per line                 | $0.0102 (18 lines)                                                                                                                                  | $0.0111 (15 lines)                                                                                  |
| Audio seconds per game        | 148.8 s                                                                                                                                             | 153.9 s                                                                                             |
| Latency (average)             | 770 ms                                                                                                                                              | 731 ms                                                                                              |
| Which sounded better, and why | Fenrir. It is the "excitable" voice, so it fits Kevin, who screams at everything. Its lines were shorter, so it reacted to more moments (18 lines). | Puck is upbeat but less intense. It talked in fewer, longer lines (15), so it called fewer moments. |

Which is cheaper? Which is better? Is the better one worth its cost?
Puck is 9% cheaper per game ($0.017 less) because it said 3 fewer lines, even though each of its lines cost a bit more. Fenrir is the better fit for Kevin. At under 2 cents more per game, it is worth it.

## 3. My price

Model (pick one): **per viewer** (pay per game).

|                                       | Value                           |
| ------------------------------------- | ------------------------------- |
| Price                                 | $0.99 per game watched          |
| Cost to serve that unit               | $0.1836 (one Fenrir broadcast)  |
| Gross margin = (price - cost) / price | 81% = ($0.99 - $0.1836) / $0.99 |

How I worked out the cost of one unit:
One game is one live session, and one session is one Langfuse trace, so the cost of a unit is the trace's total cost: $0.1836. I did not need to guess how many hours a viewer watches.

Why a customer would pay this price:
Players want to relive their own games with a hype caster, and a game is a 2-minute treat, so under a dollar is an easy yes. Per game also means a heavy viewer can never cost me more than they pay.

What a viewer sees on the pricing page:

> Watch any game with Kevin, your live AI commentator, for $0.99. No subscription: pay only for the games you want to relive.

## 4. One residual risk

The cost per line grows during a game: the model hears its own past lines again, so input went from 903 to 6,516 tokens per line. A longer game, or a chattier persona, costs more than my $0.18 test game, and the margin shrinks. A game twice as long could cost about 3 to 4 times as much, not 2. To control it, I would cap the lines per game, or restart the live session halfway so the past audio is dropped, and re-check the cost in Langfuse on the longest game.
