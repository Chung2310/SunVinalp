import assert from 'node:assert/strict'
const url='http://127.0.0.1:'+process.env.PORT
const request=(path,options={})=>fetch(url+path,{redirect:'manual',...options})
assert.equal((await request('/healthz')).status,200)
assert.equal((await request('/api/admin/data')).status,401)
assert.equal((await request('/.env')).status,404)
assert.equal((await request('/index.html?sp=0')).status,301)
assert.match(await (await request('/')).text(),/Sun Vina/)
assert.match(await (await request('/sitemap.xml')).text(),/\/san-pham\//)
const login=await request('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})})
assert.equal(login.status,200)
const cookie=login.headers.get('set-cookie').split(';')[0]
const data=await request('/api/admin/data',{headers:{cookie}})
assert.equal(data.status,200)
assert.ok((await data.json()).items.length>0)
assert.equal((await request('/api/admin/logout',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:'{}'})).status,200)
assert.equal((await request('/api/admin/data',{headers:{cookie}})).status,401)
console.log('Sun Vina smoke test passed')
