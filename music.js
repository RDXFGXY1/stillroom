const musicAudio = document.getElementById('music-audio');
const musicVideo = document.getElementById('music-video-audio');
const musicPlay = document.getElementById('music-play');
const musicStatus = document.getElementById('music-status');
const musicUrl = document.getElementById('music-url');
const musicVolume = document.getElementById('music-volume');
let currentMedia = musicAudio;
let localObjectUrl = null;
const backgroundRadio = 'https://ice1.somafm.com/groovesalad-128-mp3';
document.getElementById('music-preset').addEventListener('click', () => {
  useMedia(backgroundRadio, false, 'Playing background radio');
});

musicVolume.value = localStorage.getItem('stillroom-volume') || '45';
musicAudio.volume = musicVideo.volume = Number(musicVolume.value) / 100;
musicVolume.addEventListener('input', () => {
  musicAudio.volume = musicVideo.volume = Number(musicVolume.value) / 100;
  localStorage.setItem('stillroom-volume', musicVolume.value);
});

function setMusicButton() {
  const playing = !currentMedia.paused;
  musicPlay.textContent = playing ? 'Ⅱ' : '▶';
  musicPlay.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
}
function useMedia(source, isVideo, label) {
  currentMedia.pause();
  currentMedia.removeAttribute('src'); currentMedia.load();
  currentMedia = isVideo ? musicVideo : musicAudio;
  currentMedia.src = source;
  currentMedia.loop = true;
  currentMedia.volume = Number(musicVolume.value) / 100;
  musicStatus.textContent = label;
  currentMedia.play().then(setMusicButton).catch(() => {
    musicStatus.textContent = 'Ready. Press play to listen.';
    setMusicButton();
  });
}
musicPlay.addEventListener('click', () => {
  if (!currentMedia.src) { useMedia(backgroundRadio, false, 'Playing background radio'); return; }
  if (currentMedia.paused) currentMedia.play().catch(() => { musicStatus.textContent = 'This media could not be played.'; });
  else currentMedia.pause();
  setMusicButton();
});
for (const media of [musicAudio, musicVideo]) {
  media.addEventListener('play', setMusicButton);
  media.addEventListener('pause', setMusicButton);
  media.addEventListener('error', () => { if (media === currentMedia) musicStatus.textContent = 'Unsupported stream or unavailable link. Try a direct MP3/MP4 URL.'; });
}

musicUrl.value = localStorage.getItem('stillroom-music-url') || '';
document.getElementById('music-load').addEventListener('click', () => {
  let url;
  try { url = new URL(musicUrl.value.trim()); } catch { musicStatus.textContent = 'Enter a full https:// media URL.'; return; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') { musicStatus.textContent = 'Use an HTTP or HTTPS media link.'; return; }
  if (/(youtube\.com|youtu\.be)/i.test(url.hostname)) {
    musicStatus.textContent = 'YouTube cannot play hidden here. Use background radio or a direct stream.';
    return;
  }
  localStorage.setItem('stillroom-music-url', url.href);
  useMedia(url.href, /\.(mp4|webm|mov)(?:$|\?)/i.test(url.pathname + url.search), 'Playing your stream');
});
document.getElementById('music-file').addEventListener('change', (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
  localObjectUrl = URL.createObjectURL(file);
  useMedia(localObjectUrl, file.type.startsWith('video/'), `Playing ${file.name}`);
});
