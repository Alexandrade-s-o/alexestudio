const GATES = [
  { z: 8, wall: "#241d29", trim: "#d4b7ee", panel: "#ad91cc" },
  { z: 38, wall: "#113227", trim: "#dab660", panel: "#285643" },
  { z: 68, wall: "#082347", trim: "#b3e5ff", panel: "#174c79" },
  { z: 98, wall: "#30234b", trim: "#e3caff", panel: "#9a77c8" }
];
const ZONE_SKIES = ["#1b1723", "#69733d", "#274a39", "#235887", "#eae3ef"];
const RGB = new Map();
function rgb(hex) {
  if (!RGB.has(hex)) {
    RGB.set(hex, [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255));
  }
  return RGB.get(hex);
}

function travelInPatio(z) { return Math.max(0, z - 8) % 30; }

function cameraAt(z, aspect) {
  // Small, restrained lateral arcs between the doorways; every crossing stays centered.
  const local = travelInPatio(z);
  const centerWeight = ease(interval(local, 1.5, 7.5)) * (1 - ease(interval(local, 21.8, 29)));
  const side = Math.floor(Math.max(0, z - 8) / 30) % 2 ? -1 : 1;
  const approach = ease(interval(z, 0.4, 7.15));
  const x = side * (aspect < 0.9 ? 0.24 : 0.58) * centerWeight * Math.sin(local / 30 * Math.PI);
  const yaw = -x * 0.061;
  const pitch = -0.042 + 0.064 * approach - 0.045 * centerWeight;
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
  const forward = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  return { eye: [x, 1.88 + 0.15 * centerWeight, z], right, up, forward, lens: (aspect < 0.9 ? 1.19 : 1.52) + 0.14 * approach - 0.11 * centerWeight, aspect };
}

function projected(point, camera) {
  const delta = point.map((value, axis) => value - camera.eye[axis]);
  const dot = axis => axis.reduce((sum, value, i) => sum + value * delta[i], 0);
  const depth = dot(camera.forward);
  return {
    x: dot(camera.right) * camera.lens / camera.aspect / depth,
    y: dot(camera.up) * camera.lens / depth,
    depth
  };
}

function gateAngle(cameraZ, gateZ) {
  const t = ease(interval(cameraZ, gateZ - 7.1, gateZ - 1.38));
  const closeBehind = 1 - ease(interval(cameraZ, gateZ + 3.5, gateZ + 8.2));
  return t * closeBehind * 1.66;
}

function meshBuilder() {
  const vertices = [];
  function triangle(a, b, c, color, light = 1, paint = 0) {
    const shade = rgb(color).map(channel => Math.min(1, channel * light));
    for (const point of [a, b, c]) vertices.push(...point, ...shade, paint);
  }
  function quad(a, b, c, d, color, light = 1, paint = 0) {
    triangle(a, b, c, color, light, paint);
    triangle(a, c, d, color, light, paint);
  }
  function box(x, y, z, w, h, d, color, angle = 0, oil = false) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const corner = (dx, dy, dz) => [x + c * dx - s * dz, y + dy, z + s * dx + c * dz];
    const a = corner(-w / 2, 0, -d / 2), b = corner(w / 2, 0, -d / 2);
    const e = corner(-w / 2, 0, d / 2), f = corner(w / 2, 0, d / 2);
    const at = corner(-w / 2, h, -d / 2), bt = corner(w / 2, h, -d / 2);
    const et = corner(-w / 2, h, d / 2), ft = corner(w / 2, h, d / 2);
    quad(a, b, bt, at, color, 0.89, oil ? 1 : 0);
    quad(b, f, ft, bt, color, 0.67, oil ? 2 : 0);
    quad(f, e, et, ft, color, 0.82, oil ? 1 : 0);
    quad(e, a, at, et, color, 0.75, oil ? 2 : 0);
    quad(at, bt, ft, et, color, 1.15, oil ? 3 : 0);
  }
  function disc(x, y, z, radius, color, segments = 44) {
    const point = i => [x + radius * Math.cos(i * 2 * Math.PI / segments), y + radius * Math.sin(i * 2 * Math.PI / segments), z];
    for (let i = 0; i < segments; i++) triangle([x, y, z], point(i), point(i + 1), color);
  }
  return { vertices, triangle, quad, box, disc };
}

