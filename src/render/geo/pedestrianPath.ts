import { buildRoadGraph, pointToSegmentDistance } from '../../world/roads';
import type { WorldRoad } from '../../world/types';
import type { GeoCollisionWorld } from './collision';

export type WalkPoint = [number, number];

interface PlannerOptions {
  roads: WorldRoad[];
  collision: GeoCollisionWorld;
  clamp: (x: number, z: number) => [number, number];
  offsetFor: (road: WorldRoad) => number;
}

interface WalkEdge {
  id: string;
  road: WorldRoad;
  length: number;
  from: string;
  to: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
}

interface Neighbor {
  to: string;
  cost: number;
  road: WorldRoad;
}

interface Snap {
  edge: WalkEdge;
  x: number;
  z: number;
  t: number;
  distance: number;
}

const START = '__walk_start';
const END = '__walk_end';

class MinHeap {
  private items: Array<{ id: string; f: number }> = [];

  get size(): number {
    return this.items.length;
  }

  push(item: { id: string; f: number }): void {
    this.items.push(item);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.items[parent].f <= this.items[index].f) break;
      [this.items[parent], this.items[index]] = [this.items[index], this.items[parent]];
      index = parent;
    }
  }

  pop(): { id: string; f: number } | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const tail = this.items.pop()!;
    if (this.items.length === 0) return top;
    this.items[0] = tail;
    let index = 0;
    while (true) {
      const left = index * 2 + 1;
      const right = left + 1;
      let smallest = index;
      if (left < this.items.length && this.items[left].f < this.items[smallest].f) smallest = left;
      if (right < this.items.length && this.items[right].f < this.items[smallest].f) smallest = right;
      if (smallest === index) break;
      [this.items[smallest], this.items[index]] = [this.items[index], this.items[smallest]];
      index = smallest;
    }
    return top;
  }
}

function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

function dedupe(points: WalkPoint[]): WalkPoint[] {
  const out: WalkPoint[] = [];
  for (const point of points) {
    const last = out[out.length - 1];
    if (last && distance(last[0], last[1], point[0], point[1]) < 0.04) continue;
    out.push(point);
  }
  return out;
}

/**
 * Routes a named NPC along the walkable road graph, then shifts the route to
 * the sidewalk. The road graph is built once; A* and the sidewalk offset are
 * only evaluated when a schedule target changes, so this stays cheap compared
 * with the per-frame crowd animation.
 */
