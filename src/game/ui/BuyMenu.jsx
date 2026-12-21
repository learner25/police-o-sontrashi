// The weapon picker (B). The engine fills the cards.
// The engine finds these elements by id and fills, shows and hides them itself, so React renders them once
// and the markup stays exactly as the original page had it.
export default function BuyMenu() {
  return (
    <div className="over" id="buy" hidden><div className="buyp">
     <h2>অস্ত্র বাছাই</h2><p>সব অস্ত্র বিনামূল্যে। রাউন্ডের প্রস্তুতির সময় ও প্রথম ১৫ সেকেন্ডে B চেপে খুলুন।</p>
     <h3>প্রধান অস্ত্র</h3><div className="cards" id="bp"></div>
     <h3>পিস্তল</h3><div className="cards" id="bs"></div>
     <p className="hint">বাছাই করতে ১–৯, ০, - ও = চাপুন, বা কার্ডে ক্লিক করুন · বন্ধ করতে B বা Esc · ছুরি সবসময় সঙ্গে থাকে</p>
    </div></div>
  );
}
