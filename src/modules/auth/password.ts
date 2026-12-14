import 'server-only';
import bcrypt from 'bcryptjs';

const BCRYPT_COST = process.env.NODE_ENV === 'test' ? 4 : 10;

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_COST);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}
