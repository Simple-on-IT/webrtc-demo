import { useEffect, useRef } from 'react';

interface Props {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  connectionState: string;
  onStart: () => void;
  onHangUp: () => void;
}

export function VideoPanel({
  localStream,
  remoteStream,
  connectionState,
  onStart,
  onHangUp,
}: Props) {
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localRef.current && localStream) {
      localRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteRef.current && remoteStream) {
      remoteRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const isActive = connectionState !== 'idle';

  return (
    <div className="video-panel">
      <div className="videos">
        <div className="video-box">
          <video ref={localRef} autoPlay muted playsInline />
          <span className="video-label">Вы</span>
        </div>
        <div className="video-box">
          <video ref={remoteRef} autoPlay muted playsInline />
          <span className="video-label">Собеседник</span>
        </div>
      </div>
      <div className="controls">
        {!isActive ? (
          <button className="btn btn-start" onClick={onStart}>
            Начать звонок
          </button>
        ) : (
          <button className="btn btn-end" onClick={onHangUp}>
            Отключиться
          </button>
        )}
      </div>
    </div>
  );
}
