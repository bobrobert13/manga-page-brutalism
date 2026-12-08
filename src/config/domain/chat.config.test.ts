import { describe, expect, it, vi, afterEach } from 'vitest';
import { CHAT_CONFIG, CHAT_NAMESPACE, chatChannel, readChatUrl } from './chat.config';

describe('chatChannel', () => {
  it('builds the room name inside the manga namespace', () => {
    expect(chatChannel('berserk')).toBe('manga:berserk');
    expect(chatChannel('chainsaw-man')).toBe('manga:chainsaw-man');
  });

  it('keeps the namespace stable', () => {
    expect(CHAT_NAMESPACE).toBe('manga');
  });
});

describe('readChatUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns the configured websocket URL', () => {
    vi.stubEnv('PUBLIC_CENTRIFUGO_URL', 'ws://localhost:8000/connection/websocket');

    expect(readChatUrl()).toBe('ws://localhost:8000/connection/websocket');
  });

  it('returns an empty string when the chat is not configured', () => {
    vi.stubEnv('PUBLIC_CENTRIFUGO_URL', '');

    expect(readChatUrl()).toBe('');
  });
});

describe('CHAT_CONFIG', () => {
  it('opens the conversation from the second reader', () => {
    expect(CHAT_CONFIG.presenceThreshold).toBe(2);
  });

  it('keeps the message limit short enough for a chat bubble', () => {
    expect(CHAT_CONFIG.maxMessageLength).toBe(500);
  });
});
