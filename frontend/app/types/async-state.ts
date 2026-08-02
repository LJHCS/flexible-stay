export type AsyncStatus = "idle" | "loading" | "success" | "error";

export type AsyncState<T> = {
  status: AsyncStatus;
  data: T | null;
  error: string | null;
};

export const createAsyncState = <T>(): AsyncState<T> => ({
  status: "idle",
  data: null,
  error: null,
});
