const WALLPAPERS = [
  ['a-cozy-lo-fi-night-for-study-moewalls-com.mp4', 'Cozy study night'],
  ['depressed-anime-girl-coffee-shop-rainy-night-moewalls-com.mp4', 'Rainy coffee shop'],
  ['girl-and-cat-midnight-lofi-moewalls-com.mp4', 'Midnight with a cat'],
  ['girl-watching-rain-in-cyberpunk-city-moewalls-com.mp4', 'Cyberpunk rain'],
  ['hacker-room-rainy-night-moewalls-com.mp4', 'Rainy hacker room'],
  ['japanese-lanterns-street-moewalls-com.mp4', 'Lantern street'],
  ['lofi-girl-looking-at-the-stars-moewalls-com.mp4', 'Looking at the stars'],
  ['neon-dreams-and-rainy-nights-moewalls-com.mp4', 'Neon dreams'],
  ['neon-purple-midnight-chill-moewalls-com.mp4', 'Purple midnight'],
  ['pixel-room-rainy-night-moewalls-com.mp4', 'Pixel rain room'],
  ['rainy-cat-cafe-moewalls-com.mp4', 'Rainy cat café'],
  ['stargazing-midnight-moewalls-com.mp4', 'Midnight stargazing'],
  ['the-hidden-ivy-cafe-moewalls-com.mp4', 'Hidden ivy café'],
  ['ukinami-yuzuhas-pixelated-lofi-moewalls-com.mp4', 'Pixel lo-fi'],
  ['vecteezy_ai-generated-cat-in-kitchen-with-pot-and-cup-in-the-style_35644727.mp4', 'Cat in the kitchen']
];

const wallpaperVideo = document.getElementById('wallpaper-video');
const wallpaperSelect = document.getElementById('wallpaper-select');
const wallpaperToggle = document.getElementById('wallpaper-toggle');
const wallpaperStatus = document.getElementById('wallpaper-status');
const blurSlider = document.getElementById('blur-slider');
const blurValue = document.getElementById('blur-value');
const savedBlur = Number(localStorage.getItem('stillroom-blur'));
blurSlider.value = Number.isFinite(savedBlur) ? Math.max(0, Math.min(24, savedBlur)) : 0;
function applyBlur() {
  document.documentElement.style.setProperty('--wall-blur', `${blurSlider.value}px`);
  blurValue.textContent = `${blurSlider.value}px`;
  localStorage.setItem('stillroom-blur', blurSlider.value);
}
blurSlider.addEventListener('input', applyBlur);
applyBlur();
const canvas = document.createElement('canvas');
canvas.width = 24; canvas.height = 14;
const context = canvas.getContext('2d', { willReadFrequently: true });

WALLPAPERS.forEach(([filename, label]) => {
  const option = document.createElement('option'); option.value = filename; option.textContent = label;
  wallpaperSelect.append(option);
});

function sampleWallpaper() {
  if (!context || wallpaperVideo.readyState < 2) return;
  try {
    context.drawImage(wallpaperVideo, 0, 0, canvas.width, canvas.height);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let r = 0, g = 0, b = 0, weight = 0;
    for (let i = 0; i < data.length; i += 16) {
      const red = data[i], green = data[i + 1], blue = data[i + 2];
      const brightness = (red + green + blue) / 3;
      if (brightness < 22 || brightness > 235) continue;
      const w = 1 + (Math.max(red, green, blue) - Math.min(red, green, blue)) / 100;
      r += red * w; g += green * w; b += blue * w; weight += w;
    }
    if (!weight) return;
    const avg = [r / weight, g / weight, b / weight];
    const highest = Math.max(...avg), lowest = Math.min(...avg);
    let hue = 155;
    if (highest !== lowest) {
      const delta = highest - lowest;
      if (highest === avg[0]) hue = ((avg[1] - avg[2]) / delta) % 6 * 60;
      else if (highest === avg[1]) hue = ((avg[2] - avg[0]) / delta + 2) * 60;
      else hue = ((avg[0] - avg[1]) / delta + 4) * 60;
      if (hue < 0) hue += 360;
    }
    document.documentElement.style.setProperty('--wall-hue', String(Math.round(hue)));
  } catch { /* Keep the default accent if a frame cannot be sampled. */ }
}

function updateWallpaperButton() {
  const paused = wallpaperVideo.paused;
  wallpaperToggle.textContent = paused ? '▶' : 'Ⅱ';
  wallpaperToggle.setAttribute('aria-label', paused ? 'Play wallpaper' : 'Pause wallpaper');
  wallpaperToggle.title = paused ? 'Play wallpaper' : 'Pause wallpaper';
  wallpaperStatus.textContent = paused ? 'Scene paused.' : 'A calm moment, on repeat.';
}

function loadWallpaper(filename) {
  if (!WALLPAPERS.some(([file]) => file === filename)) filename = WALLPAPERS[0][0];
  wallpaperSelect.value = filename;
  wallpaperVideo.src = `wallpapers/${encodeURIComponent(filename)}`;
  wallpaperVideo.load();
  localStorage.setItem('stillroom-wallpaper', filename);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    wallpaperVideo.pause();
    wallpaperStatus.textContent = 'Motion is reduced in your system settings.';
  } else {
    wallpaperVideo.play().then(updateWallpaperButton).catch(() => {
      updateWallpaperButton();
      wallpaperStatus.textContent = 'Press play to start the scene.';
    });
  }
}

wallpaperSelect.addEventListener('change', () => loadWallpaper(wallpaperSelect.value));
wallpaperToggle.addEventListener('click', () => {
  if (wallpaperVideo.paused) wallpaperVideo.play().catch(() => { wallpaperStatus.textContent = 'Unable to play this video.'; });
  else wallpaperVideo.pause();
  updateWallpaperButton();
});
wallpaperVideo.addEventListener('play', updateWallpaperButton);
wallpaperVideo.addEventListener('pause', updateWallpaperButton);
wallpaperVideo.addEventListener('loadeddata', sampleWallpaper);
wallpaperVideo.addEventListener('error', () => { wallpaperStatus.textContent = 'This video could not be loaded.'; });
loadWallpaper(localStorage.getItem('stillroom-wallpaper') || WALLPAPERS[0][0]);
setInterval(() => { if (!wallpaperVideo.paused) sampleWallpaper(); }, 4000);
