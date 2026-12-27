import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildYouTubeEmbedUrl,
  createLibraryItemFromReference,
  filterYouTubeLibrary,
  formatTimestampSeconds,
  isValidYouTubeChannelId,
  parseTimestampToSeconds,
  parseYouTubeChannelPageUploads,
  parseYouTubeRssXml,
  parseYouTubeUrl,
  DEFAULT_YOUTUBE_LIBRARY,
} from './youtubeCore';

test('parseYouTubeUrl handles watch, youtu.be, shorts, live, embed, playlist, channel, handle, and bare id', () => {
  const watch = parseYouTubeUrl('https://www.youtube.com/watch?v=zjkBMFhNj_g&t=120');
  assert.equal(watch?.kind, 'video');
  assert.equal(watch?.videoId, 'zjkBMFhNj_g');

  const short = parseYouTubeUrl('https://youtu.be/rfscVS0vtbw?si=abc123');
  assert.equal(short?.kind, 'video');
  assert.equal(short?.videoId, 'rfscVS0vtbw');

  const shorts = parseYouTubeUrl('https://www.youtube.com/shorts/tKTZoB2Vjuk');
  assert.equal(shorts?.kind, 'video');
  assert.equal(shorts?.videoId, 'tKTZoB2Vjuk');

  const embed = parseYouTubeUrl('https://www.youtube-nocookie.com/embed/UuIEbpQms8o');
  assert.equal(embed?.kind, 'video');
  assert.equal(embed?.videoId, 'UuIEbpQms8o');

  const playlist = parseYouTubeUrl('https://www.youtube.com/playlist?list=PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB');
  assert.equal(playlist?.kind, 'playlist');
  assert.equal(playlist?.playlistId, 'PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB');

  const channel = parseYouTubeUrl('https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw');
  assert.equal(channel?.kind, 'channel');
  assert.equal(channel?.channelId, 'UC_x5XG1OV2P6uZZ5FSM9Ttw');

  const handle = parseYouTubeUrl('@GoogleDevelopers');
  assert.equal(handle?.kind, 'channel');
  assert.equal(handle?.handle, '@GoogleDevelopers');

  const bareId = parseYouTubeUrl('aFfeYlz90vw');
  assert.equal(bareId?.kind, 'video');
  assert.equal(bareId?.videoId, 'aFfeYlz90vw');
});

test('parseYouTubeUrl rejects non-YouTube URLs and empty strings', () => {
  assert.equal(parseYouTubeUrl(''), null);
  assert.equal(parseYouTubeUrl('https://example.com/watch?v=zjkBMFhNj_g'), null);
  assert.equal(parseYouTubeUrl('not-a-valid-video'), null);
});

test('buildYouTubeEmbedUrl produces privacy-enhanced URLs with start and autoplay options', () => {
  const url = buildYouTubeEmbedUrl(
    { kind: 'video', videoId: 'zjkBMFhNj_g' },
    { autoplay: true, startSeconds: 95 }
  );
  assert.equal(
    url,
    'https://www.youtube-nocookie.com/embed/zjkBMFhNj_g?rel=0&modestbranding=1&autoplay=1&start=95'
  );

  const plUrl = buildYouTubeEmbedUrl({
    kind: 'playlist',
    playlistId: 'PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB',
  });
  assert.equal(
    plUrl,
    'https://www.youtube-nocookie.com/embed/videoseries?rel=0&modestbranding=1&list=PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB'
  );
});

test('timestamp formatting and parsing round-trip cleanly', () => {
  assert.equal(formatTimestampSeconds(0), '0:00');
  assert.equal(formatTimestampSeconds(83), '1:23');
  assert.equal(formatTimestampSeconds(3725), '1:02:05');

  assert.equal(parseTimestampToSeconds(''), 0);
  assert.equal(parseTimestampToSeconds('83'), 83);
  assert.equal(parseTimestampToSeconds('1:23'), 83);
  assert.equal(parseTimestampToSeconds('1:02:05'), 3725);
  assert.equal(parseTimestampToSeconds('1:99'), null);
  assert.equal(parseTimestampToSeconds('abc'), null);
});

