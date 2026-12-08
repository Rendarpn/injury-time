// Keyboard and mouse: the whole control scheme in one place.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    sprint: false,
    curlLeft: false, curlRight: false,
    click: null, // {x, y} of the last mouse click, consumed by the game
  };
}

export function bindInput(G) {
  const input = G.input;
  const keymap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };
  window.addEventListener('keydown', (e) => {
    if (keymap[e.code] !== undefined) { input[keymap[e.code]] = true; e.preventDefault(); }
    // after a shot the same arrows steer the curl
    if (e.code === 'ArrowLeft') input.curlLeft = true;
    if (e.code === 'ArrowRight') input.curlRight = true;
    if (e.code === 'KeyA') input.curlLeft = true;
    if (e.code === 'KeyD') input.curlRight = true;
    if (e.code === 'Space') { G.onSpaceDown(); e.preventDefault(); }
    if (e.code === 'KeyX') G.onPass();
    if (e.code === 'Digit1') G.onFormation(0);
    if (e.code === 'Digit2') G.onFormation(1);
    if (e.code === 'Digit3') G.onFormation(2);
    if (e.code === 'KeyR') G.onReplay();
    if (e.code === 'KeyP') G.paused = !G.paused;
  });
  window.addEventListener('keyup', (e) => {
    if (keymap[e.code] !== undefined) input[keymap[e.code]] = false;
    if (e.code === 'ArrowLeft') input.curlLeft = false;
    if (e.code === 'ArrowRight') input.curlRight = false;
    if (e.code === 'KeyA') input.curlLeft = false;
    if (e.code === 'KeyD') input.curlRight = false;
    if (e.code === 'Space') { G.onSpaceUp(); e.preventDefault(); }
  });
  G.canvas.addEventListener('mousedown', (e) => {
    const r = G.canvas.getBoundingClientRect();
    input.click = { x: (e.clientX - r.left) * (1280 / r.width), y: (e.clientY - r.top) * (720 / r.height) };
    G.onPass();
  });
}
