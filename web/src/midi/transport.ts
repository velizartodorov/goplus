export interface Transport {
  send(message: number[]): void;
  subscribe(listener: (message: number[]) => void): () => void;
}