test('parseYouTubeRssXml extracts valid feed entries and decodes XML entities', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
    <entry>
      <yt:videoId>zjkBMFhNj_g</yt:videoId>
      <title>AI &amp; Python &quot;Deep Dive&quot;</title>
      <author><name>Google for Developers</name></author>
      <published>2026-12-01T12:00:00+00:00</published>
      <media:description>Overview &lt;strong&gt;notes&lt;/strong&gt;</media:description>
      <media:thumbnail url="https://i.ytimg.com/vi/zjkBMFhNj_g/hqdefault.jpg" />
    </entry>
    <entry>
      <yt:videoId>bad-id</yt:videoId>
      <title>Should be skipped</title>
    </entry>
  </feed>`;

  const parsed = parseYouTubeRssXml(sampleXml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].videoId, 'zjkBMFhNj_g');
  assert.equal(parsed[0].title, 'AI & Python "Deep Dive"');
  assert.equal(parsed[0].authorName, 'Google for Developers');
  assert.equal(parsed[0].watchUrl, 'https://www.youtube.com/watch?v=zjkBMFhNj_g');
});

test('filterYouTubeLibrary filters by category and search query', () => {
  const securityOnly = filterYouTubeLibrary(DEFAULT_YOUTUBE_LIBRARY, {
    query: '',
    category: 'Security',
  });
  assert.equal(securityOnly.length, 1);
  assert.equal(securityOnly[0].videoId, 'aFfeYlz90vw');

  const pythonSearch = filterYouTubeLibrary(DEFAULT_YOUTUBE_LIBRARY, {
    query: 'karpathy',
    category: 'All',
  });
  assert.equal(pythonSearch.length, 1);
  assert.equal(pythonSearch[0].videoId, 'zjkBMFhNj_g');
});

test('isValidYouTubeChannelId and createLibraryItemFromReference validate properly', () => {
  assert.equal(isValidYouTubeChannelId('UC_x5XG1OV2P6uZZ5FSM9Ttw'), true);
  assert.equal(isValidYouTubeChannelId('invalid'), false);

  const channelRef = parseYouTubeUrl('https://www.youtube.com/channel/UC_x5XG1OV2P6uZZ5FSM9Ttw')!;
  assert.equal(createLibraryItemFromReference(channelRef), null);

  const videoRef = parseYouTubeUrl('https://youtu.be/rfscVS0vtbw')!;
  const item = createLibraryItemFromReference(videoRef, {
    title: 'Python Course',
    authorName: 'freeCodeCamp.org',
    category: 'AI & Python',
  });
  assert.equal(item?.id, 'yt-vid-rfscVS0vtbw');
  assert.equal(item?.title, 'Python Course');
  assert.equal(item?.category, 'AI & Python');
});

test('parseYouTubeChannelPageUploads extracts unique videoRenderer entries from ytInitialData', () => {
  const sampleData = {
    metadata: {
      channelMetadataRenderer: {
        title: 'Google for Developers',
      },
    },
    contents: {
      twoColumnBrowseResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                richGridRenderer: {
                  contents: [
                    {
                      richItemRenderer: {
                        content: {
                          videoRenderer: {
                            videoId: 'zjkBMFhNj_g',
                            title: { runs: [{ text: 'LLM ' }, { text: 'Deep Dive' }] },
                            publishedTimeText: { simpleText: '2 days ago' },
                            descriptionSnippet: { runs: [{ text: 'Intro notes' }] },
                          },
                        },
                      },
                    },
                    {
                      richItemRenderer: {
                        content: {
                          videoRenderer: {
                            videoId: 'zjkBMFhNj_g',
                            title: { simpleText: 'Duplicate should be skipped' },
                          },
                        },
                      },
                    },
                    {
                      richItemRenderer: {
                        content: {
                          videoRenderer: {
                            videoId: 'bad-id',
                            title: { simpleText: 'Invalid ID should be skipped' },
                          },
                        },
                      },
                    },
                    {
                      richItemRenderer: {
                        content: {
                          videoRenderer: {
                            videoId: 'rfscVS0vtbw',
                            title: { simpleText: 'Python Basics' },
                            ownerText: { simpleText: 'freeCodeCamp.org' },
                            publishedTimeText: { simpleText: '1 week ago' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const html = `<html><head><script>var ytInitialData = ${JSON.stringify(sampleData)};</script></head><body></body></html>`;
  const parsed = parseYouTubeChannelPageUploads(html, 'Fallback Author', 10);

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].videoId, 'zjkBMFhNj_g');
  assert.equal(parsed[0].title, 'LLM Deep Dive');
  assert.equal(parsed[0].authorName, 'Google for Developers');
  assert.equal(parsed[0].publishedAt, '2 days ago');
  assert.equal(parsed[0].description, 'Intro notes');
  assert.equal(parsed[0].watchUrl, 'https://www.youtube.com/watch?v=zjkBMFhNj_g');

  assert.equal(parsed[1].videoId, 'rfscVS0vtbw');
  assert.equal(parsed[1].title, 'Python Basics');
  assert.equal(parsed[1].authorName, 'freeCodeCamp.org');
  assert.equal(parsed[1].publishedAt, '1 week ago');

  // Handles missing or malformed ytInitialData gracefully
  assert.deepEqual(parseYouTubeChannelPageUploads('<html><body>no data</body></html>'), []);
  assert.deepEqual(parseYouTubeChannelPageUploads('<script>var ytInitialData = {bad json;</script>'), []);
});

test('parseYouTubeChannelPageUploads extracts modern lockupViewModel video entries', () => {
  const sampleData = {
    metadata: {
      channelMetadataRenderer: {
        title: 'Google for Developers',
      },
    },
    contents: {
      twoColumnBrowseResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                richGridRenderer: {
                  contents: [
                    {
                      richItemRenderer: {
                        content: {
                          lockupViewModel: {
                            contentId: 'Qk0JZ5ca6oU',
                            contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
                            contentImage: {
                              thumbnailViewModel: {
                                image: {
                                  sources: [
                                    { url: 'https://i.ytimg.com/vi/Qk0JZ5ca6oU/hq720.jpg', width: 360, height: 202 },
                                  ],
                                },
                              },
                            },
                            metadata: {
                              lockupMetadataViewModel: {
                                title: { content: 'How to make better 3D apps' },
                                metadata: {
                                  contentMetadataViewModel: {
                                    metadataRows: [
                                      {
                                        metadataParts: [
                                          { text: { content: '50K' }, accessibilityLabel: '50 thousand views' },
                                          { text: { content: '3d ago' }, accessibilityLabel: '3 days ago' },
                                        ],
                                      },
                                    ],
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                    {
                      richItemRenderer: {
                        content: {
                          lockupViewModel: {
                            contentId: 'PLWKjhJtqVAbnqBxcdjVGgT3uVR10bzTEB',
                            contentType: 'LOCKUP_CONTENT_TYPE_PLAYLIST',
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const html = `<script>var ytInitialData = ${JSON.stringify(sampleData)};</script>`;
  const parsed = parseYouTubeChannelPageUploads(html, 'Fallback', 10);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].videoId, 'Qk0JZ5ca6oU');
  assert.equal(parsed[0].title, 'How to make better 3D apps');
  assert.equal(parsed[0].authorName, 'Google for Developers');
  assert.equal(parsed[0].publishedAt, '3 days ago');
  assert.equal(parsed[0].thumbnailUrl, 'https://i.ytimg.com/vi/Qk0JZ5ca6oU/hq720.jpg');
});
