// ধাওয়া (Dhawa): level ৪ of পুলিশ ও সন্ত্রাসী, the boss chase through Old Dhaka, on its own page.
import DhawaCanvas from './DhawaCanvas.jsx';
import DhawaHud from './ui/DhawaHud.jsx';
import DhawaMenu from './ui/DhawaMenu.jsx';
import DhawaPause from './ui/DhawaPause.jsx';
import DhawaResults from './ui/DhawaResults.jsx';
import FpsBox from './ui/FpsBox.jsx';

export default function DhawaApp() {
  return (
    <>
      <DhawaCanvas />
      <DhawaHud />
      <DhawaMenu />
      <DhawaPause />
      <DhawaResults />
      <FpsBox />
    </>
  );
}
