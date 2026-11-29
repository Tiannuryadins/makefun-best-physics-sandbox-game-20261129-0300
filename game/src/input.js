// Mouse + keyboard input for Tumble Yard.
export function createInput(canvas, handlers) {
  const keys = new Set();
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('mousedown', (e) => handlers.onDown(pos(e), e.button));
  canvas.addEventListener('mousemove', (e) => handlers.onMove(pos(e)));
  window.addEventListener('mouseup', () => handlers.onUp());
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    handlers.onKey(e.key.toLowerCase(), e);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  return { keys };
}
