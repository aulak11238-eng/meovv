export type WsEventHandler = (data: any) => void;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private token = '';
  private listeners = new Map<string, Set<WsEventHandler>>();
  private reconnectTimer = 0;
  private pingTimer = 0;
  private retryMs = 1500;
  private active = false;
  public connected = false;

  on(event: string, fn: WsEventHandler): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn);
    return () => {
      set?.delete(fn);
    };
  }

  private emit(event: string, data: any) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(data);
      } catch (e) {
        console.error('[ws listener]', event, e);
      }
    }
  }

  connect(token: string) {
    if (!token) return;
    if (this.token === token && this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.disconnect();
    this.token = token;
    this.active = true;
    this.retryMs = 1500;
    this.openSocket();
  }

  private openSocket() {
    if (!this.active || !this.token) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${location.host}/ws?token=${encodeURIComponent(this.token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.retryMs = 1500;
      this.emit('ws:status', { connected: true });
      clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg && typeof msg.event === 'string') {
          this.emit(msg.event, msg.data);
        }
      } catch {
        // ignore invalid frames
      }
    };

    ws.onclose = () => {
      this.connected = false;
      clearInterval(this.pingTimer);
      this.emit('ws:status', { connected: false });
      if (this.active) {
        const wait = this.retryMs;
        this.retryMs = Math.min(20000, Math.round(this.retryMs * 1.6));
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), wait);
      }
    };

    ws.onerror = () => {
      // onclose handles reconnection
    };
  }

  join(room: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'join', room }));
    }
  }

  disconnect() {
    this.active = false;
    this.connected = false;
    this.token = '';
    clearTimeout(this.reconnectTimer);
    clearInterval(this.pingTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.emit('ws:status', { connected: false });
  }
}

export const realtime = new RealtimeClient();
