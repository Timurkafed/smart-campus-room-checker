---
title: "AI Evidence - Assignment #04"
subtitle: "Exact prompts and complete, unedited answers"
author: "Fedorov Timur, Practice group Tue 09-12"
date: "Claude (Anthropic), model Claude Opus 5.5, 10 December 2026"
---

# How this evidence was produced

- **Main assistant:** Claude Opus 5.5 in claude.ai wrote the code, tests and report draft from my instructions.
- **Separate review sessions:** for each prompt below I opened a **new Claude session** that could only **read**
  the project (exchange 03 could also run the tests). None of them could change files.
- **Answers are copied in full, without edits.** My decision and verification for each answer are in the table below
  and in Appendix A of the report.

| # | Topic | My decision | Verification |
|---|---|---|---|
| 01 | Analysis of the old code | R1-R7 accepted; **B1 rejected** (AI saw a flat copy of files); `<select>` changed to cards | `evidence/04`, `05`, `06`; T22, T25 |
| 02 | Strategy pattern? | Accepted "no Strategy" (decision D3) | matches Practice #09 rule |
| 03 | Code review of the final version | All 8 findings accepted; 4 bugs confirmed by failing tests first | `evidence/07` (4 fail) -> `evidence/08` (35/35) |
| 04 | Missing test cases | All 6 added (T26-T28, T31-T33) | 35/35; mutants caught |
