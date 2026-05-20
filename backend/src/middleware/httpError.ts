export class AppHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly exposeMessage = true,
  ) {
    super(message);
    this.name = "AppHttpError";
  }
}
