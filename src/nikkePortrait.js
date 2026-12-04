export function nikkePortrait(nikke, imageSource = nikke.faceImageUrl || nikke.imageUrl || nikke.fullImageUrl) {
  return nikke.calculatorImageUrl || imageSource || nikke.faceImageUrl || 'https://placehold.co/360x240?text=NIKKE';
}
