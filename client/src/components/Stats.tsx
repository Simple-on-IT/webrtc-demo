import type { WebRTCStats } from '../hooks/useWebRTC';

interface Props {
  stats: WebRTCStats | null;
  connectionState: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatBitrate(bps: number): string {
  if (bps < 1000) return `${bps.toFixed(0)} bps`;
  if (bps < 1_000_000) return `${(bps / 1000).toFixed(0)} kbps`;
  return `${(bps / 1_000_000).toFixed(1)} Mbps`;
}

const stateLabels: Record<string, string> = {
  idle: 'Ожидание',
  waiting: 'Ожидание второго участника...',
  connecting: 'Подключение...',
  connected: 'Соединение установлено',
  disconnected: 'Отключено',
};

const stateColors: Record<string, string> = {
  idle: '#666',
  waiting: '#f59e0b',
  connecting: '#f59e0b',
  connected: '#22c55e',
  disconnected: '#ef4444',
};

export function Stats({ stats, connectionState }: Props) {
  const color = stateColors[connectionState] ?? '#666';
  const label = stateLabels[connectionState] ?? connectionState;

  return (
    <div className="stats">
      <h3>Статус соединения</h3>
      <div className="stats-status" style={{ color }}>
        <span className="stats-dot" style={{ backgroundColor: color }} />
        {label}
      </div>

      {stats && connectionState === 'connected' && (
        <div className="stats-grid">
          <div className="stats-row">
            <span>ICE State</span>
            <span>{stats.iceState}</span>
          </div>
          <div className="stats-row">
            <span>Тип</span>
            <span>{stats.connectionType || '—'}</span>
          </div>
          <div className="stats-row">
            <span>Отправлено</span>
            <span>{formatBytes(stats.bytesSent)}</span>
          </div>
          <div className="stats-row">
            <span>Получено</span>
            <span>{formatBytes(stats.bytesReceived)}</span>
          </div>
          <div className="stats-row">
            <span>Битрейт</span>
            <span>{formatBitrate(stats.bitrate)}</span>
          </div>
          <div className="stats-row">
            <span>RTT</span>
            <span>{stats.rtt ? `${(stats.rtt * 1000).toFixed(0)} ms` : '—'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
