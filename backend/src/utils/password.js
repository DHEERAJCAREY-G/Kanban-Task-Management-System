import bcrypt from 'bcrypt';
import { getEnv } from '../config/env.js';

export async function hashPassword(plainPassword) {
  const { bcryptSaltRounds } = getEnv();
  return bcrypt.hash(plainPassword, bcryptSaltRounds);
}

export async function comparePassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}
