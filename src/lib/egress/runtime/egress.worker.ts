// Web Worker entry & testable message handler for ReadySphere's Egress simulation runner.
// Keeps fire two-zone thermodynamics and crowd pathing off the React main thread.
import {
  buildOccupantsForBlueprint,
  compileBlueprint,
  runUniversityEgress,
} from "../university-blueprints";
import type { FromEgressWorker, ToEgressWorker } from "./worker-protocol";

export type EgressWorkerPost = (message: FromEgressWorker, transfer: ArrayBuffer[]) => void;

export function collectWorkerTransferables(
  payload: Extract<FromEgressWorker, { type: "result" }>["payload"],
): ArrayBuffer[] {
  const buffers = new Set<ArrayBuffer>();
  const addBuf = (arr: Float64Array | Float32Array | Uint8Array | undefined): void => {
    if (arr && arr.buffer instanceof ArrayBuffer) buffers.add(arr.buffer);
  };
  addBuf(payload.trajectory.x);
  addBuf(payload.trajectory.y);
  addBuf(payload.trajectory.floor);
  addBuf(payload.trajectory.show);
  addBuf(payload.fireResult.timesS);
  addBuf(payload.fireResult.outsideDoorJetHrrW);
  for (const c of payload.fireResult.compartments) {
    addBuf(c.upperTempK);
    addBuf(c.lowerTempK);
    addBuf(c.interfaceHeightM);
    addBuf(c.pressurePa);
    addBuf(c.upperVolumeM3);
    addBuf(c.doorJetHrrW);
  }
  return [...buffers];
}

export function handleEgressWorkerMessage(msg: ToEgressWorker, post: EgressWorkerPost): void {
  if (msg.type !== "run") return;
  const { id, request } = msg;
  try {
    post({ type: "progress", id, stage: "compiling", event: { simTimeS: 0, fraction: 0.1 } }, []);
    const compiled = compileBlueprint(request.blueprint, request.edits);
    if (!compiled.planResult.plan) {
      post(
        {
          type: "error",
          id,
          message:
            compiled.planResult.warnings.map((w) => w.message).join("; ") ||
            "Plan failed to compile.",
        },
        [],
      );
      return;
    }

    const agents = buildOccupantsForBlueprint(compiled, request.occupancyByRoomId);
    if (agents.length === 0) {
      post({ type: "error", id, message: "No valid occupant positions found in building." }, []);
      return;
    }

    post(
      {
        type: "progress",
        id,
        stage: request.fireConfig ? "fire" : "crowd",
        event: { simTimeS: 0, fraction: 0.3 },
      },
      [],
    );

    const out = runUniversityEgress({
      compiled,
      agents,
      durationS: request.durationS,
      ...(request.seed !== undefined ? { seed: request.seed } : {}),
      ...(request.alarmTimeS !== undefined ? { alarmTimeS: request.alarmTimeS } : {}),
      ...(request.fireConfig !== undefined ? { fireConfig: request.fireConfig } : {}),
    });

    if (out.crowdResult.status !== "ok") {
      post(
        {
          type: "error",
          id,
          message:
            out.crowdResult.warnings.map((w) => w.message).join("; ") ||
            "Crowd simulation failed.",
        },
        [],
      );
      return;
    }

    const payload = {
      fireResult: out.fireResult,
      crowdResult: out.crowdResult,
      trajectory: out.trajectory,
    };
    post({ type: "progress", id, stage: "crowd", event: { simTimeS: request.durationS, fraction: 1 } }, []);
    post({ type: "result", id, payload }, collectWorkerTransferables(payload));
  } catch (err) {
    post(
      {
        type: "error",
        id,
        message: err instanceof Error ? err.message : String(err),
      },
      [],
    );
  }
}

// Self-wiring only inside a dedicated Web Worker global scope (no window object)
if (
  typeof window === "undefined" &&
  typeof self !== "undefined" &&
  typeof (self as { postMessage?: unknown }).postMessage === "function"
) {
  self.addEventListener("message", (event: MessageEvent<ToEgressWorker>) => {
    handleEgressWorkerMessage(event.data, (msg, transfer) => {
      (self as unknown as { postMessage(m: FromEgressWorker, t: Transferable[]): void }).postMessage(
        msg,
        transfer,
      );
    });
  });
}
