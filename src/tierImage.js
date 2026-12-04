import { nikkePortrait } from './nikkePortrait.js';

function loadPortrait(nikke) {
  const url = nikkePortrait(nikke);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

export async function createTierImage(rows, roster) {
  const columns = 5;
  const cell = 100;
  const cardHeight = cell * 2;
  const gap = 6;
  const labelWidth = 108;
  const width = 24 + labelWidth + columns * (cell + gap) + gap;
  const rowHeight = (count) => Math.max(1, Math.ceil(count / columns)) * (cardHeight + gap) - gap;
  const rowsWithCards = rows.map((row) => ({
    ...row,
    cards: row.ids.map((id) => roster.get(id)).filter(Boolean),
  }));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 70 + rowsWithCards.reduce((height, row) => height + rowHeight(row.cards.length) + gap, 0);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('이미지를 그릴 수 없습니다.');
  context.fillStyle = '#0e0f12';
  context.fillRect(0, 0, width, canvas.height);
  context.font = 'bold 28px system-ui, sans-serif';
  context.fillStyle = '#fff';
  context.fillText('NIKKE 티어리스트', 16, 44);

  const images = await Promise.all(rowsWithCards.map((row) => Promise.all(row.cards.map(loadPortrait))));
  let top = 62;
  rowsWithCards.forEach((row, rowIndex) => {
    const height = rowHeight(row.cards.length);
    context.fillStyle = '#1b1d24';
    context.fillRect(12, top, width - 24, height);
    context.fillStyle = row.color;
    context.fillRect(12, top, labelWidth, height);
    context.fillStyle = '#101116';
    context.font = 'bold 22px system-ui, sans-serif';
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    context.fillText(row.label.trim() || `티어 ${rowIndex + 1}`, 12 + labelWidth / 2, top + height / 2, labelWidth - 12);

    row.cards.forEach((nikke, index) => {
      const left = 12 + labelWidth + gap + (index % columns) * (cell + gap);
      const y = top + Math.floor(index / columns) * (cardHeight + gap);
      const image = images[rowIndex][index];
      context.fillStyle = '#30333d';
      context.fillRect(left, y, cell, cardHeight);
      if (image) {
        const sourceWidth = Math.min(image.naturalWidth, image.naturalHeight / 2);
        const sourceHeight = sourceWidth * 2;
        context.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
          sourceWidth, sourceHeight, left, y, cell, cardHeight);
      }
      const infoTop = y + cardHeight * 0.67;
      context.fillStyle = '#000';
      context.fillRect(left, infoTop, cell, y + cardHeight - infoTop);
      context.textAlign = 'left';
      context.fillStyle = '#fff';
      context.font = 'bold 12px system-ui, sans-serif';
      context.fillText(nikke.name, left + 5, infoTop + 13, cell - 10);
      context.fillStyle = '#adc8ff';
      context.font = 'bold 10px system-ui, sans-serif';
      context.fillText(`${nikke.rarity} · ${nikke.burst}`, left + 5, infoTop + 27, cell - 10);
      context.fillStyle = '#b3b7c3';
      context.font = '10px system-ui, sans-serif';
      context.fillText(`${nikke.manufacturer} · ${nikke.classType}`, left + 5, infoTop + 40, cell - 10);
      context.fillText(`${nikke.code} · ${nikke.weapon}`, left + 5, infoTop + 53, cell - 10);
    });
    top += height + gap;
  });

  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('PNG를 만들지 못했습니다.')),
    'image/png',
  ));
}
