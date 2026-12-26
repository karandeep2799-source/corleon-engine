import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const YOUTUBE_API = 'https://youtube.googleapis.com/youtube/v3';
const MAX_RESULTS = 10;

type YouTubeList<T> = { items?: T[]; error?: { message?: string } };
type ChannelItem = {
  id: string;
  snippet?: { title?: string; description?: string; customUrl?: string; publishedAt?: string; country?: string; thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } } };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean; viewCount?: string; videoCount?: string };
};
type PlaylistItem = { contentDetails?: { videoId?: string } };
type VideoItem = {
  id: string;
  snippet?: { title?: string; description?: string; publishedAt?: string; thumbnails?: { maxres?: { url?: string }; high?: { url?: string }; medium?: { url?: string } } };
  statistics?: { viewCount?: string; likeCount?: string };
  contentDetails?: { duration?: string };
};

function safeInteger(value?: string) {
  if (!value || !/^\d+$/.test(value)) return 0;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}
function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}
async function youtubeGet<T>(resource: string, params: Record<string, string>) {
  const url = new URL(`${YOUTUBE_API}/${resource}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  url.searchParams.set('key', process.env.YOUTUBE_DATA_API_KEY || '');
  const response = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(8_000) });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { code?: number } } | null;
    const error = new Error('YouTube Data API request failed') as Error & { status?: number };
    error.status = body?.error?.code || response.status;
    throw error;
  }
  return response.json() as Promise<YouTubeList<T>>;
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.YOUTUBE_DATA_API_KEY;
  if (!apiKey) return jsonError('Public channel monitoring is not configured yet. Add YOUTUBE_DATA_API_KEY to the server environment.', 503);

  const rawHandle = request.nextUrl.searchParams.get('handle') || '@RaghavMongaGaming';
  const handle = rawHandle.trim().replace(/^https?:\/\/(www\.)?youtube\.com\//i, '').replace(/^@/, '');
  if (!/^[A-Za-z0-9._-]{3,30}$/.test(handle)) return jsonError('Enter a valid YouTube channel handle, such as @CreatorName.', 400);

  try {
    const channelResponse = await youtubeGet<ChannelItem>('channels', {
      part: 'snippet,contentDetails,statistics',
      forHandle: `@${handle}`,
      maxResults: '1',
    });
    const channel = channelResponse.items?.[0];
    if (!channel?.id) return jsonError('No public channel was found for that handle.', 404);

    const uploadsPlaylist = channel.contentDetails?.relatedPlaylists?.uploads;
    let videos: VideoItem[] = [];
    if (uploadsPlaylist) {
      const playlistResponse = await youtubeGet<PlaylistItem>('playlistItems', {
        part: 'contentDetails',
        playlistId: uploadsPlaylist,
        maxResults: String(MAX_RESULTS),
      });
      const ids = (playlistResponse.items || []).map(item => item.contentDetails?.videoId).filter((id): id is string => Boolean(id));
      if (ids.length) {
        const videoResponse = await youtubeGet<VideoItem>('videos', {
          part: 'snippet,statistics,contentDetails',
          id: ids.join(','),
          maxResults: String(MAX_RESULTS),
        });
        videos = videoResponse.items || [];
      }
    }

    const snippet = channel.snippet || {};
    const stats = channel.statistics || {};
    const payload = {
      channel: {
        id: channel.id,
        title: snippet.title || 'YouTube channel',
        handle: snippet.customUrl?.startsWith('@') ? snippet.customUrl : `@${handle}`,
        description: snippet.description || '',
        url: `https://www.youtube.com/channel/${channel.id}`,
        thumbnail: snippet.thumbnails?.high?.url || snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null,
        publishedAt: snippet.publishedAt || null,
        country: snippet.country || null,
      },
      statistics: {
        subscribers: stats.hiddenSubscriberCount ? null : safeInteger(stats.subscriberCount),
        subscribersHidden: Boolean(stats.hiddenSubscriberCount),
        totalViews: safeInteger(stats.viewCount),
        videoCount: safeInteger(stats.videoCount),
      },
      recentVideos: videos.map(video => ({
        id: video.id,
        title: video.snippet?.title || 'Untitled video',
        description: video.snippet?.description || '',
        thumbnail: video.snippet?.thumbnails?.maxres?.url || video.snippet?.thumbnails?.high?.url || video.snippet?.thumbnails?.medium?.url || null,
        publishedAt: video.snippet?.publishedAt || new Date(0).toISOString(),
        views: safeInteger(video.statistics?.viewCount),
        likes: video.statistics?.likeCount === undefined ? null : safeInteger(video.statistics.likeCount),
        duration: video.contentDetails?.duration || null,
      })),
      source: 'youtube-data-api' as const,
      fetchedAt: new Date().toISOString(),
    };
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' },
    });
  } catch (error) {
    const status = (error as Error & { status?: number }).status;
    if (status === 403) return jsonError('YouTube API access was denied. Check that YouTube Data API v3 is enabled and the API key is valid.', 502);
    if (status === 404) return jsonError('The requested public channel could not be found.', 404);
    if (error instanceof Error && error.name === 'TimeoutError') return jsonError('YouTube took too long to respond. Please try again shortly.', 504);
    return jsonError('Unable to retrieve public channel information right now.', 502);
  }
}