const DOOR_RADIUS = 2.23;
const DOOR_INSET = 0.025;
const ARC_SEGMENTS = 32;
const SUN_SLOPE_Z = -0.72;

function archCurve(radius, spring, angle) {
  return [radius * Math.cos(angle), spring + radius * Math.sin(angle)];
}

function archEdges(radius, spring) {
  const points = [[radius, 0]];
  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    points.push(archCurve(radius, spring, Math.PI * i / ARC_SEGMENTS));
  }
  points.push([-radius, 0]);
  return points;
}

// Paired front bevels catch the light; the deep inner face remains in shade.
function archFrame(mesh, x, z, radius, spring, rim, depth, color) {
  const bevel = Math.min(0.078, rim * 0.22, depth * 0.26);
  const inner = archEdges(radius, spring);
  const outer = archEdges(radius + rim, spring);
  const faceIn = archEdges(radius + bevel, spring);
  const faceOut = archEdges(radius + rim - bevel, spring);
  const at = (v, dz) => [x + v[0], v[1], z + dz];
  for (let i = 0; i < inner.length - 1; i++) {
    const n = i + 1;
    const angle = Math.max(0, Math.min(Math.PI, (i - 0.5) * Math.PI / ARC_SEGMENTS));
    const sun = 0.5 + 0.5 * Math.cos(angle - 0.8);
    mesh.quad(at(faceIn[i], 0), at(faceIn[n], 0), at(faceOut[n], 0), at(faceOut[i], 0), color);
    mesh.quad(at(inner[i], bevel), at(inner[n], bevel), at(faceIn[n], 0), at(faceIn[i], 0), color, 0.95 + 0.16 * sun);
    mesh.quad(at(faceOut[i], 0), at(faceOut[n], 0), at(outer[n], bevel), at(outer[i], bevel), color, 0.96 + 0.2 * (1 - sun));
    mesh.quad(at(inner[i], bevel), at(inner[n], bevel), at(inner[n], depth), at(inner[i], depth), color, 0.54 + 0.21 * sun);
    mesh.quad(at(outer[i], bevel), at(outer[n], bevel), at(outer[n], depth), at(outer[i], depth), color, 0.7 + 0.21 * (1 - sun));
    mesh.quad(at(inner[i], depth), at(inner[n], depth), at(outer[n], depth), at(outer[i], depth), color, 0.75);
  }
}

// Convex rounded outlines also work for horizontal pools and metal escutcheons.
function roundedOutline(width, height, radius, segments = 6) {
  const r = Math.min(radius, width / 2, height / 2);
  const points = [];
  const corners = [
    [width / 2 - r, height / 2 - r, 0],
    [-width / 2 + r, height / 2 - r, Math.PI / 2],
    [-width / 2 + r, -height / 2 + r, Math.PI],
    [width / 2 - r, -height / 2 + r, Math.PI * 1.5]
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = start + i / segments * Math.PI / 2;
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return points;
}

function convexFace(mesh, outline, convert, color, light = 1) {
  const center = outline.reduce((sum, p) => [sum[0] + p[0] / outline.length, sum[1] + p[1] / outline.length], [0, 0]);
  const origin = convert(...center);
  for (let i = 0; i < outline.length; i++) {
    mesh.triangle(origin, convert(...outline[i]), convert(...outline[(i + 1) % outline.length]), color, light);
  }
}

function metalPlate(mesh, outline, transform, front, back, color) {
  convexFace(mesh, outline, (x, y) => transform(x, y, front), color);
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    mesh.quad(transform(...a, front), transform(...b, front), transform(...b, back), transform(...a, back), color, b[0] > a[0] ? 0.59 : 0.78);
  }
}

