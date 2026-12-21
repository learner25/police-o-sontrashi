// পুলিশ ও সন্ত্রাসী (Police o Sontrashi): the main game's page.
import GameCanvas from './GameCanvas.jsx';
import Menu from './ui/Menu.jsx';
import Hud from './ui/Hud.jsx';
import PauseOverlay from './ui/PauseOverlay.jsx';
import BuyMenu from './ui/BuyMenu.jsx';
import KillCamBanner from './ui/KillCamBanner.jsx';
import EndScreen from './ui/EndScreen.jsx';

export default function App() {
  return (
    <>
      <GameCanvas />
      <Menu />
      <Hud />
      <PauseOverlay />
      <BuyMenu />
      <KillCamBanner />
      <EndScreen />
    </>
  );
}
