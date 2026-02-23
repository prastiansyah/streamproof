import { google } from 'googleapis';

const youtube = google.youtube('v3');

export class YouTubeService {
  private oauth2Client: any;

  constructor(accessToken: string, refreshToken?: string) {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.YOUTUBE_CLIENT_ID,
      process.env.YOUTUBE_CLIENT_SECRET,
      process.env.YOUTUBE_REDIRECT_URI
    );

    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }

  /**
   * Check if user is currently live streaming
   */
  async checkLiveStatus(channelId: string) {
    try {
      const response = await youtube.search.list({
        auth: this.oauth2Client,
        part: ['snippet'],
        channelId: channelId,
        eventType: 'live',
        type: ['video'],
        maxResults: 1,
      });

      const liveVideo = response.data.items?.[0];

      if (liveVideo) {
        return {
          isLive: true,
          videoId: liveVideo.id?.videoId,
          title: liveVideo.snippet?.title,
          thumbnailUrl: liveVideo.snippet?.thumbnails?.high?.url,
          streamUrl: `https://www.youtube.com/watch?v=${liveVideo.id?.videoId}`,
        };
      }

      return { isLive: false };
    } catch (error: any) {
      console.error('Error checking live status:', error.message);
      throw error;
    }
  }

  /**
   * Get video details including live streaming info
   */
  async getVideoDetails(videoId: string) {
    try {
      const response = await youtube.videos.list({
        auth: this.oauth2Client,
        part: ['snippet', 'liveStreamingDetails', 'statistics'],
        id: [videoId],
      });

      return response.data.items?.[0];
    } catch (error: any) {
      console.error('Error getting video details:', error.message);
      throw error;
    }
  }

  /**
   * Search for YouTube Shorts with specific keywords
   */
  async searchRecentShorts(keywords: string[], maxResults: number = 10) {
    try {
      const query = keywords.join(' ');
      
      const response = await youtube.search.list({
        auth: this.oauth2Client,
        part: ['snippet'],
        q: query,
        type: ['video'],
        videoDuration: 'short', // Shorts are under 60 seconds
        order: 'date',
        maxResults: maxResults,
        publishedAfter: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      });

      return response.data.items || [];
    } catch (error: any) {
      console.error('Error searching shorts:', error.message);
      throw error;
    }
  }

  /**
   * Get user's channel info
   */
  async getChannelInfo() {
    try {
      const response = await youtube.channels.list({
        auth: this.oauth2Client,
        part: ['snippet', 'statistics'],
        mine: true,
      });

      return response.data.items?.[0];
    } catch (error: any) {
      console.error('Error getting channel info:', error.message);
      throw error;
    }
  }
}