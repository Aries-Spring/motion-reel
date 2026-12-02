# RunPod spend log: Typing...

Budget = the account balance at the start of the project. Floor: keep at least $1.00 untouched.
Stop rule: if projected spend reaches 80 % of the budget ($7.27), stop and ask before going on.

| when (UTC) | what | est. cost | balance before | balance after | actual |
|---|---|---|---|---|---|
| 2026-12-02 | starting balance (GraphQL `myself.clientBalance`), spend/hr $0, nothing running | - | - | $9.0937 | - |
| 2026-12-02 05:55 | batch 00_test_zimage.json: 1 jobs (z-image-turbo) | $0.0050 | $9.0937 | $9.0937 | $0.0050 reported; balance moved $0.0000 |
| 2026-12-02 05:57 | batch 01_explore.json: 10 jobs (z-image-turbo) | $0.0500 | $9.0937 | $9.0937 | $0.0500 reported; balance moved $0.0000 |
| 2026-12-02 05:59 | batch 02_test_edit_models.json: 3 jobs (google-nano-banana-2-edit, qwen-image-edit-2511, seedream-v4-edit) | $0.1345 | $9.0937 | $9.0937 | $0.1345 reported; balance moved $0.0000 |
| 2026-12-02 06:02 | batch 03_character_sheet.json: 2 jobs (google-nano-banana-2-edit) | $0.2600 | $9.0937 | $8.9042 | $0.2625 reported; balance moved $0.1895 |

Running total spent: $0.4520 of $9.09 budget (usable before floor: $8.09; 80 % stop line: $7.27)
