// ---- the 3D map: Home Assistant's flat Roborock picture turned into a doll's-house view with low walls ----
// Added to the card by build.py. Plain WebGL, no libraries. It has two halves:
//   Map3D.model(picture)  reads the picture: which cells are which room, where the walls and doorways are, the path, the dock
//   new Map3D.View(box)   draws that and handles turning / zooming; view.pick() and view.project() convert screen <-> picture pixels
// Everything is measured in the shown picture's pixels (12.5 mm each), the same ones the zone, wall and no-go tools use.
// World axes: x = picture right, z = picture down, y = up from the floor.
const Map3D = (() => {
  const CELL = 4;                       // Home Assistant draws every 50 mm map cell as 4 x 4 pixels
  const OUT = 0, WALL = 254, OPEN = 255; // cell kinds; 1..n = a room
  const PATH = [147, 194, 238], CARPET = [169, 247, 169], CHARGER = [101, 253, 218];   // the charger is drawn half see-through
  const SNAP = 6, WALL_T = 9;           // edges within 6 cells (30 cm) line up on one straight wall; walls are 9 px (11 cm) thick
  const off = (d, i, c) => Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = c => `rgb(${c.map(Math.round).join()})`;
  const mod = (a, n) => ((a % n) + n) % n;

  // the room colours and the wall colour used in this picture
  const readColours = (d, bg) => {
    const seen = new Map(); let total = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && off(d, i, bg) > 36) { const k = pack([d[i], d[i + 1], d[i + 2]]); seen.set(k, (seen.get(k) || 0) + 1); total++; }
    const big = [...seen].filter(([, n]) => n >= Math.max(600, total * 0.002)).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const docked = k => big.some(o => o !== k && unpack(k).reduce((n, v, i) => n + Math.abs(v - (unpack(o)[i] + CHARGER[i]) / 2), 0) <= 6);   // a floor or wall seen through the charger's disc
    const rooms = big.filter(k => !MAP_OVERLAY.has(k) && !keepOnFade(...unpack(k)) && !docked(k));
    const wall = big.map(unpack).find(c => Math.max(...c) - Math.min(...c) < 40 && Math.min(...c) < 235) || [93, 109, 126];
    // the light half of a checker is the same room, and so is a colour that's only a hair off a bigger room's (a rescaled picture)
    const near = (a, b) => unpack(a).reduce((n, v, i) => n + Math.abs(v - unpack(b)[i]), 0) <= 9;
    const base = rooms.filter((k, i) => !rooms.some((o, j) => j !== i && pack(lighter(unpack(o))) === k) && !rooms.slice(0, i).some(o => near(o, k)));
    return { rooms: base.map(unpack), wall };
  };

  // each 4 x 4 px cell -> room number, wall, outside, or open floor hidden under the path / robot
  const readCells = ({ data: d, width: w, height: h }, { bg, robot, origin }, { rooms, wall }) => {
    const ox = mod(origin[0], CELL) - CELL * 4, oy = mod(origin[1], CELL) - CELL * 4;
    const gw = Math.ceil((w - ox) / CELL) + 4, gh = Math.ceil((h - oy) / CELL) + 4;
    const kinds = new Map(); rooms.forEach((c, i) => { kinds.set(pack(c), i + 1); kinds.set(pack(lighter(c)), i + 1); });
    const charger = [[wall, WALL], [bg, OUT], ...rooms.map((c, i) => [c, i + 1])].map(([c, k]) => [mix(c, CHARGER, 0.5), k]);
    const raw = new Uint8Array(gw * gh), carpet = new Uint8Array(gw * gh), path = new Uint8Array(w * h), dock = [];
    const R2 = robot ? (robot.r + 2) ** 2 : -1;
    const kindAt = (x, y) => {
      const p = y * w + x, i = p * 4;
      if (robot && (x - robot.x) ** 2 + (y - robot.y) ** 2 <= R2) return OPEN;
      if (d[i + 3] <= 24 || off(d, i, bg) <= 36) return OUT;
      const k = kinds.get(pack([d[i], d[i + 1], d[i + 2]])); if (k) return k;
      if (off(d, i, PATH) <= 9) { path[p] = 1; return OPEN; }
      if (off(d, i, wall) <= 24) return WALL;
      const c = charger.find(([q]) => off(d, i, q) <= 6); if (c) { dock.push([x, y]); return c[1]; }
      return OPEN;
    };
    const n = new Uint8Array(256);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      n.fill(0); let rug = 0, inside = 0;
      for (let y = oy + cy * CELL; y < oy + cy * CELL + CELL; y++) for (let x = ox + cx * CELL; x < ox + cx * CELL + CELL; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        inside++; n[kindAt(x, y)]++; if (off(d, (y * w + x) * 4, CARPET) <= 9) rug++;
      }
      if (inside < 8) continue;
      let best = OUT, top = 0; n.forEach((v, k) => { if (v > top) { top = v; best = k; } });
      raw[cy * gw + cx] = best; if (rug > 7) carpet[cy * gw + cx] = 1;
    }
    return { raw, carpet, path, dock, gw, gh, ox, oy };
  };

  // where one room's floor runs straight into the next there's a doorway: marks this cell's room and the one next to it, smaller number first
  const readDoors = ({ gw, gh }, lab, made) => {
    const N = gw * gh, meets = new Uint16Array(N);
    for (let p = gw; p < N - gw; p++) if (lab[p] && !made?.[p]) for (const s of [-1, 1, -gw, gw]) { const t = lab[p + s]; if (t && t !== lab[p] && !made?.[p + s]) meets[p] = Math.min(t, lab[p]) << 8 | Math.max(t, lab[p]); }
    return meets;
  };

  // spreads every room into the cells next to it that are open floor (and, for WALL, the ones the robot couldn't see)
  const grow = ({ gw, gh, locked }, lab, src, through) => {
    const N = gw * gh; let front = []; for (let p = 0; p < N; p++) if (lab[p]) front.push(p);
    while (front.length) {
      const next = [];
      for (const p of front) {
        const x = p % gw; if (x < 1 || x >= gw - 1 || p < gw || p >= N - gw || locked?.[lab[p]]) continue;
        for (const s of [-1, 1, -gw, gw]) { const t = p + s; if (!lab[t] && (src[t] === through || src[t] === OPEN)) { lab[t] = lab[p]; next.push(t); } }
      }
      front = next;
    }
  };

  // map_areas: places the robot can't see into. A "room" is squared off to the box that was given; anything else is a fixed piece
  // of furniture ("floor" = the same without drawing it, "wall" = a partition, "door" = a door in the nearest wall, "open" = no wall there), whose floor belongs to the room around it. Parts are [left, top, right, bottom] in picture pixels.
  const KINDS = { room: null, floor: null, wall: null, open: null, door: { h: 40, top: [150, 104, 68], side: [134, 90, 58] }, bed: { h: 30, top: [236, 240, 245], side: [150, 116, 88] }, wardrobe: { h: 42, top: [176, 141, 108], side: [150, 116, 86] },
    fridge: { h: 42, top: [200, 207, 216], side: [172, 181, 192] }, kitchen: { h: 36, top: [226, 222, 214], side: [122, 94, 74] }, block: { h: 34, top: [184, 192, 202], side: [158, 167, 179] } };
  const LINES = new Set(["wall", "door", "open"]);   // drawn as a line: the width or depth may be 0
  const placeAreas = (g, areas, count) => {
    const { raw, gw, gh } = g, first = raw.slice(), seen = Uint8Array.from(raw, v => v <= count ? v : 0), owner = new Uint8Array(raw.length);
    grow(g, seen, first, OPEN); g.meets = [readDoors(g, seen)];   // doorways come from what the robot saw, never from the edges of a hand-given box
    g.made = new Uint8Array(raw.length); g.locked = new Uint8Array(count + 1);   // made: cells inside those boxes
    const cells = ([x0, y0, x1, y1]) => [Math.round((x0 - g.ox) / CELL), Math.round((y0 - g.oy) / CELL), Math.round((x1 - g.ox) / CELL), Math.round((y1 - g.oy) / CELL)]
      .map((v, i) => Math.max(4, Math.min((i % 2 ? gh : gw) - 4, v)));
    const each = (q, f, r = 0) => { for (let y = Math.max(0, q[1] - r); y < Math.min(gh, q[3] + r); y++) for (let x = Math.max(0, q[0] - r); x < Math.min(gw, q[2] + r); x++) f(y * gw + x, x, y); };
    const most = n => { let b = 0; for (let k = 1; k <= count; k++) if (n[k] > n[b]) b = k; return b; };
    const list = areas.map((a, i) => ({ ...a, i, cells: a.parts.map(cells) })).sort((a, b) => (b.type === "room") - (a.type === "room"));   // rooms first
    for (const a of list) {
      const n = new Uint32Array(count + 1), own = new Uint32Array(count + 1), room = a.type === "room"; let all = 0;
      a.cells.forEach(q => { each(q, p => { all++; if (owner[p]) own[raw[p]]++; }); each(q, p => { const k = first[p]; if (k >= 1 && k <= count && !owner[p]) n[k]++; }, room ? 0 : 6); });
      a.k = !room && own[most(own)] > all / 2 ? most(own) : most(n); if (!a.k) continue;   // inside a room that's already placed, or next to the most floor
      if (room) { g.locked[a.k] = 1; for (let p = 0; p < raw.length; p++) if (raw[p] === a.k && !owner[p]) raw[p] = OPEN; }   // spill past the box goes to the neighbours
      a.cells.forEach(q => each(q, p => { if (owner[p]) return; owner[p] = a.i + 1; raw[p] = a.k; g.made[p] = 1; }));
    }
    return list.filter(a => a.k).sort((a, b) => a.i - b.i);
  };

  // the floor of every room, grown under the furniture and wall marks so only clean outlines are left
  const readFloors = (g, count) => {
    const { raw, gw, gh } = g;
    const N = gw * gh, near = [-1, 1, -gw, gw], edge = p => { const x = p % gw; return x < 1 || x >= gw - 1 || p < gw || p >= N - gw; };
    const solid = closeMask(Uint8Array.from(raw, v => v ? 1 : 0), gw, gh, 3), src = raw.slice();
    for (let p = 0; p < N; p++) if (!src[p] && solid[p]) src[p] = WALL;
    const seen = new Uint8Array(N);   // small gaps inside the home (pillars, shafts) are filled in
    for (let p = 0; p < N; p++) {
      if (src[p] || seen[p]) continue;
      const comp = [p]; seen[p] = 1; let open = false;
      for (let q = 0; q < comp.length; q++) { if (edge(comp[q])) { open = true; continue; } for (const s of near) { const t = comp[q] + s; if (!src[t] && !seen[t]) { seen[t] = 1; comp.push(t); } } }
      if (!open && comp.length < 200) comp.forEach(q => { src[q] = WALL; });
    }
    let lab = Uint8Array.from(src, v => v >= 1 && v <= count ? v : 0);
    for (const through of [OPEN, WALL]) {   // open floor first, then whatever the robot couldn't see
      grow(g, lab, src, through);
      if (through === OPEN) g.meets.push(readDoors(g, lab, g.made));
    }
    const slim = closeMask(Uint8Array.from(lab, v => v ? 0 : 1), gw, gh, 3);   // closing the outside = trimming slivers off the floor
    for (let p = 0; p < N; p++) if (slim[p]) lab[p] = 0;
    const n = new Uint16Array(count + 1), R = 3;
    for (let pass = 0; pass < 3; pass++) {   // most common room in the 35 cm around each cell: evens out ragged edges
      const out = new Uint8Array(N);
      for (let y = R; y < gh - R; y++) for (let x = R; x < gw - R; x++) {
        const p = y * gw + x; n.fill(0);
        for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) n[lab[p + v * gw + u]]++;
        let b = lab[p]; for (let k = 0; k <= count; k++) if (n[k] > n[b]) b = k;
        out[p] = b;
      }
      lab = out;
    }
    return lab;
  };

  // room outlines -> straight wall pieces; where two rooms' floors touch in the picture there's a doorway, so no wall
  const readWalls = ({ meets, gw, gh }, rough) => {
    let lab = rough, vert, horz;
    const scan = (nu, nv, at) => {   // edges between cell u-1 and u, followed along v
      const runs = [];
      for (let u = 1; u < nu; u++) {
        let a = 0, b = 0, start = 0, kinds = [];
        const end = v => {
          if (kinds.length) {
            const tidy = (val, max, ends) => { for (let i = 0; i < kinds.length;) { let j = i; while (j < kinds.length && kinds[j] === kinds[i]) j++;
              if (kinds[i] === val && j - i < max && j - i < kinds.length && (ends || i > 0 && j < kinds.length)) kinds.fill(!val, i, j); i = j; } };
            tidy(true, 8, false); tidy(true, 6, true); tidy(false, 8, false);   // specks and stubs in a doorway go, gaps too small for a door close
            for (let i = 0; i < kinds.length;) { let j = i; while (j < kinds.length && kinds[j] === kinds[i]) j++; runs.push({ u, v0: start + i, v1: start + j, wall: kinds[i] }); i = j; }
          }
          kinds = []; start = v;
        };
        for (let v = 0; v <= nv; v++) {
          const A = v < nv ? lab[at(u - 1, v)] : 0, B = v < nv ? lab[at(u, v)] : 0;
          if (A !== a || B !== b || A === B) { end(v); a = A; b = B; }
          if (A === B) { start = v + 1; continue; }
          let solid = !A || !B;
          if (!solid) {   // the outline has been straightened, so look for the doorway a little either side of it
            const both = Math.min(A, B) << 8 | Math.max(A, B); solid = true;
            for (let q = Math.max(0, u - 9); solid && q < Math.min(nu, u + 9); q++) for (let t = Math.max(0, v - 1); t <= Math.min(nv - 1, v + 1); t++) if (meets.some(m => m[at(q, t)] === both)) solid = false;
          }
          kinds.push(solid);
        }
      }
      return runs;
    };
    const outline = () => { vert = scan(gw, gh, (u, v) => v * gw + u); horz = scan(gh, gw, (u, v) => u * gw + v); };
    // edges a few cells apart all move onto the longest one, which takes the small steps out of a wall
    const line = (runs, n) => {
      const w = new Float32Array(n + 1); runs.forEach(q => { w[q.u] += (q.v1 - q.v0) * (q.wall ? 1 : 0.3); });
      const at = [], used = [...w.keys()].filter(i => w[i]); [...used].sort((a, b) => w[b] - w[a]).forEach(i => { if (!at.some(c => Math.abs(c - i) <= SNAP)) at.push(i); });
      const knots = [[0, 0], ...used.map(i => [i, at.reduce((m, c) => Math.abs(c - i) < Math.abs(m - i) ? c : m)]), [n, n]], out = new Float32Array(n + 1);
      for (let i = 0, k = 0; i <= n; i++) { while (k < knots.length - 2 && knots[k + 1][0] <= i) k++; const [a, A] = knots[k], [b, B] = knots[k + 1]; out[i] = b === a ? A : A + (B - A) * (i - a) / (b - a); }
      return out;
    };
    // straighten the floors themselves, twice, then read the walls off the result, so floors and walls always agree
    for (let pass = 0; pass < 2; pass++) {
      outline(); const X = line(vert, gw).map(Math.round), Y = line(horz, gh).map(Math.round), out = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++) for (let v = Y[y]; v < Y[y + 1]; v++) for (let x = 0; x < gw; x++) out.fill(lab[y * gw + x], v * gw + X[x], v * gw + X[x + 1]);
      lab = out;
    }
    outline();
    const join = runs => {
      const rows = new Map();
      runs.forEach(q => { if (q.wall) rows.set(q.u, [...(rows.get(q.u) || []), [q.v0, q.v1]]); });
      return [...rows].flatMap(([u, list]) => {
        const out = []; list.sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); });
        return out.map(([a, b]) => ({ u, a, b }));
      });
    };
    vert = join(vert); horz = join(horz);
    const meet = (list, e, u) => list.reduce((m, w) => Math.abs(w.u - e) <= SNAP + 1 && u >= w.a - 1 && u <= w.b + 1 && (m === null || Math.abs(w.u - e) < Math.abs(m - e)) ? w.u : m, null) ?? e;
    // a partition is a line along the longer side of its box; an end close to a wall reaches it
    const partition = ([x0, y0, x1, y1]) => { const flat = x1 - x0 >= y1 - y0, u = flat ? (y0 + y1) / 2 : (x0 + x1) / 2, [a, b] = flat ? [meet(vert, x0, u), meet(vert, x1, u)] : [meet(horz, y0, u), meet(horz, y1, u)]; return flat ? [a, u, b, u] : [u, a, u, b]; };
    // a door or opening goes into the wall it's closest to; null when there's none nearby. An opening can span several pieces of it
    const door = ([x0, y0, x1, y1], open) => {
      const flat = x1 - x0 >= y1 - y0, u = flat ? (y0 + y1) / 2 : (x0 + x1) / 2, a = flat ? x0 : y0, b = flat ? x1 : y1;
      const w = (flat ? horz : vert).filter(q => Math.abs(q.u - u) <= SNAP + 1 && q.a < b && q.b > a).sort((p, q) => Math.abs(p.u - u) - Math.abs(q.u - u))[0];
      if (w && open) {   // an end that nearly reaches the end of the wall goes all the way, so no stub is left
        const on = (flat ? horz : vert).filter(q => q.u === w.u && q.a < b && q.b > a), A = Math.min(...on.map(q => q.a)), B = Math.max(...on.map(q => q.b));
        return { flat, u: w.u, a: Math.abs(A - a) <= SNAP + 1 ? A : a, b: Math.abs(B - b) <= SNAP + 1 ? B : b };
      }
      return w ? { flat, u: w.u, a: Math.max(a, w.a), b: Math.min(b, w.b) } : null;
    };
    return { lab, vert, horz, partition, door, fit: q => {   // furniture keeps its size, except that a side by a wall goes up against it
      const side = (list, u, a, b) => list.reduce((m, w) => Math.abs(w.u - u) <= SNAP + 1 && Math.min(w.b, b) - Math.max(w.a, a) > (b - a) * 0.4 && (m === null || Math.abs(w.u - u) < Math.abs(m - u)) ? w.u : m, null) ?? u;
      return [side(vert, q[0], q[1], q[3]), side(horz, q[1], q[0], q[2]), side(vert, q[2], q[1], q[3]), side(horz, q[3], q[0], q[2])];
    } };
  };

  // the charger: a half see-through disc as big as the robot's, often partly under it
  const readDock = (pts, robot, g) => {
    if (pts.length < 60) return null;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), mid = a => (a.reduce((m, v) => Math.min(m, v)) + a.reduce((m, v) => Math.max(m, v))) / 2;
    let x = mid(xs), y = mid(ys);
    if (robot && Math.hypot(x - robot.x, y - robot.y) < robot.r * 2) {   // hidden side: measure from the edge that shows
      const mx = xs.reduce((a, b) => a + b) / xs.length - robot.x, my = ys.reduce((a, b) => a + b) / ys.length - robot.y, l = Math.hypot(mx, my) || 1;
      const far = pts.reduce((m, [u, v]) => Math.max(m, (u - robot.x) * mx / l + (v - robot.y) * my / l), 0);
      if (l > 3) { x = robot.x + mx / l * (far - robot.r); y = robot.y + my / l * (far - robot.r); }
    }
    // it faces the way with the most clear floor in front of it
    const free = ([dx, dy]) => { let n = 0; for (let k = 4; k < 60; k++) { const cx = Math.floor((x - g.ox) / CELL) + dx * k, cy = Math.floor((y - g.oy) / CELL) + dy * k, v = g.raw[cy * g.gw + cx];
      if (cx < 0 || cy < 0 || cx >= g.gw || cy >= g.gh || v === WALL || v === OUT) break; n++; } return n; };
    let face = [[0, 1], [1, 0], [0, -1], [-1, 0]].reduce((m, q) => free(q) > free(m) ? q : m);
    if (robot) { const dx = robot.x - x, dy = robot.y - y, l = Math.hypot(dx, dy); if (l > 6 && l < robot.r * 1.6) face = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; }
    return { x, y, face };
  };

  // which way the robot points: its lidar and button are drawn towards the front, so the dark pixels inside the disc lean that way
  const heading = ({ data: d, width: w, height: h }, r) => {
    let sx = 0, sy = 0; const R = r.r * 0.75;
    for (let y = Math.max(0, Math.ceil(r.y - R)); y <= Math.min(h - 1, r.y + R); y++) for (let x = Math.max(0, Math.ceil(r.x - R)); x <= Math.min(w - 1, r.x + R); x++) {
      const i = (y * w + x) * 4; if ((x - r.x) ** 2 + (y - r.y) ** 2 < R * R && d[i] + d[i + 1] + d[i + 2] < 600) { sx += x - r.x; sy += y - r.y; }
    }
    return Math.hypot(sx, sy) > 20 ? Math.atan2(sy, sx) : null;
  };

  // centimetres from the middle of the dock (right and down on the unturned map) -> picture pixels, then onto the straightened floor plan
  const readAreas = (list, dock, rot) => {
    const turn = (x, y) => rot === 90 ? [-y, x] : rot === 180 ? [-x, -y] : rot === 270 ? [y, -x] : [x, y];
    return list.map(a => ({ name: a.name, type: a.type, parts: a.cm.map(([x, y, w, h]) => {
      const p = turn(x * 10 / MAP_MM, y * 10 / MAP_MM), q = turn((x + w) * 10 / MAP_MM, (y + h) * 10 / MAP_MM);
      return [dock.x + Math.min(p[0], q[0]), dock.y + Math.min(p[1], q[1]), dock.x + Math.max(p[0], q[0]), dock.y + Math.max(p[1], q[1])];
    }) }));
  };
  // the side of a bed with the least floor next to it gets the pillows
  const headSide = (lab, g, [x0, y0, x1, y1], k) => {
    const n = (xa, ya, xb, yb) => { let c = 0, all = 0; for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { all++; if (lab[y * g.gw + x] === k) c++; } return c / (all || 1); };
    const f = [n(x0, y0 - 3, x1, y0), n(x1, y0, x1 + 3, y1), n(x0, y1, x1, y1 + 3), n(x0 - 3, y0, x0, y1)]; return f.indexOf(Math.min(...f));
  };

  /** picture = ImageData of the shown map; opt = { bg: [r,g,b], robot: {x,y,r} | null, origin: where the original picture's corner lands,
   *  areas: checked map_areas, rot: map_rotate, dock: where the dock was last seen, for a picture that doesn't show it } */
  const model = (picture, opt) => {
    const colours = readColours(picture.data, opt.bg);
    if (!colours.rooms.length) return null;
    const g = readCells(picture, opt, colours), dock = readDock(g.dock, opt.robot, g), at = dock || opt.dock;
    const areas = at && opt.areas ? readAreas(opt.areas, at, opt.rot) : [], placed = placeAreas(g, areas.filter(a => !LINES.has(a.type)), colours.rooms.length), W = readWalls(g, readFloors(g, colours.rooms.length)), lab = W.lab;
    const px = v => g.ox + v * CELL, py = v => g.oy + v * CELL, T = WALL_T / 2;
    let walls = [...W.vert.map(({ u, a, b }) => [px(u) - T, py(a) - T, px(u) + T, py(b) + T]), ...W.horz.map(({ u, a, b }) => [px(a) - T, py(u) - T, px(b) + T, py(u) + T])];
    if (!walls.length) return null;
    const cellBox = ([x0, y0, x1, y1]) => [(x0 - g.ox) / CELL, (y0 - g.oy) / CELL, (x1 - g.ox) / CELL, (y1 - g.oy) / CELL], doors = [];
    areas.filter(a => a.type === "wall").forEach(a => a.parts.forEach(([x0, y0, x1, y1]) => {
      const [l, t, r, b] = W.partition(cellBox([x0, y0, x1, y1])); walls.push([px(l) - T, py(t) - T, px(r) + T, py(b) + T]);
    }));
    areas.filter(a => a.type === "door" || a.type === "open").forEach(a => {
      const parts = a.parts.flatMap(q => {
        const D = W.door(cellBox(q), a.type === "open"); if (!D) return [];
        const i = D.flat ? 0 : 1, [mid, from, to] = D.flat ? [py(D.u), px(D.a), px(D.b)] : [px(D.u), py(D.a), py(D.b)], long = (f, t, k) => D.flat ? [f, mid - k, t, mid + k] : [mid - k, f, mid + k, t];
        walls = walls.flatMap(w => {   // cut the opening out of the wall
          if (Math.abs(w[1 - i] + T - mid) > 0.1 || Math.abs(w[3 - i] - T - mid) > 0.1 || w[i] >= to || w[i + 2] <= from) return [w];
          return [[w[i], from], [to, w[i + 2]]].filter(([f, t]) => t - f > 1).map(([f, t]) => long(f, t, T));
        });
        return [long(from, to, T * 0.6)];
      });
      if (parts.length) doors.push({ name: a.name, type: a.type, head: 0, parts });
    });
    const rects = [];   // floor strips: [room, x0, y0, x1, y1]
    for (let y = 0; y < g.gh; y++) for (let x = 0; x < g.gw;) {
      const k = lab[y * g.gw + x]; let e = x + 1; while (e < g.gw && lab[y * g.gw + e] === k) e++;
      if (k) rects.push([k, px(x), py(y), px(e), py(y + 1)]);
      x = e;
    }
    const lim = (i, f) => walls.reduce((m, q) => f(m, q[i]), walls[0][i]);
    return { seen: !!dock, w: picture.width, h: picture.height, rooms: colours.rooms, walls, rects, path: g.path, carpet: closeMask(g.carpet, g.gw, g.gh, 1), g,
      box: [lim(0, Math.min), lim(1, Math.min), lim(2, Math.max), lim(3, Math.max)],
      robot: opt.robot && { ...opt.robot, a: heading(picture, opt.robot) }, dock, areas: [...placed.map(a => { const c = a.cells.map(W.fit); return { name: a.name, type: a.type, head: a.type === "bed" ? headSide(lab, g, c[0], a.k) : 0, parts: c.map(([x0, y0, x1, y1]) => [px(x0), py(y0), px(x1), py(y1)]) }; }), ...doors] };
  };

  // the floor as a picture: room colours, carpets, the cleaning path and soft shadows under the walls
  const paintFloor = (m, picked, max) => {
    const S = Math.min(3, max / Math.max(m.w, m.h)), c = document.createElement("canvas"); c.width = Math.round(m.w * S); c.height = Math.round(m.h * S);
    const g = c.getContext("2d"); g.scale(S, S);
    const tint = m.rooms.map(q => css(!picked.size || picked.has(pack(q)) ? mix(q, [255, 255, 255], 0.22) : mix(q, [120, 128, 138], 0.8)));
    m.rects.forEach(([k, x0, y0, x1, y1]) => { g.fillStyle = tint[k - 1]; g.fillRect(x0 - 0.3, y0 - 0.3, x1 - x0 + 0.6, y1 - y0 + 0.6); });
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(255,255,255,.28)";
    for (let p = 0; p < m.carpet.length; p++) if (m.carpet[p]) g.fillRect(m.g.ox + p % m.g.gw * CELL, m.g.oy + Math.floor(p / m.g.gw) * CELL, CELL + 0.3, CELL + 0.3);
    const line = document.createElement("canvas"); line.width = m.w; line.height = m.h;
    const id = new ImageData(m.w, m.h); for (let p = 0; p < m.path.length; p++) if (m.path[p]) id.data.set([255, 255, 255, 215], p * 4);
    line.getContext("2d").putImageData(id, 0, 0); g.drawImage(line, 0, 0);
    g.fillStyle = "#26303c";
    for (const [blur, dx, dy, a] of [[16, 7, 9, 0.42], [6, 0, 0, 0.3]]) {
      g.shadowColor = `rgba(15,22,34,${a})`; g.shadowBlur = blur * S; g.shadowOffsetX = dx * S; g.shadowOffsetY = dy * S;
      m.walls.forEach(([x0, y0, x1, y1]) => g.fillRect(x0, y0, x1 - x0, y1 - y0));
    }
    return c;
  };

  // triangles: x y z, r g b a, u v textured
  class Mesh {
    constructor() { this.v = []; }
    quad(a, b, c, d, col, uv) { [a, b, c, a, c, d].forEach((p, i) => { const t = uv ? uv[[0, 1, 2, 0, 2, 3][i]] : [0, 0], al = col[3] ?? 1; this.v.push(...p, col[0] / 255 * al, col[1] / 255 * al, col[2] / 255 * al, al, ...t, uv ? 1 : 0); }); return this; }
    box(x0, z0, x1, z1, y0, y1, top, side = top) {   // each side has its own shade, so corners read clearly without lighting maths
      const s = k => side.map(v => v * k);
      this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], top);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s(0.86)); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], s(0.62));
      this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], s(0.74)); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s(0.68)); return this;
    }
    disc(x, z, y, r, col, n = 40) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, c = [x, y, z]; this.quad(c, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], c, col); } return this; }
    drum(x, z, y0, y1, r, top, side, n = 40) {
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, k = 0.8 + 0.2 * Math.sin(a - 0.6);
        this.quad([x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(b) * r, y0, z + Math.sin(b) * r], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r], side.map(v => v * k)); }
      return this.disc(x, z, y1, r, top, n);
    }
  }

  const VS = "attribute vec3 p;attribute vec4 c;attribute vec3 t;uniform mat4 m;varying vec4 vc;varying vec3 vt;void main(){vc=c;vt=t;gl_Position=m*vec4(p,1.);}";
  const FS = "precision mediump float;varying vec4 vc;varying vec3 vt;uniform sampler2D s;void main(){gl_FragColor=vt.z>.5?texture2D(s,vt.xy):vc;}";
  const HOME = { yaw: -0.3, pitch: 0.96, zoom: 1, px: 0, py: 0 }, TOP = { yaw: 0, pitch: Math.PI / 2, zoom: 1, px: 0, py: 0 }, TY = Math.tan(Math.PI / 12);   // 30 degree lens
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - t) ** 3;

  class View {
    /** opt = { wall: wall height in px, onSettle: called when the camera stops moving by itself, wheel: () => may the plain wheel zoom? } */
    constructor(box, opt) {
      this.box = box; this.opt = opt; this.cam = { ...HOME }; this.top = false; this.ptr = new Map();
      const c = this.canvas = document.createElement("canvas"); c.className = "v3d"; c.tabIndex = 0; c.setAttribute("role", "img"); c.setAttribute("aria-label", "3D map");
      const a = { antialias: true, alpha: true, premultipliedAlpha: true }, gl = this.gl = c.getContext("webgl2", a) || c.getContext("webgl", a);
      if (!gl) throw new Error("no WebGL");
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = this.prog = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(`WebGL: ${gl.getProgramInfoLog(pr)}`);
      gl.useProgram(pr); this.still = gl.createBuffer(); this.moving = gl.createBuffer(); this.tex = gl.createTexture();
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      c.addEventListener("webglcontextlost", e => { e.preventDefault(); if (!this.dead) this.opt.onLost?.(); });
      this._input(c); box.prepend(c);
    }
    dispose() {
      if (this.dead) return; this.dead = true; cancelAnimationFrame(this.raf); this.canvas.remove(); this.tags?.forEach(t => t.el.remove());
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();   // browsers only allow a handful of live WebGL views
    }
    setModel(m) { this.m = m; this.paint = null; this._robotTo(m.robot); this._still(); }
    setPicked(picked) {   // rooms picked for cleaning stay bright, the rest go grey
      const k = [...picked].join(); if (!this.m || this.paint === k) return; this.paint = k;
      const gl = this.gl, two = window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext;
      gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintFloor(this.m, picked, Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE))));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, two ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (two) gl.generateMipmap(gl.TEXTURE_2D);
      const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      this.draw();
    }
    /** straight down and still while something is drawn on the map; back to the last angle afterwards */
    setTop(on) { if (this.top === on) return; this.top = on; if (on) this.back = { ...this.cam }; this._fly(on ? TOP : this.back); }
    get settled() { return !this.fly; }
    home() { if (!this.top) this._fly(HOME); }
    zoomBy(f) { if (this.top) return; this.cam.zoom = clamp(this.cam.zoom * f, 0.6, 6); this.draw(); }

    _still() {
      const m = this.m, H = this.opt.wall, b = new Mesh();
      b.quad([0, 0, 0], [m.w, 0, 0], [m.w, 0, m.h], [0, 0, m.h], [255, 255, 255], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      m.walls.forEach(([x0, z0, x1, z1]) => b.box(x0, z0, x1, z1, -3, H, [246, 248, 250], [214, 220, 228]));
      if (m.dock) {   // a small tower behind the charging spot, with a plate in front
        const { x, y, face: [fx, fy] } = m.dock, cx = x - fx * 12, cy = y - fy * 12, side = fx ? [8, 14] : [14, 8];
        b.box(cx - side[0], cy - side[1], cx + side[0], cy + side[1], 0, 32, [70, 78, 90], [58, 66, 78]);
        const px = x + fx * 8, py = y + fy * 8; b.box(px - 13, py - 13, px + 13, py + 13, 0, 1.5, [88, 97, 110]);
      }
      m.areas.forEach(a => this._piece(b, a)); this._names();
      const v = new Float32Array(b.v), gl = this.gl; this.n = v.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, this.still); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    }
    _piece(b, { type, parts, head }) {   // plain low shapes: enough to see what's there, never higher than the walls
      const K = KINDS[type]; if (!K) return;
      const top = Math.min(K.h * 10 / MAP_MM, this.opt.wall * 0.92), e = WALL_T / 2;
      if (type !== "bed") { parts.forEach(([x0, y0, x1, y1]) => b.box(x0, y0, x1, y1, 0, top, K.top, K.side)); return; }
      const [x0, y0, x1, y1] = parts[0].map((v, i) => v + (i < 2 ? e : -e)), W = x1 - x0, H = y1 - y0;
      const at = (u0, v0, u1, v1, a, c, col, side) => {   // u runs across the bed, v from the pillows to the foot
        const P = (u, v) => [[x0 + u * W, y0 + v * H], [x1 - v * W, y0 + u * H], [x1 - u * W, y1 - v * H], [x0 + v * W, y1 - u * H]][head], [p, q] = [P(u0, v0), P(u1, v1)];
        b.box(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), a, c, col, side);
      };
      at(0, 0, 1, 1, 0, top * 0.5, K.side); at(0.02, 0.02, 0.98, 0.98, top * 0.5, top * 0.82, K.top); at(0, 0.36, 1, 1, top * 0.45, top * 0.9, [132, 156, 184]);
      at(0.08, 0.06, 0.46, 0.27, top * 0.8, top, [255, 255, 255]); at(0.54, 0.06, 0.92, 0.27, top * 0.8, top, [255, 255, 255]);
    }
    _names() {   // the names are ordinary text over the picture, so they stay sharp and level at any angle
      this.tags?.forEach(t => t.el.remove());
      this.tags = this.m.areas.filter(a => a.name).map(a => {
        const [x0, y0, x1, y1] = a.parts[0], el = document.createElement("span");   // on the first part
        el.className = "v3l"; el.textContent = a.name; this.box.append(el);
        return { el, x: (x0 + x1) / 2, z: (y0 + y1) / 2, y: KINDS[a.type] ? Math.min(KINDS[a.type].h * 10 / MAP_MM, this.opt.wall) : 0, size: (x1 - x0) * (y1 - y0) };
      }).sort((a, b) => b.size - a.size);
    }
    _placeNames() {   // bigger places first; a name that would land on another one waits until you zoom in
      const used = [];
      this.tags.forEach(t => {
        t.w ||= t.el.offsetWidth; t.h ||= t.el.offsetHeight;
        const [x, y] = this.project(t.x, t.z, t.y), q = [x - t.w / 2, y - t.h / 2, x + t.w / 2, y + t.h / 2], hit = used.some(u => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1]);
        t.el.style.visibility = hit ? "hidden" : "visible"; if (hit) return;
        used.push(q); t.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;
      });
    }
    _robotTo(r) {   // a new picture comes every so often while it cleans: glide to the new spot instead of jumping
      const old = this.bot; this.bot = r ? { x: r.x, y: r.y, a: r.a ?? old?.a ?? Math.PI / 2 } : null;
      this.glide = old && r && this._smooth() && Math.hypot(old.x - r.x, old.y - r.y) > 1 ? { from: { ...old }, to: this.bot, t0: performance.now(), ms: 1200 } : null; this.draw();
    }
    _robotMesh() {   // drawn half as big again as the real thing, so it's easy to spot
      const b = new Mesh(); let p = this.bot; if (!p) return b;
      if (this.glide) { const g = this.glide, t = ease(clamp((performance.now() - g.t0) / g.ms, 0, 1)), da = mod(g.to.a - g.from.a + Math.PI, 2 * Math.PI) - Math.PI;
        p = { x: g.from.x + (g.to.x - g.from.x) * t, y: g.from.y + (g.to.y - g.from.y) * t, a: g.from.a + da * t }; if (t >= 1) this.glide = null; }
      const { x, y } = p, c = Math.cos(p.a), s = Math.sin(p.a);
      b.disc(x, y, 1.8, 30, [3, 169, 244, 0.25]); b.disc(x, y, 2, 24, [15, 22, 34, 0.35]);
      b.drum(x, y, 2, 12, 20, [38, 46, 58], [30, 37, 48]); b.disc(x, y, 12.2, 18, [250, 251, 252]);
      b.drum(x + c * 2, y + s * 2, 12, 17, 6.5, [66, 76, 92], [40, 48, 60], 28);
      b.disc(x + c * 13, y + s * 13, 12.6, 2.6, [3, 169, 244], 20); return b;
    }

    // camera: the distance is worked out so the whole home fits the box at any angle, then divided by the zoom
    _camera() {
      const { yaw, pitch, zoom, px, py } = this.cam, W = this.canvas.clientWidth || 1, H = this.canvas.clientHeight || 1, ty = TY, tx = TY * W / H;
      const [x0, z0, x1, z1] = this.m.box, T = [(x0 + x1) / 2, 0, (z0 + z1) / 2], ca = Math.cos(yaw), sa = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const r = [ca, 0, sa], u = [sa * sp, cp, -ca * sp], f = [sa * cp, -sp, -ca * cp], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      let L = -1e9, R = -1e9, D = -1e9, U = -1e9;
      for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [0, this.opt.wall]) {
        const q = [x - T[0], y, z - T[2]], a = dot(q, r), b = dot(q, u), c = -dot(q, f);
        R = Math.max(R, a + tx * c); L = Math.max(L, -a + tx * c); U = Math.max(U, b + ty * c); D = Math.max(D, -b + ty * c);
      }
      const d = Math.max((L + R) / 2 / tx, (U + D) / 2 / ty) * 1.07 / zoom;
      return { r, u, f, T, tx, ty, d, W, H, cx: (R - L) / 2 + px * d * ty, cy: (U - D) / 2 + py * d * ty };
    }
    /** picture pixel, on the floor or `up` px above it -> pixels in the canvas */
    project(x, y, up = 0) {
      const k = this._camera(), q = [x - k.T[0], up, y - k.T[2]], dot = a => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], w = k.d + dot(k.f);
      return [(1 + (dot(k.r) - k.cx) / w / k.tx) / 2 * k.W, (1 - (dot(k.u) - k.cy) / w / k.ty) / 2 * k.H];
    }
    /** a pointer event -> the picture pixel on the floor under it, or null above the horizon */
    pick(e) {
      const k = this._camera(), b = this.canvas.getBoundingClientRect(), nx = ((e.clientX - b.left) / b.width * 2 - 1) * k.tx, ny = (1 - (e.clientY - b.top) / b.height * 2) * k.ty;
      const O = i => k.T[i] + k.r[i] * k.cx + k.u[i] * k.cy - k.f[i] * k.d, V = i => k.r[i] * nx + k.u[i] * ny + k.f[i];
      if (V(1) > -1e-4) return null; const t = -O(1) / V(1); return [O(0) + V(0) * t, O(2) + V(2) * t];
    }
    _matrix() {
      const { r, u, f, T, tx, ty, d, cx, cy } = this._camera(), n = d * 0.05, F = d * 4, A = (F + n) / (F - n), B = -2 * F * n / (F - n), dt = a => a[0] * T[0] + a[1] * T[1] + a[2] * T[2];
      const w0 = d - dt(f), out = []; for (let i = 0; i < 3; i++) out.push(r[i] / tx, u[i] / ty, A * f[i], f[i]);
      return new Float32Array([...out, (-dt(r) - cx) / tx, (-dt(u) - cy) / ty, A * w0 + B, w0]);
    }

    _smooth() { return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; }
    _fly(to) {
      const from = { ...this.cam }; from.yaw = mod(from.yaw + Math.PI, 2 * Math.PI) - Math.PI;
      this.fly = { from, to: { ...to }, t0: performance.now(), ms: this._smooth() ? 450 : 0 }; this.draw();
    }
    draw() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(() => { this.raf = 0; this._frame(); }); }   // only when something changed
    _frame() {
      const c = this.canvas, gl = this.gl, W = c.clientWidth, H = c.clientHeight; if (this.dead || !this.m) return;
      let done = false;
      if (this.fly) { const { from, to, t0, ms } = this.fly, t = ms ? ease(clamp((performance.now() - t0) / ms, 0, 1)) : 1; for (const k in to) this.cam[k] = from[k] + (to[k] - from[k]) * t; if (t >= 1) { this.fly = null; done = true; } }
      if (W && H) {
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.prog, "m"), false, this._matrix());
        const part = (buf, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); [["p", 3, 0], ["c", 4, 12], ["t", 3, 28]].forEach(([k, s, o]) => { const a = gl.getAttribLocation(this.prog, k); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, s, gl.FLOAT, false, 40, o); }); gl.drawArrays(gl.TRIANGLES, 0, n); };
        part(this.still, this.n);
        const v = new Float32Array(this._robotMesh().v); if (v.length) { gl.bindBuffer(gl.ARRAY_BUFFER, this.moving); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); part(this.moving, v.length / 10); }
        this._placeNames();
      }
      if (done) this.opt.onSettle?.();
      if (this.fly || this.glide) this.draw();
    }

    // one finger / mouse turns it, two fingers or the right button move it, pinch or wheel zooms, double click puts it back
    _input(c) {
      const P = this.ptr, turn = (dx, dy) => { this.cam.yaw -= dx * 0.008; this.cam.pitch = clamp(this.cam.pitch + dy * 0.006, 0.35, Math.PI / 2); };
      const pan = (dx, dy) => { const k = 2 / (c.clientHeight || 1); this.cam.px = clamp(this.cam.px - dx * k, -1.5, 1.5); this.cam.py = clamp(this.cam.py + dy * k, -1.5, 1.5); };
      c.addEventListener("pointerdown", e => { if (this.top) return; if (!P.size) this.dragged = false; P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); });
      c.addEventListener("pointermove", e => {
        const q = P.get(e.pointerId); if (!q || this.top || this.fly) return;
        if (!this.dragged) { if (Math.hypot(e.clientX - q.x0, e.clientY - q.y0) < 6 && P.size < 2) return; this.dragged = true; try { c.setPointerCapture(e.pointerId); } catch (x) {} }
        const dx = e.clientX - q.x, dy = e.clientY - q.y, o = P.size > 1 && [...P].find(([id]) => id !== e.pointerId)?.[1];
        if (o) { const a = Math.hypot(q.x - o.x, q.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 10) this.zoomBy(b / a); pan(dx / 2, dy / 2); }
        else if (e.buttons & 2 || e.shiftKey) pan(dx, dy); else turn(dx, dy);
        q.x = e.clientX; q.y = e.clientY; this.draw();
      });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => c.addEventListener(t, e => P.delete(e.pointerId)));
      c.addEventListener("contextmenu", e => e.preventDefault());
      c.addEventListener("dblclick", () => this.home());
      c.addEventListener("wheel", e => { if (this.top || !(e.ctrlKey || this.opt.wheel())) return; e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015))); }, { passive: false });
      c.addEventListener("keydown", e => {
        if (this.top) return;
        const go = { ArrowLeft: () => turn(-14, 0), ArrowRight: () => turn(14, 0), ArrowUp: () => turn(0, 14), ArrowDown: () => turn(0, -14), "+": () => this.zoomBy(1.2), "=": () => this.zoomBy(1.2), "-": () => this.zoomBy(1 / 1.2), 0: () => this.home() }[e.key];
        if (go) { e.preventDefault(); go(); this.draw(); }
      });
    }
  }
  /** the map_areas setting -> a clean list; anything unusable is left out and reported */
  const checkAreas = list => {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) { console.warn("Roborock Buddy: map_areas should be a list."); return []; }
    return list.slice(0, 40).flatMap(a => {
      const cm = (Array.isArray(a?.cm?.[0]) ? a.cm : [a?.cm]).map(q => Array.isArray(q) ? q.map(Number) : []), type = String(a?.type || "block").toLowerCase();
      if (!(type in KINDS) || !cm.length || !cm.every(q => q.length === 4 && q.every(isFinite) && (LINES.has(type) ? q[2] >= 0 && q[3] >= 0 && q[2] + q[3] > 0 : q[2] > 0 && q[3] > 0))) {
        console.warn(`Roborock Buddy: skipped a map_areas entry. It needs type (${Object.keys(KINDS).join(", ")}) and cm: [left, top, width, depth].`, a); return []; }
      return [{ name: String(a.name ?? ""), type, cm }];
    });
  };
  return { model, View, checkAreas };
})();
