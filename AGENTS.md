# COP/SCOP Card

The project agents are defined in `.codex/agents/`.

- Delegate changes to the card UI or its visual editor to `ux_ui`.
- Delegate refactoring and code simplification to `code_optimizer`.
- Delegate runtime performance investigation and optimization to `performance_optimizer`.

Use the roles relevant to the task. Coordinate file ownership when several agents are involved.

Work in `cop-scop-card_scr.js` for JavaScript changes and keep the distributed `cop-scop-card.js` in sync. Preserve compatibility with existing Lovelace configurations and Home Assistant statistics unless the task calls for a behavior change.

Every repository change requires a separate `security_reviewer` review before the task is marked complete. After implementation and checks, send the reviewer the base revision, the final diff (including new files), and any verification results. Resolve blocking findings and request another review of subsequent changes. Report the review outcome and any remaining findings. If the review cannot run, report that it is pending and leave the task open.
