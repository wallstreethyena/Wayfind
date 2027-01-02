import { VALENTINES_HEART_COUNT } from "../../lib/valentinesHearts.js";

// The floating hearts layer. Its CSS comes with the theme (lib/valentinesHearts.js).
export default function ValentinesHearts() {
  return (
    <div className="wf-vh" aria-hidden="true">
      {Array.from({ length: VALENTINES_HEART_COUNT }, (_, i) => <span key={i} className="wf-vh-heart" />)}
    </div>
  );
}
