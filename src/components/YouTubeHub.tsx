import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Sparkles,
  Trash2,
  Tv,
} from 'lucide-react';
import { loadSavedState, saveState } from '../utils/buildPersistence';
import {
  DEFAULT_YOUTUBE_CHANNELS,
  DEFAULT_YOUTUBE_LIBRARY,
  YOUTUBE_ACTIVE_ID_STORAGE_KEY,
  YOUTUBE_CATEGORIES,
  YOUTUBE_CHANNELS_STORAGE_KEY,
  YOUTUBE_LIBRARY_STORAGE_KEY,
  YOUTUBE_NOTES_STORAGE_KEY,
  YOUTUBE_UPDATED_EVENT,
  buildYouTubeEmbedUrl,
  createLibraryItemFromReference,
  filterYouTubeLibrary,
  formatTimestampSeconds,
  isValidYouTubeChannelId,
  parseTimestampToSeconds,
  parseYouTubeUrl,
  type YouTubeCategory,
  type YouTubeChannelSubscription,
  type YouTubeFeedEntry,
  type YouTubeLibraryItem,
  type YouTubeNote,
} from '../utils/youtubeCore';

const FILTER_OPTIONS: ReadonlyArray<'All' | YouTubeCategory> = ['All', ...YOUTUBE_CATEGORIES];

const YouTubeThumbnail: React.FC<{
  src?: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-900 border border-slate-800 text-slate-500 ${className}`}
        aria-label={alt}
      >
        <Play className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-900 ${className}`}
    />
  );
};

