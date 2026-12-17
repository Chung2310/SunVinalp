// Only run against the disposable MongoDB used by the Docker smoke test.
import assert from 'node:assert/strict'
assert.equal(process.env.MONGODB_URI, 'mongodb://mongo:27017/sunvina')
assert.ok(!process.env.ERP_URL)
const base = 'http://127.0.0.1:' + process.env.PORT
let cookie = ''
const post = (path, data) =>
  fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify(data),
  })
const job = {
  title: 'Sales & Support',
  location: 'Bắc Ninh',
  active: true,
  description: '<script>test</script>',
}
assert.equal((await post('admin/job', job)).status, 401)
assert.equal((await post('admin/news', {})).status, 401)
const login = await post('admin/login', {
  username: process.env.ADMIN_USERNAME,
  password: process.env.ADMIN_PASSWORD,
})
assert.equal(login.status, 200)
cookie = login.headers.get('set-cookie').split(';')[0]
assert.equal((await post('admin/job', { ...job, title: ' ' })).status, 400)
const result = await post('admin/job', job)
assert.equal(result.status, 200)
const { id } = await result.json()
const home = async () => (await fetch(base + '/')).text()
assert.match(await home(), /Sales &amp; Support/)
assert.doesNotMatch(await home(), /<script>test<\/script>/)
const form = {
  topic: 'Ứng tuyển',
  jobId: String(id),
  customerName: 'Test',
  phone: '0900000000',
  consent: 'on',
  bag: {},
}
const application = await post('contact', form)
assert.equal(application.status, 201)
const record = await application.json()
const cv = Buffer.from('%PDF-1.7\n% test fixture\n%%EOF')
const upload = (bytes) => {
  const body = new FormData()
  body.append('details', JSON.stringify(form))
  body.append('cv', new Blob([bytes], { type: 'application/pdf' }), 'cv.pdf')
  return fetch(base + '/api/contact', { method: 'POST', body })
}
const invalid = await upload(Buffer.from('not a PDF'))
assert.equal(invalid.status, 422)
assert.match((await invalid.json()).message, /PDF/)
const tooLarge = await upload(Buffer.alloc(10 * 1024 * 1024 + 1))
assert.equal(tooLarge.status, 413)
assert.match((await tooLarge.json()).message, /10 MB/)
const attached = await upload(cv)
assert.equal(attached.status, 201)
const cvId = (await attached.json()).id
const cvUrl = base + '/api/admin/cv/' + cvId
assert.equal((await fetch(cvUrl)).status, 401)
const download = await fetch(cvUrl, { headers: { cookie } })
assert.equal(download.status, 200)
assert.match(download.headers.get('content-disposition'), /^attachment/)
assert.deepEqual(Buffer.from(await download.arrayBuffer()), cv)
assert.equal((await post('admin/job', { ...job, id, active: false })).status, 200)
assert.doesNotMatch(await home(), /Sales &amp; Support/)
assert.equal((await post('contact', form)).status, 409)
const edit = { id: record.id, status: 'Phỏng vấn', note: 'Test', amount: null, paid: false }
assert.equal((await post('admin/request', edit)).status, 200)
assert.equal((await post('admin/request', { ...edit, status: 'Đang giao' })).status, 400)
const data = await (await fetch(base + '/api/admin/data', { headers: { cookie } })).json()
const saved = data.records.find((r) => r.id === record.id)
const withCv = data.records.find((r) => r.id === cvId)
assert.equal(withCv.cvSize, cv.length)
assert.equal('cv' in withCv, false)
assert.equal(saved.job.title, job.title)
assert.equal(saved.status, edit.status)
assert.equal(saved.note, edit.note)
console.log('Recruitment smoke test passed')

const draft = {
  title: 'Tin thử nghiệm',
  summary: 'Mô tả',
  content: '<script>test</script>',
  active: false,
}
assert.equal((await post('admin/news', { ...draft, title: ' ' })).status, 400)
const created = await post('admin/news', draft)
assert.equal(created.status, 200)
const item = await created.json()
const story = base + item.path
assert.equal((await fetch(story)).status, 404)
const published = { ...draft, id: item.id, title: 'Đã chỉnh sửa', active: true }
assert.equal((await post('admin/news', published)).status, 200)
const html = await (await fetch(story)).text()
assert.ok(html.includes('Đã chỉnh sửa'))
assert.ok(html.includes('&lt;script&gt;test&lt;/script&gt;'))
for (const path of ['/', '/tin-tuc', '/sitemap.xml']) {
  assert.ok((await (await fetch(base + path)).text()).includes(item.path))
}
assert.equal((await post('admin/news', { ...published, active: false })).status, 200)
assert.equal((await fetch(story)).status, 404)
assert.ok(!(await (await fetch(base + '/sitemap.xml')).text()).includes(item.path))
console.log('News smoke test passed')
