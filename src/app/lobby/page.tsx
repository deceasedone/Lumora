// src/app/lobby/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { nanoid } from 'nanoid';
import { toast } from 'sonner';
import './join-lobby.css';
import '@/styles/themes.css';

import { USER_DATA_KEY } from '@/utils/api';
import { RequireAuth } from '@/components/require-auth';

function JoinLobbyPage() {
  const [lobbyCode, setLobbyCode] = useState('');
  const [userName, setUserName] = useState('');
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(USER_DATA_KEY);
      if (raw) setUserName(JSON.parse(raw).name ?? '');
    } catch {
      // Ignore a malformed cache; the field stays editable.
    }
  }, []);

  const go = (code: string) => {
    router.push(`/lobby/${code}?username=${encodeURIComponent(userName.trim())}`);
  };

  const handleJoinLobby = (e: React.FormEvent) => {
    e.preventDefault();
    const code = lobbyCode.trim();
    if (!userName.trim() || !code) return;
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(code)) {
      toast.error('That lobby code has invalid characters.');
      return;
    }
    go(code);
  };

  const handleCreateLobby = () => {
    if (!userName.trim()) {
      toast.error('Enter a display name first.');
      return;
    }
    go(nanoid(8));
  };

  return (
    <div className="join-lobby-container">
      <div className="join-lobby-card">
        <h1>Productivity Lobby</h1>
        <input
          type="text"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          placeholder="Display name"
          maxLength={32}
          className="join-lobby-input"
        />
        <form onSubmit={handleJoinLobby} className="join-form">
          <input
            type="text"
            value={lobbyCode}
            onChange={(e) => setLobbyCode(e.target.value)}
            placeholder="Enter lobby code"
            className="join-lobby-input"
          />
          <button type="submit" disabled={!userName.trim() || !lobbyCode.trim()} className="join-lobby-button primary">
            Join
          </button>
        </form>
        <p className="separator">or</p>
        <button onClick={handleCreateLobby} disabled={!userName.trim()} className="join-lobby-button secondary">
          Create a New Lobby
        </button>
      </div>
    </div>
  );
}

export default function JoinLobbyRoute() {
  return (
    <RequireAuth>
      <JoinLobbyPage />
    </RequireAuth>
  );
}
