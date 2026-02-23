import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import prisma from '../config/database';
import axios from 'axios';
import jwt from 'jsonwebtoken';

const router = Router();

// Initiate YouTube OAuth
router.get('/youtube', (_req, res): void => {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI;
  
  if (!clientId || !redirectUri) {
    res.status(500).json({ 
      error: 'YouTube OAuth not configured' 
    });
    return;
  }
  
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${clientId}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent('https://www.googleapis.com/auth/youtube.readonly')}` +
    `&access_type=offline` +
    `&prompt=consent`;
  
  res.redirect(authUrl);
});

// YouTube OAuth callback
router.get('/youtube/callback', async (req, res): Promise<void> => {
  try {
    const { code } = req.query;

    if (!code) {
      res.status(400).json({ error: 'Authorization code required' });
      return;
    }

    console.log('📝 Exchanging code for tokens...');

    const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
      code,
      client_id: process.env.YOUTUBE_CLIENT_ID,
      client_secret: process.env.YOUTUBE_CLIENT_SECRET,
      redirect_uri: process.env.YOUTUBE_REDIRECT_URI,
      grant_type: 'authorization_code',
    });

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    console.log('✅ Getting channel info...');

    const channelResponse = await axios.get(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      { headers: { Authorization: `Bearer ${access_token}` } }
    );

    const channel = channelResponse.data.items[0];
    const channelId = channel.id;
    const channelName = channel.snippet.title;

    console.log('✅ Channel:', channelName);

    const user = await prisma.user.upsert({
      where: { youtubeChannelId: channelId },
      update: {
        youtubeChannelName: channelName,
        youtubeAccessToken: access_token,
        youtubeRefreshToken: refresh_token,
        youtubeTokenExpiresAt: new Date(Date.now() + expires_in * 1000),
      },
      create: {
        email: `${channelId}@youtube.temp`,
        passwordHash: 'oauth-user',
        youtubeChannelId: channelId,
        youtubeChannelName: channelName,
        youtubeAccessToken: access_token,
        youtubeRefreshToken: refresh_token,
        youtubeTokenExpiresAt: new Date(Date.now() + expires_in * 1000),
      },
    });

    const jwtToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET || 'streamproof-secret-key-2024',
      { expiresIn: '30d' }
    );

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/callback?token=${jwtToken}&user=${encodeURIComponent(channelName)}`);

  } catch (error: any) {
    console.error('❌ OAuth error:', error.message);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/error?message=${encodeURIComponent(error.message)}`);
  }
});

// Get current user
router.get('/me', authMiddleware, async (req, res): Promise<void> => {
  try {
    const userId = (req as any).userId;
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        youtubeChannelId: true,
        youtubeChannelName: true,
        createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (error: any) {
    console.error('Error getting current user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;