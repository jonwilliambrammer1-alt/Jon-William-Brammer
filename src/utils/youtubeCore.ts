export const YOUTUBE_LIBRARY_STORAGE_KEY = 'apex_youtube_library';
export const YOUTUBE_CHANNELS_STORAGE_KEY = 'apex_youtube_channels';
export const YOUTUBE_NOTES_STORAGE_KEY = 'apex_youtube_notes';
export const YOUTUBE_ACTIVE_ID_STORAGE_KEY = 'apex_youtube_active_id';
export const YOUTUBE_UPDATED_EVENT = 'apex-youtube-updated';

export type YouTubeCategory = 'AI & Python' | 'Computer Science' | 'Security' | 'Enterprise' | 'Custom';

export const YOUTUBE_CATEGORIES: readonly YouTubeCategory[] = [
  'AI & Python',
  'Computer Science',
  'Security',
  'Enterprise',
  'Custom',
];

export interface YouTubeLibraryItem {
  id: string;
  kind: 'video' | 'playlist';
  videoId?: string;
  playlistId?: string;
  title: string;
  authorName: string;
  category: YouTubeCategory;
  watchUrl: string;
  thumbnailUrl?: string;
  durationLabel?: string;
  addedAt: string;
  lastBrief?: string;
  lastBriefAt?: string;
}

export interface YouTubeChannelSubscription {
  channelId: string;
  name: string;
  handle?: string;
  category: YouTubeCategory;
  addedAt: string;
}

export interface YouTubeFeedEntry {
  videoId: string;
  title: string;
  authorName: string;
  publishedAt: string;
  description: string;
  watchUrl: string;
  thumbnailUrl: string;
}

export interface YouTubeNote {
  id: string;
  itemId: string;
  timestampSeconds: number;
  text: string;
  createdAt: string;
}