function buildGate(mesh, gate, index) {
  const { z, wall, trim } = gate;
  const radius = 2.36;
  const spring = 2.8;
  const wallDepth = 0.84;
  const crown = index === 0 ? 18 : 6.45;
  const wings = index === 0 ? [18, 18] : [4.55, 3.36];

  for (const side of [-1, 1]) {
    const edges = [radius, 3.63, 9.2, 34];
    const heights = [crown, ...wings];
    for (let j = 0; j < heights.length; j++) {
      const width = edges[j + 1] - edges[j];
      const x = side * (edges[j] + width / 2);
      mesh.box(x, 0, z + wallDepth / 2, width, heights[j], wallDepth, wall);
      if (index > 0) mesh.box(x, heights[j] - 0.08, z + 0.39, width + 0.04, 0.12, 1.02, gate.panel);
    }
    const jamb = 3.58 * side;
    mesh.box(jamb, 0, z - 0.39, 0.3, 5.45, 1.64, wall);
    mesh.box(jamb, 0.25, z - 1.235, 0.078, 2.36, 0.04, trim);
    mesh.box(jamb, 0.12, z - 1.26, 0.36, 0.12, 0.17, gate.panel);

    // A shallow niche on each wing echoes the cut-out in the studio symbol.
    const recessX = side * 6.55;
    const recess = archEdges(0.88, 1.7);
    convexFace(mesh, recess, (x, y) => [x + recessX, y + 0.14, z - 0.025], wall, 0.55);
    archFrame(mesh, recessX, z - 0.16, 0.88, 1.84, 0.12, 0.14, gate.panel);
    mesh.box(recessX, 0.12, z - 0.2, 2.15, 0.08, 0.43, gate.panel);
  }
  for (let i = 0; i < ARC_SEGMENTS; i++) {
    const a = archCurve(radius, spring, Math.PI * i / ARC_SEGMENTS);
    const b = archCurve(radius, spring, Math.PI * (i + 1) / ARC_SEGMENTS);
    for (const plane of [z, z + wallDepth]) {
      mesh.quad([a[0], a[1], plane], [b[0], b[1], plane], [b[0], crown, plane], [a[0], crown, plane], wall, plane === z ? 0.91 : 0.71);
    }
  }
  archFrame(mesh, 0, z - 0.11, radius - 0.12, spring, 0.3, wallDepth + 0.22, trim);
  archFrame(mesh, 0, z - 0.08, radius + 0.49, spring, 0.058, 0.085, gate.panel);
  mesh.box(0, 0, z - 0.08, 5.24, 0.064, 1.23, trim);
  mesh.box(0, 0.064, z - 0.61, 5.15, 0.008, 0.043, gate.panel);
}

