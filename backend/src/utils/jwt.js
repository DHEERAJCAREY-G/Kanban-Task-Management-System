import jwt from 'jsonwebtoken';
import { getEnv, requireJwtSecret } from '../config/env.js';

export function signToken(payload) {
  const secret = requireJwtSecret();
  const { jwtExpiresIn } = getEnv();
  return jwt.sign(payload, secret, { expiresIn: jwtExpiresIn });
}

export function verifyToken(token) {
  const secret = requireJwtSecret();
  return jwt.verify(token, secret);
}
