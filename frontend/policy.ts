export function canEnhance(reducedMotion: boolean, saveData: boolean): boolean {
  return !reducedMotion && !saveData;
}

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    // Three r186 requires WebGL2. Release the probe before allocating the scene.
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
