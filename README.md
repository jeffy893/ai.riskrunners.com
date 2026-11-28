# Log4AI: Research Agenda Model
Site: https://ai.riskrunners.com
Source: https://github.com/jeffy893/ai.riskrunners.com

This site moved from `mind.riskrunners.com` to `ai.riskrunners.com`.

Interactive companion to the white paper *The Municipal Information New Deal (MIND)* (November 27, 2026), a signal from Paul Richards. It implements the seven research steps from section 12 of the paper.

## Run it
Open `index.html` in a browser. There is no build step, no server and no external library. Nothing is uploaded.

## Files
- `index.html`, `style.css`: page and styling (shared look with health.riskrunners.com).
- `js/core.js`: all model code (schema validation, SHA-256 hash chain, transition-matrix estimation, responsibility index simulation, influence tests, vendor grading). No DOM code.
- `js/ui.js`: reads the inputs, draws the SVG charts and tables.
- `test.js`: run `node test.js` to check the core code.
- `ai-logo.svg`, `ai-logo.png`: 1200x630 link-preview image (Open Graph and Twitter card). `ai-icon.*`, `favicon.png`, `apple-touch-icon.png`: icons.
- `paper/`: the white paper as PDF and self-contained HTML.

## Steps
| Tab | Agenda step | What it does |
|---|---|---|
| Origins (2022) | Foreword of the paper | The 2022 MIND outline: xenia and the owner–manager dichotomy, with six concepts and six other foundations, each tied to where it returns in Log4AI. Author's recollection, unverified. |
| 1 Draft the schema | Draft the Log4AI schema | Live record builder and validator. Checks whether a schema change keeps old records readable (add only). |
| 2 Map to standards | Map to existing standards | Crosswalk of Log4AI fields to OpenTelemetry GenAI and W3C PROV, with covered, partial and gap status. |
| 3 Estimate P | Estimate P from real logs | Counts S1/S2/S3 transitions, 95% Wilson intervals, long-run time in S3 and recovery time, with and without correction. Accepts your own log. |
| 4 Compute R(t) | Compute R(t) for a deployment | Simulates three governance profiles and tests whether R(t) separates them against a policy target. |
| 5 Influence tests | Test the managerial-influence tests | Three tests on a proposed index, plus a hash-chained log you can tamper with. |
| 6 Verify vendors | Verify vendor storage practices | Blank form. An answer counts only with a source. |
| 7 Futures | Price a responsibility future and stress-test it | Prices a contract on the distribution of R across a portfolio of entities, gated by the influence tests. Then simulates manufactured negligence (injected breach events) with and without `origin` provenance in the log. Paper §7.1 and §7.2. |

## Data and limits
- All defaults are synthetic or placeholder. Step 3 accepts your own `trace,step,state,corrected` lines.
- Step 3 takes the S1 to S3 labels as given. Defining them for a real system is open.
- Step 4 targets (5, 25, 60) are placeholders, not recommendations.
- The step 2 mapping is the author's reading of public specifications and must be checked against current versions.
- Step 6 contains no vendor facts.
- Nothing here is legal, actuarial, insurance or investment advice.

A Risk Runners project under Integral Mass. Paper published by Perry Dime Publications, a division of Richards Plus, LLC.

## License
GNU Affero General Public License v3.0. See `LICENSE`.
