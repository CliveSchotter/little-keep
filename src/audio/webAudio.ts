/**
 * The browser's one audio context, for every sound in the game. Only the .web files use it.
 *
 * Nothing here may play through an <audio> element: an iPhone counts that as a music player and stops the music the
 * player has on in another app. Web Audio alone mixes with it, and keeps quiet when the phone is on silent.
 */
let ctx: AudioContext | null = null;

/** Made on first use. Browsers keep it silent until a tap, so every touch asks again until one is allowed. */
export function audioContext(): AudioContext | null {
  if (ctx || typeof AudioContext === 'undefined') return ctx;
  const made = new AudioContext();
  ctx = made;
  const wake = () => {
    // iPhones call it 'interrupted' after a phone call or another app.
    if (made.state !== 'running' && !document.hidden) made.resume().catch(() => undefined);
  };
  for (const kind of ['touchend', 'click', 'keydown'] as const) document.addEventListener(kind, wake, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) made.suspend().catch(() => undefined);
    else wake();
  });
  return made;
}
