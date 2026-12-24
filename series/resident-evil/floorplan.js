// Lays entries out as a building you can walk through in order. Each section is
// a floor. Rooms run along a floor and turn back at the end, so every room
// shares a wall with the next one, and that wall gets a door.

const LABEL_H = 17;
const FLOOR_GAP = 9;
const MIN_FLOOR_H = 24;

// Mainline games are the big rooms, side stories the closets.
export const weightOf = e => (e.branch === 'mainline' ? (e.medium === 'game' ? 2.3 : 1.6) : 1);

export function planFloors(sections, width, height) {
  const floors = [];
  const rooms = [];
  if (!sections.length || width <= 0) return { floors, rooms, links: [] };

  const weights = sections.map(s => sum(s.rooms.map(r => r.weight)));
  const total = sum(weights);
  const free = Math.max(
    height - sections.length * LABEL_H - (sections.length - 1) * FLOOR_GAP,
    sections.length * MIN_FLOOR_H
  );
  const heights = shareOut(weights.map(w => free * w / total), MIN_FLOOR_H, free);

  let y = 0;
  let x = 0;
  let dir = 1;
  sections.forEach((section, f) => {
    // The stairs come down at x, so the label takes the other side.
    floors.push({ y, labelSide: f > 0 && x < width / 2 ? 'end' : 'start' });
    y += LABEL_H;
    const h = heights[f];
    const strips = splitStrips(section.rooms, stripCount(section.rooms.length, width, h));
    const stripW = strips.map(strip => sum(strip.map(r => r.weight)));
    const stripH = shareOut(stripW.map(w => h * w / weights[f]), Math.min(18, h / strips.length), h);

    strips.forEach((strip, s) => {
      // Stopping short of the far wall now and then breaks up the outline.
      const short = strip.length > 2 ? Math.round(jitter(strip[0].id) * width * 0.13) : 0;
      const far = dir > 0 ? width - short : short;
      const length = Math.abs(far - x);
      let at = x;
      strip.forEach((room, i) => {
        const end = i === strip.length - 1 ? far : at + dir * length * room.weight / stripW[s];
        rooms.push({
          id: room.id,
          floor: f,
          strip: `${f}.${s}`,
          x: Math.min(at, end), y,
          w: Math.abs(end - at), h: stripH[s]
        });
        at = end;
      });
      if (s === 0) recess(rooms.slice(-strip.length), 'top', f > 0 ? strip[0].id : null);
      if (s === strips.length - 1) recess(rooms.slice(-strip.length), 'bottom', strip.at(-1).id);
      y += stripH[s];
      x = far;
      dir = -dir;
    });
    y += FLOOR_GAP;
  });

  return { floors, rooms, links: rooms.slice(1).map((room, i) => link(rooms[i], room)) };
}

// Pulls some outer walls in, so a floor reads as a building and not a bar. The
// room the stairs meet keeps its wall.
function recess(rooms, side, stairsId) {
  for (const room of rooms) {
    if (room.id === stairsId || room.h < 26) continue;
    const roll = jitter(side + room.id);
    if (roll < 0.45) continue;
    const by = Math.round(room.h * (roll < 0.75 ? 0.14 : 0.26));
    room.h -= by;
    if (side === 'top') room.y += by;
  }
}

// How two neighbouring rooms connect, and the points walked between them.
function link(a, b) {
  if (a.strip === b.strip) {
    const x = Math.max(a.x, b.x);
    const y = (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2;
    return { kind: 'door', wall: 'vertical', x, y, via: [[x, y]] };
  }
  const x = (Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) / 2;
  const from = a.y + a.h;
  if (a.floor === b.floor) return { kind: 'door', wall: 'horizontal', x, y: from, via: [[x, from]] };
  return { kind: 'stairs', x, y: from, to: b.y, via: [[x, from], [x, b.y]] };
}

// The point `t` along the route, where 3.5 is halfway from room 3 to room 4,
// and the heading there in degrees (0 is up).
export function pointAt(plan, t) {
  const last = plan.rooms.length - 1;
  const clamped = Math.max(0, Math.min(last, t));
  const i = Math.min(Math.floor(clamped), Math.max(0, last - 1));
  const here = centre(plan.rooms[i]);
  if (last < 1) return { x: here[0], y: here[1], heading: 90 };

  const points = [here, ...plan.links[i].via, centre(plan.rooms[i + 1])];
  const legs = points.slice(1).map((p, k) => Math.hypot(p[0] - points[k][0], p[1] - points[k][1]));
  let left = (clamped - i) * sum(legs);
  let k = 0;
  while (k < legs.length - 1 && left > legs[k]) left -= legs[k++];
  const [ax, ay] = points[k];
  const [bx, by] = points[k + 1];
  const f = legs[k] ? left / legs[k] : 0;
  return {
    x: ax + (bx - ax) * f,
    y: ay + (by - ay) * f,
    heading: Math.atan2(bx - ax, ay - by) * 180 / Math.PI
  };
}

function centre(room) {
  return [room.x + room.w / 2, room.y + room.h / 2];
}

// Enough strips to keep rooms a little wider than they are tall.
function stripCount(n, width, height) {
  const roomH = Math.sqrt(width * height / n / 1.3);
  return Math.max(1, Math.min(n, Math.round(height / roomH)));
}

function splitStrips(rooms, count) {
  const target = sum(rooms.map(r => r.weight)) / count;
  const strips = [[]];
  let filled = 0;
  rooms.forEach((room, i) => {
    const stripsLeft = count - strips.length;
    const full = filled + room.weight / 2 > target * strips.length;
    if (strips.at(-1).length && stripsLeft > 0 && (full || rooms.length - i <= stripsLeft)) strips.push([]);
    strips.at(-1).push(room);
    filled += room.weight;
  });
  return strips;
}

// Raises small shares to `min` and takes the difference from the others.
function shareOut(shares, min, total) {
  const spare = total - min * shares.length;
  const extra = shares.map(s => Math.max(0, s - min));
  const all = sum(extra);
  return shares.map((_, i) => min + (all ? spare * extra[i] / all : spare / shares.length));
}

// A stable 0..1 value per id, so a plan never changes between visits.
function jitter(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) % 1000 / 1000;
}

function sum(list) {
  return list.reduce((a, b) => a + b, 0);
}
