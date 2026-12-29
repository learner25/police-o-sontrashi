// The pause screen with the sound, effects and fullscreen settings.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function PauseOverlay() {
  return (
    <div className="over" id="pause" hidden><div><h2 id="pauset" data-en="Paused">বিরতি</h2><p id="pausep" data-en="Click to lock the mouse and get back to the fight. Esc lets the mouse go again.">মাউস আটকে আবার লড়াইয়ে ফিরতে ক্লিক করুন। Esc চাপলে মাউস আবার ছেড়ে দেবে।</p><div className="opts"><div className="row"><label htmlFor="vol2" data-en="Sound">শব্দ</label><input id="vol2" className="vol" type="range" min="0" max="1" step="0.05" defaultValue="0.8" /><span className="volv">৮০%</span></div><div className="row"><label data-en="Effects">ইফেক্ট</label><div className="seg row fxseg"><button data-f="1" aria-pressed="true" data-en="On">চালু</button><button data-f="0" aria-pressed="false" data-en="Off">বন্ধ</button></div></div></div><button id="resume" data-en="Lock the mouse and carry on">মাউস আটকে খেলা চালিয়ে যান</button><button className="tomenu" data-en="Main menu">মূল মেনু</button><p id="lockmsg" hidden></p></div></div>
  );
}
