import React, { useState } from 'react';
import { getToken } from './api';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getToken()));

  if (!authed) {
    return <Login onLoggedIn={() => setAuthed(true)} />;
  }
  return <Dashboard onLogout={() => setAuthed(false)} />;
}
