import { jobs, nextId } from '../db/mongo'
import type { Job, Input } from '../../shared/models'

export function listJobs(includeClosed = false): Promise<Job[]> {
  return jobs
    .find(includeClosed ? {} : { active: true }, { projection: { _id: 0 } })
    .sort({ id: -1 })
    .toArray()
}

export async function openPosition(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(+value)) return
  const job = await jobs.findOne({ _id: +value, active: true })
  if (job) return { id: job.id, title: job.title, location: job.location }
}

export async function saveJob(input: Input) {
  const { id, active } = input
  if (
    typeof active !== 'boolean' ||
    (id != null && (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1))
  )
    return
  const field = (value: unknown, max: number) =>
    typeof value === 'string' && value.length <= max ? value.trim() : undefined
  const title = field(input.title, 120),
    location = field(input.location, 100),
    salary = field(input.salary ?? '', 80),
    description = field(input.description, 3000)
  if (!title || !location || salary === undefined || !description) return
  const job = { id: id ?? (await nextId(jobs)), title, location, salary, description, active }
  if (id == null) await jobs.insertOne({ ...job, _id: job.id })
  else if (!(await jobs.updateOne({ _id: id }, { $set: job })).matchedCount) return
  return job
}
