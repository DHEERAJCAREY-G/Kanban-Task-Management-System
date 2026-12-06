import ApiError from '../utils/ApiError.js';
import { getPrismaClient } from '../config/prisma.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { signToken } from '../utils/jwt.js';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
};

export async function registerUser({ name, email, password }) {
  const prisma = getPrismaClient();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    },
    select: USER_PUBLIC_SELECT,
  });

  const token = signToken({ userId: user.id, email: user.email, name: user.name });
  return { user, token };
}

export async function loginUser({ email, password }) {
  const prisma = getPrismaClient();
  const normalizedEmail = email.trim().toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!userRecord) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const valid = await comparePassword(password, userRecord.passwordHash);
  if (!valid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    createdAt: userRecord.createdAt,
  };
  const token = signToken({ userId: user.id, email: user.email, name: user.name });
  return { user, token };
}

export async function getCurrentUser(userId) {
  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });
  if (!user) {
    throw new ApiError(401, 'Authenticated user no longer exists');
  }
  return user;
}
