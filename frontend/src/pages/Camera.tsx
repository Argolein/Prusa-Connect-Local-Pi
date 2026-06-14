import { useEffect, useRef, useState } from "react";
import { Camera as CameraIcon, AlertTriangle, Play } from "lucide-react";
import Hls from "hls.js";
import { useCameraStatus, usePublicConfig } from "../api/hooks";
import { api } from "../api/client";

export function CameraPage() {
  const { data: cfg } = usePublicConfig();
  const { data: status, refetch } = useCameraStatus();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configured = !!cfg?.camera.url;

  useEffect(() => {
    if (!active || !configured) return;
    const video = videoRef.current;
    if (!video) return;
    const src = "/api/local/camera/stream/stream.m3u8";

    setError(null);
    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({ lowLatencyMode: true, liveSyncDuration: 2 });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          setError(`Stream error: ${data.type} / ${data.details}`);
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Safari can play HLS natively.
      video.src = src;
    } else {
      setError("Your browser does not support HLS playback.");
    }

    return () => {
      if (hls) hls.destroy();
      // Tell the backend it can stop transcoding sooner.
      api.post("/api/local/camera/stop").catch(() => {});
      refetch();
    };
  }, [active, configured, refetch]);

  if (!configured) {
    return (
      <div className="card p-8 flex items-start gap-3">
        <CameraIcon size={20} className="text-text-muted mt-0.5" />
        <div>
          <h3 className="font-semibold">No camera configured</h3>
          <p className="text-sm text-text-secondary mt-1">
            Set an RTSP URL in{" "}
            <a href="/settings" className="text-accent hover:underline">
              Settings
            </a>{" "}
            (e.g. <code className="font-mono">rtsp://&lt;printer-ip&gt;/live</code>
            ). The backend will transcode the stream to HLS on demand when you
            open this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="card p-4 flex items-center justify-between">
        <div>
          <div className="font-medium flex items-center gap-2">
            <CameraIcon size={16} />
            {cfg?.camera.url}
          </div>
          <div className="text-xs text-text-muted mt-1">
            {status?.running
              ? "Transcoder running (RTSP → HLS via ffmpeg)"
              : "Transcoder idle — starts when you press Play."}
          </div>
        </div>
        {!active && (
          <button onClick={() => setActive(true)} className="btn-primary">
            <Play size={16} />
            Start stream
          </button>
        )}
      </div>

      {active && (
        <div className="card overflow-hidden bg-black">
          <video
            ref={videoRef}
            controls
            autoPlay
            muted
            playsInline
            className="w-full aspect-video"
          />
        </div>
      )}

      {error && (
        <div className="card p-4 flex items-start gap-3 text-state-err text-sm">
          <AlertTriangle size={18} className="mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      <p className="text-xs text-text-muted">
        RTSP cannot be played directly in browsers. This page transcodes the
        stream to HLS using ffmpeg on the Pi while you are watching, and stops
        the transcoder shortly after you close the page to save CPU.
      </p>
    </div>
  );
}
