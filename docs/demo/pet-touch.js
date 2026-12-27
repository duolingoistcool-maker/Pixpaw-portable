// Runs last inside the pet window.
// Fingers: drag to carry, hold to stroke, tap to write.
canvas.style.touchAction = 'none';
let hold = 0;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; clearInterval(hold); let first = true; hold = setInterval(() => { if (press && !press.drag) { if (first) press.stroked = true; first = false; love(); } }, 650); });
canvas.addEventListener('pointerup', (e) => { clearInterval(hold); if (press && press.stroked && !press.drag) { press = null; e.stopImmediatePropagation(); } }, true);
canvas.addEventListener('pointercancel', () => clearInterval(hold), true);
addEventListener('pointermove', (e) => {
  if (press && e.pointerType !== 'mouse') {
    const way = Math.sign(e.movementX); if (Math.abs(e.movementX) > 6 && way !== press.way) { press.way = way; press.turns = (press.turns || 0) + 1; }
    if (!press.drag && Math.hypot(e.screenX - press.x, e.screenY - press.y) > 8) { clearInterval(hold); press.drag = true; pet.signal('drag', true); }
  }
  if (press && press.drag) parent.carry(e.screenX, e.screenY);
});
addEventListener('contextmenu', (e) => e.preventDefault(), true);
