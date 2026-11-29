(() => {
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cell = 4;
  const colors = ['#111521', '#7cced5', '#e3bd70', '#b79cdb', '#8dbd98', '#d68193', '#799dd6', '#d89d76'];
  const cloudColors = ['#636c88', '#8d98b2', '#b3bdd0', '#d4dbe5', '#e7ebef'];
  const cloud = [
    '             4444',
    '           44333344',
    '          4333333334',
    '      444433333333322      33',
    '    443333333333332222   333233',
    '   43333333333333222223332222223',
    '   33333333333332222222222222222',
    ' 33223333322222222222222222221111',
    '3222222322222222222111222221111111',
    '2222222222222222111111111111111100',
    ' 11122222221111111111111110000000',
    '  0001111111111000011110000000',
    '     0000000000    00000'
  ];
  const cloudWidth = Math.max(...cloud.map(row => row.length));
  const shapes = ['xxxx', 'xx/xx', 'xxx/ x', ' xx/xx', 'xx/ xx', 'x  /xxx', '  x/xxx'].map(pattern => {
    let cells = pattern.split('/').flatMap((row, y) =>
      [...row].flatMap((pixel, x) => pixel === 'x' ? [[x, y]] : []));
    const rotations = [];
    for (let turn = 0; turn < 4; turn++) {
      const width = 1 + Math.max(...cells.map(([x]) => x));
      const height = 1 + Math.max(...cells.map(([, y]) => y));
      const bottom = Array.from({ length: width }, (_, col) =>
        Math.max(...cells.filter(([x]) => x === col).map(([, y]) => y)));
      rotations.push({ cells, width, bottom });
      cells = cells.map(([x, y]) => [height - 1 - y, x]);
    }
    return rotations;
  });

  let cols, rows, board, air, skyline, falling, cloudScale, cloudTop;
  let phase, untilShower, previous, accumulator, pendingClear;
  let paused = motion.matches;
  const step = 1 / 60;
  const randomInt = n => Math.floor(Math.random() * n);
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

  function cloudLeft() {
    const distance = cols * cell - cloudWidth * cloudScale;
    return Math.round((1 - Math.abs(phase - 1)) * distance / cell) * cell;
  }

  function canPlace(grid, pose, x, y) {
    return pose.cells.every(([dx, dy]) => x + dx >= 0 && x + dx < cols &&
      y + dy >= 0 && y + dy < rows && !grid[(y + dy) * cols + x + dx]);
  }

  function mark(grid, piece, value) {
    for (const [dx, dy] of piece.pose.cells) grid[(piece.y + dy) * cols + piece.x + dx] = value;
  }

  function aim(piece) {
    let best = Infinity;
    for (const pose of shapes[piece.color - 1]) {
      const left = Math.max(0, piece.x - 9);
      const right = Math.min(cols - pose.width, piece.x + 9);
      for (let x = left; x <= right; x++) {
        const gaps = pose.bottom.map((dy, i) => skyline[x + i] - dy - 1);
        const landing = Math.min(...gaps);
        const holes = gaps.reduce((sum, y) => sum + y - landing, 0);
        const score = holes * 2 - landing + Math.abs(x - piece.x) * .22 + Math.random() * 1.6;
        if (score < best) {
          best = score;
          piece.targetX = x;
          piece.targetPose = pose;
        }
      }
    }
  }

  function shower() {
    const left = cloudLeft() / cell;
    const span = cloudWidth * cloudScale / cell;
    const y = Math.floor((cloudTop + cloud.length * cloudScale) / cell);
    const count = 3 + randomInt(5);
    for (let i = 0; i < count; i++) {
      const color = 1 + randomInt(7);
      const pose = shapes[color - 1][randomInt(4)];
      const x = clamp(Math.floor(left + span * (.1 + .78 * (i + Math.random()) / count)), 0, cols - pose.width);
      if (!canPlace(board, pose, x, y) || !canPlace(air, pose, x, y)) continue;
      const piece = { color, pose, x, y, travel: 0, speed: rows * (.29 + Math.random() * .13),
        nextMove: .22 + Math.random() * .8, nextTurn: .4 + Math.random() * 1.1 };
      aim(piece);
      falling.push(piece);
      mark(air, piece, 1);
    }
  }

  function move(piece, pose, x, y) {
    if (!canPlace(board, pose, x, y) || !canPlace(air, pose, x, y)) return false;
    Object.assign(piece, { pose, x, y });
    return true;
  }

  function settle(piece) {
    mark(board, piece, piece.color);
    for (const [dx, dy] of piece.pose.cells) {
      const x = piece.x + dx, y = piece.y + dy;
      skyline[x] = Math.min(skyline[x], y);
      if (board.subarray(y * cols, (y + 1) * cols).every(Boolean)) pendingClear.add(y);
    }
  }

  function clearLines() {
    // Let any pieces caught underneath a newly bridged row settle first.
    const lowestDrop = falling.reduce((low, p) =>
      Math.max(low, p.y + Math.max(...p.pose.bottom)), -1);
    const ready = [...pendingClear].filter(y => y > lowestDrop).sort((a, b) => a - b);
    for (const y of ready) {
      board.copyWithin(cols, 0, y * cols);
      board.fill(0, 0, cols);
      pendingClear.delete(y);
    }
    if (ready.length) {
      skyline.fill(rows);
      for (let i = 0; i < board.length; i++) {
        if (board[i] && skyline[i % cols] === rows) skyline[i % cols] = Math.floor(i / cols);
      }
      // Deferred rows above a cleared row have shifted downward.
      pendingClear = new Set([...pendingClear].map(y => y + ready.filter(row => row > y).length));
    }
  }

  function advance() {
    phase = (phase + step / Math.max(5, cols / 24)) % 2;
    untilShower -= step;
    if (untilShower <= 0) {
      shower();
      untilShower = .26 + Math.random() * .17;
    }
    // Older drops move first so a following piece can enter the space they vacate.
    falling = falling.filter(piece => {
      mark(air, piece, 0);
      piece.nextTurn -= step;
      piece.nextMove -= step;
      if (piece.nextTurn <= 0 && piece.pose !== piece.targetPose) {
        move(piece, piece.targetPose, piece.x, piece.y);
      }
      if (piece.nextMove <= 0 && piece.x !== piece.targetX) {
        move(piece, piece.pose, piece.x + Math.sign(piece.targetX - piece.x), piece.y);
        piece.nextMove = .10 + Math.random() * .09;
      }
      piece.travel += piece.speed * step;
      while (piece.travel >= 1) {
        piece.travel--;
        if (!canPlace(board, piece.pose, piece.x, piece.y + 1)) {
          settle(piece);
          return false;
        }
        if (!move(piece, piece.pose, piece.x, piece.y + 1)) {
          piece.travel = 0;
          break;
        }
      }
      mark(air, piece, 1);
      return true;
    });
    if (pendingClear.size) clearLines();
    if (skyline.some(y => y <= (cloudTop + cloud.length * cloudScale) / cell + 4)) {
      board.fill(0);
      skyline.fill(rows);
      pendingClear.clear();
    }
  }

  function drawCell(x, y, color) {
    ctx.fillStyle = colors[color];
    ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
  }

  function render() {
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let x = 0; x < cols; x++) {
      for (let y = skyline[x]; y < rows; y++) {
        const color = board[y * cols + x];
        if (color) drawCell(x, y, color);
      }
    }
    for (const piece of falling) {
      for (const [dx, dy] of piece.pose.cells) drawCell(piece.x + dx, piece.y + dy, piece.color);
    }
    const left = cloudLeft();
    cloud.forEach((row, y) => [...row].forEach((shade, x) => {
      if (shade === ' ') return;
      ctx.fillStyle = cloudColors[Number(shade)];
      ctx.fillRect(left + x * cloudScale, cloudTop + y * cloudScale, cloudScale, cloudScale);
    }));
  }

  function reset() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    cols = Math.max(4, Math.ceil(innerWidth / cell));
    rows = Math.max(16, Math.ceil(innerHeight / cell));
    board = new Uint8Array(cols * rows);
    air = new Uint8Array(board.length);
    skyline = new Uint32Array(cols).fill(rows);
    falling = [];
    pendingClear = new Set();
    cloudScale = clamp(Math.floor(Math.min(innerWidth / 90, innerHeight / 80)), 1, 7);
    cloudTop = Math.floor(rows * .07) * cell;
    phase = Math.random() < .5 ? .03 : 1.03;
    untilShower = 0;
    previous = null;
    accumulator = 0;
    // Open mid-shower, including when reduced motion requests a still frame.
    for (let i = 0; i < 240; i++) advance();
    render();
  }

  function setPaused(value) {
    paused = value;
    previous = null;
    canvas.setAttribute('aria-pressed', String(paused));
  }

  canvas.addEventListener('click', () => setPaused(!paused));
  addEventListener('keydown', event => {
    if (event.code === 'Space' || (event.key === 'Enter' && document.activeElement === canvas)) {
      event.preventDefault();
      if (!event.repeat) setPaused(!paused);
    }
    if (event.key.toLowerCase() === 'r' && !event.repeat) reset();
  });
  motion.addEventListener('change', event => setPaused(event.matches));
  document.addEventListener('visibilitychange', () => { previous = null; });
  addEventListener('resize', reset);
  function frame(now) {
    if (!paused && !document.hidden) {
      accumulator += previous === null ? 0 : Math.min(.1, (now - previous) / 1000);
      if (accumulator >= step) {
        while (accumulator >= step) { advance(); accumulator -= step; }
        render();
      }
      previous = now;
    }
    requestAnimationFrame(frame);
  }
  reset();
  setPaused(paused);
  requestAnimationFrame(frame);
})();
