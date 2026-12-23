# LiftScope

[Open the dashboard](https://aderovick.github.io/liftscope/) · [Download the sample CSV](https://aderovick.github.io/liftscope/sample.csv) · [Victor Odhiambo Adero’s portfolio](https://aderovick.github.io/portfolio/#work)

A campaign market records 9,799 orders over four weeks. How many would have happened without the campaign? LiftScope uses daily order counts from comparison markets to estimate that baseline. The interactive demo, data generator and analysis run in a browser.

![LiftScope simulation comparing daily orders with a synthetic control](preview.png)

## Reproduce the example

Open **Paid social launch** or import [sample.csv](sample.csv). Choose Nairobi and 27 July 2026. The simulation spans 84 days across 12 markets. It uses 56 days to fit the baseline and 28 days to measure the gap. On import, enter $24,000 in spend and $58 per order to reproduce the commercial assumptions.

| Quantity | Simulated result |
| --- | ---: |
| Observed orders after launch | 9,799 |
| Estimated orders without campaign | 8,128 |
| Estimated incremental orders | +1,671 |
| Estimated lift | +20.6% |
| Effect built into the simulation | +1,695 |
| Estimate without Nakuru, the largest control | +1,649 |
| Incremental revenue per dollar of spend | $4.04 |

The estimator misses the simulated effect by 24 orders. Open **Diagnostics** to see how much weight each market receives. Then switch to **No added effect**. It estimates a small gap of −24 orders. In **Stock disruption**, a local supply shock produces a large negative gap. A gap alone cannot identify its cause. These are simulated scenarios with Kenyan place names. They make no claims about a client or actual demand in those markets.

## Bring your own data

- Use one campaign market and comparable markets with no exposure to the campaign. Choose the launch date and the comparison group before looking at results. Check for spillovers, concurrent promotions, reporting changes and local supply constraints.
- Use a UTF-8 CSV up to 1 MiB with a header beginning with `date` and 5–20 unique market names. Include 35–365 consecutive rows in ascending YYYY-MM-DD order.
- Provide one whole order count between 0 and 10,000,000 per market and date. Leave no empty cells. Each market needs positive total volume before launch.
- Include at least 28 days before launch and at least 7 days beginning on launch day. The last row defines the measurement end date.
- Use daily totals only. Imported data stays in the current tab. Reloading clears it. Downloaded files may contain sensitive market results.

The simulator moves the event when you change the target or date. An imported CSV stays fixed when you change the analysis window. A saved report contains the assumptions, chart and diagnostics. The daily CSV gives the underlying comparisons.

## Estimator

[model.js](model.js) divides each market series by its own pre-launch mean. The optimizer fits the normalized target `y` with normalized donor matrix `X` over the first `T` days.

```text
minimize  ||y − Xw||² / T + 0.0001 ||w||²
subject to  w ≥ 0  and  sum(w) = 1
```

Only pre-launch values enter the objective. The solver uses simplex projection and active-set refinement. It rescales the weighted daily series by the target's pre-launch mean. Summing observed orders minus this baseline over the campaign gives incremental orders. Dividing that gap by total baseline orders gives relative lift when the denominator is positive.

Incremental revenue uses a constant assumed order value. Incremental ROAS divides this revenue by positive campaign spend. Both metrics use unrounded estimates. They exclude costs, margins and refunds.

### Diagnostics and limits

- Check whether the baseline tracks the campaign market before launch. Root mean squared prediction error (RMSPE) gives extra weight to large daily misses. A close fit cannot establish that the relationship would have persisted.
- Each placebo treats one comparison market as exposed and excludes the real campaign market. Rank the post/pre RMSPE ratio against those placebo ratios. The rank measures departures in either direction. Donor pools differ, so the rank has no calibrated significance interpretation. A near-zero pre-period error can make it undefined.
- With at least six markets, the sensitivity check drops the highest-weight market and solves again. Material changes warrant investigation before a spending decision.

The implementation adapts the synthetic control approach discussed by [Abadie, Diamond and Hainmueller (2010)](https://dspace.mit.edu/entities/publication/89e84a6e-7bb5-4327-bfef-53a86a0c8bab) and [Abadie (2021)](https://www.aeaweb.org/articles?id=10.1257/jel.20191450). The normalization and penalty above are implementation choices.

## Run locally

Open `index.html` in a modern browser. The app needs no build step, account, external libraries or API keys. To run the model, data and export tests from this directory with a recent Node.js release, run

```sh
node --test data.test.cjs model.test.cjs export.test.cjs
```

[demo.js](demo.js) generates the scenarios. [data.js](data.js) validates imports. [app.js](app.js) connects the model to the [chart](chart.js) and [report generator](export.js). [Inter](fonts/inter-license.txt) is bundled locally.
