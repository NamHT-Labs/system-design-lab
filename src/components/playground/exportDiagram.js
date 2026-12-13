export const NODE_WIDTH = 184;
export const NODE_HEIGHT = 68;

export function saveDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportDiagram(svg, nodes, format, frames = []) {
  const minX = Math.min(...nodes.map((node) => node.x), ...frames.map((frame) => frame.x)) - 32;
  const minY = Math.min(...nodes.map((node) => node.y), ...frames.map((frame) => frame.y)) - 32;
  const width = Math.max(...nodes.map((node) => node.x)) + NODE_WIDTH + 32 - minX;
  const height = Math.max(...nodes.map((node) => node.y)) + NODE_HEIGHT + 32 - minY;
  const copy = svg.cloneNode(true);
  copy.querySelectorAll('[data-editor-only]').forEach((element) => element.remove());
  copy.setAttribute('width', width);
  copy.setAttribute('height', height);
  copy.setAttribute('viewBox', `${minX} ${minY} ${width} ${height}`);

  const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [name, value] of Object.entries({ x: minX, y: minY, width, height, fill: '#101b2c' })) {
    background.setAttribute(name, value);
  }
  copy.prepend(background);
  const source = new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml;charset=utf-8' });

  if (format === 'svg') {
    saveDownload(source, 'architecture.svg');
    return;
  }

  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(2, 4096 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const type = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.94));
    if (!blob) throw new Error('Could not encode the image.');
    saveDownload(blob, `architecture.${format}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
