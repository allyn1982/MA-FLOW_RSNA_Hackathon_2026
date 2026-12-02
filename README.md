# MA-FLOW

**Multi-Agentic Framework for Logistical Optimization of Breast Screening Workflow**


RSNA 2026 Hackathon

[Open the published dashboard](https://rsna-screening-operations-2026.allyn1982.chatgpt.site/) · [Try the interactive demo](https://rsna-screening-operations-2026.allyn1982.chatgpt.site/#interactive-demo)

[Watch the narrated 60-second walkthrough](https://rsna-screening-operations-2026.allyn1982.chatgpt.site/walkthrough.html)

## What it does

MA-FLOW helps breast imaging teams coordinate same-day diagnostic workups after screening mammography. The **risk assessment agent** prioritizes screening exams for review using imaging and Tyrer–Cuzick risk flags. A **breast radiologist** decides whether additional imaging is needed. The **orchestrator** then hands eligible requests to the **resource routing agent**, which looks for a qualified reader whose availability overlaps with the patient site's diagnostic capacity. It favors the earliest slot and uses years of experience to break ties. The patient stays at their original site while the assigned radiologist reads remotely.

![MA-FLOW workflow showing risk-stratified screening, cross-site resource routing, and orchestration with monitoring and replanning](https://rsna-screening-operations-2026.allyn1982.chatgpt.site/risk-stratified-screening-and-resource-routing.png?v=orchestrator)

[Open the workflow figure at full size](https://rsna-screening-operations-2026.allyn1982.chatgpt.site/risk-stratified-screening-and-resource-routing.png?v=orchestrator)

## Try it

1. In the interactive demo, select **RSNA-103**.
2. Choose **BI-RADS 0 · Additional imaging** and select **Record decision**.
3. Accept the suggested reader to reserve the slot, or decline to see the next match.
4. Open **Impact on clinical care** to compare the three scheduling scenarios.

## Simulated impact

The browser runs a reproducible Monte Carlo workflow simulation with rule-based scheduling. It models **2,971 synthetic BI-RADS 0 cases requiring additional imaging** over **365 clinic days** across **five sites with 15 fictional radiologists**. A fixed seed varies the case volume, risk flags, sites, and screening completion times. Reader calendars and site capacity repeat daily. The simulation treats a matched 30-minute slot as a completed same-day workup and an unmatched case as a return visit.

| Outcome | No same-day care | Local readers only | MA-FLOW |
| :--- | :--- | :--- | :--- |
| Same-day workups | 0 | 1,443 | 2,207 |
| Modeled return visits | 2,971 | 1,528 | 764 |
| Mean in-clinic wait for the 1,264 patients seen same-day in both scheduling workflows | — | 48.4 min | 51.8 min |

In the simulation, MA-FLOW avoided **764 return visits** compared with local-only same-day care, while patients seen same-day in both workflows waited **about three minutes longer** on average. The prototype uses synthetic cases, prefilled risk flags, and simulated calendars.

## Run locally

Open [screening-dashboard/dist/index.html](screening-dashboard/dist/index.html) in a browser. The dashboard uses HTML, CSS, and vanilla JavaScript and requires no build step or backend.

- [app.js](screening-dashboard/dist/app.js) implements the worklist, reader matching, and impact simulation.
- [demo.py](demo.py) is the original command-line prototype. Run it with `python3 demo.py`.
