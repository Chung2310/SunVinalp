# Docker và CI/CD cho Sun Vina

## Chạy trên máy phát triển

Dùng Docker Engine cho Linux containers và Docker Compose v2.24 trở lên. Tạo .env từ .env.example nếu chưa có. Đặt ADMIN_USERNAME và ADMIN_PASSWORD. Dùng JWT_SECRET ngẫu nhiên từ 32 byte. Khi thử bằng HTTP cục bộ, đặt COOKIE_SECURE=false.

~~~sh
docker compose up -d --build --wait
docker compose ps
curl -fsS http://127.0.0.1:4317/healthz
docker compose logs --tail=80 sunvina
docker compose down
~~~

Docker Compose tự nạp docker-compose.override.yml khi chạy như trên. Bản này tạo MongoDB riêng trong mạng Docker, dùng database sunvina, không mở cổng MongoDB và không sử dụng dữ liệu MongoDB trên máy. Không thêm -v khi dừng nếu muốn giữ dữ liệu. Chọn PORT trong .env. Docker mở cùng số cổng trên host và trong container. Ví dụ dưới đây dùng PORT=4317. Khi đổi cổng, cập nhật SITE_URL nếu địa chỉ công khai cũng thay đổi.

## Luồng GitHub Actions

Đặt toàn bộ dự án tại thư mục gốc của một repository GitHub riêng. Không đưa .env, data, node_modules hoặc thư mục làm việc vào Git. Bật GitHub Actions và cho phép GITHUB_TOKEN ghi package GHCR của repository. Nếu package đã có từ trước, cấp quyền truy cập package cho repository trong phần Manage Actions access.

| Sự kiện | Kết quả |
| --- | --- |
| Pull request vào develop hoặc production | Kiểm tra kiểu, test, ShellCheck, mô phỏng rollback, build image và chạy thử với MongoDB cô lập |
| Push develop | Đẩy image GHCR, triển khai staging tại /opt/sunvina/staging, PORT trong ENV_FILE |
| Push production | Đẩy image GHCR, triển khai production tại /opt/sunvina/production, PORT trong ENV_FILE_PROD |
| Chạy thủ công Sun Vina Docker image check | Build và thử container, không phát hành |

Image được gắn tag theo nhánh và sha-<commit>. VPS dùng digest của chính image đã kiểm tra. Không có thao tác triển khai khi tạo pull request. Có thể cấu hình phê duyệt môi trường production trong GitHub Environments.

## Chuẩn bị VPS

Dùng máy Linux x86-64 có Docker Engine, Compose, OpenSSH, Bash, tar và flock. Người dùng SSH cần quyền chạy Docker và ghi vào thư mục của môi trường. Các lệnh sau chạy trên VPS với tài khoản triển khai và quyền sudo.

~~~sh
sudo install -d -m 700 -o "$(id -un)" -g "$(id -gn)" /opt/sunvina/staging /opt/sunvina/production
docker network inspect default_network >/dev/null 2>&1 || docker network create default_network
~~~

Trên VPS, pipeline chỉ sử dụng docker-compose.yml. MongoDB phải kết nối được từ mạng của container. Nếu dùng MongoDB trong Docker, tham gia cùng mạng và đặt MONGODB_URI theo tên DNS thực tế của dịch vụ. Nếu dùng MongoDB trên host Linux, có thể dùng host.docker.internal khi dịch vụ cho phép truy cập từ mạng Docker. localhost trong container là chính container. Tách database staging và production. Không trỏ vào database igen-erp.

Đặt PORT riêng cho từng môi trường nếu dùng chung VPS, ví dụ 4317 cho production và 4318 cho staging. Reverse proxy HTTPS trên host chuyển tới 127.0.0.1:<PORT> và giữ nguyên Host gốc. Nếu proxy chạy trong cùng mạng Docker, dùng sunvina-production:<PORT> hoặc sunvina-staging:<PORT> theo cấu hình mỗi môi trường. Bảo vệ endpoint công khai bằng giới hạn tần suất tại proxy. Ứng dụng cũng giới hạn gửi biểu mẫu theo IP kết nối nên các lượt đi qua một proxy có thể dùng chung hạn mức.

## Secrets cần thiết

Cấu hình tại GitHub Settings → Secrets and variables → Actions hoặc từng Environment tương ứng. Tránh dùng khóa SSH hay tài khoản quản trị chung cho hai môi trường.

