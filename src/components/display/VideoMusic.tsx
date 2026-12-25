import React, { useEffect, useRef, useState } from 'react';
import type { MusicVideo } from '../../types/game';
import { bgmEngine } from '../../utils/bgm';
import { loadYouTubeApi, YT_ENDED, YT_PLAYING, type YouTubePlayer } from '../../utils/youtubePlayer';
import '../../styles/videoMusic.css';

/** How long the record says what is playing before it slides away. */
const CARD_MS = 7000;

/**
 * Plays the GM's own YouTube music on the big screen. The music of the game goes on until the video
 * really sounds, and comes back if it can't be played.
 */
export const VideoMusic: React.FC<{ video: MusicVideo | null | undefined }> = ({ video }) => {
  const holder = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState<string | null>(null);
  const id = video?.id;
  const start = video?.start ?? 0;

  useEffect(() => {
    if (!id || !holder.current) return;
    const slot = document.createElement('div');
    holder.current.append(slot);
    let player: YouTubePlayer | null = null;
    let isReady = false;
    let isOver = false;
    let cardTimer: ReturnType<typeof setTimeout> | undefined;

    const follow = (level: number) => {
      if (!player || !isReady) return;
      player.setVolume(Math.round(level * 100));
    };
    const stopFollowing = bgmEngine.followLevel(follow);
    const follower = bgmEngine.subscribe(({ muted }) => {
      if (!player || !isReady) return;
      if (muted) player.pauseVideo();
      else player.playVideo();
    });
    const giveUp = () => {
      isOver = true;
      bgmEngine.setReplaced(false);
      setTitle(null);
    };
    // A browser that wants a click before it plays sound gets it here
    const onClick = () => {
      if (isReady && !isOver && !bgmEngine.isMuted()) player?.playVideo();
    };
    window.addEventListener('pointerdown', onClick);

    loadYouTubeApi()
      .then((YT) => {
        if (isOver) return;
        player = new YT.Player(slot, {
          width: 200,
          height: 200,
          videoId: id,
          playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, start },
          events: {
            onReady: () => {
              if (isOver || !player) return;
              isReady = true;
              player.unMute();
              follow(bgmEngine.getLevel());
              if (!bgmEngine.isMuted()) player.playVideo();
            },
            onStateChange: ({ data }) => {
              if (isOver || !player) return;
              if (data === YT_PLAYING) {
                bgmEngine.setReplaced(true);
                if (cardTimer) return;
                setTitle(player.getVideoData?.().title ?? '');
                cardTimer = setTimeout(() => setTitle(null), CARD_MS);
              } else if (data === YT_ENDED) {
                player.seekTo(start, true);
                player.playVideo();
              }
            },
            onError: ({ data }) => {
              console.warn(`[BGM] YouTube refused ${id} (${data})`);
              giveUp();
            },
          },
        });
      })
      .catch((error) => {
        console.warn('[BGM]', error);
        giveUp();
      });

    return () => {
      clearTimeout(cardTimer);
      window.removeEventListener('pointerdown', onClick);
      stopFollowing();
      follower();
      giveUp();
      player?.destroy();
      holder.current?.replaceChildren();
    };
  }, [id, start]);

  return (
    <aside className={`vm-card ${title === null ? '' : 'is-shown'}`} aria-hidden={title === null}>
      <div ref={holder} className="vm-video" />
      <p>
        <small>เพลงประจำข้อนี้</small>
        {title}
      </p>
    </aside>
  );
};
