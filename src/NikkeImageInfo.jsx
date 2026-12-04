export default function NikkeImageInfo({ nikke }) {
  return (
    <span className="imageInfoOverlay" aria-hidden="true">
      <strong>{nikke.name}</strong>
      <span className="imageInfoBurst">{nikke.rarity} · {nikke.burst}</span>
      <span>{nikke.manufacturer} · {nikke.classType}</span>
      <span>{nikke.code} · {nikke.weapon}</span>
    </span>
  );
}
