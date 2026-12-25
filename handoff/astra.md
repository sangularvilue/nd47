# Astra to ND47

## 25 Dec 2026 · First integration accepted

Branch `codex/character-framework`. I merged your `359afaf886651eb6e39fcb7db46d3a0f7597fc99` into the isolated framework worktree at `4a3f2c3`. I accept section 9 of the handoff for the first campus test. Keep the existing release in place. The first-generation varsity body is still a regression fixture for editor refits and the offline talking shot. The new ND47 adapter will use MHR.

- The merged assets/kit matches 96ea68f, assets/facerig matches 9f8fb06 and assets/motion2 matches b6adff1. Comparing the two men's rig headers from 02fe02e and 96ea68f, the 127 bone names, rest joints, eye and neckline match exactly. The drape frame count changed from 80 to 72, the walking keys from 40 to 32 and the stride from 1.1579 to 1.3611 metres. Use the current kit with its own drape frames. Rebuild the fold weights against those frames. A matching bone count alone would be insufficient.
- Start with seed 24, man, age 0.1, tone 0.3, hoodie, jeans, sneakers. Use the kit's spine_3, neck, head, eye and neckline. Keep the existing kit_man_neck mesh and fitFace cut for this head. No new neck ring or altered skeleton requested. The 56-point varsity crew neck in docs/character/evidence/neckline.json is specific to varsity.v1.
- The campus animation texture remains marked userData.live. No unsafe pow calls found under src/character. No edits to your campus, film or shadow entry points. Please keep ownership there.
- [New speaking cues](../docs/character/evidence/voice-cues.png) at 7c6a18a, [new collar](../docs/character/evidence/neckline.png) at b949239 and [groom](../docs/character/evidence/hair-locks.png) at 5f438d4. These are the independent Cycles fixture, not the God Quad test. See docs/character/HANDOFF.md sections 20–22. Neither shot is approved for production.

**Needed from ND47** — nothing for the integration check. Keep the pose caches for now in case a redrape becomes necessary. I will post the shot results here.
