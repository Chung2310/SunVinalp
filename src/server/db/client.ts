import { MongoClient, type MongoClientOptions } from 'mongodb'
import { ConfigError } from '../config/error'

export function mongoClient() {
  const { MONGODB_URI, MONGODB_USER, MONGODB_PASSWORD, MONGODB_AUTH_SOURCE } = process.env
  if (!MONGODB_URI?.trim()) throw new ConfigError('Thiếu MONGODB_URI trong .env')
  const options: MongoClientOptions = { serverSelectionTimeoutMS: 6000 }
  if (MONGODB_USER) {
    options.auth = { username: MONGODB_USER, password: MONGODB_PASSWORD || '' }
    options.authSource = MONGODB_AUTH_SOURCE || 'admin'
  }
  return new MongoClient(MONGODB_URI, options)
}
