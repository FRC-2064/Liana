import { decodeMulti, encode } from '@msgpack/msgpack';

interface SentTextMessage {
  method: string;
  params?: Record<string, unknown>;
}

export class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static instances: MockWebSocket[] = [];

  readonly url: string;
  readonly protocols: string | string[] | undefined;
  readyState = MockWebSocket.CONNECTING;
  binaryType = 'blob';

  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  readonly sentText: string[] = [];
  readonly sentBinary: Uint8Array[] = [];
  closeCalls = 0;

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocols = protocols;
    MockWebSocket.instances.push(this);
  }

  send(data: string | Uint8Array | ArrayBuffer): void {
    if (typeof data === 'string') {
      this.sentText.push(data);
    } else if (data instanceof Uint8Array) {
      this.sentBinary.push(new Uint8Array(data));
    } else if (data instanceof ArrayBuffer) {
      this.sentBinary.push(new Uint8Array(data));
    }
  }

  close(): void {
    this.closeCalls++;
    this.readyState = MockWebSocket.CLOSED;
  }

  open(): void {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.({} as Event);
  }

  closeFromServer(): void {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({} as CloseEvent);
  }

  receiveText(messages: unknown[]): void {
    this.onmessage?.({ data: JSON.stringify(messages) } as MessageEvent);
  }

  receiveBinary(frame: unknown[]): void {
    const bytes = encode(frame);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    this.onmessage?.({ data: buffer } as MessageEvent);
  }

  parsedTextMessages(): SentTextMessage[] {
    const out: SentTextMessage[] = [];
    for (const raw of this.sentText) {
      const parsed = JSON.parse(raw) as SentTextMessage[];
      out.push(...parsed);
    }
    return out;
  }

  decodedBinaryFrames(): unknown[][] {
    const out: unknown[][] = [];
    for (const bytes of this.sentBinary) {
      for (const item of decodeMulti(bytes)) {
        if (Array.isArray(item)) out.push(item);
      }
    }
    return out;
  }

  dataSampleFrames(): unknown[][] {
    return this.decodedBinaryFrames().filter((frame) => frame[0] !== -1);
  }
}
