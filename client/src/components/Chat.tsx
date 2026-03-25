import { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../hooks/useWebRTC';

interface Props {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  disabled: boolean;
}

export function Chat({ messages, onSend, disabled }: Props) {
  const [input, setInput] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages]);

  const send = () => {
    const text = input.trim();
    if (!text) return;
    onSend(text);
    setInput('');
  };

  return (
    <div className="chat">
      <h3>Чат (DataChannel P2P)</h3>
      <div className="chat-log" ref={logRef}>
        {messages.length === 0 && (
          <div className="chat-empty">Сообщений пока нет</div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`chat-msg ${msg.own ? 'own' : 'peer'}`}>
            <span className="chat-author">{msg.own ? 'Вы' : 'Собеседник'}:</span>{' '}
            {msg.text}
          </div>
        ))}
      </div>
      <div className="chat-input">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Написать сообщение..."
          disabled={disabled}
        />
        <button className="btn" onClick={send} disabled={disabled}>
          Отправить
        </button>
      </div>
    </div>
  );
}