export function createWalkRoutePlanner(options: PlannerOptions): (
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
) => WalkPoint[] | null {
  const { collision, clamp, offsetFor } = options;
  const graph = buildRoadGraph(options.roads);
  const nodeCoords = new Map<string, WalkPoint>();
  for (const [id, node] of graph.nodes) nodeCoords.set(id, [node.x, node.z]);

  const roadById = new Map(options.roads.map((road) => [road.id, road]));
  const walkEdges: WalkEdge[] = [];
  for (const edge of graph.edges.values()) {
    if (!edge.walkable) continue;
    const road = roadById.get(edge.roadId);
    const from = graph.nodes.get(edge.from);
    const to = graph.nodes.get(edge.to);
    // Crowd height sampling cannot follow a buried tunnel deck, so scheduled
    // walkers must stay on the surface network.
    if (!road || road.tunnel || !from || !to) continue;
    walkEdges.push({
      id: edge.id,
      road,
      length: edge.length,
      from: edge.from,
      to: edge.to,
      ax: from.x,
      az: from.z,
      bx: to.x,
      bz: to.z,
    });
  }

  const adjacency = new Map<string, Neighbor[]>();
  const addNeighbor = (from: string, to: string, cost: number, road: WorldRoad) => {
    const bucket = adjacency.get(from);
    const neighbor = { to, cost, road };
    if (bucket) bucket.push(neighbor);
    else adjacency.set(from, [neighbor]);
  };
  for (const edge of walkEdges) {
    addNeighbor(edge.from, edge.to, edge.length, edge.road);
    addNeighbor(edge.to, edge.from, edge.length, edge.road);
  }

  const snap = (x: number, z: number): Snap | null => {
    let best: Snap | null = null;
    for (const edge of walkEdges) {
      const hit = pointToSegmentDistance(x, z, edge.ax, edge.az, edge.bx, edge.bz);
      if (hit.distance > 80) continue;
      if (!best || hit.distance < best.distance) {
        best = { edge, x: hit.x, z: hit.z, t: hit.t, distance: hit.distance };
      }
    }
    return best;
  };

  const clearLeg = (ax: number, az: number, bx: number, bz: number): boolean => {
    const length = distance(ax, az, bx, bz);
    const steps = Math.max(1, Math.ceil(length / 2));
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (collision.nearBuilding(x, z, 0.12)) return false;
      const [rx, rz] = collision.resolve(x, z, 0.36);
      if (distance(x, z, rx, rz) > 0.34) return false;
    }
    return true;
  };

  const sanitize = (candidate: WalkPoint[]): WalkPoint[] | null => {
    const points = dedupe(candidate);
    if (points.length < 2) return null;
    for (let i = 0; i < points.length; i++) {
      const [cx, cz] = clamp(points[i][0], points[i][1]);
      if (distance(points[i][0], points[i][1], cx, cz) > 0.5) return null;
      const [rx, rz] = collision.resolve(cx, cz, 0.36);
      if (distance(cx, cz, rx, rz) > 0.42 || collision.nearBuilding(rx, rz, 0.12)) return null;
      points[i] = [rx, rz];
    }
    for (let i = 0; i < points.length - 1; i++) {
      if (!clearLeg(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1])) return null;
    }
    return dedupe(points);
  };

  const offsetRoute = (
    centerPoints: WalkPoint[],
    centerRoads: Array<WorldRoad | null>,
    side: number,
  ): WalkPoint[] => {
    const points: WalkPoint[] = [];
    for (let i = 0; i < centerPoints.length; i++) {
      let ox = 0;
      let oz = 0;
      let maxOffset = 0;
      const previous = i > 0 ? centerRoads[i - 1] : null;
      const next = i < centerPoints.length - 1 ? centerRoads[i] : null;
      if (previous) {
        const dx = centerPoints[i][0] - centerPoints[i - 1][0];
        const dz = centerPoints[i][1] - centerPoints[i - 1][1];
        const length = Math.hypot(dx, dz);
        if (length > 1e-6) {
          const offset = offsetFor(previous);
          ox += (-dz / length) * offset;
          oz += (dx / length) * offset;
          maxOffset = Math.max(maxOffset, offset);
        }
      }
      if (next) {
        const dx = centerPoints[i + 1][0] - centerPoints[i][0];
        const dz = centerPoints[i + 1][1] - centerPoints[i][1];
        const length = Math.hypot(dx, dz);
        if (length > 1e-6) {
          const offset = offsetFor(next);
          ox += (-dz / length) * offset;
          oz += (dx / length) * offset;
          maxOffset = Math.max(maxOffset, offset);
        }
      }
      const length = Math.hypot(ox, oz);
      const limit = Math.max(maxOffset * 2.2, 0.01);
      if (length > limit) {
        ox = (ox / length) * limit;
        oz = (oz / length) * limit;
      }
      points.push([centerPoints[i][0] + ox * side, centerPoints[i][1] + oz * side]);
    }
    return points;
  };

  return (fromX, fromZ, toX, toZ) => {
    // Some real places (museum gardens, trailheads, viewpoints) sit on a short
    // disconnected footpath or plaza that is absent from the road graph. A safe
    // direct leg keeps the NPC walking instead of teleporting across that gap.
    const shortDirect = (): WalkPoint[] | null => {
      if (distance(fromX, fromZ, toX, toZ) > 40) return null;
      return sanitize([
        [fromX, fromZ],
        [toX, toZ],
      ]);
    };
    const start = snap(fromX, fromZ);
    const end = snap(toX, toZ);
    if (!start || !end) return shortDirect();

    const startCoord: WalkPoint = [start.x, start.z];
    const endCoord: WalkPoint = [end.x, end.z];
    const extra = new Map<string, Neighbor[]>();
    const addExtra = (from: string, to: string, cost: number, road: WorldRoad) => {
      const bucket = extra.get(from);
      const neighbor = { to, cost, road };
      if (bucket) bucket.push(neighbor);
      else extra.set(from, [neighbor]);
    };
    const startFrom = nodeCoords.get(start.edge.from);
    const startTo = nodeCoords.get(start.edge.to);
    const endFrom = nodeCoords.get(end.edge.from);
    const endTo = nodeCoords.get(end.edge.to);
    if (!startFrom || !startTo || !endFrom || !endTo) return null;

    addExtra(START, start.edge.from, distance(start.x, start.z, startFrom[0], startFrom[1]), start.edge.road);
    addExtra(START, start.edge.to, distance(start.x, start.z, startTo[0], startTo[1]), start.edge.road);
    addExtra(start.edge.from, START, distance(start.x, start.z, startFrom[0], startFrom[1]), start.edge.road);
    addExtra(start.edge.to, START, distance(start.x, start.z, startTo[0], startTo[1]), start.edge.road);
    addExtra(END, end.edge.from, distance(end.x, end.z, endFrom[0], endFrom[1]), end.edge.road);
    addExtra(END, end.edge.to, distance(end.x, end.z, endTo[0], endTo[1]), end.edge.road);
    addExtra(end.edge.from, END, distance(end.x, end.z, endFrom[0], endFrom[1]), end.edge.road);
    addExtra(end.edge.to, END, distance(end.x, end.z, endTo[0], endTo[1]), end.edge.road);

    if (start.edge.id === end.edge.id) {
      const along = Math.abs(start.t - end.t) * start.edge.length;
      addExtra(START, END, along, start.edge.road);
      addExtra(END, START, along, start.edge.road);
    }

    const coordsFor = (id: string): WalkPoint | null => {
      if (id === START) return startCoord;
      if (id === END) return endCoord;
      return nodeCoords.get(id) ?? null;
    };
    const heuristic = (id: string): number => {
      if (id === END) return 0;
      const coord = coordsFor(id);
      return coord ? distance(coord[0], coord[1], endCoord[0], endCoord[1]) : 0;
    };
    const neighborsOf = (id: string): Neighbor[] => {
      const graphNeighbors = adjacency.get(id);
      const extraNeighbors = extra.get(id);
      if (!graphNeighbors) return extraNeighbors ?? [];
      if (!extraNeighbors) return graphNeighbors;
      return [...graphNeighbors, ...extraNeighbors];
    };

    const open = new MinHeap();
    const gScore = new Map<string, number>([[START, 0]]);
    const cameFrom = new Map<string, string>();
    const cameRoad = new Map<string, WorldRoad>();
    const closed = new Set<string>();
    open.push({ id: START, f: heuristic(START) });

    let found = false;
    while (open.size > 0) {
      const current = open.pop()!;
      if (closed.has(current.id)) continue;
      closed.add(current.id);
      if (current.id === END) {
        found = true;
        break;
      }
      const currentScore = gScore.get(current.id);
      if (currentScore === undefined) continue;
      for (const neighbor of neighborsOf(current.id)) {
        if (closed.has(neighbor.to)) continue;
        const tentative = currentScore + neighbor.cost;
        if (tentative >= (gScore.get(neighbor.to) ?? Infinity)) continue;
        gScore.set(neighbor.to, tentative);
        cameFrom.set(neighbor.to, current.id);
        cameRoad.set(neighbor.to, neighbor.road);
        open.push({ id: neighbor.to, f: tentative + heuristic(neighbor.to) });
      }
    }
    if (!found) return shortDirect();

    const ids: string[] = [END];
    let cursor = END;
    while (cursor !== START) {
      const previous = cameFrom.get(cursor);
      if (!previous) return null;
      ids.push(previous);
      cursor = previous;
    }
    ids.reverse();

    const centerPoints: WalkPoint[] = [];
    const centerRoads: Array<WorldRoad | null> = [];
    const firstCoord = coordsFor(ids[0]);
    if (!firstCoord) return null;
    centerPoints.push(firstCoord);
    for (let i = 1; i < ids.length; i++) {
      const coord = coordsFor(ids[i]);
      const road = cameRoad.get(ids[i]);
      if (!coord || !road) return null;
      const previous = centerPoints[centerPoints.length - 1];
      if (distance(previous[0], previous[1], coord[0], coord[1]) < 0.04) continue;
      centerPoints.push(coord);
      centerRoads.push(road);
    }
    if (centerPoints.length < 2) return shortDirect();

    const candidates: Array<{ route: WalkPoint[]; connector: number }> = [];
    for (const side of [1, -1]) {
      const offset = offsetRoute(centerPoints, centerRoads, side);
      const route = dedupe([[fromX, fromZ], ...offset, [toX, toZ]]);
      const sanitized = sanitize(route);
      if (!sanitized) continue;
      const connector =
        distance(fromX, fromZ, sanitized[1][0], sanitized[1][1]) +
        distance(toX, toZ, sanitized[sanitized.length - 2][0], sanitized[sanitized.length - 2][1]);
      candidates.push({ route: sanitized, connector });
    }
    // If neither sidewalk can be reached without clipping a corner, a route
    // down the carriageway is still preferable to walking through buildings.
    const center = sanitize(dedupe([[fromX, fromZ], ...centerPoints, [toX, toZ]]));
    if (center) candidates.push({ route: center, connector: Infinity });
    if (candidates.length === 0) return shortDirect();
    candidates.sort((a, b) => a.connector - b.connector || a.route.length - b.route.length);
    return candidates[0].route;
  };
}
