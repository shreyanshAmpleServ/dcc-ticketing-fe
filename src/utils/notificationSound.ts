const SOUND_PATH = '/sounds/notification.mp3';
const SOUND_MUTE_STORAGE_KEY = 'notification_sound_muted';
const SOUND_COOLDOWN_MS = 800;

let audio: HTMLAudioElement | null = null;
let unlocked = false;
let lastPlayedAt = 0;

function getAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(SOUND_PATH);
    audio.preload = 'auto';
    audio.volume = 0.7;
  }
  return audio;
}

export function isNotificationSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setNotificationSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_MUTE_STORAGE_KEY, String(muted));
  } catch {
    // Ignore storage errors
  }
}

export function initNotificationSound(): () => void {
  if (typeof window === 'undefined') return () => {};

  const unlock = () => {
    if (unlocked) return;
    const el = getAudio();
    const prevMuted = el.muted;
    el.muted = true;
    el.play()
      .then(() => {
        el.pause();
        el.currentTime = 0;
        el.muted = prevMuted;
        unlocked = true;
      })
      .catch(() => {
        el.muted = prevMuted;
      });
  };

  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

export function playNotificationSound(force = false): void {
  if (typeof window === 'undefined') return;
  if (!force && isNotificationSoundMuted()) return;

  const now = Date.now();
  if (!force && now - lastPlayedAt < SOUND_COOLDOWN_MS) return;

  lastPlayedAt = now;
  const el = getAudio();
  el.currentTime = 0;
  el.play().catch(() => {
    // Browser blocked autoplay before user interaction
  });
}
