const { createCanvas } = require('canvas');
const fs = require('fs');

function generateIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1a1a2e';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, size * 0.22);
  ctx.fill();

  // Accent circle
  ctx.fillStyle = '#2d5be3';
  const cx = size * 0.5, cy = size * 0.48, r = size * 0.28;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Clock face
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Clock hands
  ctx.strokeStyle = '#1a1a2e';
  ctx.lineCap = 'round';

  // Hour hand
  ctx.lineWidth = size * 0.035;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(-Math.PI/2 - 0.8) * r * 0.45, cy + Math.sin(-Math.PI/2 - 0.8) * r * 0.45);
  ctx.stroke();

  // Minute hand
  ctx.lineWidth = size * 0.025;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(-Math.PI/2 + 1.2) * r * 0.62, cy + Math.sin(-Math.PI/2 + 1.2) * r * 0.62);
  ctx.stroke();

  // Center dot
  ctx.fillStyle = '#2d5be3';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.035, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toBuffer('image/png');
}

fs.mkdirSync('./icons', { recursive: true });
fs.writeFileSync('./icons/icon-192.png', generateIcon(192));
fs.writeFileSync('./icons/icon-512.png', generateIcon(512));
console.log('Icons generated!');