function doorGeometry(gate, angle) {
  const mesh = meshBuilder();
  const radius = DOOR_RADIUS;
  const spring = 2.77;
  const z = gate.z - DOOR_INSET;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const point = (x, y, depth = 0) => {
    const local = x + radius;
    return [-radius + local * c - depth * s, y, z + local * s + depth * c];
  };
  function face(r, base, height, depth, color, light) {
    const edge = archEdges(r, height);
    for (let i = 0; i < edge.length - 1; i++) {
      const a = edge[i], b = edge[i + 1];
      mesh.triangle(point(0, base, depth), point(a[0], Math.max(base, a[1]), depth), point(b[0], Math.max(base, b[1]), depth), color, light);
    }
  }
  face(radius, 0.045, spring, 0, gate.panel, 0.86);
  face(radius, 0.045, spring, 0.13, gate.panel, 0.67);
  face(radius - 0.2, 0.24, spring - 0.05, -0.017, gate.panel, 1.13);
  face(radius - 0.42, 0.44, spring - 0.09, -0.031, gate.panel, 0.94);
  const edge = archEdges(radius, spring);
  for (let i = 0; i < edge.length - 1; i++) {
    const a = edge[i], b = edge[i + 1];
    mesh.quad(point(...a), point(...b), point(...b, 0.13), point(...a, 0.13), gate.panel, 0.65);
  }

  // A relief of the three browser windows, cast into the moving door leaf.
  const mark = (x, y, depth) => point(x, y + 3.08, depth);
  const outer = roundedOutline(0.84, 0.63, 0.145);
  const tab = roundedOutline(0.45, 0.25, 0.11).map(([x, y]) => [x - 0.195, y + 0.225]);
  metalPlate(mesh, outer, mark, -0.082, -0.034, gate.trim);
  metalPlate(mesh, tab, mark, -0.085, -0.034, gate.trim);
  for (const [x, y, w, h, r] of [[-0.12, 0.175, 0.34, 0.083, 0.041], [-0.105, -0.073, 0.44, 0.27, 0.067], [0.235, -0.073, 0.135, 0.27, 0.054]]) {
    const aperture = roundedOutline(w, h, r);
    convexFace(mesh, aperture, (u, v) => mark(x + u, y + v, -0.087), gate.wall, 0.91);
  }
  // Projecting handle, backplate and pins have distinct front and side faces.
  const rosette = (x, y, d) => point(1.73 + x, 1.95 + y, d);
  metalPlate(mesh, roundedOutline(0.23, 0.44, 0.11), rosette, -0.069, -0.031, gate.wall);
  metalPlate(mesh, roundedOutline(0.11, 0.12, 0.035), rosette, -0.22, -0.068, gate.trim);
  const grip = (x, y, d) => point(1.55 + x, 1.95 + y, d);
  metalPlate(mesh, roundedOutline(0.47, 0.092, 0.045), grip, -0.25, -0.19, gate.trim);
  for (const y of [0.73, 2.15]) {
    const hinge = (u, v, d) => point(-2.12 + u, y + v, d);
    metalPlate(mesh, roundedOutline(0.088, 0.34, 0.033), hinge, -0.087, -0.019, gate.trim);
  }
  return mesh.vertices;
}

function walk(mesh, start, end, ground, path, seam) {
  mesh.quad([-32, -0.03, start], [32, -0.03, start], [32, -0.03, end], [-32, -0.03, end], ground);
  const center = z => Math.sin(z * 0.17) * 0.51;
  for (let z = start; z < end; z += 1.65) {
    const next = Math.min(end, z + 1.65);
    const a = center(z), b = center(next);
    mesh.quad([a - 2.15, 0, z], [a + 2.15, 0, z], [b + 2.15, 0, next], [b - 2.15, 0, next], path, 0.92 + Math.sin(z * 0.8) * 0.065);
    for (const side of [-1, 1]) {
      const x = 2.13 * side;
      mesh.quad([a + x - 0.024, 0.01, z], [a + x + 0.024, 0.01, z], [b + x + 0.024, 0.01, next], [b + x - 0.024, 0.01, next], seam, 0.83);
    }
  }
}

