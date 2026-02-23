import { Request, Response } from 'express';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import prisma from '../config/database';

export const handleYouTubeCallback = async (req: Request, res: Response) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.status(400).json({ error: 'Authorization code is required' });
    }

    console.log('📝 Received OAuth code, exchanging for tokens...');

    // Exchange code for tokens
    const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
      code,
      client_id: process.env.YOUTUBE_CLIENT_ID,
      client_secret: process.env.YOUTUBE_CLIENT_SECRET,
      redirect_uri: process.env.YOUTUBE_REDIRECT_URI,
      grant_type: 'authorization_code',
    });

    const { access_token, refresh_token, expires_in } = tokenResponse.data;

    console.log('✅ Tokens received, fetching user info...');

    // Get user's YouTube channel info
    const channelResponse = await axios.get(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      {
        headers: { Authorization: `Bearer ${access_token}` },
      }
    );

    const channel = channelResponse.data.items[0];
    const channelId = channel.id;
    const channelName = channel.snippet.title;

    console.log('✅ Channel info:', channelName);

    // Create or update user in database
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

    console.log('✅ User created/updated:', user.id);

    // Generate JWT token
    const jwtToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_SECRET || 'streamproof-secret-key-2024',
      { expiresIn: '30d' }
    );

    // Redirect to frontend with token
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/callback?token=${jwtToken}&user=${encodeURIComponent(channelName)}`);

  } catch (error: any) {
    console.error('❌ OAuth error:', error.message);
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/error?message=${encodeURIComponent(error.message)}`);
  }
};