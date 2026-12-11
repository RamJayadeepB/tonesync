import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import type { Request, Response, NextFunction } from "express";

export interface AuthUser {
  id: number;
  username: string;
}

export function signToken(secret: string, user: AuthUser): string {
  return jwt.sign({ sub: String(user.id), username: user.username }, secret, { expiresIn: "30d" });
}

export function verifyToken(secret: string, token: string): AuthUser | null {
  try {
    const p = jwt.verify(token, secret) as jwt.JwtPayload;
    return { id: Number(p.sub), username: String(p.username) };
  } catch {
    return null;
  }
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(secret: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const h = req.headers.authorization ?? "";
    const token = h.startsWith("Bearer ") ? h.slice(7) : "";
    const user = token ? verifyToken(secret, token) : null;
    if (!user) return res.status(401).json({ error: "Not signed in" });
    req.user = user;
    next();
  };
}
