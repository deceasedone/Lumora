// src/app/lobby/[lobbyId]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useParams, useRouter } from 'next/navigation';
import { LiveKitRoom, RoomAudioRenderer } from '@livekit/components-react';
import '@livekit/components-styles';
import '@/styles/themes.css';

import { getAccessToken } from '@/utils/session';
import { RequireAuth } from '@/components/require-auth';

import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';

function LobbyPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const roomName = params.lobbyId as string;
  const userName = searchParams.get('username') || '';
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!roomName) return;

    const authToken = getAccessToken();
    if (!authToken) return;

    (async () => {
      try {
        const resp = await fetch(
          `/api/get-livekit-token?room=${encodeURIComponent(roomName)}&username=${encodeURIComponent(userName)}`,
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        const data = await resp.json();
        if (!resp.ok) {
          if (resp.status === 401) {
            router.push('/auth?expired=1');
            return;
          }
          throw new Error(data.error || 'Could not join this lobby');
        }
        setToken(data.token);
      } catch (e) {
        console.error('Failed to fetch LiveKit token:', e);
        setError(e instanceof Error ? e.message : 'Could not join this lobby');
      }
    })();
  }, [roomName, userName, router]);

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[var(--background)] px-6 text-center text-[var(--foreground)]">
        <p className="text-lg font-semibold">{error}</p>
        <button
          onClick={() => router.push('/lobby')}
          className="rounded-md border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-sm hover:bg-[var(--accent)]"
        >
          Back to lobbies
        </button>
      </div>
    );
  }

  if (token === '') {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[var(--background)] text-[var(--foreground)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
        <p className="text-sm text-[var(--muted-foreground)]">Joining lobby…</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      token={token}
      serverUrl={process.env.NEXT_PUBLIC_LIVEKIT_URL}
      audio={true}
      video={false}
      connect={true}
      className="lobby-layout"
    >
      <LeftPanel />
      <RightPanel />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

export default function LobbyRoute() {
  return (
    <RequireAuth>
      <LobbyPage />
    </RequireAuth>
  );
}
