import { ConfigError } from '../config/error'
import { SignJWT, jwtVerify } from 'jose'
import { randomBytes } from 'node:crypto'
export function adminJWT(
  secret: string = process.env.JWT_SECRET || randomBytes(48).toString('base64url'),
) {
  const key = new TextEncoder().encode(secret)
  if (key.length < 32) throw new ConfigError('JWT_SECRET cần ít nhất 32 byte')
  const issuer = 'sunvina',
    audience = 'sunvina-admin'
  return {
    issue: (id: string) =>
      new SignJWT({})
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer(issuer)
        .setSubject('admin')
        .setAudience(audience)
        .setJti(id)
        .setIssuedAt()
        .setExpirationTime('8h')
        .sign(key),
    async read(token: string) {
      if (!token) return ''
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer,
          audience,
          subject: 'admin',
          algorithms: ['HS256'],
          requiredClaims: ['exp', 'iat', 'jti'],
        })
        return payload.jti ?? ''
      } catch {
        return ''
      }
    },
  }
}
