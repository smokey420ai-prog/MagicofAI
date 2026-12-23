/**
 * Magic of AI Multiverse loading screen — the wizard flying on a dragon through
 * the night sky / outer space. Pure CSS animation (no heavy JS):
 * the artwork drifts across the screen with a gentle bob, parallax
 * star layers stream past, nebula glows breathe behind it.
 * Respects prefers-reduced-motion (see globals.css).
 */
export default function LoadingScreen({ message = "Summoning your universe" }: { message?: string }) {
  return (
    <div className="dragon-loading" role="status" aria-label="Loading Magic of AI Multiverse">
      <div className="dragon-loading-nebula" aria-hidden="true" />
      <div className="dragon-loading-stars dragon-loading-stars--far" aria-hidden="true" />
      <div className="dragon-loading-stars dragon-loading-stars--mid" aria-hidden="true" />
      <div className="dragon-loading-stars dragon-loading-stars--near" aria-hidden="true" />
      <div className="dragon-loading-shooting" aria-hidden="true" />
      <div className="dragon-loading-glow" aria-hidden="true" />
      <div className="dragon-loading-flight" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/wizard-dragon-loading.webp"
          alt=""
          width={1100}
          height={734}
          decoding="async"
          fetchPriority="high"
          className="dragon-loading-art"
        />
      </div>
      <div className="dragon-loading-caption">
        <p className="dragon-loading-title">Magic of AI Multiverse</p>
        <p className="dragon-loading-message">
          {message}
          <span className="dragon-loading-dots" aria-hidden="true">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </p>
        <div className="dragon-loading-bar" aria-hidden="true">
          <div className="dragon-loading-bar-fill" />
        </div>
      </div>
    </div>
  );
}