export const YouTubeHub: React.FC = () => {
  const [library, setLibrary] = useState<YouTubeLibraryItem[]>(() =>
    loadSavedState<YouTubeLibraryItem[]>(YOUTUBE_LIBRARY_STORAGE_KEY, DEFAULT_YOUTUBE_LIBRARY)
  );
  const [channels, setChannels] = useState<YouTubeChannelSubscription[]>(() =>
    loadSavedState<YouTubeChannelSubscription[]>(YOUTUBE_CHANNELS_STORAGE_KEY, DEFAULT_YOUTUBE_CHANNELS)
  );
  const [notes, setNotes] = useState<YouTubeNote[]>(() =>
    loadSavedState<YouTubeNote[]>(YOUTUBE_NOTES_STORAGE_KEY, [])
  );
  const [activeId, setActiveId] = useState<string>(() => {
    const saved = loadSavedState<string>(YOUTUBE_ACTIVE_ID_STORAGE_KEY, '');
    return saved || DEFAULT_YOUTUBE_LIBRARY[0]?.id || '';
  });

  // Player controls
  const [theaterMode, setTheaterMode] = useState(false);
  const [startSeconds, setStartSeconds] = useState(0);
  const [autoplayEmbed, setAutoplayEmbed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Add video form
  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [categoryInput, setCategoryInput] = useState<YouTubeCategory>('Custom');
  const [addingVideo, setAddingVideo] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Library filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | YouTubeCategory>('All');

  // Notes form
  const [noteTimeInput, setNoteTimeInput] = useState('');
  const [noteTextInput, setNoteTextInput] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  // AI brief state
  const [briefPrompt, setBriefPrompt] = useState('');
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  // Channel feed state
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    () => DEFAULT_YOUTUBE_CHANNELS[0]?.channelId || ''
  );
  const [newChannelInput, setNewChannelInput] = useState('');
  const [newChannelName, setNewChannelName] = useState('');
  const [feedEntries, setFeedEntries] = useState<YouTubeFeedEntry[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedFetchedAt, setFeedFetchedAt] = useState<string | null>(null);

  // Persist changes to localStorage
  useEffect(() => {
    saveState(YOUTUBE_LIBRARY_STORAGE_KEY, library);
    window.dispatchEvent(new CustomEvent(YOUTUBE_UPDATED_EVENT));
  }, [library]);

  useEffect(() => {
    saveState(YOUTUBE_CHANNELS_STORAGE_KEY, channels);
  }, [channels]);

  useEffect(() => {
    saveState(YOUTUBE_NOTES_STORAGE_KEY, notes);
  }, [notes]);

  useEffect(() => {
    saveState(YOUTUBE_ACTIVE_ID_STORAGE_KEY, activeId);
  }, [activeId]);

  const activeItem = useMemo(() => {
    if (!library.length) return null;
    return library.find((item) => item.id === activeId) || library[0];
  }, [library, activeId]);

  const activeEmbedUrl = useMemo(() => {
    if (!activeItem) return null;
    return buildYouTubeEmbedUrl(activeItem, {
      autoplay: autoplayEmbed,
      startSeconds,
      privacyEnhanced: true,
    });
  }, [activeItem, autoplayEmbed, startSeconds]);

  const filteredLibrary = useMemo(
    () =>
      filterYouTubeLibrary(library, {
        query: searchQuery,
        category: categoryFilter,
      }),
    [library, searchQuery, categoryFilter]
  );

  const activeNotes = useMemo(() => {
    if (!activeItem) return [];
    return notes
      .filter((n) => n.itemId === activeItem.id)
      .sort((a, b) => a.timestampSeconds - b.timestampSeconds);
  }, [notes, activeItem]);

  const selectVideo = (item: YouTubeLibraryItem, options?: { start?: number; autoplay?: boolean }) => {
    setActiveId(item.id);
    setStartSeconds(options?.start ?? 0);
    setAutoplayEmbed(Boolean(options?.autoplay));
    setBriefError(null);
    setNoteError(null);
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setStatusMessage(null);

    const parsed = parseYouTubeUrl(urlInput);
    if (!parsed || parsed.kind === 'channel') {
      setAddError(
        'Enter a valid YouTube video URL, Shorts link, playlist URL, or 11-character video ID.'
      );
      return;
    }

    setAddingVideo(true);
    let resolvedTitle = customTitle.trim();
    let resolvedAuthor = 'YouTube';
    let resolvedThumb: string | undefined;
    let metadataNotice = '';

    try {
      const res = await fetch(`/api/youtube/oembed?url=${encodeURIComponent(parsed.canonicalUrl)}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.metadata) {
        if (!resolvedTitle && data.metadata.title) resolvedTitle = data.metadata.title;
        if (data.metadata.authorName) resolvedAuthor = data.metadata.authorName;
        if (data.metadata.thumbnailUrl) resolvedThumb = data.metadata.thumbnailUrl;
      } else {
        metadataNotice = ' (saved with fallback details because YouTube metadata was unavailable)';
      }
    } catch {
      metadataNotice = ' (saved with fallback details because metadata lookup failed)';
    } finally {
      setAddingVideo(false);
    }

    const newItem = createLibraryItemFromReference(parsed, {
      title: resolvedTitle || undefined,
      authorName: resolvedAuthor,
      category: categoryInput,
      thumbnailUrl: resolvedThumb,
    });

    if (!newItem) {
      setAddError('Could not build a playable library item from that URL.');
      return;
    }

    setLibrary((prev) => [newItem, ...prev.filter((item) => item.id !== newItem.id)]);
    selectVideo(newItem, { start: 0, autoplay: false });
    setUrlInput('');
    setCustomTitle('');
    setStatusMessage(`Added "${newItem.title}" to your library${metadataNotice}.`);
  };

  const handleRemoveVideo = (id: string) => {
    setLibrary((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id || '');
        setStartSeconds(0);
        setAutoplayEmbed(false);
      }
      return next;
    });
    setNotes((prev) => prev.filter((n) => n.itemId !== id));
    setStatusMessage('Removed item from your YouTube library.');
  };

  const handleCopyShareLink = async () => {
    if (!activeItem) return;
    const shareUrl =
      startSeconds > 0 && activeItem.kind === 'video'
        ? `${activeItem.watchUrl}&t=${Math.floor(startSeconds)}s`
        : activeItem.watchUrl;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setStatusMessage(`Share URL: ${shareUrl}`);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    setNoteError(null);

    const parsedSeconds = parseTimestampToSeconds(noteTimeInput);
    if (parsedSeconds === null) {
      setNoteError('Use a valid timestamp like 1:25, 1:02:10, or seconds (e.g. 90).');
      return;
    }
    if (!noteTextInput.trim()) {
      setNoteError('Write a note before saving.');
      return;
    }

    const note: YouTubeNote = {
      id: `yt-note-${Date.now()}`,
      itemId: activeItem.id,
      timestampSeconds: parsedSeconds,
      text: noteTextInput.trim(),
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, note]);
    setNoteTimeInput('');
    setNoteTextInput('');
  };

  const handleDeleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const handleGenerateBrief = async () => {
    if (!activeItem || generatingBrief) return;
    setGeneratingBrief(true);
    setBriefError(null);

    try {
      const res = await fetch('/api/youtube/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeItem.title,
          authorName: activeItem.authorName,
          category: activeItem.category,
          watchUrl: activeItem.watchUrl,
          notes: activeNotes.map((n) => ({
            timestampLabel: formatTimestampSeconds(n.timestampSeconds),
            text: n.text,
          })),
          prompt: briefPrompt.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.brief) {
        throw new Error(data?.error || 'Could not generate a brief for this video.');
      }
      setLibrary((prev) =>
        prev.map((item) =>
          item.id === activeItem.id
            ? { ...item, lastBrief: data.brief, lastBriefAt: data.generatedAt || new Date().toISOString() }
            : item
        )
      );
      setBriefPrompt('');
    } catch (err: any) {
      setBriefError(err?.message || 'Unable to generate brief right now.');
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleLoadChannelFeed = async (targetChannelId: string) => {
    if (!isValidYouTubeChannelId(targetChannelId)) {
      setFeedError('Select or enter a valid YouTube Channel ID starting with UC.');
      return;
    }
    setSelectedChannelId(targetChannelId);
    setLoadingFeed(true);
    setFeedError(null);

    try {
      const res = await fetch(`/api/youtube/feed?channelId=${encodeURIComponent(targetChannelId)}`);
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.entries)) {
        throw new Error(data?.error || 'Failed to load channel feed.');
      }
      setFeedEntries(data.entries as YouTubeFeedEntry[]);
      setFeedFetchedAt(data.fetchedAt || new Date().toISOString());
    } catch (err: any) {
      setFeedEntries([]);
      setFeedError(err?.message || 'Unable to reach YouTube channel feed right now.');
    } finally {
      setLoadingFeed(false);
    }
  };

  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedError(null);

    const parsed = parseYouTubeUrl(newChannelInput);
    const channelId = isValidYouTubeChannelId(newChannelInput)
      ? newChannelInput.trim()
      : parsed?.channelId || '';

    if (!isValidYouTubeChannelId(channelId)) {
      setFeedError(
        'Enter a valid YouTube Channel ID (UC followed by 22 characters) or a youtube.com/channel/UC... URL.'
      );
      return;
    }

    const nextChannel: YouTubeChannelSubscription = {
      channelId,
      name: newChannelName.trim() || `Channel ${channelId.slice(0, 8)}`,
      category: 'Custom',
      addedAt: new Date().toISOString(),
    };
    setChannels((prev) => [nextChannel, ...prev.filter((c) => c.channelId !== channelId)]);
    setNewChannelInput('');
    setNewChannelName('');
    void handleLoadChannelFeed(channelId);
  };

  const handleRemoveChannel = (channelId: string) => {
    setChannels((prev) => prev.filter((c) => c.channelId !== channelId));
    if (selectedChannelId === channelId) {
      setSelectedChannelId('');
      setFeedEntries([]);
    }
  };

  const handleAddFeedEntryToLibrary = (entry: YouTubeFeedEntry, playNow: boolean) => {
    const channelObj = channels.find((c) => c.channelId === selectedChannelId);
    const item: YouTubeLibraryItem = {
      id: `yt-vid-${entry.videoId}`,
      kind: 'video',
      videoId: entry.videoId,
      title: entry.title,
      authorName: entry.authorName,
      category: channelObj?.category || 'Custom',
      watchUrl: entry.watchUrl,
      thumbnailUrl: entry.thumbnailUrl,
      addedAt: new Date().toISOString(),
    };
    setLibrary((prev) => [item, ...prev.filter((existing) => existing.id !== item.id)]);
    if (playNow) {
      selectVideo(item, { start: 0, autoplay: true });
    }
    setStatusMessage(`Saved "${entry.title}" from channel feed.`);
  };

  return (
    <section
      aria-labelledby="youtube-hub-heading"
      className="bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 p-6 sm:p-8 space-y-8"
    >
      {/* Hub Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-slate-400">
            Media workspace · <span className="tabular-nums">{library.length}</span> saved ·{' '}
            <span className="tabular-nums">{channels.length}</span>{' '}
            {channels.length === 1 ? 'channel' : 'channels'} ·{' '}
            <span className="tabular-nums">{notes.length}</span>{' '}
            {notes.length === 1 ? 'note' : 'notes'}
          </p>
          <h2
            id="youtube-hub-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3"
          >
            <Tv className="w-7 h-7 text-rose-500 shrink-0" />
            <span>YouTube Command Hub</span>
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">
            Watch videos and playlists via privacy-enhanced embeds, save timestamped notes, sync
            public channel RSS feeds, and generate quick study briefs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setTheaterMode((prev) => !prev)}
            aria-pressed={theaterMode}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {theaterMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span>{theaterMode ? 'Exit Theater' : 'Theater Mode'}</span>
          </button>
          {activeItem && (
            <a
              href={activeItem.watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Open on YouTube</span>
            </a>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-emerald-300 flex items-center justify-between gap-3"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: Player + Notes/Brief & Library Sidebar */}
      <div
        className={`grid grid-cols-1 gap-8 items-start ${
          theaterMode ? '' : 'lg:grid-cols-12'
        }`}
      >
        {/* Left Column: Video Player, Notes, Brief */}
        <div className={theaterMode ? 'space-y-6' : 'lg:col-span-7 xl:col-span-8 space-y-6'}>
          {activeItem && activeEmbedUrl ? (
            <div className="space-y-4">
              <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-slate-800">
                <iframe
                  key={`${activeItem.id}-${startSeconds}-${autoplayEmbed ? 'a' : 'm'}`}
                  src={activeEmbedUrl}
                  title={activeItem.title}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-slate-400">
                    <span>{activeItem.authorName}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{activeItem.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {activeItem.kind === 'playlist' ? 'Playlist' : activeItem.videoId}
                    </span>
                    {startSeconds > 0 && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-rose-300">
                          Start {formatTimestampSeconds(startSeconds)}
                        </span>
                      </>
                    )}
                  </p>
                  <h3 className="text-xl font-bold text-white leading-snug">{activeItem.title}</h3>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveVideo(activeItem.id)}
                    aria-label={`Remove "${activeItem.title}" from library`}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-700 text-xs font-semibold text-slate-300 hover:text-rose-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full aspect-video rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center p-6 text-center space-y-2">
              <Play className="w-10 h-10 text-slate-600" />
              <h3 className="text-base font-semibold text-white">No video selected</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                Paste any YouTube URL or 11-character video ID in the Add Video form to start
                watching here.
              </p>
            </div>
          )}

          {/* Timestamped Notes */}
          {activeItem && (
            <div className="space-y-4 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">
                  Timestamped Notes{' '}
                  <span className="text-slate-400 font-mono tabular-nums">({activeNotes.length})</span>
                </h4>
              </div>

              <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="yt-note-time" className="sr-only">
                  Timestamp (for example 1:25)
                </label>
                <input
                  id="yt-note-time"
                  type="text"
                  value={noteTimeInput}
                  onChange={(e) => setNoteTimeInput(e.target.value)}
                  placeholder="0:00"
                  className="sm:w-28 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
                <label htmlFor="yt-note-text" className="sr-only">
                  Note text
                </label>
                <input
                  id="yt-note-text"
                  type="text"
                  value={noteTextInput}
                  onChange={(e) => setNoteTextInput(e.target.value)}
                  placeholder="Add a takeaway or cue for this timestamp..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Save Note
                </button>
              </form>

              {noteError && (
                <p role="alert" className="text-xs text-rose-300">
                  {noteError}
                </p>
              )}

              {activeNotes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No notes for this video yet. Save a timestamped note to jump back to key moments.
                </p>
              ) : (
                <ul className="divide-y divide-slate-800 border-t border-slate-800">
                  {activeNotes.map((note) => (
                    <li
                      key={note.id}
                      className="py-3 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => selectVideo(activeItem, { start: note.timestampSeconds, autoplay: true })}
                          className="font-mono tabular-nums text-rose-400 hover:text-rose-300 font-semibold cursor-pointer shrink-0 pt-0.5"
                          title="Jump player to this timestamp"
                        >
                          {formatTimestampSeconds(note.timestampSeconds)}
                        </button>
                        <p className="text-slate-200 leading-relaxed break-words">{note.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        aria-label={`Delete note at ${formatTimestampSeconds(note.timestampSeconds)}`}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer shrink-0 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Optional Study / Intelligence Brief */}
          {activeItem && (
            <div className="pt-5 border-t border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-white">Video Study Brief</h4>
                  <p className="text-xs text-slate-400">
                    Generates structured takeaways from this video&apos;s metadata and your saved notes.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="yt-brief-prompt" className="sr-only">
                  Focus question for video brief
                </label>
                <input
                  id="yt-brief-prompt"
                  type="text"
                  value={briefPrompt}
                  onChange={(e) => setBriefPrompt(e.target.value)}
                  placeholder="Optional focus question (e.g. summarize key Python concepts)..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
                <button
                  type="button"
                  onClick={handleGenerateBrief}
                  disabled={generatingBrief}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {generatingBrief ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{generatingBrief ? 'Generating...' : 'Generate Brief'}</span>
                </button>
              </div>

              {briefError && (
                <p role="alert" className="text-xs text-rose-300">
                  {briefError}
                </p>
              )}

              {activeItem.lastBrief && (
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 space-y-2">
                  <div className="text-[11px] font-mono text-slate-400">
                    Generated {activeItem.lastBriefAt ? new Date(activeItem.lastBriefAt).toLocaleString() : 'recently'}
                  </div>
                  <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {activeItem.lastBrief}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Add Video Form + Saved Library */}
        <div className={theaterMode ? 'grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-slate-800' : 'lg:col-span-5 xl:col-span-4 space-y-6'}>
          {/* Add Video / Playlist Form */}
          <form
            onSubmit={handleAddVideo}
            className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3.5"
          >
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-rose-400" />
              <span>Add YouTube Video or Playlist</span>
            </h3>

            <div className="space-y-1.5">
              <label htmlFor="yt-url-input" className="block text-xs text-slate-400">
                YouTube URL or Video ID
              </label>
              <input
                id="yt-url-input"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="yt-title-input" className="block text-xs text-slate-400">
                  Custom Title (optional)
                </label>
                <input
                  id="yt-title-input"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Auto-filled"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="yt-category-select" className="block text-xs text-slate-400">
                  Category
                </label>
                <select
                  id="yt-category-select"
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value as YouTubeCategory)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {YOUTUBE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {addError && (
              <p role="alert" className="text-xs text-rose-300">
                {addError}
              </p>
            )}

            <button
              type="submit"
              disabled={addingVideo}
              className="w-full px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer flex items-center justify-center gap-2"
            >
              {addingVideo ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>{addingVideo ? 'Looking up video...' : 'Add Video'}</span>
            </button>
          </form>

          {/* Saved Library & Queue */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                Saved Library{' '}
                <span className="text-slate-400 font-mono tabular-nums">
                  ({filteredLibrary.length})
                </span>
              </h3>
            </div>

            <div className="relative">
              <label htmlFor="yt-library-search" className="sr-only">
                Search saved YouTube library
              </label>
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="yt-library-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, channel, or ID..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter library by category">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={categoryFilter === opt}
                  onClick={() => setCategoryFilter(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    categoryFilter === opt
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            {filteredLibrary.length === 0 ? (
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center text-xs text-slate-400">
                No matching videos found. Clear filters or add a new YouTube URL above.
              </div>
            ) : (
              <ul className="divide-y divide-slate-800 border-t border-b border-slate-800 max-h-[520px] overflow-y-auto pr-1">
                {filteredLibrary.map((item) => {
                  const isActive = activeItem?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`py-3 px-2 -mx-2 rounded-xl flex items-start gap-3 transition-colors ${
                        isActive ? 'bg-slate-900' : 'hover:bg-slate-900/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectVideo(item, { start: 0, autoplay: true })}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <YouTubeThumbnail
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-24 aspect-video rounded-lg shrink-0"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-white leading-snug line-clamp-2">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {item.authorName} · {item.category}
                            {item.durationLabel ? ` · ${item.durationLabel}` : ''}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveVideo(item.id)}
                        aria-label={`Remove "${item.title}"`}
                        className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Channel RSS Feed Sync Section */}
      <div className="pt-8 border-t border-slate-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Rss className="w-5 h-5 text-rose-400" />
              <span>Channel Feeds</span>
            </h3>
            <p className="text-xs text-slate-400">
              Subscribe to public YouTube channels by Channel ID (UC...) to pull their latest
              uploads directly via YouTube RSS.
            </p>
          </div>
          {feedFetchedAt && (
            <p className="text-xs font-mono text-slate-400 tabular-nums">
              Last synced {new Date(feedFetchedAt).toLocaleTimeString()}
            </p>
          )}
        </div>

        {/* Subscribed channels row */}
        <div className="flex flex-wrap items-center gap-2">
          {channels.map((ch) => {
            const isSelected = selectedChannelId === ch.channelId;
            return (
              <div
                key={ch.channelId}
                className={`inline-flex items-center rounded-xl border text-xs ${
                  isSelected
                    ? 'bg-slate-800 border-rose-500/70 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void handleLoadChannelFeed(ch.channelId)}
                  className="px-3.5 py-2 font-medium cursor-pointer whitespace-nowrap"
                >
                  {ch.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveChannel(ch.channelId)}
                  aria-label={`Unsubscribe from ${ch.name}`}
                  className="pr-2.5 pl-1 py-2 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Add channel form */}
        <form onSubmit={handleAddChannel} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <label htmlFor="yt-channel-id-input" className="sr-only">
            YouTube Channel ID or URL
          </label>
          <input
            id="yt-channel-id-input"
            type="text"
            value={newChannelInput}
            onChange={(e) => setNewChannelInput(e.target.value)}
            placeholder="UC_x5XG1OV2P6uZZ5FSM9Ttw or youtube.com/channel/UC..."
            className="sm:col-span-6 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          />
          <label htmlFor="yt-channel-name-input" className="sr-only">
            Channel label
          </label>
          <input
            id="yt-channel-name-input"
            type="text"
            value={newChannelName}
            onChange={(e) => setNewChannelName(e.target.value)}
            placeholder="Channel label (optional)"
            className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          />
          <button
            type="submit"
            disabled={loadingFeed}
            className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {loadingFeed ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Rss className="w-3.5 h-3.5" />}
            <span>{loadingFeed ? 'Loading feed...' : 'Add & Load Feed'}</span>
          </button>
        </form>

        {feedError && (
          <p role="alert" className="text-xs text-rose-300 flex flex-wrap items-center gap-2">
            <span>{feedError}</span>
            {isValidYouTubeChannelId(selectedChannelId) && (
              <a
                href={`https://www.youtube.com/channel/${encodeURIComponent(selectedChannelId)}/videos`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-rose-200 hover:text-white inline-flex items-center gap-1"
              >
                <span>Open channel on YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </p>
        )}

        {feedEntries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {feedEntries.slice(0, 6).map((entry) => (
              <div
                key={entry.videoId}
                className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <YouTubeThumbnail
                    src={entry.thumbnailUrl}
                    alt={entry.title}
                    className="w-full aspect-video"
                  />
                  <div className="p-4 space-y-1.5">
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {entry.authorName}
                      {entry.publishedAt
                        ? ` · ${
                            !Number.isNaN(Date.parse(entry.publishedAt))
                              ? new Date(entry.publishedAt).toLocaleDateString()
                              : entry.publishedAt
                          }`
                        : ''}
                    </p>
                    <h4 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                      {entry.title}
                    </h4>
                  </div>
                </div>
                <div className="px-4 pb-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddFeedEntryToLibrary(entry, true)}
                    className="flex-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Play Now
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddFeedEntryToLibrary(entry, false)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