export interface ParsedYouTubeReference {
  kind: 'video' | 'playlist' | 'channel';
  videoId?: string;
  playlistId?: string;
  channelId?: string;
  handle?: string;
  canonicalUrl: string;
}

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_ID_REGEX = /^[a-zA-Z0-9_-]{12,64}$/;
const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{22}$/;
const HANDLE_REGEX = /^@[a-zA-Z0-9._-]{3,30}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export const DEFAULT_YOUTUBE_LIBRARY: YouTubeLibraryItem[] = [
  {
    id: 'yt-vid-zjkBMFhNj_g',
    kind: 'video',
    videoId: 'zjkBMFhNj_g',
    title: 'Intro to Large Language Models',
    authorName: 'Andrej Karpathy',
    category: 'AI & Python',
    watchUrl: 'https://www.youtube.com/watch?v=zjkBMFhNj_g',
    thumbnailUrl: 'https://i.ytimg.com/vi/zjkBMFhNj_g/hqdefault.jpg',
    durationLabel: '1:00:00',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'yt-vid-rfscVS0vtbw',
    kind: 'video',
    videoId: 'rfscVS0vtbw',
    title: 'Learn Python - Full Course for Beginners',
    authorName: 'freeCodeCamp.org',
    category: 'AI & Python',
    watchUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
    thumbnailUrl: 'https://i.ytimg.com/vi/rfscVS0vtbw/hqdefault.jpg',
    durationLabel: '4:26:52',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'yt-vid-tKTZoB2Vjuk',
    kind: 'video',
    videoId: 'tKTZoB2Vjuk',
    title: 'Google Python Class Day 1 Part 1',
    authorName: 'Google for Developers',
    category: 'AI & Python',
    watchUrl: 'https://www.youtube.com/watch?v=tKTZoB2Vjuk',
    thumbnailUrl: 'https://i.ytimg.com/vi/tKTZoB2Vjuk/hqdefault.jpg',
    durationLabel: '43:39',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'yt-vid-UuIEbpQms8o',
    kind: 'video',
    videoId: 'UuIEbpQms8o',
    title: 'CS50x Lecture 0 - Computational Thinking',
    authorName: 'CS50',
    category: 'Computer Science',
    watchUrl: 'https://www.youtube.com/watch?v=UuIEbpQms8o',
    thumbnailUrl: 'https://i.ytimg.com/vi/UuIEbpQms8o/hqdefault.jpg',
    durationLabel: '2:00:00',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    id: 'yt-vid-aFfeYlz90vw',
    kind: 'video',
    videoId: 'aFfeYlz90vw',
    title: "CS50's Introduction to Cybersecurity",
    authorName: 'freeCodeCamp.org',
    category: 'Security',
    watchUrl: 'https://www.youtube.com/watch?v=aFfeYlz90vw',
    thumbnailUrl: 'https://i.ytimg.com/vi/aFfeYlz90vw/hqdefault.jpg',
    durationLabel: 'Full Course',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
];

export const DEFAULT_YOUTUBE_CHANNELS: YouTubeChannelSubscription[] = [
  {
    channelId: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
    name: 'Google for Developers',
    handle: '@GoogleDevelopers',
    category: 'AI & Python',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    channelId: 'UC8butISFwT-Wl7EV0hUK0BQ',
    name: 'freeCodeCamp.org',
    handle: '@freecodecamp',
    category: 'Computer Science',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
  {
    channelId: 'UCcabW7890RKJzL968QWEykA',
    name: 'CS50',
    handle: '@cs50',
    category: 'Computer Science',
    addedAt: '2026-12-20T00:00:00.000Z',
  },
];

export function isValidYouTubeVideoId(value: string): boolean {
  return VIDEO_ID_REGEX.test(value.trim());
}

export function isValidYouTubeChannelId(value: string): boolean {
  return CHANNEL_ID_REGEX.test(value.trim());
}

export function parseYouTubeUrl(rawInput: string): ParsedYouTubeReference | null {
  const input = rawInput.trim();
  if (!input) return null;

  if (VIDEO_ID_REGEX.test(input)) {
    return {
      kind: 'video',
      videoId: input,
      canonicalUrl: `https://www.youtube.com/watch?v=${input}`,
    };
  }

  if (CHANNEL_ID_REGEX.test(input)) {
    return {
      kind: 'channel',
      channelId: input,
      canonicalUrl: `https://www.youtube.com/channel/${input}`,
    };
  }

  if (HANDLE_REGEX.test(input)) {
    return {
      kind: 'channel',
      handle: input,
      canonicalUrl: `https://www.youtube.com/${input}`,
    };
  }

  let candidate = input;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

  const segments = parsed.pathname.split('/').filter(Boolean);
  const playlistParam = parsed.searchParams.get('list') || '';
  const validPlaylist = PLAYLIST_ID_REGEX.test(playlistParam) ? playlistParam : undefined;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const shortId = segments[0] || '';
    if (VIDEO_ID_REGEX.test(shortId)) {
      return {
        kind: 'video',
        videoId: shortId,
        playlistId: validPlaylist,
        canonicalUrl: `https://www.youtube.com/watch?v=${shortId}`,
      };
    }
    return null;
  }

  const vParam = parsed.searchParams.get('v') || '';
  if (VIDEO_ID_REGEX.test(vParam)) {
    return {
      kind: 'video',
      videoId: vParam,
      playlistId: validPlaylist,
      canonicalUrl: `https://www.youtube.com/watch?v=${vParam}`,
    };
  }

  if (
    segments.length >= 2 &&
    (segments[0] === 'embed' ||
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'v') &&
    VIDEO_ID_REGEX.test(segments[1])
  ) {
    return {
      kind: 'video',
      videoId: segments[1],
      playlistId: validPlaylist,
      canonicalUrl: `https://www.youtube.com/watch?v=${segments[1]}`,
    };
  }

  if (segments[0] === 'playlist' && validPlaylist) {
    return {
      kind: 'playlist',
      playlistId: validPlaylist,
      canonicalUrl: `https://www.youtube.com/playlist?list=${validPlaylist}`,
    };
  }

  if (segments[0] === 'channel' && segments[1] && CHANNEL_ID_REGEX.test(segments[1])) {
    return {
      kind: 'channel',
      channelId: segments[1],
      canonicalUrl: `https://www.youtube.com/channel/${segments[1]}`,
    };
  }

  if (segments[0] && HANDLE_REGEX.test(segments[0])) {
    return {
      kind: 'channel',
      handle: segments[0],
      canonicalUrl: `https://www.youtube.com/${segments[0]}`,
    };
  }

  if (validPlaylist) {
    return {
      kind: 'playlist',
      playlistId: validPlaylist,
      canonicalUrl: `https://www.youtube.com/playlist?list=${validPlaylist}`,
    };
  }

  return null;
}

export function buildYouTubeEmbedUrl(
  item: Pick<YouTubeLibraryItem, 'kind' | 'videoId' | 'playlistId'>,
  options: { autoplay?: boolean; startSeconds?: number; privacyEnhanced?: boolean } = {}
): string | null {
  const baseHost =
    options.privacyEnhanced === false
      ? 'https://www.youtube.com'
      : 'https://www.youtube-nocookie.com';
  const params = new URLSearchParams();
  params.set('rel', '0');
  params.set('modestbranding', '1');
  if (options.autoplay) params.set('autoplay', '1');
  if (typeof options.startSeconds === 'number' && Number.isFinite(options.startSeconds) && options.startSeconds > 0) {
    params.set('start', String(Math.floor(options.startSeconds)));
  }

  if (item.kind === 'playlist' && item.playlistId && PLAYLIST_ID_REGEX.test(item.playlistId)) {
    params.set('list', item.playlistId);
    return `${baseHost}/embed/videoseries?${params.toString()}`;
  }

  if (item.videoId && VIDEO_ID_REGEX.test(item.videoId)) {
    if (item.playlistId && PLAYLIST_ID_REGEX.test(item.playlistId)) {
      params.set('list', item.playlistId);
    }
    return `${baseHost}/embed/${item.videoId}?${params.toString()}`;
  }

  return null;
}

export function buildYouTubeThumbnailUrl(
  videoId: string,
  quality: 'mqdefault' | 'hqdefault' | 'sddefault' = 'hqdefault'
): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId.trim())}/${quality}.jpg`;
}

export function formatTimestampSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return 0;

  if (/^\d+$/.test(cleaned)) {
    const val = Number.parseInt(cleaned, 10);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }

  const parts = cleaned.split(':').map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d{1,2}$/.test(p) || (parts.indexOf(p) === 0 && /^\d{1,3}$/.test(p)))) {
    return null;
  }

  const nums = parts.map((p) => Number.parseInt(p, 10));
  if (nums.length === 2) {
    if (nums[1] >= 60) return null;
    return nums[0] * 60 + nums[1];
  }
  if (nums[1] >= 60 || nums[2] >= 60) return null;
  return nums[0] * 3600 + nums[1] * 60 + nums[2];
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function extractTagContent(block: string, tagName: string): string {
  const escaped = tagName.replace(':', '\\:');
  const match = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)</${escaped}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

export function parseYouTubeRssXml(xml: string, limit = 12): YouTubeFeedEntry[] {
  if (!xml || typeof xml !== 'string') return [];
  const entries: YouTubeFeedEntry[] = [];
  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];

  for (const entry of entryMatches) {
    const rawVideoId = extractTagContent(entry, 'yt:videoId');
    if (!VIDEO_ID_REGEX.test(rawVideoId)) continue;

    const title = extractTagContent(entry, 'title') || `YouTube Video (${rawVideoId})`;
    const authorBlock = entry.match(/<author>[\s\S]*?<\/author>/i)?.[0] || '';
    const authorName = extractTagContent(authorBlock, 'name') || 'YouTube Channel';
    const publishedAt = extractTagContent(entry, 'published') || '';
    const description = extractTagContent(entry, 'media:description').slice(0, 280);
    const thumbMatch = entry.match(/<media:thumbnail[^>]*url="([^"]+)"/i);
    const thumbnailUrl = thumbMatch
      ? decodeXmlEntities(thumbMatch[1])
      : buildYouTubeThumbnailUrl(rawVideoId, 'hqdefault');

    entries.push({
      videoId: rawVideoId,
      title,
      authorName,
      publishedAt,
      description,
      watchUrl: `https://www.youtube.com/watch?v=${rawVideoId}`,
      thumbnailUrl,
    });

    if (entries.length >= limit) break;
  }

  return entries;
}

