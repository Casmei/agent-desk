export const DEBOUNCE_WINDOW_QUEUE = 'debounce-window';
export const CLOSE_DEBOUNCE_WINDOW_JOB = 'close-debounce-window';

export interface CloseDebounceWindowJob {
  businessId: string;
  conversationId: string;
}

export abstract class DebounceWindowPort {
  /** Opens the window of the conversation, or restarts it when it is already open. */
  abstract open(job: CloseDebounceWindowJob): Promise<void>;
}
