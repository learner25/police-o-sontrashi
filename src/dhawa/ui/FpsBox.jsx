// The renderer and fps corner (hidden).
// Dhawa's engine finds these elements by id and class and updates them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function FpsBox() {
  return (
    <div id="fpsBox" hidden><span id="backend">…</span> · <span id="fps">0</span> fps</div>
  );
}
