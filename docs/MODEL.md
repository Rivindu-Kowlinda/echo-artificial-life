# ECHO model specification

## Units and clock

Position is measured in arbitrary world units; time is simulation seconds; energy is arbitrary **EU**. One tick is 0.05 seconds. All organisms first sense the same pre-movement world and execute dense inference, then physical consequences run in stable ID order. Seeded random draws govern founders, resources, mutation, and explicit interventions. JavaScript double precision is used throughout the engine. Identical code, settings, seeds, interventions, and tick counts reproduce results; cross-engine bitwise floating-point identity is not promised.

## The 24 inputs, in order

Direction inputs are body-relative: forward = `cos(target angle − heading) × proximity`, lateral = `sin(target angle − heading) × proximity`. Proximity is `max(0, 1 − distance / sensing radius)`. Missing targets encode three zeros. The radius is the global base multiplied by the inherited sensing trait.

| Index | Input                                 | Encoding                                                     |
| ----- | ------------------------------------- | ------------------------------------------------------------ |
| 0     | Energy                                | clamp(energy / 180, 0, 1)                                    |
| 1     | Health                                | health / 100 at inference time                               |
| 2     | Lifespan progress                     | clamp(age / inherited lifespan, 0, 1)                        |
| 3–5   | Food/prey forward, lateral, proximity | Nearest resource for foragers; nearest forager for hunters   |
| 6     | Food concentration                    | clamp(resources within radius / 20, 0, 1)                    |
| 7–9   | Threat forward, lateral, proximity    | Nearest hunter for foragers; zero for hunters                |
| 10–12 | Neighbour forward, lateral, proximity | Nearest other living organism                                |
| 13    | Population density                    | clamp(other living neighbours / 15, 0, 1)                    |
| 14    | Speed                                 | clamp(speed / 70, 0, 1)                                      |
| 15    | Angular velocity                      | previous executed turning rate / 3                           |
| 16–18 | Obstacle forward, lateral, proximity  | Nearest obstacle centre within radius plus obstacle radius   |
| 19    | Temperature                           | Constant 0.5 in this model; no temperature dynamics          |
| 20    | Season abundance                      | 1 normally; 0.6 + 0.4 cos(time / 25) in Adaptation Challenge |
| 21    | Sensing trait                         | clamp(inherited sensing / 2, 0, 1)                           |
| 22    | Speed trait                           | clamp(inherited speed / 2, 0, 1)                             |
| 23    | Role                                  | 0 forager, 1 hunter                                          |

The first version has no line-of-sight occlusion; organisms can sense across obstacles. Hazards cause contact damage, while the obstacle sensors describe solid terrain. These are model choices, not biological claims.

## Seven motor outputs

| Output            | Function and range | Consequence                                                                               |
| ----------------- | ------------------ | ----------------------------------------------------------------------------------------- |
| Forward thrust    | sigmoid, [0, 1]    | Multiplies target speed                                                                   |
| Turning           | tanh, [−1, 1]      | Heading changes by output × 3 rad/s                                                       |
| Locomotion effort | sigmoid, [0, 1]    | Speed multiplier 0.25 + 0.75 × output                                                     |
| Consume / attack  | sigmoid, [0, 1]    | Above 0.5 permits resource contact consumption or prey contact damage                     |
| Rest              | sigmoid, [0, 1]    | Speed multiplier 1 − 0.85 × output                                                        |
| Social signal     | sigmoid, [0, 1]    | Observable scalar signal; not interpreted as cooperation or included in neighbour sensing |
| Reproduce         | sigmoid, [0, 1]    | Above 0.5 permits reproduction when physiology, age, cooldown, and population cap allow   |

Maximum base speed is 48 units/s for foragers and 64 for hunters, multiplied by the inherited speed trait. Executed speed approaches target speed by 20% per tick. Heading is controlled by neural turning except physical boundary reflection. Obstacles constrain positions and dissipate speed; they do not inject a substitute steering algorithm.

## Biology and environment

- Metabolic loss: `metabolicCost × metabolism trait × role factor × dt`, with hunter factor 1.35.
- Movement loss: `movementCost × speed × dt`.
- Each food resource provides up to 28 EU, bounded by the organism's 180 EU reserve capacity. Contact distance is 14 units.
- Hunters attack living foragers within 17 units, causing 40 health/s and gaining 15 EU/s. A kill grants another 35 EU. This is an explicit ecological rule, not a conservation-accurate biochemical model.
- Hazards cause 8 health/s inside their radius. Organisms above 100 EU recover 0.8 health/s.
- Reproduction requires age greater than 12 s, at least 18 s since the last birth, sufficient energy, reproductive output above 0.5, and available population capacity. Default parent cost is 55 EU; offspring start at 65 EU. This reproductive energy rule includes a model subsidy and is not energy-conserving.
- Founders start with 80–125 EU; lifespan is sampled from 260–420 s. Age, depleted energy, predation, or hazard damage can cause death. There is no hidden replacement of extinct populations.
- Resources regenerate through a deterministic fractional budget, up to configured capacity. Manual addition can exceed that capacity temporarily; the capacity bounds regeneration, not explicit interventions.

## Genetic inheritance

Each connection and bias independently mutates with configured probability. Its delta is Gaussian with configured standard deviation, bounded to [−8, 8]. An unchanged parameter is not counted as a mutation. Children also inherit physiological traits, with independently sampled multiplicative changes. Every offspring records exact before/after neural mutations and a parent ID. Generations overlap and are defined as parent generation plus one.

Founders use a documented sparse sensor-seeking prior within dense matrices, plus random variation. The prior routes food/prey lateral inputs toward turning, threat lateral inputs toward avoidance for foragers, and obstacle lateral inputs toward avoidance. The subsequent inference is the actual controller, not a display layer over separately scripted motion.

Manual surgery changes a real parameter and marks the organism and its descendants as experimental variants. Restoring parameters recovers the brain before surgery and preserves inherited manual-variant attribution. Archived deceased organisms cannot be surgically edited.

## Observation semantics

Foraging, pursuing, evading, exploring, resting, feeding, hunting, and reproduction labels derive from outputs, sensed proximity, speed, and actual contacts. “Evading” is a proximity-and-motion description, not proof of successful avoidance. Leaving hunter detection range is recorded as an encounter separation, not a proven deliberate escape.

A trace records a full immutable brain, inputs, activations, and output vector, with position, heading, speed, and energy at event recording. The neural inference can be independently recomputed from the recorded input/parameter pair. Post-action energy is intentionally separate from the pre-action energy input.

Neural edge colour distinguishes weight sign; intensity reflects magnitude or weighted input contribution according to the selected mode. Influence is local arithmetic, not a total causal model. Brain comparisons evaluate both parameter sets against the same input vector. Evolution difference highlights current absolute weight differences; the offspring's mutation table separately preserves exact inherited mutation deltas.

No invented decision latency, fictional fitness progress, guaranteed emergence, random “AI thoughts,” or biological propagation delays are displayed.
