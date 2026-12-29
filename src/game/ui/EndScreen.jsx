// The end-of-match screen with the next map picker.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function EndScreen() {
  return (
    <div className="over" id="end" hidden><div><h2 id="endt">ম্যাচ শেষ</h2><p id="endp"></p><p className="maplbl" data-en="Map for the next match">পরের ম্যাচের ম্যাপ</p><div className="seg row" id="map2"></div><button id="again" data-en="Play again">আবার খেলুন</button><button className="tomenu" data-en="Main menu">মূল মেনু</button></div></div>
  );
}
