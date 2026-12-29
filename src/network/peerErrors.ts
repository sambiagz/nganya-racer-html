export function peerErrorType(error: unknown): string {
  if (error && typeof error === "object" && "type" in error && typeof error.type === "string") {
    return error.type;
  }
  return "unknown";
}

export function describePeerError(error: unknown): string {
  switch (peerErrorType(error)) {
    case "unavailable-id":
      return "That room code is already in use.";
    case "peer-unavailable":
      return "Room not found. Check the code and try again.";
    case "network":
    case "socket-error":
    case "socket-closed":
      return "Could not reach the multiplayer service.";
    case "browser-incompatible":
      return "This browser cannot start a multiplayer connection.";
    case "webrtc":
      return "The peer connection failed.";
    default:
      return "Multiplayer connection failed.";
  }
}

export function waitForOpen(
  start: (resolve: () => void, reject: (error: Error) => void) => void,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
    start(
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}