function collectVideoNodes(
  node: unknown,
  out: Array<{ kind: 'videoRenderer' | 'lockupViewModel'; value: Record<string, any> }>,
  limit: number
): void {
  if (!node || typeof node !== 'object' || out.length >= limit * 2) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoNodes(item, out, limit);
      if (out.length >= limit * 2) return;
    }
    return;
  }
  const obj = node as Record<string, any>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    out.push({ kind: 'videoRenderer', value: obj.videoRenderer });
    return;
  }
  if (
    obj.lockupViewModel &&
    typeof obj.lockupViewModel === 'object' &&
    (!obj.lockupViewModel.contentType ||
      obj.lockupViewModel.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO')
  ) {
    out.push({ kind: 'lockupViewModel', value: obj.lockupViewModel });
    return;
  }
  for (const key of Object.keys(obj)) {
    collectVideoNodes(obj[key], out, limit);
    if (out.length >= limit * 2) return;
  }
}

function readYouTubeTextField(field: any): string {
  if (!field) return '';
  if (typeof field === 'string') return field;
  if (typeof field.simpleText === 'string') return field.simpleText;
  if (typeof field.content === 'string') return field.content;
  if (Array.isArray(field.runs)) {
    return field.runs.map((r: any) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function readLockupPublishedText(vm: Record<string, any>): string {
  const rows = vm?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows;
  if (!Array.isArray(rows)) return '';
  for (const row of rows) {
    const parts = Array.isArray(row?.metadataParts) ? row.metadataParts : [];
    for (const part of parts) {
      const a11y = typeof part?.accessibilityLabel === 'string' ? part.accessibilityLabel.trim() : '';
      const text = readYouTubeTextField(part?.text).trim();
      if (/\bago\b/i.test(a11y)) return a11y;
      if (/\bago\b/i.test(text)) return text;
    }
  }
  return '';
}

export function parseYouTubeChannelPageUploads(
  html: string,
  fallbackAuthor = 'YouTube Channel',
  limit = 12
): YouTubeFeedEntry[] {
  if (!html || typeof html !== 'string') return [];
  const marker = 'var ytInitialData = ';
  const startIdx = html.indexOf(marker);
  if (startIdx === -1) return [];

  const jsonStart = startIdx + marker.length;
  const endIdx = html.indexOf(';</script>', jsonStart);
  if (endIdx === -1) return [];

  let data: unknown;
  try {
    data = JSON.parse(html.slice(jsonStart, endIdx));
  } catch {
    return [];
  }

  const channelAuthor =
    readYouTubeTextField((data as any)?.metadata?.channelMetadataRenderer?.title) ||
    fallbackAuthor;
  const nodes: Array<{ kind: 'videoRenderer' | 'lockupViewModel'; value: Record<string, any> }> = [];
  collectVideoNodes(data, nodes, limit);

  const seen = new Set<string>();
  const entries: YouTubeFeedEntry[] = [];

  for (const node of nodes) {
    if (node.kind === 'videoRenderer') {
      const vr = node.value;
      const videoId = typeof vr.videoId === 'string' ? vr.videoId.trim() : '';
      if (!VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const title = readYouTubeTextField(vr.title) || `YouTube Video (${videoId})`;
      const publishedAt = readYouTubeTextField(vr.publishedTimeText) || '';
      const description = readYouTubeTextField(vr.descriptionSnippet).slice(0, 280);
      const authorName = readYouTubeTextField(vr.ownerText) || channelAuthor;

      entries.push({
        videoId,
        title,
        authorName,
        publishedAt,
        description,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: buildYouTubeThumbnailUrl(videoId, 'hqdefault'),
      });
    } else {
      const vm = node.value;
      const videoId = typeof vm.contentId === 'string' ? vm.contentId.trim() : '';
      if (!VIDEO_ID_REGEX.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);

      const title =
        readYouTubeTextField(vm?.metadata?.lockupMetadataViewModel?.title) ||
        `YouTube Video (${videoId})`;
      const publishedAt = readLockupPublishedText(vm);
      const sources = vm?.contentImage?.thumbnailViewModel?.image?.sources;
      const rawThumb =
        Array.isArray(sources) && sources.length > 0 && typeof sources[0]?.url === 'string'
          ? sources[0].url
          : '';
      const thumbnailUrl = rawThumb || buildYouTubeThumbnailUrl(videoId, 'hqdefault');

      entries.push({
        videoId,
        title,
        authorName: channelAuthor,
        publishedAt,
        description: '',
        watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl,
      });
    }

    if (entries.length >= limit) break;
  }

  return entries;
}

export function filterYouTubeLibrary(
  items: YouTubeLibraryItem[],
  filters: { query: string; category: 'All' | YouTubeCategory }
): YouTubeLibraryItem[] {
  const q = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory = filters.category === 'All' || item.category === filters.category;
    if (!matchesCategory) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.authorName.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.videoId && item.videoId.toLowerCase().includes(q)) ||
      (item.playlistId && item.playlistId.toLowerCase().includes(q))
    );
  });
}

