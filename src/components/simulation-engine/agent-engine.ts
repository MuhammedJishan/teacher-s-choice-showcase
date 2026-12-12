/**
 * ReadySphere – Continuous 2D Multi-Agent Evacuation Dynamics Engine
 * Milestone 7.4 – Genuine 2D Evacuation Movement
 *
 * Implements:
 * - Continuous (x, y) floating-point agent physics with delta-time integration
 * - Flow-field directional vector following with velocity smoothing
 * - Interactive player steering via WASD / Arrow keys
 * - Wall & furniture collision clamping with smooth slide along obstacles
 * - Soft inter-agent collision repulsion (preventing unnatural overlapping)
 * - Doorway bottleneck deceleration
 * - Safe muster arrival and slot positioning
 */

import { SimulatedOccupant } from "./types";
import { FlowFieldGrid, Vector2D } from "./flow-field";

export interface AgentPhysicsState extends SimulatedOccupant {
  vx: number;
  vy: number;
  baseSpeed: number;
  radius: number;
  slotX: number;
  slotY: number;
}

export interface PlayerInputIntent {
  dx: number;
  dy: number;
}

export class EvacuationAgentEngine {
  private agents: AgentPhysicsState[] = [];

  constructor(initialOccupants: SimulatedOccupant[] = []) {
    this.resetAgents(initialOccupants);
  }

  /**
   * Initializes or resets agents from standard SimulatedOccupant definitions.
   */
  public resetAgents(occupants: SimulatedOccupant[]): void {
    this.agents = occupants.map((occ, idx) => {
      // Calculate designated Central Lawn muster assembly slot coordinates
      const slotCol = idx % 2;
      const slotRow = Math.floor(idx / 2);
      const slotX = 840 + slotCol * 40;
      const slotY = 295 + slotRow * 28;

      // Base speed staggered organically (60-80 px/sec)
      const baseSpeed = occ.isPlayer ? 85 : 65 + (idx % 3) * 6;
      const radius = occ.isPlayer ? 13 : 11;

      return {
        ...occ,
        vx: 0,
        vy: 0,
        baseSpeed,
        radius,
        slotX,
        slotY,
      };
    });
  }

  /**
   * Advances all agents by dt seconds.
   */
  public step(
    dt: number,
    flowField: FlowFieldGrid,
    playerInput?: PlayerInputIntent | null,
  ): SimulatedOccupant[] {
    // Clamp dt to prevent physics tunneling during tab switches / backgrounding
    const clampedDt = Math.min(0.1, Math.max(0.001, dt));

    const count = this.agents.length;

    for (let i = 0; i < count; i++) {
      const agent = this.agents[i]!;

      // 1. If already in muster area, navigate directly to slot and decelerate
      if (agent.status === "reached_muster" || agent.x >= 815) {
        agent.status = "reached_muster";
        agent.progress = 100;

        const toSlotX = agent.slotX - agent.x;
        const toSlotY = agent.slotY - agent.y;
        const distToSlot = Math.hypot(toSlotX, toSlotY);

        if (distToSlot > 3) {
          const slotDirX = toSlotX / distToSlot;
          const slotDirY = toSlotY / distToSlot;
          agent.vx = slotDirX * Math.min(agent.baseSpeed * 0.7, distToSlot * 4);
          agent.vy = slotDirY * Math.min(agent.baseSpeed * 0.7, distToSlot * 4);
          agent.x += agent.vx * clampedDt;
          agent.y += agent.vy * clampedDt;
        } else {
          agent.vx = 0;
          agent.vy = 0;
          agent.x = agent.slotX;
          agent.y = agent.slotY;
        }
        continue;
      }

      // 2. Determine target steering direction
      let dirX = 0;
      let dirY = 0;

      if (agent.isPlayer && playerInput && (playerInput.dx !== 0 || playerInput.dy !== 0)) {
        // Player manual keyboard steering
        const mag = Math.hypot(playerInput.dx, playerInput.dy);
        dirX = playerInput.dx / mag;
        dirY = playerInput.dy / mag;
      } else {
        // Autonomous flow-field vector following
        const flowVec = flowField.getVectorAt(agent.x, agent.y);
        dirX = flowVec.x;
        dirY = flowVec.y;

        // Fallback if vector is zero: advance East towards exit
        if (dirX === 0 && dirY === 0) {
          dirX = 1.0;
          dirY = 0;
        }
      }

      // 3. Doorway bottleneck slowdown
      let speedFactor = 1.0;
      if (agent.x >= 450 && agent.x <= 495 && agent.y >= 210 && agent.y <= 290) {
        // Near lab door 15: check if another agent is directly ahead in doorway
        let agentsAhead = 0;
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          const other = this.agents[j]!;
          if (other.x > agent.x && other.x - agent.x < 35 && Math.abs(other.y - agent.y) < 25) {
            agentsAhead++;
          }
        }
        if (agentsAhead > 0) {
          speedFactor = 0.5; // Single-file queuing dynamics
        }
      }

      // 4. Soft inter-agent separation (avoid overlapping)
      let repulseX = 0;
      let repulseY = 0;
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const other = this.agents[j]!;
        const dx = agent.x - other.x;
        const dy = agent.y - other.y;
        const dist = Math.hypot(dx, dy);
        const minDist = agent.radius + other.radius + 2;

        if (dist > 0.001 && dist < minDist) {
          const overlap = (minDist - dist) / minDist;
          repulseX += (dx / dist) * overlap * 35;
          repulseY += (dy / dist) * overlap * 35;
        }
      }

