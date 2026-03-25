import { useMemo } from 'react';
import { useWebRTC } from './hooks/useWebRTC';
import { VideoPanel } from './components/VideoPanel';
import { Chat } from './components/Chat';
import { Stats } from './components/Stats';

function getOrCreateRoomId(): string {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('room');
  if (fromUrl) return fromUrl;

  // Фиксированная комната по умолчанию — оба таба попадают в одну
  return 'demo';
}

export default function App() {
  const roomId = useMemo(getOrCreateRoomId, []);
  const {
    localStream,
    remoteStream,
    connectionState,
    stats,
    messages,
    sendMessage,
    startCall,
    hangUp,
  } = useWebRTC(roomId);

  const roomUrl = `${window.location.origin}${window.location.pathname}?room=${roomId}`;

  return (
    <div className="app">
      <header>
        <h1>WebRTC Демо</h1>
        <div className="room-info">
          Комната: <code>{roomId}</code>
          <button
            className="btn btn-copy"
            onClick={() => navigator.clipboard.writeText(roomUrl)}
          >
            Копировать ссылку
          </button>
        </div>
      </header>

      <main>
        <VideoPanel
          localStream={localStream}
          remoteStream={remoteStream}
          connectionState={connectionState}
          onStart={startCall}
          onHangUp={hangUp}
        />

        <div className="sidebar">
          <Stats stats={stats} connectionState={connectionState} />
          <Chat
            messages={messages}
            onSend={sendMessage}
            disabled={connectionState !== 'connected'}
          />
        </div>
      </main>
    </div>
  );
}
