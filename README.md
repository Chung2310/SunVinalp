# Sun Vina

Xem [hướng dẫn Docker và CI/CD](DEPLOY.md) để chạy bằng Docker Compose hoặc triển khai từ GitHub Actions lên staging và production.

## Nhật ký máy chủ

Khi chạy Node, mỗi sự kiện xuất thành một dòng JSON trên terminal. Đặt `LOG_LEVEL=info` trong `.env` để ghi hoạt động HTTP, quản trị, đơn hàng, liên hệ, MongoDB và ERP. Các mức từ chi tiết đến ít nhất gồm `debug`, `info` (mặc định), `warn`, `error` và `silent` (tắt toàn bộ). Khởi động lại sau khi thay đổi. Mức `debug` ghi thêm các lần kiểm tra sức khỏe, tải tệp tĩnh và gọi API ERP thành công.

Lấy `X-Request-ID` từ phần phản hồi trong tab Network của trình duyệt rồi tìm giá trị này trong trường `requestId`. Mã này theo cả tác vụ gửi ERP sau khi trả lời khách. Nhật ký ứng dụng bỏ qua nội dung biểu mẫu, thông tin đăng nhập, cookie, token, chuỗi truy vấn và nội dung phản hồi ERP.

Dùng Node.js 24 và MongoDB. Nếu dùng bản ZIP, sao chép .env.example thành .env, đặt PORT, ADMIN_USERNAME và ADMIN_PASSWORD, sau đó chạy các lệnh dưới đây từ thư mục dự án. Với PORT=4317, mở http://127.0.0.1:4317/.

~~~sh
npm ci
npm run build
npm start
~~~

## Phát triển và triển khai

- npm run dev theo dõi thay đổi trong src và public. Dừng máy chủ đang chạy trên cùng cổng trước khi dùng.
- npm run typecheck kiểm tra TypeScript ở chế độ strict. npm test chạy kiểm thử đơn hàng và phiên ERP mô phỏng.
- npm run build kiểm tra kiểu và dùng esbuild tạo dist/server.mjs cùng dist/public. Chạy lại khi sửa mã hoặc tài nguyên tĩnh.
- Khi triển khai, chuyển dist, package.json và package-lock.json sang máy chủ, cài npm ci --omit=dev, cấu hình .env và chạy npm start. Giữ nguyên thư mục data qua các lần phát hành.

## Cấu trúc dự án

- src/client/shop quản lý trang bán hàng, giỏ, tư vấn và thanh toán.
- src/client/admin quản lý giao diện quản trị, API và xử lý ảnh.
- src/server/config và src/server/db chứa cấu hình, kết nối MongoDB và danh mục ban đầu.
- src/server/modules chứa xác thực, quản trị, sản phẩm và đơn hàng. src/server/http xử lý dữ liệu HTTP và tệp công khai.
- src/server/integrations kết nối ERP. src/shared định nghĩa kiểu dữ liệu dùng chung.
- public chứa HTML, CSS, phông chữ và hình ảnh. scripts chứa công cụ build. tests chứa các bài kiểm thử.

## Quản trị cửa hàng

Đăng nhập tại http://127.0.0.1:4317/admin bằng ADMIN_USERNAME và ADMIN_PASSWORD trong .env. Khi khởi động, máy chủ tạo hoặc cập nhật một tài khoản quản trị trong collection admins. Mật khẩu lưu dưới dạng băm scrypt với salt. Đổi thông tin trong .env và khởi động lại để áp dụng. Phiên đăng nhập hết hạn sau 8 giờ hoặc khi khởi động lại máy chủ.

- Sản phẩm cho phép thêm, chỉnh giá, mã, ảnh JPG, PNG hoặc WebP và ẩn khỏi cửa hàng. Để trống giá để hiển thị Liên hệ. Tải lại trang cửa hàng để xem thay đổi.
- Đơn hàng lưu lại các sản phẩm, số lượng và giá tại thời điểm gửi. Chọn Chi tiết để chốt số tiền, cập nhật giao hàng, đánh dấu thanh toán hoặc ghi chú. Chỉ đánh dấu đã thanh toán sau khi đối soát thực tế.
- Tin tức lưu bài viết trong `news_posts`. Bốn bài có sẵn được nạp một lần theo ID, giữ nguyên đường dẫn và các chỉnh sửa của admin. Nhập tiêu đề, mô tả ngắn, nội dung dạng văn bản và chọn ảnh bìa nếu cần. Bật “Đăng công khai” để xuất bản. Bỏ chọn để lưu nháp hoặc ẩn khỏi trang chủ, danh sách tin tức, đường dẫn trực tiếp và sitemap. Trang chủ hiển thị tối đa bốn bài theo ngày đăng lần đầu. Đổi tiêu đề giữ nguyên URL.
- Tuyển dụng cho phép thêm hoặc sửa vị trí, nơi làm việc, lương và mô tả. Bỏ chọn “Đăng tin và nhận ứng tuyển” để đóng tin. Tin được lưu trong `recruitment_jobs`. Trang chủ vẫn nhận ứng tuyển tự do khi không có vị trí mở.
- Ứng viên hiển thị cả hồ sơ cũ có chủ đề “Ứng tuyển”. Chọn số ứng viên của một tin để lọc hồ sơ, mở Chi tiết để đổi trạng thái và ghi chú nội bộ. Hồ sơ lưu tên vị trí và nơi làm việc tại thời điểm gửi. Thông tin ứng tuyển dùng luồng đồng bộ Lead hiện có, ghi chú nội bộ chỉ lưu trong MongoDB.
- Liên hệ chứa các yêu cầu còn lại. Nút làm mới lấy dữ liệu mới nhất.