      // 5. Compute desired velocity with acceleration smoothing
      const targetSpeed = agent.baseSpeed * speedFactor;
      const desiredVx = dirX * targetSpeed + repulseX;
      const desiredVy = dirY * targetSpeed + repulseY;

      // Smooth velocity interpolation (12 rad/sec response)
      agent.vx += (desiredVx - agent.vx) * Math.min(1.0, clampedDt * 12);
      agent.vy += (desiredVy - agent.vy) * Math.min(1.0, clampedDt * 12);

      // 6. Proposed new position with collision clamping and wall sliding
      let nextX = agent.x + agent.vx * clampedDt;
      let nextY = agent.y + agent.vy * clampedDt;

      // Horizontal collision check
      if (!flowField.isPositionWalkable(nextX, agent.y, agent.radius)) {
        nextX = agent.x;
        agent.vx = 0;
      }

      // Vertical collision check
      if (!flowField.isPositionWalkable(agent.x, nextY, agent.radius)) {
        nextY = agent.y;
        agent.vy = 0;
      }

      // Boundary safety clamp
      nextX = Math.max(35, Math.min(960, nextX));
      nextY = Math.max(45, Math.min(485, nextY));

      agent.x = nextX;
      agent.y = nextY;

      // 7. Status and Progress evaluation
      if (agent.x >= 815) {
        agent.status = "reached_muster";
        agent.progress = 100;
      } else if (agent.x >= 485) {
        agent.status = flowField.isStairwellABlocked() ? "rerouted" : "evacuating_corridor";
        // Progress mapped between doorway (485px -> ~35%) and muster concourse (815px -> 95%)
        const corridorPct = 35 + ((agent.x - 485) / (815 - 485)) * 60;
        agent.progress = Math.min(95, Math.max(agent.progress, Math.round(corridorPct)));
      } else {
        agent.status = "in_room";
        // Progress mapped inside lab (100px -> 0%, 485px -> 35%)
        const labPct = Math.max(0, ((agent.x - 100) / (485 - 100)) * 35);
        agent.progress = Math.min(35, Math.max(agent.progress, Math.round(labPct)));
      }
    }

    return this.getOccupants();
  }

  /**
   * Returns current occupants representation for React state.
   */
  public getOccupants(): SimulatedOccupant[] {
    return this.agents.map((a) => {
      const occ: SimulatedOccupant = {
        id: a.id,
        name: a.name,
        role: a.role,
        status: a.status,
        x: Math.round(a.x * 10) / 10,
        y: Math.round(a.y * 10) / 10,
        progress: a.progress,
        isPlayer: a.isPlayer,
      };
      if (a.targetNode !== undefined) occ.targetNode = a.targetNode;
      if (a.color !== undefined) occ.color = a.color;
      return occ;
    });
  }

  /**
   * Directly sets an occupant position (useful for tests or state synchronization).
   */
  public setAgentPosition(id: string, x: number, y: number): void {
    const agent = this.agents.find((a) => a.id === id);
    if (agent) {
      agent.x = x;
      agent.y = y;
    }
  }

  public getAgent(id: string): AgentPhysicsState | undefined {
    return this.agents.find((a) => a.id === id);
  }
}
