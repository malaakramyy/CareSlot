// React starts here: it draws the <App /> inside <div id="root"> of index.html
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
