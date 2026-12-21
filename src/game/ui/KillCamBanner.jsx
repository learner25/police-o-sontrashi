// The "headshot! bullet cam" title shown during a bullet cam.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function KillCamBanner() {
  return (
    <div id="kc" hidden><b>হেডশট!<small>বুলেট-ক্যাম</small></b></div>
  );
}
