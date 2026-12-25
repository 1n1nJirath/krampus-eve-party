import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { StageErrorBoundary } from './components/StageErrorBoundary';
import './index.css';
import './styles/playRooms.css';
import './styles/phoneRooms.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StageErrorBoundary label="ROOT">
      <App />
    </StageErrorBoundary>
  </React.StrictMode>
);
