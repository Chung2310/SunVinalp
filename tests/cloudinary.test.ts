import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { savePhoto, UploadError } from '../src/server/integrations/cloudinary'
import { imagePath, productCard } from '../src/shared/links'

const config = {
  CLOUDINARY_CLOUD_NAME: 'demo',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: 'test-secret',
}
const image = 'data:image/jpeg;base64,' + readFileSync('public/assets/4.jpg').toString('base64')
test('Ký ảnh trên máy chủ, lưu URL Cloudinary và giữ đường dẫn cũ', async () => {
  for (const folder of ['news', 'products'] as const) {
    let sent: FormData | undefined
    const url = await savePhoto(image, folder, config, async (endpoint, options) => {
      assert.equal(endpoint, 'https://api.cloudinary.com/v1_1/demo/image/upload')
      assert.equal(options?.method, 'POST')
      assert.ok(options.body instanceof FormData)
      sent = options.body
      const id = String(sent.get('public_id'))
      assert.ok(id.startsWith('sunvina/' + folder + '/'))
      assert.equal(sent.get('api_key'), 'test-key')
      assert.equal(sent.get('overwrite'), 'false')
      assert.equal(
        sent.get('signature'),
        createHash('sha256')
          .update(
            'overwrite=false&public_id=' + id + '&timestamp=' + sent.get('timestamp') + 'test-secret',
          )
          .digest('hex'),
      )
      assert.ok(![...sent.values()].includes(config.CLOUDINARY_API_SECRET))
      return Response.json({
        public_id: id,
        secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/' + id + '.jpg',
      })
    })
    assert.ok(sent && url)
    assert.equal(imagePath(url), url)
    const card = productCard({
      id: 1,
      sku: 'x',
      name: 'Test',
      image: url,
      large: url,
      group: 1,
      active: true,
    })
    assert.ok(card.includes('src="' + url + '"'))
  }
  assert.equal(imagePath('assets/4.jpg'), '/assets/4.jpg')
  assert.equal(imagePath('uploads/old.jpg'), '/uploads/old.jpg')
})
test('Không gửi ảnh sai định dạng, báo lỗi an toàn nếu thiếu cấu hình hoặc Cloudinary lỗi', async () => {
  const reject = async () => new Response('test-secret', { status: 401 })
  assert.equal(await savePhoto('https://example.com/test.jpg', 'news', config, reject), undefined)
  await assert.rejects(savePhoto(image, 'news', {}, reject), { status: 503 })
  await assert.rejects(
    savePhoto(image, 'products', config, reject),
    (e) => e instanceof UploadError && e.status === 502 && !e.message.includes('test-secret'),
  )
  await assert.rejects(
    savePhoto(image, 'products', config, async () => {
      throw new DOMException('', 'TimeoutError')
    }),
    { status: 504 },
  )
  await assert.rejects(
    savePhoto(image, 'news', config, async () => Response.json({ secure_url: 'http://example.org' })),
    { status: 502 },
  )
})
