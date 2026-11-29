export const DEBOUNCE_WINDOW_QUEUE = 'debounce-window';
export const CLOSE_DEBOUNCE_WINDOW_JOB = 'close-debounce-window';

export interface CloseDebounceWindowJob {
  conversationId: string;
}

export abstract class DebounceWindowPort {
  /** Opens the window of the conversation, or restarts it when it is already open. */
  abstract open(conversationId: string): Promise<void>;
}
