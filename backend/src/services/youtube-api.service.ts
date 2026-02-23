import axios from 'axios';

export class YouTubeAPIService {
  
  /**
   * Get video details from YouTube API
   */
  async getVideoDetails(videoId: string, accessToken: string): Promise<{
    channelId: string;
    channelTitle: string;
    videoTitle: string;
  }> {
    try {
      const response = await axios.get(
        `https://www.googleapis.com/youtube/v3/videos`,
        {
          params: {
            part: 'snippet',
            id: videoId,
            key: process.env.YOUTUBE_API_KEY, // Fallback
          },
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (!response.data.items || response.data.items.length === 0) {
        throw new Error('Video not found');
      }

      const video = response.data.items[0];

      return {
        channelId: video.snippet.channelId,
        channelTitle: video.snippet.channelTitle,
        videoTitle: video.snippet.title,
      };
    } catch (error: any) {
      throw new Error(`Failed to get video details: ${error.message}`);
    }
  }

  /**
   * Extract video ID from YouTube URL
   */
  extractVideoId(url: string): string {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return match[1];
      }
    }

    throw new Error('Invalid YouTube URL');
  }
}