import jspreadsheet from "jspreadsheet-ce";

function sendMouseEvent(target, type, event) {
  target.dispatchEvent(new MouseEvent(type, {
    bubbles: true,
    buttons: type === "mouseup" ? 0 : 1,
    clientX: event.clientX,
    clientY: event.clientY,
  }));
}

export function enableTouchFill(grid) {
  let drag;
  grid.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.target.matches(".jss_corner")) return;
    const worksheet = jspreadsheet.current;
    if (worksheet?.parent.element !== grid || !worksheet.getSelection() || worksheet.edition) return;

    event.preventDefault();
    event.target.setPointerCapture(event.pointerId);
    drag = { handle: event.target, pointerId: event.pointerId, worksheet };
    sendMouseEvent(drag.handle, "mousedown", event);
  });
  grid.addEventListener("pointermove", (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest("td[data-x][data-y]");
    if (!cell || !drag.worksheet.table.contains(cell) || drag.lastCell === cell) return;
    drag.lastCell = cell;
    sendMouseEvent(cell, "mouseover", event);
  });
  const endDrag = (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    const { handle, worksheet } = drag;
    drag = undefined;
    if (event.type !== "pointerup") {
      worksheet.selectedCorner = false;
      worksheet.resetSelection();
    }
    sendMouseEvent(handle, "mouseup", event);
  };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    grid.addEventListener(event, endDrag);
  }

  guardTouchGesture(grid, () => Boolean(drag));
}

export function guardTouchGesture(grid, active) {
  let handlingTouch = false;
  grid.addEventListener("touchstart", (event) => {
    if (!active()) return;
    handlingTouch = true;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true, passive: false });
  for (const type of ["touchmove", "touchend", "touchcancel"]) {
    grid.addEventListener(type, (event) => {
      if (!handlingTouch) return;
      event.stopPropagation();
      if (!event.touches.length) handlingTouch = false;
    }, true);
  }
}
