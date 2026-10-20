const bar = document.getElementById('bar');
document.getElementById('close').onclick = () => window.ghost.hide();

let dragging = false;
let lx = 0;
let ly = 0;

function endDrag() {
  if (!dragging) return;
  dragging = false;
  window.ghost.dragEnd();
}

bar.addEventListener('mousedown', (e) => {
  dragging = true;
  lx = e.screenX;
  ly = e.screenY;
  window.ghost.dragStart();
  e.preventDefault();
});

window.addEventListener('mouseup', endDrag);
window.addEventListener('mouseleave', endDrag);

window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  if (e.buttons === 0) { endDrag(); return; }   // safety: button released off-window
  window.ghost.dragMove(e.screenX - lx, e.screenY - ly);
  lx = e.screenX;
  ly = e.screenY;
});