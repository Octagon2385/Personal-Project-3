// A small rack of boxes in 3D for the freestyle door. It turns towards the pointer.
(() => {
  'use strict';
  const COLOURS = [['#bfe6d3', '#7fbfa5', '#d9f3e7'], ['#7cc7c4', '#3f8f91', '#a9e0dd'], ['#e2a3cd', '#a85d8e', '#f3cfe5']];

  function createRack(canvas, door) {
    const context = canvas.getContext('2d');
    const boxes = [];
    for (let x = 0; x < 5; x += 1) for (let z = 0; z < 3; z += 1) for (let y = 0; y < 3; y += 1) {
      if ((x * 7 + z * 5 + y * 3) % 8 !== 0 || y === 0) boxes.push({ x: x - 2, y, z: z - 1, colour: COLOURS[(x + z * 2) % 3], missing: x === 3 && z === 2 && y === 2 });
    }
    let turn = -0.6;
    let turnTo = turn;
    let lift = 0;
    let liftTo = 0;
    let frame = 0;
    let instant = false;

    function draw() {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width) return;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const unit = Math.min(width / 7, height / 5.7);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const project = (x, y, z) => [width / 2 + (x * cos - z * sin) * unit, height * 0.68 + (x * sin + z * cos) * unit * 0.48 - y * unit * 0.86];
      const face = (points, colour) => {
        context.beginPath();
        points.forEach((point, i) => context[i ? 'lineTo' : 'moveTo'](...project(...point)));
        context.closePath();
        context.fillStyle = colour;
        context.fill();
      };
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      face([[-3, 0, -2], [3, 0, -2], [3, 0, 2], [-3, 0, 2]], '#64304f');
      const depth = (box) => box.x * sin + box.z * cos;
      [...boxes].sort((a, b) => depth(a) - depth(b) || a.y - b.y).forEach((box) => {
        const h = 0.42;
        const floor = box.y * (1 + lift * 0.24);
        const [x0, x1, y0, y1, z0, z1] = [box.x - h, box.x + h, floor, floor + 0.84, box.z - h, box.z + h];
        const [front, side, top] = box.missing ? ['#ff7a5a', '#d8461f', '#ffa58d'] : box.colour;
        const z = cos > 0 ? z1 : z0;
        const x = sin > 0 ? x1 : x0;
        face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], front);
        face([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], side);
        face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top);
      });
    }

    function tick() {
      const ease = instant ? 1 : 0.14;
      turn += (turnTo - turn) * ease;
      lift += (liftTo - lift) * ease;
      draw();
      frame = Math.abs(turnTo - turn) + Math.abs(liftTo - lift) > 0.002 ? requestAnimationFrame(tick) : 0;
    }
    function aim(nextTurn, nextLift) {
      turnTo = nextTurn;
      liftTo = nextLift;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    door.addEventListener('pointermove', (event) => {
      const { left, width } = door.getBoundingClientRect();
      aim(-1.15 + (event.clientX - left) / width * 1.0, 1);
    });
    door.addEventListener('pointerleave', () => aim(-0.6, 0));
    door.addEventListener('focus', () => aim(-1, 1));
    door.addEventListener('blur', () => aim(-0.6, 0));
    new ResizeObserver(draw).observe(canvas);
    return { setInstant: (on) => { instant = on; } };
  }

  MAIN.rack = { createRack };
})();