// Four related patios: the same architectural vocabulary, with a different focal object in each.
function patioDetail(mesh, room, index) {
  const { start, floor, ink, mid, light } = room;
  const side = index % 2 ? -1 : 1;
  const inset = (x,z,w,h) => {
    const outline = roundedOutline(w,h,Math.min(w,h)*0.27);
    convexFace(mesh,outline,(u,v)=>[x+u,0.038,z+v],ink,0.82);
    convexFace(mesh,roundedOutline(w-0.26,h-0.26,0.26),(u,v)=>[x+u,0.04,z+v],mid,0.94);
  };
  for(let j=0;j<11;j++){
    const z = start + 2.4 + j * 2.43;
    const x = Math.sin((z-start)/30 * Math.PI * 2)*1.8;
    const mark = j%3===0 ? light : floor;
    for(const direction of [-1,1]) {
      mesh.box(x+direction*1.045,0.022,z,0.034,0.008,0.34,mark);
      if(j%3===0) mesh.box(x+direction*0.92,0.022,z,0.12,0.008,0.035,mark);
    }
  }
  if (index === 0) {
    // Dark green garden walls and ochre highlights. Real Maleza flowers are set into this geometry.
    for(const k of [-1,1]){
      for(let j=0;j<5;j++){
        const z=start+3.9+j*3.54;
        const x=k*(3.6+0.65*Math.cos(j*1.7));
        mesh.box(x,0,z,0.98+j*.14,.15+(j%2)*.22,1.05,j%2?mid:ink, .25*j);
      }
    }
    inset(4.2,start+14.1,2.05,5.2);
  } else if (index === 1) {
    // Oil gallery: plinths, warm fixtures and projecting gallery partitions.
    for(const [x,y,z,w,h] of [[3.3,3.15,60.1,1.92,2.43],[-2.89,3.07,61.3,1.88,2.38]]){
      mesh.box(x,y-h/2-.12,z,w+.20,h+.24,.11,light,x<0?-.12:.15);
      mesh.box(x,y-h/2-.12,z+.18,.12,y-h/2-.12,.18,ink);
    }
    for(const k of [-1,1]){
      for(let j=0;j<3;j++){
        const z=start+7.1+j*5.15, x=k*(4.65+j*.45);
        mesh.box(x,0,z,2.8,4.85,.20,ink,k*.25,true);
        mesh.box(x,4.57,z-.33,1.15,.10,.33,light,k*.25);
        mesh.box(x,0,z-.29,2.85,.11,.43,light,k*.25);
      }
    }
  } else if(index === 2) {
    // A blueprint grid spreads across the floor and folds up into walls.
    for(let j=-11;j<=11;j++)mesh.box(j*.67,.003,start+15,.016,.032,27.9,j%4?mid:light);
    for(let j=0;j<41;j++)mesh.box(0,.004,start+1.3+j*.67,14.8,.032,.014,j%5?mid:light);
    for(let j=0;j<5;j++){
      const z=start+5.2+j*3.2, x=(j%2?-1:1)*(4.3+(j%3)*.73);
      mesh.box(x,0,z,2.85,1.3+j*.35,.085,mid);
      mesh.box(x,1.29+j*.35,z,2.95,.045,.13,light);
      mesh.box(x-1.405,0,z-.062,.045,1.3+j*.35,.023,light);
      mesh.box(x+1.405,0,z-.062,.045,1.3+j*.35,.023,light);
    }
  } else {
    // The last courtyard returns to the proportions of the original icon.
    for(let j=0;j<3;j++)archFrame(mesh,4.25,start+9+j*2.95,1.45,2.12,0.3,0.54,j===0?ink:mid);
    inset(-4.45,start+11,3.55,6.3);
  }
}