| Staging | Production | Nội dung |
| --- | --- | --- |
| SSH_HOST | SSH_HOST_PROD | Host hoặc IP của VPS |
| SSH_USER | SSH_USER_PROD | Tài khoản SSH |
| SSH_PORT | SSH_PORT_PROD | Cổng SSH, mặc định 22 |
| SSH_KEY | SSH_KEY_PROD | Khóa riêng dùng cho triển khai không tương tác |
| ENV_FILE | ENV_FILE_PROD | Nội dung đầy đủ theo .env.deploy.example |

GITHUB_TOKEN do GitHub cấp. Không cần tạo token GHCR riêng. Khi chưa có cache, SSH tin khóa máy chủ nhận được ở lần kết nối đầu tiên. GitHub Actions lưu khóa công khai theo nhánh sau khi triển khai thành công. Khi còn cache, SSH từ chối khóa khác. Nếu đổi VPS hoặc xoay khóa, xác minh khóa mới rồi xóa cache sunvina-host-v1-<nhánh> trong Actions → Caches. Nếu cache hết hạn, lần kết nối kế tiếp sẽ tin khóa đầu tiên trở lại.

Trong ENV_FILE và ENV_FILE_PROD, điền PORT, ADMIN_USERNAME, ADMIN_PASSWORD, JWT_SECRET và MONGODB_URI. SITE_URL bắt buộc trên production. Staging có thể để trống SITE_URL khi chưa gắn tên miền, lúc đó liên kết SEO tuyệt đối sẽ dùng localhost. Khai báo thông tin xác thực MongoDB khi cần. Đặt COOKIE_SECURE=true cho HTTPS. Dùng dấu nháy đơn trong tệp Compose nếu giá trị chứa ký tự $ hoặc #. Có thể để trống các biến ERP khi chưa tích hợp. Không dùng tài khoản ERP production ở staging.

## Kiểm tra và khôi phục

Mỗi đợt triển khai nằm trong releases/<run>-<attempt> của môi trường. Script kiểm tra cấu hình và kết nối MongoDB trước khi thay ứng dụng. Healthcheck gọi /healthz để kiểm tra HTTP và MongoDB. Nếu bản mới không healthy, script thử chạy lại image, compose và .env của lần thành công gần nhất rồi báo lỗi workflow. Khi triển khai lần đầu chưa có bản để khôi phục.

current trỏ tới bản thành công, previous trỏ tới bản trước đó. Mỗi bản có .env riêng chỉ người triển khai đọc được. Giữ kín thư mục releases và dọn các bản cũ theo quy trình lưu trữ của máy chủ. Để quay lại một phiên bản mã nguồn đã xác định, revert commit trên nhánh tương ứng và chạy pipeline. Việc khôi phục container không khôi phục dữ liệu đã ghi vào MongoDB.

~~~sh
docker ps --filter name=sunvina
docker logs --tail=80 sunvina-production
curl -fsS http://127.0.0.1:4317/healthz
~~~

Hai môi trường dùng volume sunvina-staging_app_data và sunvina-production_app_data riêng cho ảnh tải lên và khóa data/erp.key. Sao lưu volume cùng MongoDB. Nếu chuyển từ máy chủ chạy Node trực tiếp, chuyển dữ liệu trong data vào volume tương ứng, cấp quyền cho người dùng node trong image và kiểm tra ảnh trước khi chuyển lưu lượng. Tệp cấu hình và dữ liệu local không tự động được sao chép lên VPS.

## Lỗi cổng và triển khai

PORT bắt buộc là số thập phân từ 1 đến 65535, không thêm số 0 ở đầu. Khi chạy Node trực tiếp, nếu cổng bị chiếm hoặc thiếu quyền, ứng dụng báo lỗi và thoát với mã 1. Ứng dụng không tự chuyển cổng. Khi chạy Docker, nếu cổng trên host đã bị chiếm, Compose sẽ báo lỗi lúc thay container. Kiểm tra tiến trình hoặc container chiếm cổng và cấu hình reverse proxy trước khi triển khai lại.

Nếu kiểm tra cấu hình hoặc kết nối MongoDB trước triển khai thất bại, script dừng trước khi thay container. Nếu bản mới không hoạt động, script báo lỗi ngay cả khi đã khôi phục thành công bản trước. Nếu không tải được image cũ hoặc container cũ không healthy, script trả mã 2. Khi đó cần kiểm tra log, cổng và kết nối MongoDB trên VPS.