export function createLibraryItemFromReference(
  ref: ParsedYouTubeReference,
  meta: {
    title?: string;
    authorName?: string;
    category?: YouTubeCategory;
    thumbnailUrl?: string;
    durationLabel?: string;
    nowIso?: string;
  } = {}
): YouTubeLibraryItem | null {
  if (ref.kind === 'channel') return null;

  const isPlaylist = ref.kind === 'playlist';
  const id = isPlaylist ? `yt-pl-${ref.playlistId}` : `yt-vid-${ref.videoId}`;
  const defaultTitle = isPlaylist
    ? `YouTube Playlist (${ref.playlistId})`
    : `YouTube Video (${ref.videoId})`;

  return {
    id,
    kind: isPlaylist ? 'playlist' : 'video',
    videoId: ref.videoId,
    playlistId: ref.playlistId,
    title: meta.title?.trim() || defaultTitle,
    authorName: meta.authorName?.trim() || 'YouTube',
    category: meta.category || 'Custom',
    watchUrl: ref.canonicalUrl,
    thumbnailUrl:
      meta.thumbnailUrl ||
      (ref.videoId ? buildYouTubeThumbnailUrl(ref.videoId, 'hqdefault') : undefined),
    durationLabel: meta.durationLabel,
    addedAt: meta.nowIso || new Date().toISOString(),
  };
}
