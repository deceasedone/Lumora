// src/app/api/get-livekit-token/route.ts
import { AccessToken } from 'livekit-server-sdk';
import { jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';

const ROOM_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

async function verifyUser(req: NextRequest): Promise<{ id: string } | null> {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;

  const header = req.headers.get('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (!payload.id) return null;
    return { id: String(payload.id) };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!apiKey || !apiSecret || !process.env.JWT_SECRET) {
    return NextResponse.json({ error: 'Server is not configured for lobbies' }, { status: 500 });
  }

  const user = await verifyUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Sign in to join a lobby' }, { status: 401 });
  }

  const room = req.nextUrl.searchParams.get('room');
  if (!room || !ROOM_PATTERN.test(room)) {
    return NextResponse.json({ error: 'Invalid room code' }, { status: 400 });
  }

  const displayName = (req.nextUrl.searchParams.get('username') || '').trim().slice(0, 32);

  // Identity comes from the verified token, never the query string.
  const at = new AccessToken(apiKey, apiSecret, {
    identity: `user_${user.id}`,
    name: displayName || `user_${user.id}`,
    ttl: '2h',
  });

  at.addGrant({
    roomJoin: true,
    room,
    canPublish: true,
    canSubscribe: true,
  });

  return NextResponse.json({ token: await at.toJwt(), identity: `user_${user.id}` });
}