## MongoDB

MONGODB_URI trong tệp mẫu là mongodb://localhost:27017/sunvina. Nếu máy chủ MongoDB yêu cầu xác thực, đặt MONGODB_USER, MONGODB_PASSWORD và MONGODB_AUTH_SOURCE (mặc định admin). Collection requests lưu đơn hàng và liên hệ, counters cấp số thứ tự.

### Nạp sản phẩm

Khi khởi động, máy chủ tự bổ sung các ID còn thiếu trong `products` từ `src/server/db/products.json`. Để chạy riêng, dùng `npm run seed:products` tại thư mục dự án sau khi cài thư viện và cấu hình MongoDB trong `.env`. Với container staging đã cập nhật, chạy `docker exec sunvinalp-staging node dist/seed-products.mjs`.

Log `products.seeded` ghi số bản ghi mới (`inserted`) và số đã có (`skipped`). Script giữ nguyên sản phẩm đã chỉnh, kể cả sản phẩm ẩn. Nếu xóa hẳn một ID gốc, lần nạp sau sẽ khôi phục sản phẩm đó. Muốn ngừng bán, hãy ẩn trong admin. Khi cập nhật tệp JSON, giữ nguyên thứ tự và chỉ thêm sản phẩm ở cuối vì ID phụ thuộc vị trí. Nếu ID đã được admin sử dụng, script sẽ bỏ qua.

### Ảnh sản phẩm và tin tức

Đặt `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET` trong `.env` của máy chủ rồi khởi động lại. Admin nhận ảnh JPG, PNG hoặc WebP tối đa 12 MB. Trình duyệt chuyển ảnh thành JPEG, giới hạn cạnh dài ở 1200 px. Máy chủ nhận tối đa 2 MB sau chuyển đổi, ký yêu cầu tải lên Cloudinary và lưu URL HTTPS trong MongoDB. Ảnh mới có mã bắt đầu bằng `sunvina/products/` hoặc `sunvina/news/`.

Nếu tải ảnh thất bại, thay đổi chưa được lưu. Vẫn có thể lưu nội dung khi không chọn ảnh mới. Thay ảnh không tự xóa ảnh trước đó trên Cloudinary. Ảnh có sẵn trong `public/assets` và ảnh cũ trong `data` vẫn dùng đường dẫn cũ.

Sao lưu database sunvina cùng thư mục data. Không công khai data hoặc .env. Khi dùng HTTPS, đặt COOKIE_SECURE=true và giữ nguyên Host gốc tại reverse proxy.

## Kết nối Igen ERP

Điền các biến trong .env trên máy chủ và khởi động lại Node sau mỗi lần thay đổi.

- ERP_URL là địa chỉ gốc ERP qua HTTPS, không kèm /api/v1.
- ERP_EMAIL và ERP_PASSWORD là email và mật khẩu tài khoản ERP có quyền omni-inbox:manage. Dùng tài khoản riêng vì đăng nhập mới có thể thay thế phiên hiện tại của tài khoản đó. Nếu mật khẩu chứa dấu # hoặc khoảng trắng, đặt giá trị trong dấu nháy.
- Khi gửi Lead hoặc chọn Kiểm tra ERP trong trang quản trị, máy chủ tự đăng nhập nếu chưa có phiên. Token được mã hóa trong collection erp_sessions bằng khóa data/erp.key trên máy chủ. Không công khai khóa hoặc .env. Khi mất khóa, ứng dụng tạo khóa mới và đăng nhập lại.
- Ứng dụng kiểm tra hạn token khi cần dùng. Khi access token gần hết hạn hoặc ERP trả 401, máy chủ dùng refresh token. Nếu refresh token hết hạn hoặc bị từ chối, máy chủ đăng nhập lại. Đổi tài khoản, mật khẩu hoặc địa chỉ ERP trong .env rồi khởi động lại để sử dụng phiên mới. Nút kiểm tra không tạo Lead.
- HOST và PORT mặc định mở cục bộ. Khi vận hành, đặt sau reverse proxy HTTPS và giới hạn tần suất tại proxy. Máy chủ giới hạn 20 lượt gửi mỗi phút theo IP kết nối, có thể cùng IP khi qua proxy.

