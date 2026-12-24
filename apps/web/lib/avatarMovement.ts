/* Avatar + companion human movement engine (Dec 23, 2026, James:
 * "move their avatars like real human beings move by walking and
 * picking up stuff ... by voice command. Or using their touch
 * screens. Or a controller").
 *
 * Pure deterministic kinematics shared by every input mode — voice,
 * tap-to-move, virtual joystick, WASD/arrows, gamepad sticks — so
 * the avatar walks the same way however you drive it: acceleration,
 * stride bob + arm swing phase, facing, bounds + obstacle collision,
 * destination arrival, pick up / carry / drop. Companion follows,
 * stays, comes, fetches, scouts, guards with the same engine.
 * Basic movement/navigation is free (accessibility); meaningful
 * actions (collecting a quest item, character talk) charge credits
 * through the server receipt in the stage component. */

export interface Vec { x: number; y: number }
export interface Obstacle { x: number; y: number; r: number; label: string }
export interface WorldObject {
  id: string; name: string; icon: string; x: number; y: number;
  questItem?: boolean;
}
export type ActorState = "idle" | "walk" | "run" | "emote";

export interface Actor {
  pos: Vec;
  vel: Vec;
  facing: number; // radians, 0 = east
  state: ActorState;
  walkPhase: number; // stride cycle 0..2π, drives bob + arm swing
  target: Vec | null;
  carrying: string | null; // WorldObject id
}

export const WORLD = { w: 100, h: 62 };

export function makeActor(x: number, y: number): Actor {
  return { pos: { x, y }, vel: { x: 0, y: 0 }, facing: -Math.PI / 2,
           state: "idle", walkPhase: 0, target: null, carrying: null };
}

const WALK_SPEED = 16; // world units / second
const RUN_SPEED = 30;
const ACCEL = 90;

function collide(pos: Vec, obstacles: Obstacle[]): Vec {
  const p = { x: Math.min(WORLD.w - 2, Math.max(2, pos.x)),
              y: Math.min(WORLD.h - 2, Math.max(2, pos.y)) };
  for (const o of obstacles) {
    const dx = p.x - o.x, dy = p.y - o.y;
    const d = Math.hypot(dx, dy), min = o.r + 1.6;
    if (d > 0.001 && d < min) {
      p.x = o.x + (dx / d) * min;
      p.y = o.y + (dy / d) * min;
    }
  }
  return p;
}

/** Advance one actor. `input` is a desired direction (any magnitude,
 * normalized internally) or null to use actor.target / stop. */
export function stepActor(
  actor: Actor,
  input: Vec | null,
  dt: number,
  obstacles: Obstacle[],
  run = false,
): Actor {
  let desired: Vec | null = input;
  if (!desired && actor.target) {
    const dx = actor.target.x - actor.pos.x;
    const dy = actor.target.y - actor.pos.y;
    const d = Math.hypot(dx, dy);
    if (d < 1.2) {
      return { ...actor, vel: { x: 0, y: 0 }, state: "idle", target: null };
    }
    desired = { x: dx / d, y: dy / d };
    run = run || d > 34; // long walks break into a jog, like a person
  }
  const maxSpeed = run ? RUN_SPEED : WALK_SPEED;
  const want = desired
    ? (() => { const m = Math.hypot(desired.x, desired.y) || 1;
               return { x: (desired.x / m) * maxSpeed,
                        y: (desired.y / m) * maxSpeed }; })()
    : { x: 0, y: 0 };
  const blend = Math.min(1, (ACCEL * dt) / maxSpeed);
  const vel = { x: actor.vel.x + (want.x - actor.vel.x) * blend,
                y: actor.vel.y + (want.y - actor.vel.y) * blend };
  const speed = Math.hypot(vel.x, vel.y);
  const pos = collide({ x: actor.pos.x + vel.x * dt,
                        y: actor.pos.y + vel.y * dt }, obstacles);
  const moving = speed > 1.5;
  return {
    ...actor,
    pos, vel,
    facing: moving ? Math.atan2(vel.y, vel.x) : actor.facing,
    state: !moving ? "idle" : speed > WALK_SPEED * 1.25 ? "run" : "walk",
    // Stride frequency scales with speed — natural human gait.
    walkPhase: moving
      ? (actor.walkPhase + dt * (4 + speed * 0.55)) % (Math.PI * 2)
      : actor.walkPhase,
  };
}

/** Companion steering for follow/come/fetch/scout/guard modes. */
export function companionTarget(
  mode: "follow" | "stay" | "come" | "fetch" | "scout" | "guard",
  companion: Actor,
  avatar: Actor,
  objects: WorldObject[],
  taken: Set<string>,
): Vec | null {
  switch (mode) {
    case "stay": return null;
    case "come": return { x: avatar.pos.x + 3, y: avatar.pos.y + 2 };
    case "guard": {
      const gx = avatar.pos.x + Math.cos(avatar.facing) * 6;
      const gy = avatar.pos.y + Math.sin(avatar.facing) * 6;
      return Math.hypot(companion.pos.x - gx, companion.pos.y - gy) > 2
        ? { x: gx, y: gy } : null;
    }
    case "scout": {
      const sx = avatar.pos.x + Math.cos(avatar.facing) * 22;
      const sy = avatar.pos.y + Math.sin(avatar.facing) * 22;
      return { x: Math.min(WORLD.w - 3, Math.max(3, sx)),
               y: Math.min(WORLD.h - 3, Math.max(3, sy)) };
    }
    case "fetch": {
      const free = objects.filter((o) => !taken.has(o.id));
      if (!free.length) return { x: avatar.pos.x + 3, y: avatar.pos.y };
      const nearest = free.reduce((a, b) =>
        Math.hypot(a.x - companion.pos.x, a.y - companion.pos.y) <
        Math.hypot(b.x - companion.pos.x, b.y - companion.pos.y) ? a : b);
      return companion.carrying
        ? { x: avatar.pos.x + 3, y: avatar.pos.y + 1 }
        : { x: nearest.x, y: nearest.y };
    }
    case "follow":
    default: {
      const behind = { x: avatar.pos.x - Math.cos(avatar.facing) * 5,
                       y: avatar.pos.y - Math.sin(avatar.facing) * 5 };
      return Math.hypot(companion.pos.x - behind.x,
                        companion.pos.y - behind.y) > 2.5 ? behind : null;
    }
  }
}

export function nearestObject(
  pos: Vec, objects: WorldObject[], taken: Set<string>, radius = 6,
): WorldObject | null {
  let best: WorldObject | null = null, bestD = radius;
  for (const o of objects) {
    if (taken.has(o.id)) continue;
    const d = Math.hypot(o.x - pos.x, o.y - pos.y);
    if (d < bestD) { best = o; bestD = d; }
  }
  return best;
}
