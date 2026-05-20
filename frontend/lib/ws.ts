import { WS_URL } from "./api";
import { DEMO_MODE } from "./demo";
import { getAccess } from "./auth";

export type WSHandler = (event: string, data: any) => void;

export class WSClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: any = null;
  private handlers = new Set<WSHandler>();
  private closed = false;

  on(handler: WSHandler) { this.handlers.add(handler); return () => this.handlers.delete(handler); }

  connect() {
    // No real WebSocket in demo mode — backend isn't reachable from
    // a public Vercel deploy. The dashboard still renders fine using
    // the periodic api() refreshes from demo.ts.
    if (DEMO_MODE) return;
    if (this.ws && this.ws.readyState !== WebSocket.CLOSED) return;
    const token = getAccess();
    if (!token) return;

    this.ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
    this.ws.onmessage = (msg) => {
      try {
        const { event, data } = JSON.parse(msg.data);
        this.handlers.forEach((h) => h(event, data));
      } catch {}
    };
    this.ws.onclose = () => {
      if (!this.closed) this.scheduleReconnect();
    };
    this.ws.onerror = () => { this.ws?.close(); };
  }

  private scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), 2000);
  }

  close() {
    this.closed = true;
    clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const wsClient = new WSClient();
