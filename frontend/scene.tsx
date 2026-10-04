import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useThree } from '@react-three/fiber';
import { ShaderGradient, ShaderGradientCanvas } from '@shadergradient/react';
import { FashionObjects } from './garments';

// ShaderGradientCanvas does not expose frameloop. Budget its R3F loop from inside.
function RenderBudget({ running }: { running: boolean }) {
  const setFrameloop = useThree((state) => state.setFrameloop);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    setFrameloop('demand');
    invalidate();
    if (!running) return;
    const timer = window.setInterval(invalidate, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [running, setFrameloop, invalidate]);
  return null;
}

class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Scene({ host, onFail }: { host: HTMLElement; onFail: () => void }) {
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tabVisible, setTabVisible] = useState(!document.hidden);
  const ready = useRef(false);
  const running = visible && tabVisible && !paused;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(host);
    const visibility = () => setTabVisible(!document.hidden);
    const contextLost = (event: Event) => { event.preventDefault(); onFail(); };
    document.addEventListener('visibilitychange', visibility);
    // Capture loss on either the fashion or shader canvas and retain the static art.
    host.addEventListener('webglcontextlost', contextLost, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      host.removeEventListener('webglcontextlost', contextLost, true);
      host.parentElement?.removeAttribute('data-scene-ready');
    };
  }, [host, onFail]);
  useEffect(() => {
    if (!visible || !tabVisible) host.parentElement?.removeAttribute('data-scene-ready');
    else if (ready.current) host.parentElement?.setAttribute('data-scene-ready', 'true');
  }, [visible, tabVisible, host]);
  const markReady = () => { ready.current = true; host.parentElement?.setAttribute('data-scene-ready', 'true'); };
  return <>
    {visible && tabVisible && <>
      {running && <div className="fashion-atmosphere" aria-hidden="true">
        <ShaderGradientCanvas pixelDensity={1} fov={45} pointerEvents="none" lazyLoad={false} powerPreference="low-power">
          <RenderBudget running={running} />
          <ShaderGradient type="plane" animate="on" color1="#1F4D3F" color2="#5FA37A" color3="#F7F6EF"
            uSpeed={0.08} uStrength={1.4} uDensity={1.2} uFrequency={3} uAmplitude={0.2}
            cDistance={6} cPolarAngle={90} cAzimuthAngle={0} rotationX={0} rotationY={0} rotationZ={0}
            lightType="3d" brightness={1} reflection={0} grain="off" />
        </ShaderGradientCanvas>
      </div>}
      <div className="fashion-canvas" aria-hidden="true">
        <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 7], fov: 38 }} frameloop="demand"
          gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }} fallback={null}>
          <RenderBudget running={running} />
          <ambientLight intensity={1.3} />
          <directionalLight position={[-3, 5, 6]} intensity={3.5} color="#F7F6EF" />
          <directionalLight position={[4, 1, -2]} intensity={1.8} color="#5FA37A" />
          <Suspense fallback={null}><FashionObjects running={running} onReady={markReady} /></Suspense>
        </Canvas>
      </div>
    </>}
    <button className="fashion-motion" type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}
      aria-label={paused ? 'Lanjutkan animasi visual' : 'Jeda animasi visual'}>
      <span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span> {paused ? 'Lanjutkan animasi' : 'Jeda animasi'}
    </button>
  </>;
}

export function mountScene(host: HTMLElement, onFail: () => void) {
  const root = createRoot(host);
  // Schedule failure cleanup outside React's commit phase.
  const fail = () => queueMicrotask(onFail);
  root.render(<SceneBoundary onFail={fail}><Scene host={host} onFail={fail} /></SceneBoundary>);
  return () => root.unmount();
}
