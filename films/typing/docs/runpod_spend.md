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
| 2026-12-02 06:07 | batch 04_test_size.json: 1 jobs (z-image-turbo) | $0.0050 | $8.6417 | $8.6417 | $0.0000 reported; balance moved $0.0000 |
| 2026-12-02 06:07 | batch 05_test_seedream_t2i.json: 1 jobs (seedream-v4-t2i) | $0.0270 | $8.6417 | $8.6417 | $0.0270 reported; balance moved $0.0000 |
| 2026-12-02 06:17 | batch 06_production_AB.json: 18 jobs (seedream-v4-edit, seedream-v4-t2i) | $0.4860 | $8.6417 | $8.3987 | $0.4860 reported; balance moved $0.2430 |
| 2026-12-02 06:27 | batch 07_production_C.json: 19 jobs (seedream-v4-edit, seedream-v4-t2i) | $0.5130 | $8.3987 | $7.7777 | $0.5130 reported; balance moved $0.6210 |
| 2026-12-02 06:31 | batch 08_fix_and_i2v_test.json: 3 jobs (seedream-v4-edit, wan-2-2-i2v-720) | $0.3540 | $7.7777 | $7.5617 | $0.3540 reported; balance moved $0.2160 |
| 2026-12-02 06:41 | batch 09_i2v.json: 2 jobs (wan-2-2-i2v-720) | $0.6000 | $7.5617 | $6.9617 | $0.6000 reported; balance moved $0.6000 |
| 2026-12-02 06:42 | batch 10_sunshower_retake.json: 2 jobs (seedream-v4-t2i) | $0.0540 | $6.9617 | $6.9617 | $0.0540 reported; balance moved $0.0000 |
| 2026-12-02 06:44 | batch 11_sunshower_away.json: 2 jobs (seedream-v4-edit) | $0.0540 | $6.9617 | $6.9617 | $0.0540 reported; balance moved $0.0000 |
| 2026-12-02 06:48 | batch 12_i2v_sunshower.json: 1 jobs (wan-2-2-i2v-720) | $0.3000 | $6.9617 | $6.5537 | $0.3000 reported; balance moved $0.4080 |
| 2026-12-02 08:10 | final audit: no pods, no serverless workers of ours running, spend/hr $0; all compositing, 3-D and both renders done locally | - | - | $6.2537 | - |
| 2026-12-02 16:04 | batch 13_v2_motion.json: 11 jobs (seedream-v4-edit, wan-2-2-i2v-720) | $3.0270 | $6.2537 | $5.0267 | $3.0270 reported; balance moved $1.2270 |
| 2026-12-02 19:56 | batch 14_v3_fixes.json: 7 jobs (seedream-v4-edit, seedream-v4-t2i) | $0.1890 | $3.2267 | $3.2267 | $0.1890 reported; balance moved $0.0000 |
| 2026-12-02 22:31 | batch 15_v4_phone_pov.json: 2 jobs (seedream-v4-edit) | $0.0540 | $3.0377 | $3.0377 | $0.0540 reported; balance moved $0.0000 |

Running total spent: $6.1100 of $9.09 budget (usable before floor: $8.09; 80 % stop line: $7.27)
