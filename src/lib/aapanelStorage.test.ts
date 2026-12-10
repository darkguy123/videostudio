import { describe, expect, it } from 'vitest';
import { getAaPanelConfig, saveAaPanelConfig, uploadFileToAaPanel } from './aapanelStorage';

describe('aapanelStorage', () => {
  it('returns unconfigured state by default and falls back cleanly on upload', async () => {
    const cfg = getAaPanelConfig();
    expect(cfg.configured).toBe(false);

    // Mock URL.createObjectURL in Node test env if absent
    if (typeof URL.createObjectURL !== 'function') {
      (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = () => 'blob:mock-local';
    }
    const blob = new Blob(['hello'], { type: 'text/plain' });
    const res = await uploadFileToAaPanel(blob, 'audio', 'u1', 'test.wav');
    expect(res.storedOn).toBe('local');
    expect(res.size).toBe(5);
  });

  it('saves config safely in non-window environment without throwing', () => {
    expect(() => saveAaPanelConfig('https://storage.example.com/', 'tok')).not.toThrow();
  });
});
