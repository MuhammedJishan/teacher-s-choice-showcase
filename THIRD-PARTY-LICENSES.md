# Third-Party Licenses and Attributions

ReadySphere incorporates reusable simulation core modules from external open-source software in accordance with their license terms.

---

## 1. Egress (`https://github.com/tsang326/egress`)

Reused modules under `src/lib/egress/core/` and `src/lib/egress/runtime/trajectory.ts` are derived from `tsang326/egress` under the **MIT License**:

```text
MIT License

Copyright (c) 2026 Sang Vo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Summary of ReadySphere Adaptations (MIT Permitted)
- **2026-12-14:** Vendored the dependency-minimal pure TypeScript `core/fire`, `core/people`, and `core/plan` modules into `src/lib/egress/core/`, and adapted `src/web/run/trajectory.ts` into `src/lib/egress/runtime/trajectory.ts` with adjusted relative imports for integration into ReadySphere's strict TypeScript toolchain.

---

## 2. NIST CFAST & NIST Fire Calorimetry Database (FCD) Notice

`src/lib/egress/core/fire/` incorporates:
- Physical zone-model constants and two-zone compartment formulation documented in the **NIST CFAST Technical Reference Guide 7.7.7** (`https://github.com/firemodels/cfast`, tag `CFAST-7.7.7`, commit `b43e74e`, referenced for constants and equations; no Fortran source code copied).
- Measured furniture Heat Release Rate (HRR) curves and soot/CO yield data (`src/lib/egress/core/fire/library/fcdItems.json` and `index.ts`) from the **NIST Fire Calorimetry Database (FCD)** (`https://doi.org/10.18434/mds2-2314`).

Per NIST redistribution requirements (`validation/NIST-NOTICE.md` in `tsang326/egress`):

> NIST-developed software is provided by NIST as a public service. You may use, copy and distribute copies of the software in any medium, provided that you keep intact this entire notice. You may improve, modify and create derivative works of the software or any portion of the software, and you may copy and distribute such modifications or works. Modified works should carry a notice stating that you changed the software and should note the date and nature of any such change. Please explicitly acknowledge the National Institute of Standards and Technology as the source of the software.
>
> NIST-developed software is expressly provided “AS IS.” NIST MAKES NO WARRANTY OF ANY KIND, EXPRESS, IMPLIED, IN FACT OR ARISING BY OPERATION OF LAW, INCLUDING, WITHOUT LIMITATION, THE IMPLIED WARRANTY OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT AND DATA ACCURACY. NIST NEITHER REPRESENTS NOR WARRANTS THAT THE OPERATION OF THE SOFTWARE WILL BE UNINTERRUPTED OR ERROR-FREE, OR THAT ANY DEFECTS WILL BE CORRECTED. NIST DOES NOT WARRANT OR MAKE ANY REPRESENTATIONS REGARDING THE USE OF THE SOFTWARE OR THE RESULTS THEREOF, INCLUDING BUT NOT LIMITED TO THE CORRECTNESS, ACCURACY, RELIABILITY, OR USEFULNESS OF THE SOFTWARE.
>
> You are solely responsible for determining the appropriateness of using and distributing the software and you assume all risks associated with its use, including but not limited to the risks and costs of program errors, compliance with applicable laws, damage to or loss of data, programs or equipment, and the unavailability or interruption of operation. This software is not intended to be used in any situation where a failure could cause risk of injury or damage to property. The software developed by NIST employees is not subject to copyright protection within the United States.

**Modification Notice:** ReadySphere uses these two-zone fire calculations and NIST FCD reference fire curves **solely for educational preparedness and emergency-training simulations**. The model is a two-zone compartment solver—it is **not** computational fluid dynamics (CFD) and is **not** certified for fire-protection engineering, building code compliance, or real-world life-safety design.