Máy chủ gọi GET /api/v1/auth/me để xác thực phiên đăng nhập trước khi POST /api/v1/omni-inbox/leads. ERP xác định công ty theo tài khoản đăng nhập. Lead chứa tên, điện thoại, email, nhu cầu, lời nhắn, danh sách hàng, nguồn website và tạm tính phần có giá. Website báo đã tiếp nhận khi lưu thành công vào MongoDB. ERP nhận bản sao dưới dạng Lead. Khi chưa cấu hình hoặc gửi thất bại, mở Chi tiết và bấm Gửi sang ERP sau khi kiểm tra mã #SV trong ERP để tránh trùng. Thay đổi trạng thái và thanh toán chỉ lưu nội bộ.

Chỉ phục vụ qua dist/server.mjs. Không công khai thư mục gốc, .env, work, banner hoặc tài liệu. Không đưa token vào JavaScript trình duyệt.

## Giá và nội dung

src/server/db/products.json chứa 32 sản phẩm theo thứ tự hai trang Tery của Shavina. Chỉ số trong mảng cũng là tên ảnh và khóa giỏ hàng. Bảng giá Sun Vina áp dụng từ 01/11/2026 có trong public/assets/b14.webp và b15.webp. Đối chiếu khối lượng qua tên ảnh nguồn với các mã 101, 104, 201–206 và 307. Mã 104 áp dụng cho cả hương chanh và quế 1.600 g. Xác nhận các đối chiếu trước khi công bố. Những mục chưa xác định có giá Liên hệ. Giá trên ảnh bảng giá không tự thay đổi theo giá trên website.

Trang chủ và trang liên hệ dùng chung public/style.css và mã TypeScript trong src/client/shop. Ảnh catalogue b1–b12, b16–b21 từ banner. Cẩm nang b22–b31 trích trang 12–21 của hồ sơ Công ty Cổ phần SUN VINA. Thông tin đăng ký Sun Vina lấy từ giấy đăng ký doanh nghiệp.

## Giao diện và trang nội dung

src/client/shop/index.ts và public/store.css bổ sung trang chi tiết theo chỉ số sản phẩm, các bài viết, quà tặng, video, đăng ký tư vấn và đánh giá. Tệp public/assets/show0.mp4 đến show4.mp4 là clip ảnh sản phẩm không âm thanh. Mã sản phẩm và khối lượng tịnh (nếu có) lấy từ từng trang chi tiết Shavina. Các bài hướng dẫn, nội dung giao hàng và bảo mật cần được Sun Vina duyệt trước khi công bố.

Thông tin đăng ký đại lý, tuyển dụng, đánh giá và tư vấn được gửi về cùng API Lead. Phản hồi không tự xuất bản. Không có đăng nhập tài khoản khách, thanh toán trực tuyến hoặc đồng bộ kho.

## Tên miền và SEO

Đặt SITE_URL trong .env thành địa chỉ gốc có https:// và tên miền chính thức, không kèm đường dẫn. Khởi động lại máy chủ để cập nhật canonical, Open Graph, cấu trúc JSON-LD, robots.txt và sitemap.xml. Nếu bỏ trống, các URL tuyệt đối dùng localhost với cổng đang cấu hình. Cần đặt tên miền thật trước khi công bố website.

- Sitemap tại /sitemap.xml tự cập nhật theo sản phẩm đang hiển thị. Các URL tìm kiếm và biểu mẫu đánh giá được đánh dấu noindex.
- Sản phẩm có URL /san-pham/ten-san-pham-id. Khi đổi tên, URL trước đây chuyển hướng 301 theo ID. Các URL cũ có sp, group hoặc bai cũng chuyển hướng.
- Danh mục nằm trong /danh-muc, bài viết trong /tin-tuc và các trang chính sách trong /chinh-sach. Nội dung dùng chung nằm trong src/shared/articles.ts.
- Sau khi triển khai, kiểm tra /robots.txt và gửi URL sitemap của tên miền đã xác minh lên Google Search Console.

## Phiên quản trị

Đặt JWT_SECRET bằng chuỗi ngẫu nhiên riêng ít nhất 32 byte trong .env. Có thể tạo bằng node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))". Khi bỏ trống, máy chủ tự cấp khóa tạm thời. Không sử dụng mật khẩu làm khóa ký.

JWT quản trị được ký HS256 và gửi bằng cookie HttpOnly, SameSite=Strict. JWT chứa mã phiên và các thông tin xác minh, không chứa mật khẩu. Mật khẩu quản trị được băm với scrypt trong MongoDB. Đăng xuất thu hồi phiên hiện tại. Khởi động lại máy chủ thu hồi toàn bộ phiên. Khi dùng HTTPS đặt COOKIE_SECURE=true. Phiên ERP sử dụng quy trình riêng.
