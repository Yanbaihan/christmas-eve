(() => {
  function classify(points) {
    // World landmarks make the thresholds independent of camera aspect and hand rotation.
    function distance(i, j) {
      const a = points[i], b = points[j];
      return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    }
    const straight = [8, 12, 16, 20].filter(tip => distance(0, tip) > 1.2 * distance(0, tip - 2));
    if (!straight.length && distance(0, 8) < distance(0, 6)) return 'fist';
    if (distance(4, 8) < 0.35 * distance(5, 17)) return 'pinch';
    return straight.length >= 3 ? 'open' : 'move';
  }

  async function loadDetector() {
    const blobs = [];
    function asset(name, type) {
      if (!window.HAND_ASSETS) return './vision/' + name;
      const raw = atob(window.HAND_ASSETS[name]);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type }));
      blobs.push(url);
      return url;
    }
    try {
      const { HandLandmarker } = await import(asset('vision_bundle.mjs', 'text/javascript'));
      return await HandLandmarker.createFromOptions({
        wasmLoaderPath: asset('vision_wasm_internal.js', 'text/javascript'),
        wasmBinaryPath: asset('vision_wasm_internal.wasm', 'application/wasm')
      }, {
        baseOptions: { modelAssetPath: asset('hand_landmarker.task', 'application/octet-stream') },
        runningMode: 'VIDEO',
        numHands: 1
      });
    } finally {
      blobs.forEach(url => URL.revokeObjectURL(url));
    }
  }

  window.startHands = async (video, onFrame, onError = console.error) => {
    const detector = await loadDetector();
    let frame, stopped = false, lastTime = -1, lastScan = -Infinity;
    let previous, pose = 'move';
    function stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      detector.close();
    }
    function scan(now) {
      frame = requestAnimationFrame(scan);
      if (video.readyState < 2 || now - lastScan < 50 || video.currentTime === lastTime) return;
      lastScan = now;
      lastTime = video.currentTime;
      try {
        const { landmarks, worldLandmarks } = detector.detectForVideo(video, now);
        if (!landmarks.length) {
          previous = null;
          pose = 'move';
          onFrame(null);
          return;
        }
        const next = classify(worldLandmarks[0]);
        if (next === previous) pose = next;
        previous = next;
        const palm = [0, 5, 9, 13, 17].map(i => landmarks[0][i]);
        const center = key => Math.min(1, Math.max(0, palm.reduce((sum, p) => sum + p[key], 0) / palm.length));
        onFrame({ x: 1 - center('x'), y: center('y'), pose });
      } catch (error) {
        stop();
        onError(error);
      }
    }
    frame = requestAnimationFrame(scan);
    return stop;
  };
})();
