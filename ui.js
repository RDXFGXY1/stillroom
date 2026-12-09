// Keep navigation tied to the visible section, including keyboard navigation.
const navigationLinks = [...document.querySelectorAll('.nav-link')];
navigationLinks.forEach((link) => link.setAttribute('aria-label', link.textContent.trim()));
const visibleSections = new Map();
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) visibleSections.set(entry.target.id, entry);
    else visibleSections.delete(entry.target.id);
  });
  const visible = [...visibleSections.values()].sort((a, b) => {
    const distance = a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top;
    if (Math.abs(distance) > 2) return distance;
    return navigationLinks.findIndex((link) => link.hash === `#${a.target.id}`) - navigationLinks.findIndex((link) => link.hash === `#${b.target.id}`);
  })[0];
  if (!visible) return;
  navigationLinks.forEach((link) => {
    const active = link.hash === `#${visible.target.id}`;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}, { rootMargin: '-10% 0px -40% 0px', threshold: [0, .25, .5, 1] });
navigationLinks.forEach((link) => {
  const section = document.querySelector(link.hash);
  if (section) sectionObserver.observe(section);
});

// A single still frame previews the selected scene without decoding a second video.
const previewCanvas = document.createElement('canvas');
previewCanvas.width = 640;
previewCanvas.height = 180;
previewCanvas.className = 'scene-thumbnail';
document.querySelector('.scene-preview').prepend(previewCanvas);
const previewContext = previewCanvas.getContext('2d');
function updateScenePreview() {
  if (!previewContext || wallpaperVideo.readyState < 2) return;
  const scale = Math.max(previewCanvas.width / wallpaperVideo.videoWidth, previewCanvas.height / wallpaperVideo.videoHeight);
  const width = wallpaperVideo.videoWidth * scale;
  const height = wallpaperVideo.videoHeight * scale;
  previewContext.drawImage(wallpaperVideo, (previewCanvas.width - width) / 2, (previewCanvas.height - height) / 2, width, height);
}
wallpaperVideo.addEventListener('loadeddata', updateScenePreview);
updateScenePreview();
document.querySelector('.file-button').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    document.getElementById('music-file').click();
  }
});
