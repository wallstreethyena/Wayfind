// Approved vector of the white-on-dark vault wordmark. Keep the natural
// proportions and avoid preloading a decorative header ahead of a page hero.
export default function WayfindWordmark({ width = 144, style }) {
  return (
    <picture style={{ display: "block", width, maxWidth: "100%", ...style }}>
      <img
        src="/brand/wayfind-official-white.svg"
        alt="Wayfind"
        width={width}
        height={Math.round(width * 427 / 1935)}
        style={{ display: "block", width: "100%", height: "auto" }}
      />
    </picture>
  );
}
