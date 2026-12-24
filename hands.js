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

  async function loadDetector(signal,progress) {
    const blobs = [];
    let loaded=0;
    async function part(path) {
      for(let retry=0;retry<3;retry++){
        signal?.throwIfAborted();
        const controller=new AbortController();
        const cancel=()=>controller.abort();
        signal?.addEventListener('abort',cancel);
        const timeout=setTimeout(cancel,30000);
        try{
          const r=await fetch(path,{signal:controller.signal});
          if(!r.ok)throw Error('Network '+r.status);
          const bytes=await r.arrayBuffer();
          progress?.(++loaded);
          return bytes;
        }catch(e){
          if(signal?.aborted||retry===2)throw e;
        }finally{
          clearTimeout(timeout);
          signal?.removeEventListener('abort',cancel);
        }
      }
    }
    async function asset(name, type, count) {
      let bytes;
      if(window.HAND_ASSETS){
        const raw=atob(window.HAND_ASSETS[name]);
        bytes=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      }else if(count && window.DecompressionStream){
        const parts=await Promise.all(Array.from({length:count},(_,i)=>part('./vision/'+name+'.'+i+'.bin')));
        bytes=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      }else return './vision/'+name;
      signal?.throwIfAborted();
      const url = URL.createObjectURL(new Blob([bytes], { type }));
      blobs.push(url);
      return url;
    }
    try {
      const [{ HandLandmarker },wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all([
        asset('vision_bundle.mjs','text/javascript').then(src=>import(src)),
        asset('vision_wasm_internal.js','text/javascript'),
        asset('vision_wasm_internal.wasm','application/wasm',4),
        asset('hand_landmarker.task','application/octet-stream',8)
      ]);
      signal?.throwIfAborted();
      return await HandLandmarker.createFromOptions({
        wasmLoaderPath,wasmBinaryPath
      }, {
        baseOptions: {modelAssetPath},
        runningMode: 'VIDEO',
        numHands: 1
      });
    } finally {
      blobs.forEach(url => URL.revokeObjectURL(url));
    }
  }

  window.startHands = async (video, onFrame, onError = console.error,signal,progress) => {
    const detector = await loadDetector(signal,progress);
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
