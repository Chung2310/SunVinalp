import { createERP, type SessionDoc } from './erp'
import { db } from '../db/mongo'
import { env } from '../config/env'
export const { send, check } = createERP(db.collection<SessionDoc>('erp_sessions'), env.dir)
