import { createRoot } from 'react-dom/client';
import DhawaApp from './DhawaApp.jsx';
import './dhawa.css';

// no StrictMode: its double mount would start the chase's canvas twice
createRoot(document.getElementById('root')).render(<DhawaApp />);
