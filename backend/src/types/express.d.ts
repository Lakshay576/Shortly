import { AuthTokenPayload } from './user.types';

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload | null;
    }
  }
}

// Required so this file is treated as a module (needed for `declare global` to work)
export {};