function buildWorld() {
  const mesh = meshBuilder();
  walk(mesh, -8, 8, "#211d28", "#40364e", "#84719c");
  for (const side of [-1, 1]) {
    mesh.box(side * 10, 0, 1.2, 10, 10, 15, "#2a2334");
    for (let z = -5; z < 6; z += 2.6) mesh.box(side * 4.75, 0, z, 0.62, 7.3, 0.9, "#493952");
  }

  // The curved ramp, staircase and hollow arches repeat the original hero's geometry.
  const courtyards = [
    { start: 8, end: 38, floor: "#374525", path: "#ab8c51", ink: "#222a11", mid: "#5e682f", light: "#ffbf55" },
    { start: 38, end: 68, floor: "#13372c", path: "#36664d", ink: "#0b251c", mid: "#24503d", light: "#d4b472" },
    { start: 68, end: 98, floor: "#092952", path: "#16486f", ink: "#061a3b", mid: "#1f5a8b", light: "#a3dcff" },
    { start: 98, end: 146, floor: "#d4c9e2", path: "#ede8df", ink: "#17161b", mid: "#a99abb", light: "#ede8df" }
  ];
  for (const [index, room] of courtyards.entries()) {
    const { start, end, floor, path, ink, mid, light } = room;
    mesh.quad([-60,0,start],[60,0,start],[60,0,end],[-60,0,end],floor);
    for (let i = 0; i < 60; i++) {
      const cross = (j, side) => {
        const t = j / 60;
        const pathCenter = index === 0 ? Math.sin(t * Math.PI * 2) * 1.82 : index === 2 ? 0.75 * Math.sin(t * Math.PI) : 0;
        return [pathCenter + side * (index === 2 ? 1.65 : 1.16), 0.018, start + (end - start) * t];
      };
      mesh.quad(cross(i,-1),cross(i,1),cross(i+1,1),cross(i+1,-1),path);
    }
    const side = index % 2 ? -1 : 1;
    if(index === 0){
      archFrame(mesh,-5.9,start+9.3,2.15,1.95,.51,1.35,ink);
      archFrame(mesh,6.9,start+21.2,3.1,2.52,.64,.89,mid);
      for(let k=0;k<5;k++) {
        const z=start+5.8+k*3.7, x=(k%2?-1:1)*(5.4+.26*k);
        for(let l=0;l<6;l++) {
          const t=l*Math.PI/3, u=Math.cos(t), v=Math.sin(t);
          mesh.triangle([x,.16,z],[x+u*1.38-v*.44,.47+l*.08,z+v*1.15+u*.37],[x+u*2.18,.13,z+v*1.76],l%2?mid:ink, .75+l*.065);
        }
      }
      for(let step=0;step<6;step++) mesh.box(-4.54,0,start+15+step*.58,3.05,.19*(step+1),.59,step%2?mid:ink);
    } else if(index === 1){
      for(const k of [-1,1]){
        for(let j=0;j<4;j++){
          const z=start+4.5+j*6.2,x=k*6.7;
          mesh.box(x,0,z,.34,6.15,5.15,j%2?mid:ink,0,true);
          mesh.box(x-k*.14,0,z,.44,.17,5.34,light);
          mesh.box(x-k*.12,6.06,z,.53,.15,5.34,light);
        }
        mesh.box(k*1.23,0.02,start+15,.034,.008,28.3,light);
      }
      for(let j=0;j<3;j++){
        const z=start+9+j*7.3;
        mesh.box(0,5.9,z,13.1,.13,.33,ink);
        mesh.box(0,5.84,z,3.26,.07,.07,light);
      }
    } else if(index === 2){
      for(let j=0;j<4;j++){
        const z=start+4.8+j*5.4, w=5.75-j*.33, h=5.95-j*.12;
        for(const k of [-1,1]){
          mesh.box(k*w,0,z,.14,h,.18,light);
          mesh.box(k*(w+.24),0,z-.03,.1,h*.96,.1,mid);
          mesh.box(k*w,h-.1,z+1.42,.12,.11,3.04,light);
        }
        mesh.box(0,h-.12,z,w*2+.13,.17,.16,light);
        mesh.box(0,h-.47,z,w*2+.13,.055,.06,mid);
      }
    } else {
      archFrame(mesh,-6.1,start+9.3,2.6,2.5,.75,1.2,ink);
      archFrame(mesh,7.1,start+17.2,2.9,2.6,.86,1.4,mid);
      mesh.disc(-7.5,7.5,end-3.3,2.9,light);
    }
    patioDetail(mesh, room, index);
    // A sweeping parapet rises beside the steps.
    for (let i=0; (index === 0 || index === 3) && i<32; i++) {
      const edge = (j, outer, top) => {
        const t = j / 32;
        const angle = -1.18 + 2.35*t;
        const radius = outer ? 4.15 : 3.82;
        return [(-8.5+Math.cos(angle)*radius)*side, top ? 0.48+1.42*t : 0.02, start+15+Math.sin(angle)*radius];
      };
      mesh.quad(edge(i,1,0),edge(i+1,1,0),edge(i+1,1,1),edge(i,1,1),mid);
      mesh.quad(edge(i,0,1),edge(i+1,0,1),edge(i+1,1,1),edge(i,1,1),light);
    }
  }
  GATES.forEach((gate, index) => buildGate(mesh, gate, index));
  return mesh.vertices;
}

function skyAt(z) {
  const paletteIndex = GATES.reduce((number, gate) => number + ease(interval(z, gate.z - 1.2, gate.z + 3.25)), 0);
  const index = Math.floor(paletteIndex);
  const blend = paletteIndex - index;
  const from = rgb(ZONE_SKIES[index]);
  const to = rgb(ZONE_SKIES[Math.min(index + 1, ZONE_SKIES.length - 1)]);
  return from.map((channel, i) => channel + (to[i] - channel) * blend);
}

