import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './game.css';

// no StrictMode: its double mount would start the engine's canvas twice
createRoot(document.getElementById('root')).render(<App />);
