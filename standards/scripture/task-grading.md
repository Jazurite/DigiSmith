# Task grading

Approved by Jack, 2026-12-23. Grade every task during refinement, and write the grade in the plan. The build only reads it. The grade gives
the models, the steps and the budget.

Give 0, 1 or 2 points for each trait:

| Trait | 0 | 1 | 2 |
|---|---|---|---|
| Size | One small edit | A few files | Many files or a new part |
| Clarity | The exact change is given | Some choices are open | Needs a design first |
| Logic | Text or style only | Ordinary logic | State, timing, data or many edge cases |
| Risk if wrong | Easy to see and undo | Users notice | Data, money, security or a release |
| Checking | Tests cover it | Partly covered | Hard to test |

| Total | Level | What happens |
|---|---|---|
| 0 to 2 | Light | `build-small` at low effort. The tests check it |
| 3 to 6 | Standard | `build-small`, one proofread by the builder, tests |
| 7 to 10 | Heavy | `build-hard`, tests, then `review`, then `fixer`. No proofread |

- **Risk comes first.** Risk 2 always adds `review` and `fixer`, and always gets the Heavy budget. The builder still follows the total.
- **The models** are in `standards/global/scripture-matrix.json`, under the names above.
- **Record every grade** with the model, the price and the result.
- The limits between the levels are a guess. Laboratory hypothesis H17 tests them.
